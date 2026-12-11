import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.TZ = 'UTC';
const { chatAsText, groupChats, leafOf, parseMarkdown, pathTo, plainText, readEvents, siblingsOf } =
  await import('../src/features/ask/logic.ts');

// q1 -> a1 ; q1 asked again -> a1b ; q1 edited as q2 (beside q1) -> a2 -> q3 -> a3
const M: { id: string; parentId: string | null }[] = [
  { id: 'q1', parentId: null },
  { id: 'a1', parentId: 'q1' },
  { id: 'a1b', parentId: 'q1' },
  { id: 'q2', parentId: null },
  { id: 'a2', parentId: 'q2' },
  { id: 'q3', parentId: 'a2' },
  { id: 'a3', parentId: 'q3' },
];
const at = (i: number): { id: string; parentId: string | null } => {
  const m = M[i];
  if (!m) throw new Error(`no message ${i}`);
  return m;
};
test('the branch shown, its versions, and where a version leads', () => {
  assert.deepEqual(
    pathTo(M, null).map((m) => m.id),
    ['q2', 'a2', 'q3', 'a3'],
  );
  assert.deepEqual(
    pathTo(M, 'a1').map((m) => m.id),
    ['q1', 'a1'],
  );
  assert.deepEqual(
    siblingsOf(M, at(0)).map((m) => m.id),
    ['q1', 'q2'],
  );
  assert.equal(leafOf(M, at(0)).id, 'a1b', 'the newest answer of the first question');
  assert.equal(leafOf(M, at(3)).id, 'a3');
});

test('chats group by day, pinned first, empty groups left out', () => {
  const now = Date.parse('2026-12-11T16:00:00Z');
  const c = (id: string, updated: string, pinned = false) => ({ id, title: id, pinned, created: updated, updated });
  const g = groupChats(
    [
      c('a', '2026-12-11T09:00:00Z'),
      c('b', '2026-12-10T09:00:00Z'),
      c('c', '2026-12-06T09:00:00Z'),
      c('d', '2026-10-01T09:00:00Z'),
      c('e', '2026-01-01T00:00:00Z', true),
    ],
    now,
  );
  assert.deepEqual(
    g.map((x) => `${x.group}:${x.chats.map((y) => y.id).join('')}`),
    ['Pinned:e', 'Today:a', 'Yesterday:b', 'Previous 7 days:c', 'Older:d'],
  );
});

test('Markdown reads into headings, lists, tables, code and citations', () => {
  const b = parseMarkdown(
    'Here it is.\n\n### People\n- **Thomas Walsh** [1]\n- 1921: Sailed [2]\n\n| Year | What |\n|---|---|\n| 1921 | Boston [2] |\n\n```js\nlet a = 1;\n```\n1. one\n2. two',
  );
  assert.deepEqual(
    b.map((x) => x.t),
    ['p', 'h', 'list', 'table', 'code', 'list'],
  );
  const list = b[2];
  assert.ok(list?.t === 'list' && !list.ordered);
  assert.deepEqual(list.items[0], [
    { t: 'bold', v: 'Thomas Walsh' },
    { t: 'text', v: ' ' },
    { t: 'cite', n: 1 },
  ]);
  const table = b[3];
  assert.ok(table?.t === 'table' && table.rows.length === 1);
  const code = b[4];
  assert.ok(code?.t === 'code' && code.lang === 'js' && code.v === 'let a = 1;');
  assert.ok(b[5]?.t === 'list' && b[5].ordered);
  // a code block still arriving shows what came so far
  assert.deepEqual(parseMarkdown('```\nhalf'), [{ t: 'code', lang: '', v: 'half' }]);
  assert.equal(plainText('### People\n- **Thomas** [1]'), 'People\n- Thomas (1)');
});

test('a chat as text keeps who said what and the sources', () => {
  const base = { files: [], status: 'done' as const, engine: 'none', rating: 0, ratingNote: '', created: '2026-12-11T00:00:00Z' };
  const t = chatAsText('Grandad', [
    { ...base, id: 'q', parentId: null, role: 'user', text: 'Thomas?', sources: [] },
    {
      ...base,
      id: 'a',
      parentId: 'q',
      role: 'assistant',
      text: '**Thomas Walsh** [1]',
      sources: [{ n: 1, kind: 'person', title: 'Thomas Walsh', to: '/app/people/x', snippet: '' }],
    },
  ]);
  assert.match(t, /You:\nThomas\?\n\nAsk:\nThomas Walsh \(1\)\n {2}\(1\) Thomas Walsh/);
});

test('the answer stream is read line by line, even when a line is split between pieces', async () => {
  const lines = [JSON.stringify({ type: 'delta', text: 'Here ' }), 'not json', JSON.stringify({ type: 'delta', text: 'is' })].join('\n');
  const enc = new TextEncoder().encode(`${lines}\n`);
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(enc.slice(0, 10));
      c.enqueue(enc.slice(10));
      c.close();
    },
  });
  const got: string[] = [];
  for await (const e of readEvents(body)) if (e.type === 'delta') got.push(e.text);
  assert.deepEqual(got, ['Here ', 'is']);
});
