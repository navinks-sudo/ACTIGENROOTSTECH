export type Piece = { text: string } | { link: string };
/** Splits a message into plain text and links. Only links to this app become links (as paths); anything else stays text. */
export function linkify(text: string, origin: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/g)) {
    const at = m.index;
    if (at > last) out.push({ text: text.slice(last, at) });
    // Ours (this origin, or this computer by another name such as localhost): a link that stays on the page's own address.
    const u = URL.parse(m[0]);
    const ours = u && (u.origin === origin || ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname));
    out.push(u && ours ? { link: u.pathname + u.search } : { text: m[0] });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
