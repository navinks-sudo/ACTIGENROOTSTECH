import { z } from 'zod';
import { AskIn, chat, type AskEvent, type ChatOut, type MessageOut, type SourceOut } from '../../../shared/contract/chat.ts';
import { keywords } from '../../../shared/keywords.ts';
import { audit } from '../audit.ts';
import { decideFeature, refuse, type Actor } from '../authz.ts';
import type { App } from '../context.ts';
import { sha256, token } from '../crypto.ts';
import { newId, now } from '../db.ts';
import type { AnswerSource } from '../engine.ts';
import type { FileRow } from '../files.ts';
import { HttpError, readJson, securityHeaders } from '../http.ts';
import type { Ctx, Routes } from '../router.ts';
import { fileVisible } from './features.ts';
import { find, isLiving, outPerson, searchSpace } from './people.ts';
import { sendReport } from './research.ts';

// Ask about your family, as a chat. Every answer is built from the person's own files only. With no AI engine connected the answer is a
// list of what the words of the question match, each line cited; with one connected the engine writes from those passages only, citing [n].
// A person sees only their own chats; another person's chat, or one in another space, is "not here" (404).

const ASK_FEATURE = 96;
const GUARD = { guard: { feature: ASK_FEATURE, action: 'view' } } as const;
const MAX_SOURCES = 10;
export const NOT_CONNECTED_LINE =
  'Written answers need the AI engine, which is **Not connected**. This list matches the words of your question, not their meaning, so it can miss things.';

interface ChatRow {
  id: string;
  title: string;
  pinned: number;
  created: string;
  updated: string;
}
interface MsgRow {
  id: string;
  parent_id: string | null;
  role: 'user' | 'assistant';
  text: string;
  sources: string;
  files: string;
  status: 'done' | 'stopped' | 'failed';
  engine: string;
  rating: number;
  rating_note: string;
  created: string;
}
const Sources = z.array(
  z.object({ n: z.number(), kind: z.enum(['person', 'file', 'page', 'event']), title: z.string(), to: z.string(), snippet: z.string() }),
);
const Files = z.array(z.object({ id: z.string(), name: z.string() }));
const jsonOr = <T>(schema: z.ZodType<T>, raw: string, fallback: T): T => {
  try {
    const r = schema.safeParse(JSON.parse(raw));
    return r.success ? r.data : fallback;
  } catch {
    return fallback;
  }
};
const chatOut = (r: ChatRow): ChatOut => ({
  id: r.id,
  title: r.title || 'New chat',
  pinned: !!r.pinned,
  created: r.created,
  updated: r.updated,
});
const msgOut = (r: MsgRow): MessageOut => ({
  id: r.id,
  parentId: r.parent_id,
  role: r.role,
  text: r.text,
  sources: jsonOr(Sources, r.sources, []),
  files: jsonOr(Files, r.files, []),
  status: r.status,
  engine: r.engine,
  rating: r.rating,
  ratingNote: r.rating_note,
  created: r.created,
});
const MSG = 'SELECT id,parent_id,role,text,sources,files,status,engine,rating,rating_note,created FROM chat_messages';

function ownChat(c: Ctx, id: string): ChatRow {
  const row = c.app.db.one<ChatRow>(
    'SELECT id,title,pinned,created,updated FROM chats WHERE id=? AND space_id=? AND user_id=?',
    id,
    c.spaceId,
    c.user.id,
  );
  if (!row) throw new HttpError(404, 'That chat is not here.', 'not_found');
  return row;
}
const messagesOf = (app: App, chatId: string): MsgRow[] => app.db.all<MsgRow>(`${MSG} WHERE chat_id=? ORDER BY created, rowid`, chatId);

/** The branch that ends at `leaf` (or at the newest message), oldest first. */
export function branch(rows: readonly MsgRow[], leaf?: string): MsgRow[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: MsgRow[] = [];
  for (let at = leaf ? byId.get(leaf) : rows.at(-1); at; at = at.parent_id ? byId.get(at.parent_id) : undefined) out.unshift(at);
  return out;
}

