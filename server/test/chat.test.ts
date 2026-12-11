import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { AskEvent, ChatOut, MessageOut } from '../../shared/contract/chat.ts';
import type { AnswerSource, Engine } from '../src/engine.ts';
import { pieces } from '../src/routes/chat.ts';
import { call, newSpace, person, start, type Harness, type Person } from './harness.ts';

const Id = z.object({ id: z.string() });
const Full = z.object({ chat: ChatOut, messages: z.array(MessageOut) });

/** Posts a question and reads the streamed lines back. */
async function ask(h: Harness, p: Person, chatId: string, body: Record<string, unknown>): Promise<{ status: number; events: AskEvent[] }> {
  const res = await fetch(`${h.base}/api/chats/${chatId}/ask`, {
    method: 'POST',
    headers: { cookie: p.cookie, 'x-csrf-token': p.csrf, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (res.status !== 200) return { status: res.status, events: [] };
  return {
    status: 200,
    events: text
      .trim()
      .split('\n')
      .map((l) => AskEvent.parse(JSON.parse(l))),
  };
}
const answerOf = (events: AskEvent[]): MessageOut => {
  const d = events.find((e) => e.type === 'done');
  assert.ok(d && d.type === 'done', 'the stream ends with done');
  return d.answer;
};
async function family(h: Harness, admin: Person): Promise<void> {
  const t = z
    .object({ person: Id })
    .parse((await call(h, admin, 'POST', '/api/people', { name: 'Thomas Walsh', born: '1898', died: '1971' })).body).person.id;
  assert.equal(
    (await call(h, admin, 'POST', `/api/people/${t}/events`, { year: 1898, title: 'Born', place: 'County Donegal' })).status,
    200,
  );
  assert.equal(
    (await call(h, admin, 'POST', `/api/people/${t}/events`, { year: 1921, title: 'Sailed to Boston', place: 'Boston' })).status,
    200,
  );
}
const newChat = async (h: Harness, p: Person): Promise<string> => ChatOut.parse((await call(h, p, 'POST', '/api/chats', {})).body).id;

describe('Ask chat (not connected)', () => {
  let h: Harness;
  let admin: Person;
  let viewer: Person;
  let sameSpaceOther: Person;
  let otherSpace: Person;
  before(async () => {
    h = await start();
    const space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin', 'Maeve');
    viewer = await person(h, space, 'Viewer', 'Vera');
    sameSpaceOther = await person(h, space, 'Admin', 'Liam');
    otherSpace = await person(h, newSpace(h, 'individual'), 'Admin', 'Stranger');
    await family(h, admin);
  });
  after(() => h.close());

  it('needs sign-in', async () => {
    assert.equal((await call(h, null, 'GET', '/api/chats')).status, 401);
    assert.equal((await call(h, null, 'POST', '/api/chats', {})).status, 401);
  });

  it('answers from the files, streamed, every line cited, and says the engine is not connected', async () => {
    const id = await newChat(h, admin);
    const r = await ask(h, admin, id, { parentId: null, text: 'When did Thomas Walsh sail to Boston?' });
    assert.equal(r.status, 200);
    assert.equal(r.events[0]?.type, 'start');
    assert.ok(r.events.filter((e) => e.type === 'delta').length > 3, 'arrives in pieces');
    const a = answerOf(r.events);
    assert.equal(a.engine, 'none');
    assert.equal(a.status, 'done');
    assert.match(a.text, /Here is what I found in your files/);
    assert.match(a.text, /1921: Sailed to Boston, Boston \(Thomas Walsh\) \[\d+\]/);
    assert.match(a.text, /Not connected/);
    // every source is cited in the text, and every [n] in the text is a source
    for (const s of a.sources) assert.ok(a.text.includes(`[${s.n}]`));
    for (const m of a.text.matchAll(/\[(\d+)\]/g)) assert.ok(a.sources.some((s) => s.n === Number(m[1])));
    assert.ok(a.sources.some((s) => s.kind === 'person' && s.to.startsWith('/app/people/')));
    const full = Full.parse((await call(h, admin, 'GET', `/api/chats/${id}`)).body);
    assert.equal(full.chat.title, 'When did Thomas Walsh sail to Boston?');
    assert.equal(full.messages.length, 2);
  });

  it('says it found nothing instead of guessing', async () => {
    const id = await newChat(h, admin);
    const a = answerOf((await ask(h, admin, id, { parentId: null, text: 'Zanzibar lighthouse keeper' })).events);
    assert.match(a.text, /found nothing\. I do not guess/);
    assert.equal(a.sources.length, 0);
  });

  it('branches on edit and on asking again, and exports the chosen branch', async () => {
    const id = await newChat(h, admin);
    const first = answerOf((await ask(h, admin, id, { parentId: null, text: 'Thomas Walsh' })).events);
    // edit the first question: a second question beside it (same parent, none)
    const edited = await ask(h, admin, id, { parentId: null, text: 'Boston' });
    const e0 = edited.events[0];
    assert.ok(e0?.type === 'start' && e0.question);
    assert.equal(e0.question.parentId, null);
    // ask the first question again: a second answer beside the first
    const again = await ask(h, admin, id, { parentId: first.parentId });
    const g0 = again.events[0];
    assert.ok(g0?.type === 'start' && g0.question === null);
    assert.equal(answerOf(again.events).parentId, first.parentId);
    const full = Full.parse((await call(h, admin, 'GET', `/api/chats/${id}`)).body);
    assert.equal(full.messages.filter((m) => m.role === 'user' && m.parentId === null).length, 2, 'two first questions');
    assert.equal(full.messages.filter((m) => m.role === 'assistant' && m.parentId === first.parentId).length, 2, 'two answers');
    // a follow-up goes under an answer, never under a question with words
    assert.equal((await ask(h, admin, id, { parentId: first.parentId, text: 'more' })).status, 400);
    assert.equal((await ask(h, admin, id, { parentId: '00000000-0000-4000-8000-000000000000', text: 'x' })).status, 404);
    const md = await fetch(`${h.base}/api/chats/${id}/export?format=md&leaf=${first.id}`, { headers: { cookie: admin.cookie } });
    assert.equal(md.status, 200);
    const text = await md.text();
    assert.match(text, /## You\n\nThomas Walsh/);
    assert.doesNotMatch(text, /## You\n\nBoston/, 'only the chosen branch');
    const pdf = await fetch(`${h.base}/api/chats/${id}/export?format=pdf`, { headers: { cookie: admin.cookie } });
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  });

  it('renames, pins, searches, rates, deletes; all audited', async () => {
    const id = await newChat(h, admin);
    const a = answerOf((await ask(h, admin, id, { parentId: null, text: 'Thomas' })).events);
    assert.equal(ChatOut.parse((await call(h, admin, 'PATCH', `/api/chats/${id}`, { title: 'Grandad' })).body).title, 'Grandad');
    assert.equal(ChatOut.parse((await call(h, admin, 'PATCH', `/api/chats/${id}`, { pinned: true })).body).pinned, true);
    const list = z.object({ chats: z.array(ChatOut) }).parse((await call(h, admin, 'GET', '/api/chats?q=Grandad')).body);
    assert.deepEqual(
      list.chats.map((x) => x.id),
      [id],
    );
    const rated = MessageOut.parse(
      (await call(h, admin, 'POST', `/api/chats/${id}/messages/${a.id}/rating`, { rating: -1, note: 'Wrong Thomas' })).body,
    );
    assert.deepEqual([rated.rating, rated.ratingNote], [-1, 'Wrong Thomas']);
    assert.equal((await call(h, admin, 'DELETE', `/api/chats/${id}`)).status, 200);
    assert.equal((await call(h, admin, 'GET', `/api/chats/${id}`)).status, 404);
    assert.equal(h.app.db.one<{ n: number }>('SELECT count(*) AS n FROM chat_messages WHERE chat_id=?', id)?.n, 0, 'messages gone too');
    const acts = h.app.db
      .all<{ action: string }>("SELECT action FROM audit WHERE target IN (?,?) AND action LIKE 'chat.%'", id, a.id)
      .map((x) => x.action);
    for (const want of ['chat.create', 'chat.ask', 'chat.rename', 'chat.pin', 'chat.rate', 'chat.delete'])
      assert.ok(acts.includes(want), want);
  });

  it('keeps each person to their own chats: same space and other space are not here', async () => {
    const id = await newChat(h, admin);
    for (const p of [sameSpaceOther, otherSpace]) {
      assert.equal((await call(h, p, 'GET', `/api/chats/${id}`)).status, 404);
      assert.equal((await call(h, p, 'PATCH', `/api/chats/${id}`, { title: 'x' })).status, 404);
      assert.equal((await call(h, p, 'DELETE', `/api/chats/${id}`)).status, 404);
      assert.equal((await ask(h, p, id, { parentId: null, text: 'Thomas' })).status, 404);
      const list = z.object({ chats: z.array(ChatOut) }).parse((await call(h, p, 'GET', '/api/chats')).body);
      assert.ok(!list.chats.some((x) => x.id === id));
    }
    // and a file from another space cannot be attached
    const theirs = await newChat(h, otherSpace);
    assert.equal((await ask(h, admin, theirs, { parentId: null, text: 'Thomas' })).status, 404);
  });

  it('lets a Viewer chat, and suggests questions from the real tree', async () => {
    const id = await newChat(h, viewer);
    assert.equal(answerOf((await ask(h, viewer, id, { parentId: null, text: 'Thomas Walsh' })).events).status, 'done');
    const s = z.object({ suggestions: z.array(z.string()) }).parse((await call(h, admin, 'GET', '/api/chat-suggestions')).body);
    assert.ok(s.suggestions.includes('What do my files say about Thomas Walsh?'), s.suggestions.join(' | '));
  });

  it('cuts text into pieces that join back to the same text', () => {
    const t = 'Here is what I found.\n\n### People\n- **Thomas Walsh** [1]';
    assert.equal(pieces(t).join(''), t);
  });
});

describe('Ask answer share links', () => {
  let h: Harness;
  let space: string;
  let admin: Person;
  let viewer: Person;
  let operator: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    admin = await person(h, space, 'Admin', 'Maeve');
    viewer = await person(h, space, 'Viewer', 'Nora');
    operator = await person(h, space, 'Operator', 'Olive');
    await family(h, admin);
    assert.equal((await call(h, admin, 'POST', '/api/people', { name: 'Alive Cousin', born: '1990' })).status, 200);
  });
  after(() => h.close());

  const answer = async (p: Person, text: string): Promise<{ chat: string; mid: string }> => {
    const id = await newChat(h, p);
    return { chat: id, mid: answerOf((await ask(h, p, id, { parentId: null, text })).events).id };
  };
  const Made = z.object({ share: z.object({ id: z.string(), targetType: z.string() }), link: z.string() });
  const shareOf = (p: Person, a: { chat: string; mid: string }, body: Record<string, unknown> = {}): ReturnType<typeof call> =>
    call(h, p, 'POST', `/api/chats/${a.chat}/messages/${a.mid}/share`, body);
  const tokenOf = (link: string): string => link.slice(link.lastIndexOf('/') + 1);
  const Seen = z.object({
    people: z.array(z.unknown()),
    answer: z.object({
      question: z.string(),
      text: z.string(),
      sources: z.array(z.object({ n: z.number(), title: z.string(), open: z.boolean() })),
    }),
  });

  it('shows only that question and answer, sources by name, until stopped in the Share centre', async () => {
    const a = await answer(admin, 'When did Thomas Walsh sail to Boston?');
    const r = await shareOf(admin, a);
    assert.equal(r.status, 200);
    const made = Made.parse(r.body);
    assert.equal(made.share.targetType, 'answer');
    const token = tokenOf(made.link);
    const seen = Seen.parse(await (await fetch(`${h.base}/api/s/${token}`)).json());
    assert.equal(seen.answer.question, 'When did Thomas Walsh sail to Boston?');
    assert.match(seen.answer.text, /Thomas Walsh/);
    assert.equal(seen.people.length, 0, 'nothing else from the space');
    assert.ok(seen.answer.sources.length > 0, 'sources are named');
    assert.ok(
      seen.answer.sources.every((s) => !s.open),
      'no source opens: none is shared itself',
    );
    assert.equal((await fetch(`${h.base}/api/s/${token}/sources/1`)).status, 404, 'a source that is not shared does not open');
    const list = z
      .object({ shares: z.array(z.object({ id: z.string(), targetType: z.string() })) })
      .parse((await call(h, admin, 'GET', '/api/shares')).body);
    assert.ok(
      list.shares.some((s) => s.id === made.share.id && s.targetType === 'answer'),
      'listed in the Share centre',
    );
    assert.ok(h.app.db.one("SELECT 1 AS x FROM audit WHERE action='share.created' AND target=?", `answer ${a.mid}`), 'audited');
    assert.equal((await call(h, admin, 'DELETE', `/api/shares/${made.share.id}`)).status, 200);
    assert.equal((await fetch(`${h.base}/api/s/${token}`)).status, 404, 'stopped');
  });

  it('ends when it expires', async () => {
    const made = Made.parse((await shareOf(admin, await answer(admin, 'Thomas Walsh'), { days: 1 })).body);
    h.app.db.run('UPDATE shares SET expires=? WHERE id=?', Date.now() - 1000, made.share.id);
    assert.equal((await fetch(`${h.base}/api/s/${tokenOf(made.link)}`)).status, 404);
  });

  it('refuses an answer about someone who might be alive', async () => {
    assert.equal((await shareOf(admin, await answer(admin, 'Alive Cousin'))).status, 403);
  });

  it('a Viewer, whose role cannot share, cannot make one; nobody can share another person’s chat', async () => {
    assert.equal((await shareOf(viewer, await answer(viewer, 'Thomas Walsh'))).status, 403);
    assert.equal((await shareOf(operator, await answer(admin, 'Thomas Walsh'))).status, 404);
  });

  it('when the export gate is shut only the Admin can make one', async () => {
    const a = await answer(operator, 'Thomas Walsh');
    assert.equal((await shareOf(operator, a)).status, 200, 'the gate is open: an Operator may share');
    h.app.db.run(
      "INSERT INTO space_settings(space_id,key,value) VALUES(?,'export.gate','admin_only') ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value",
      space,
    );
    assert.equal((await shareOf(operator, a)).status, 403);
    assert.equal((await shareOf(admin, await answer(admin, 'Thomas Walsh'))).status, 200, 'the Admin still can');
  });
});

describe('Ask chat (engine connected)', () => {
  let h: Harness;
  let admin: Person;
  let given: AnswerSource[] = [];
  const engine: Engine = {
    name: 'test-writer',
    connected: true,
    run: () => Promise.resolve([]),
    answer: async function* (_q, sources) {
      given = [...sources];
      yield 'Thomas Walsh sailed to Boston in 1921 ';
      yield `[${sources.find((s) => s.title.includes('Sailed'))?.n ?? 0}].`;
    },
  };
  before(async () => {
    h = await start({}, { engine });
    admin = await person(h, newSpace(h, 'individual'), 'Admin');
    await family(h, admin);
  });
  after(() => h.close());

  it('writes from the found passages only and keeps them as sources', async () => {
    const id = await newChat(h, admin);
    const a = answerOf((await ask(h, admin, id, { parentId: null, text: 'When did Thomas Walsh sail to Boston?' })).events);
    assert.equal(a.engine, 'test-writer');
    assert.match(a.text, /in 1921 \[\d+\]\./);
    assert.equal(a.sources.length, given.length);
    assert.ok(given.length > 0);
  });

  it('does not call the engine when nothing was found', async () => {
    given = [];
    const id = await newChat(h, admin);
    const a = answerOf((await ask(h, admin, id, { parentId: null, text: 'Zanzibar' })).events);
    assert.equal(a.engine, 'none');
    assert.equal(given.length, 0);
  });
});
