// The parts of the Ask chat that need no React: which branch of a conversation shows, how chats group by day, Markdown read into blocks,
// and the answer stream read line by line. Plain functions, so web/test/ask.test.ts can check them.
import { AskEvent, type ChatOut, type MessageOut } from '../../../../shared/contract/chat.ts';
import { daysBetween } from '../../time.ts';

type Msg = Pick<MessageOut, 'id' | 'parentId'>;

/** The newest message under `from` (itself when it has none), following the newest child each time: where a branch leads now. */
export function leafOf<M extends Msg>(all: readonly M[], from: M): M {
  let at = from;
  for (;;) {
    const kids = all.filter((m) => m.parentId === at.id);
    const last = kids.at(-1);
    if (!last) return at;
    at = last;
  }
}
/** The messages from the first to `leafId`, oldest first. With no leaf, the branch of the newest message. */
export function pathTo<M extends Msg>(all: readonly M[], leafId: string | null): M[] {
  const byId = new Map(all.map((m) => [m.id, m]));
  const out: M[] = [];
  for (let at = leafId ? byId.get(leafId) : all.at(-1); at; at = at.parentId ? byId.get(at.parentId) : undefined) out.unshift(at);
  return out;
}
/** The other versions of a message: the same parent (an edited question, or an answer asked again). Oldest first. */
export const siblingsOf = <M extends Msg>(all: readonly M[], m: M): M[] => all.filter((x) => x.parentId === m.parentId);

export type ChatGroup = 'Pinned' | 'Today' | 'Yesterday' | 'Previous 7 days' | 'Older';
/** Chats by when they were last used, pinned ones first. Groups with nothing in them are left out. */
export function groupChats(chats: readonly ChatOut[], now: number): { group: ChatGroup; chats: ChatOut[] }[] {
  const order: ChatGroup[] = ['Pinned', 'Today', 'Yesterday', 'Previous 7 days', 'Older'];
  const of = (c: ChatOut): ChatGroup => {
    if (c.pinned) return 'Pinned';
    const d = daysBetween(Date.parse(c.updated), now);
    return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d <= 7 ? 'Previous 7 days' : 'Older';
  };
  return order
    .map((group) => ({ group, chats: chats.filter((c) => of(c) === group).sort((a, b) => b.updated.localeCompare(a.updated)) }))
    .filter((g) => g.chats.length > 0);
}

// ---- Markdown: the small part answers use. Read into blocks and pieces of a line; React draws them, so no HTML is ever injected. ----
export type Inline =
  { t: 'text'; v: string } | { t: 'bold'; v: string } | { t: 'em'; v: string } | { t: 'code'; v: string } | { t: 'cite'; n: number };
export type Block =
  | { t: 'h'; level: number; v: Inline[] }
  | { t: 'p'; v: Inline[] }
  | { t: 'list'; ordered: boolean; items: Inline[][] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { t: 'quote'; v: Inline[] };

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[\d{1,3}\]|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
export function inline(s: string): Inline[] {
  const out: Inline[] = [];
  for (const part of s.split(INLINE)) {
    if (!part) continue;
    if (/^\*\*[^*]+\*\*$/.test(part)) out.push({ t: 'bold', v: part.slice(2, -2) });
    else if (/^`[^`]+`$/.test(part)) out.push({ t: 'code', v: part.slice(1, -1) });
    else if (/^\[\d{1,3}\]$/.test(part)) out.push({ t: 'cite', n: Number(part.slice(1, -1)) });
    else if (/^(\*[^*\s][^*]*\*|_[^_\s][^_]*_)$/.test(part)) out.push({ t: 'em', v: part.slice(1, -1) });
    else out.push({ t: 'text', v: part });
  }
  return out;
}
const cells = (row: string): string[] =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

/** Reads Markdown into blocks. A code block that is still arriving (no closing fence yet) shows as code so far. */
export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const fence = /^```\s*([\w+-]*)\s*$/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? '')) body.push(lines[i++] ?? '');
      i++;
      out.push({ t: 'code', lang: fence[1] ?? '', v: body.join('\n') });
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      out.push({ t: 'h', level: (h[1] ?? '#').length, v: inline(h[2] ?? '') });
      i++;
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] ?? '')) {
      const head = cells(line).map(inline);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i] ?? '')) rows.push(cells(lines[i++] ?? '').map(inline));
      out.push({ t: 'table', head, rows });
      continue;
    }
    const li = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      const ordered = /\d/.test(li[1] ?? '');
      const items: Inline[][] = [];
      for (
        let m: RegExpExecArray | null = li;
        m && /\d/.test(m[1] ?? '') === ordered;
        m = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i] ?? '')
      ) {
        items.push(inline(m[2] ?? ''));
        i++;
      }
      out.push({ t: 'list', ordered, items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? '')) body.push((lines[i++] ?? '').replace(/^>\s?/, ''));
      out.push({ t: 'quote', v: inline(body.join(' ')) });
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const body: string[] = [];
    while (i < lines.length && (lines[i] ?? '').trim() && !/^(#{1,6}\s|```|\s*([-*+]|\d+[.)])\s|>|\s*\|)/.test(lines[i] ?? ''))
      body.push(lines[i++] ?? '');
    if (!body.length) body.push(lines[i++] ?? '');
    out.push({ t: 'p', v: inline(body.join(' ')) });
  }
  return out;
}
/** The words of an answer without the Markdown marks, for reading aloud and copying as text. */
export const plainText = (md: string): string =>
  md
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*|__|`{1,3}/g, '')
    .replace(/\[(\d{1,3})\]/g, '($1)')
    .trim();

/** A conversation as plain text: who said what, with the sources under each answer. */
export function chatAsText(title: string, path: readonly MessageOut[]): string {
  return [
    title,
    '',
    ...path.flatMap((m) => [m.role === 'user' ? 'You:' : 'Ask:', plainText(m.text), ...m.sources.map((s) => `  (${s.n}) ${s.title}`), '']),
    'From ACTIGEN Ask. Answers are drafts built from your own files: check before you rely on them.',
  ].join('\n');
}

/** Reads the answer stream one line at a time. Lines that are not a known event are skipped. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AskEvent> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    buf += dec.decode(value, { stream: !done });
    const lines = buf.split('\n');
    buf = done ? '' : (lines.pop() ?? '');
    for (const l of lines) {
      if (!l.trim()) continue;
      try {
        const e = AskEvent.safeParse(JSON.parse(l));
        if (e.success) yield e.data;
      } catch {
        // a broken line is skipped; the final "done" line carries the whole answer anyway
      }
    }
    if (done) return;
  }
}

/** What voice chat reads out: the answer without its source numbers like (1). */
export const spoken = (answer: string): string =>
  plainText(answer)
    .replace(/\(\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