interface Found extends Omit<SourceOut, 'n'> {
  key: string;
  score: number;
  /** For the engine: the words it may use. */
  text: string;
  group: 'People' | 'Dates' | 'Passages' | 'Files';
}
const GROUPS: Found['group'][] = ['People', 'Dates', 'Passages', 'Files'];

/** What the question matches in this person's view of the space, best first. Nothing is added that the search did not find. */
export function gather(app: App, c: Ctx, question: string, only: ReadonlySet<string>): { words: string[]; found: Found[] } {
  const words = keywords(question, 5);
  const all = new Map<string, Found>();
  const add = (f: Omit<Found, 'score'>): void => {
    const was = all.get(f.key);
    if (was) was.score++;
    else all.set(f.key, { ...f, score: 1 });
  };
  const ev = (id: string): { place: string; file_id: string | null } | undefined =>
    app.db.one<{ place: string; file_id: string | null }>('SELECT place,file_id FROM events WHERE id=? AND space_id=?', id, c.spaceId);
  for (const w of words) {
    const r = searchSpace(app, c.actor, c.spaceId, w);
    if (!only.size) {
      for (const p of r.people) {
        const row = find(app, c.spaceId, p.id);
        const life = row && (row.born || row.died) ? `, ${row.born || '?'} to ${row.died || 'living or unknown'}` : '';
        add({
          key: `p-${p.id}`,
          kind: 'person',
          title: p.name,
          to: `/app/people/${p.id}`,
          snippet: `${p.name}${life}`,
          text: `${p.name}${life}`,
          group: 'People',
        });
      }
      for (const e of r.events) {
        const x = ev(e.id);
        const line = `${e.year}: ${e.title}${x?.place ? `, ${x.place}` : ''} (${e.personName})`;
        add({ key: `e-${e.id}`, kind: 'event', title: line, to: `/app/people/${e.personId}`, snippet: line, text: line, group: 'Dates' });
      }
    }
    for (const g of r.pages.filter((x) => !only.size || only.has(x.fileId)))
      add({
        key: `g-${g.fileId}-${g.page}`,
        kind: 'page',
        title: `${g.fileName}, page ${g.page}`,
        to: `/app/files/${g.fileId}?page=${g.page}`,
        snippet: g.snippet,
        text: g.snippet,
        group: 'Passages',
      });
    for (const f of r.files.filter((x) => !only.size || only.has(x.id)))
      add({
        key: `f-${f.id}`,
        kind: 'file',
        title: f.name,
        to: `/app/files/${f.id}`,
        snippet: `File: ${f.name}`,
        text: `File: ${f.name}`,
        group: 'Files',
      });
  }
  // The dates in the life of the best-matching people (they are in the tree, so they may be shown), cited to the person.
  const people = [...all.values()].filter((f) => f.kind === 'person').sort((a, b) => b.score - a.score);
  const top = people[0]?.score ?? 0;
  for (const p of people.filter((x) => x.score === top).slice(0, 2)) {
    const id = p.key.slice(2);
    for (const e of app.db.all<{ id: string; year: number; title: string; place: string }>(
      'SELECT id,year,title,place FROM events WHERE person_id=? AND space_id=? ORDER BY year LIMIT 6',
      id,
      c.spaceId,
    )) {
      const line = `${e.year}: ${e.title}${e.place ? `, ${e.place}` : ''} (${p.title})`;
      const was = all.get(`e-${e.id}`);
      if (was) was.score += top;
      else
        all.set(`e-${e.id}`, {
          key: `e-${e.id}`,
          kind: 'event',
          title: line,
          to: p.to,
          snippet: line,
          text: line,
          group: 'Dates',
          score: top,
        });
    }
  }
  // Attached files with no matching words: their first typed pages, word for word.
  if (only.size && all.size === 0)
    for (const id of only)
      for (const t of app.db.all<{ page: number; text: string; name: string }>(
        "SELECT t.page,t.text,f.name FROM transcripts t JOIN files f ON f.id=t.file_id WHERE t.file_id=? AND t.space_id=? AND t.text<>'' ORDER BY t.page LIMIT 2",
        id,
        c.spaceId,
      )) {
        const snip = t.text.slice(0, 280).replace(/\s+/g, ' ');
        all.set(`g-${id}-${t.page}`, {
          key: `g-${id}-${t.page}`,
          kind: 'page',
          title: `${t.name}, page ${t.page}`,
          to: `/app/files/${id}?page=${t.page}`,
          snippet: snip,
          text: snip,
          group: 'Passages',
          score: 1,
        });
      }
  // When one person matches more of the words (Thomas and Walsh), the people who match only one (every other Walsh) are left out.
  const found = [...all.values()]
    .filter((f) => f.kind !== 'person' || top < 2 || f.score >= top)
    .sort((a, b) => b.score - a.score || GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
    .slice(0, MAX_SOURCES);
  return { words, found };
}

/** The answer written by no AI: what was found, grouped, every line cited. */
export function foundAnswer(words: readonly string[], found: readonly Found[], attached: number): { text: string; sources: SourceOut[] } {
  const sources: SourceOut[] = [];
  const lines: string[] = [];
  const quoted = words.map((w) => `“${w}”`).join(', ');
  if (found.length === 0) {
    lines.push(
      words.length
        ? `I looked in your files for ${quoted} and found nothing. I do not guess, so there is no answer here. Try a name, a place or a year that is in your files.`
        : attached
          ? 'The attached files have no typed text yet, so there is nothing to show. Type or read their pages first.'
          : 'Your question has only small words in it. Add a name, a place or a year.',
    );
  } else {
    lines.push(words.length ? `Here is what I found in your files for ${quoted}.` : 'Here is what the attached files say.');
    for (const g of GROUPS) {
      const inGroup = found.filter((f) => f.group === g);
      if (!inGroup.length) continue;
      lines.push('', `### ${g}`);
      for (const f of inGroup) {
        const n = sources.length + 1;
        sources.push({ n, kind: f.kind, title: f.title, to: f.to, snippet: f.snippet });
        lines.push(
          f.kind === 'page'
            ? `- **${f.title}**: “${f.snippet.trim()}” [${n}]`
            : f.kind === 'person'
              ? `- **${f.snippet}** [${n}]`
              : `- ${f.title} [${n}]`,
        );
      }
    }
  }
  lines.push('', NOT_CONNECTED_LINE);
  return { text: lines.join('\n'), sources };
}

/** Pieces of a few words, so a reply that was not written by an engine still arrives the way a written one does. */
export const pieces = (text: string): string[] => text.match(/(?:\S+\s*){1,3}|\s+/g) ?? [];

function suggestionsFor(c: Ctx): string[] {
  const { app } = c;
  const out: string[] = [];
  const evs = app.db.all<{ person_id: string; year: number; place: string }>(
    "SELECT person_id,year,place FROM events WHERE space_id=? AND place<>'' ORDER BY (SELECT count(*) FROM events x WHERE x.person_id=events.person_id) DESC, year LIMIT 40",
    c.spaceId,
  );
  const shown = new Set<string>();
  for (const e of evs) {
    const p = find(app, c.spaceId, e.person_id);
    const o = p ? outPerson(app, c.actor, p) : null;
    if (!o || o.masked || shown.has(o.id)) continue;
    shown.add(o.id);
    if (out.length === 0) out.push(`What do my files say about ${o.name}?`);
    else if (out.length === 1) out.push(`What happened in ${e.place} in ${e.year}?`);
    if (out.length >= 2) break;
  }
  const surname = [...shown].map((id) => find(app, c.spaceId, id)?.name.trim().split(/\s+/).pop() ?? '').find((s) => s.length > 2);
  if (surname) out.push(`Which papers mention the ${surname} family?`);
  const f = app.db
    .all<FileRow>(
      "SELECT * FROM files WHERE space_id=? AND status='active' AND kind IN ('paper','text') ORDER BY created LIMIT 20",
      c.spaceId,
    )
    .find((x) => fileVisible(app, c.actor, x));
  if (f) out.push(`What is in “${f.name}”?`);
  return out.slice(0, 4);
}

// ---- One answer behind a read-only link (feature 142's shares, target_type 'answer') ----

const fileOf = (to: string): string | null => /^\/app\/files\/([^/?#]+)/.exec(to)?.[1] ?? null;
const personOf = (to: string): string | null => /^\/app\/people\/([^/?#]+)/.exec(to)?.[1] ?? null;
/** Whether this file has a working link of its own, so a shared answer may open it too. */
const fileShared = (app: App, spaceId: string, fileId: string): boolean =>
  !!app.db.one(
    "SELECT 1 AS x FROM shares WHERE space_id=? AND target_type='file' AND target_id=? AND revoked IS NULL AND expires>?",
    spaceId,
    fileId,
    app.clock(),
  );
/** Why this answer may not leave the space (someone who might be alive among its sources), or null. Checked when the link is made and on every visit. */
function answerBlock(app: App, spaceId: string, sources: readonly SourceOut[]): string | null {
  for (const s of sources) {
    const pid = personOf(s.to);
    const p = pid ? find(app, spaceId, pid) : null;
    if (p && isLiving(app, spaceId, p)) return 'This answer names someone who might be alive, so a link cannot show it.';
    const fid = fileOf(s.to);
    const f = fid ? app.db.one<{ living: string }>('SELECT living FROM files WHERE id=? AND space_id=?', fid, spaceId) : null;
    if (f && f.living !== 'no' && f.living !== 'opened')
      return 'This answer comes from a file that might show someone alive, so a link cannot show it.';
  }
  return null;
}
const answerPair = (app: App, chatId: string, mid: string): { q: MsgRow; a: MsgRow } | null => {
  const a = app.db.one<MsgRow>(`${MSG} WHERE id=? AND chat_id=? AND role='assistant'`, mid, chatId);
  const q = a?.parent_id ? app.db.one<MsgRow>(`${MSG} WHERE id=? AND chat_id=? AND role='user'`, a.parent_id, chatId) : undefined;
  return a && q && a.status === 'done' ? { q, a } : null;
};
/** What a visitor with the link sees: the one question, its answer, and the sources by name. Null when it is gone or may no longer be shown. */
export function sharedAnswer(
  app: App,
  spaceId: string,
  mid: string,
): {
  question: string;
  text: string;
  engine: string;
  sources: { n: number; title: string; open: boolean; fileId: string | null }[];
} | null {
  const chatId = app.db.one<{ chat_id: string }>('SELECT chat_id FROM chat_messages WHERE id=? AND space_id=?', mid, spaceId)?.chat_id;
  const pair = chatId ? answerPair(app, chatId, mid) : null;
  if (!pair) return null;
  const m = msgOut(pair.a);
  if (answerBlock(app, spaceId, m.sources)) return null;
  return {
    question: pair.q.text,
    text: m.text,
    engine: m.engine,
    sources: m.sources.map((s) => {
      const fid = fileOf(s.to);
      const open = !!fid && fileShared(app, spaceId, fid);
      return { n: s.n, title: s.title, open, fileId: open ? fid : null };
    }),
  };
}
/** The export gate (S10-11): when the Admin has closed it, only a role that may export makes a link that takes words out of the space. */
const gateShut = (app: App, a: Actor, spaceId: string): boolean =>
  app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='export.gate'", spaceId)?.value ===
    'admin_only' && !app.db.one('SELECT 1 AS x FROM role_verbs WHERE role=? AND verb=?', a.baseRole, 'export');

const plain = (md: string): string => md.replace(/^#{1,6}\s*/gm, '').replace(/\*\*|__|`/g, '');

export function chatRoutes(r: Routes): void {
  r.add(chat.list, GUARD, async (c, i) => {
    const like = i.q ? `%${i.q.replace(/[%_\\]/g, '\\$&')}%` : null;
    const rows = like
      ? c.app.db.all<ChatRow>(
          "SELECT id,title,pinned,created,updated FROM chats WHERE space_id=? AND user_id=? AND (title LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM chat_messages m WHERE m.chat_id=chats.id AND m.text LIKE ? ESCAPE '\\')) ORDER BY pinned DESC, updated DESC LIMIT 200",
          c.spaceId,
          c.user.id,
          like,
          like,
        )
      : c.app.db.all<ChatRow>(
          'SELECT id,title,pinned,created,updated FROM chats WHERE space_id=? AND user_id=? ORDER BY pinned DESC, updated DESC LIMIT 200',
          c.spaceId,
          c.user.id,
        );
    return { chats: rows.map(chatOut) };
  });

  r.add(chat.create, GUARD, async (c) => {
    const id = newId();
    const at = now();
    c.app.db.tx(() => {
      c.app.db.run(
        'INSERT INTO chats(id,space_id,user_id,title,created,updated) VALUES(?,?,?,?,?,?)',
        id,
        c.spaceId,
        c.user.id,
        '',
        at,
        at,
      );
      audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'chat.create', target: id, rid: c.rid });
    });
    return chatOut(ownChat(c, id));
  });

  r.add(chat.get, GUARD, async (c) => {
    const row = ownChat(c, c.params.id ?? '');
    return { chat: chatOut(row), messages: messagesOf(c.app, row.id).map(msgOut) };
  });

  r.add(chat.update, GUARD, async (c, i) => {
    const row = ownChat(c, c.params.id ?? '');
    c.app.db.tx(() => {
      if (i.title !== undefined) c.app.db.run('UPDATE chats SET title=? WHERE id=?', i.title, row.id);
      if (i.pinned !== undefined) c.app.db.run('UPDATE chats SET pinned=? WHERE id=?', i.pinned ? 1 : 0, row.id);
      audit(c.app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: i.title !== undefined ? 'chat.rename' : 'chat.pin',
        target: row.id,
        detail: { pinned: i.pinned },
        rid: c.rid,
      });
    });
    return chatOut(ownChat(c, row.id));
  });

  r.add(chat.remove, GUARD, async (c): Promise<{ ok: true }> => {
    const row = ownChat(c, c.params.id ?? '');
    c.app.db.tx(() => {
      c.app.db.run('DELETE FROM chats WHERE id=?', row.id);
      audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'chat.delete', target: row.id, rid: c.rid });
    });
    return { ok: true };
  });

  r.add(chat.rate, GUARD, async (c, i) => {
    const row = ownChat(c, c.params.id ?? '');
    const mid = c.params.mid ?? '';
    c.app.db.tx(() => {
      if (
        c.app.db.run(
          "UPDATE chat_messages SET rating=?, rating_note=? WHERE id=? AND chat_id=? AND role='assistant'",
          i.rating,
          i.note,
          mid,
          row.id,
        ) === 0
      )
        throw new HttpError(404, 'That answer is not here.', 'not_found');
      audit(c.app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'chat.rate',
        target: mid,
        detail: { rating: i.rating, note: i.note.length > 0 },
        rid: c.rid,
      });
    });
    const m = c.app.db.one<MsgRow>(`${MSG} WHERE id=?`, mid);
    if (!m) throw new HttpError(404, 'That answer is not here.', 'not_found');
    return msgOut(m);
  });

  r.add(chat.share, { guard: { feature: 142, action: 'run' } }, async (c, i) => {
    const { app } = c;
    const v = decideFeature(app, c.actor, ASK_FEATURE, 'view');
    if (v.outcome !== 'allow' && v.outcome !== 'limited') refuse(app, c.actor, v);
    const row = ownChat(c, c.params.id ?? '');
    const pair = answerPair(app, row.id, c.params.mid ?? '');
    if (!pair) throw new HttpError(404, 'That answer is not here, or it is not finished.', 'not_found');
    if (c.limited !== null && i.kind !== 'family_link') throw new HttpError(403, 'Your role can share family links only.', 'not_allowed');
    if (gateShut(app, c.actor, c.spaceId))
      throw new HttpError(403, 'Your Admin has kept sharing outside the space to the Admin only.', 'export_gate');
    const block = answerBlock(app, c.spaceId, msgOut(pair.a).sources);
    if (block) throw new HttpError(403, block, 'living');
    const raw = token(24);
    const id = newId();
    app.db.tx(() => {
      app.db.run(
        "INSERT INTO shares(id,space_id,kind,target_type,target_id,token_hash,created_by,created,expires) VALUES(?,?,?,'answer',?,?,?,?,?)",
        id,
        c.spaceId,
        i.kind,
        pair.a.id,
        sha256(raw),
        c.user.id,
        now(),
        app.clock() + i.days * 86_400_000,
      );
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'share.created',
        target: `answer ${pair.a.id}`,
        detail: { kind: i.kind, days: i.days },
        rid: c.rid,
      });
    });
    const s = app.db.one<{ created: string; expires: number }>('SELECT created,expires FROM shares WHERE id=?', id);
    if (!s) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    return {
      share: {
        id,
        kind: i.kind,
        targetType: 'answer',
        targetId: pair.a.id,
        created: s.created,
        expires: new Date(s.expires).toISOString(),
        views: 0,
        revoked: false,
        createdBy: c.user.name,
      },
      link: `${app.cfg.origin}/s/${raw}`,
    };
  });

  r.add(chat.suggestions, GUARD, async (c) => ({ suggestions: suggestionsFor(c) }));

  r.add(chat.export, { ...GUARD, raw: true }, async (c, i) => {
    const row = ownChat(c, c.params.id ?? '');
    const path = branch(messagesOf(c.app, row.id), i.leaf).map(msgOut);
    const title = chatOut(row).title;
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'chat.export',
      target: row.id,
      detail: { format: i.format },
      rid: c.rid,
    });
    const who = (m: MessageOut): string =>
      m.role === 'user' ? 'You' : m.engine === 'none' ? 'Ask (found in your files, not written by AI)' : `Ask (AI draft, ${m.engine})`;
    if (i.format === 'md') {
      const md = [
        `# ${title}`,
        '',
        '_Exported from ACTIGEN Ask. Answers are drafts built from your own files: check before you rely on them._',
        ...path.flatMap((m) => [
          '',
          `## ${who(m)}`,
          '',
          m.text,
          ...(m.sources.length ? ['', 'Sources:', ...m.sources.map((s) => `- [${s.n}] ${s.title} (${s.to})`)] : []),
        ]),
        '',
      ].join('\n');
      const bytes = Buffer.from(md, 'utf8');
      c.res.writeHead(200, {
        ...securityHeaders(null, c.app.cfg),
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename="${title.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 80) || 'chat'}.md"`,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'no-store',
      });
      c.res.end(bytes);
      return;
    }
    await sendReport(
      c,
      [
        { kind: 'title', text: title },
        { kind: 'note', text: 'Exported from ACTIGEN Ask. Answers are drafts built from your own files: check before you rely on them.' },
        ...path.flatMap((m) => [
          { kind: 'heading' as const, text: who(m) },
          ...plain(m.text)
            .split('\n')
            .filter((l) => l.trim())
            .map((l) => ({ kind: 'text' as const, text: l })),
          ...m.sources.map((s) => ({ kind: 'note' as const, text: `[${s.n}] ${s.title} (${s.to})` })),
        ]),
      ],
      i.format,
      title,
    );
  });

  r.add(chat.ask, { ...GUARD, raw: true }, async (c) => {
    const { app } = c;
    const row = ownChat(c, c.params.id ?? '');
    const i = await readJson(c.req, AskIn);
    if (!app.limiter.hit(`ask:${c.user.id}`, 30, 60_000))
      throw new HttpError(429, 'Too many questions at once. Wait a minute.', 'rate_limited', {
        retry_after: app.limiter.retryAfter(`ask:${c.user.id}`, 60_000),
      });
    const all = messagesOf(app, row.id);
    const parent = i.parentId ? all.find((m) => m.id === i.parentId) : null;
    if (i.parentId && !parent) throw new HttpError(404, 'That message is not here.', 'not_found');
    // Asking again needs a question to answer; a new question goes under an answer or starts the chat.
    if (i.text === undefined && parent?.role !== 'user') throw new HttpError(400, 'Choose a question to ask again.', 'bad_parent');
    if (i.text !== undefined && parent && parent.role !== 'assistant')
      throw new HttpError(400, 'A question follows an answer.', 'bad_parent');
    const files = i.files.map((id) => {
      const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", id, c.spaceId);
      if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
      return { id: f.id, name: f.name };
    });
    const question = i.text ?? parent?.text ?? '';
    const asked = i.text === undefined ? jsonOr(Files, parent?.files ?? '[]', []) : files;
    const { words, found } = gather(app, c, question, new Set(asked.map((f) => f.id)));
    const engine = app.engine.connected && app.engine.answer ? app.engine : null;
    const listed = foundAnswer(words, found, asked.length);
    const sources =
      engine && found.length
        ? found.map((f, k) => ({ n: k + 1, kind: f.kind, title: f.title, to: f.to, snippet: f.snippet }))
        : listed.sources;

    const at = now();
    const qId = i.text === undefined ? null : newId();
    const aId = newId();
    app.db.tx(() => {
      if (qId)
        app.db.run(
          "INSERT INTO chat_messages(id,chat_id,space_id,parent_id,role,text,files,created) VALUES(?,?,?,?,'user',?,?,?)",
          qId,
          row.id,
          c.spaceId,
          i.parentId,
          question,
          JSON.stringify(asked),
          at,
        );
      app.db.run(
        "INSERT INTO chat_messages(id,chat_id,space_id,parent_id,role,text,sources,status,engine,created) VALUES(?,?,?,?,'assistant','',?,'failed',?,?)",
        aId,
        row.id,
        c.spaceId,
        qId ?? i.parentId,
        JSON.stringify(sources),
        engine && found.length ? engine.name : 'none',
        at,
      );
      app.db.run(
        "UPDATE chats SET updated=?, title=CASE WHEN title='' THEN ? ELSE title END WHERE id=?",
        at,
        question.replace(/\s+/g, ' ').slice(0, 60),
        row.id,
      );
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'chat.ask',
        target: row.id,
        detail: {
          engine: engine && found.length ? engine.name : 'none',
          again: qId === null,
          words,
          sources: sources.map((s) => s.to),
        },
        rid: c.rid,
      });
    });
    const one = (id: string): MessageOut => {
      const m = app.db.one<MsgRow>(`${MSG} WHERE id=?`, id);
      if (!m) throw new HttpError(500, 'Something went wrong on our side.', 'server');
      return msgOut(m);
    };

    const stop = new AbortController();
    c.res.on('close', () => {
      if (!c.res.writableEnded) stop.abort();
    });
    c.res.writeHead(200, {
      ...securityHeaders(null, app.cfg),
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    });
    const send = (e: AskEvent): void => void c.res.write(`${JSON.stringify(e)}\n`);
    send({ type: 'start', question: qId ? one(qId) : null, answer: one(aId), chat: chatOut(ownChat(c, row.id)) });
    let text = '';
    let status: MessageOut['status'] = 'done';
    try {
      const stream: AsyncIterable<string> =
        engine?.answer && found.length
          ? engine.answer(
              question,
              found.map((f, k): AnswerSource => ({ n: k + 1, title: f.title, text: f.text })),
              stop.signal,
            )
          : (async function* () {
              for (const p of pieces(listed.text)) {
                await new Promise((res) => setTimeout(res, 12));
                yield p;
              }
            })();
      for await (const p of stream) {
        if (stop.signal.aborted) break;
        text += p;
        send({ type: 'delta', text: p });
      }
      if (stop.signal.aborted) status = 'stopped';
    } catch {
      status = stop.signal.aborted ? 'stopped' : 'failed';
    }
    app.db.run('UPDATE chat_messages SET text=?, status=? WHERE id=?', text, status, aId);
    if (!c.res.writableEnded && !stop.signal.aborted) {
      send({ type: 'done', answer: one(aId) });
      c.res.end();
    }
  });
}
