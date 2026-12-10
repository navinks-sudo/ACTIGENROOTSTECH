const BODY_MAX = 5000;

/**
 * The note for the research diary: the names of the chosen records on one line (the diary does not take line breaks), cut to fit,
 * with a count of the rest.
 */
export function storyNote(names: readonly string[]): string {
  const out: string[] = [];
  let length = 0;
  for (const n of names) {
    // Leave room for the closing "and N more".
    if (length + n.length + 2 > BODY_MAX - 24) break;
    out.push(n);
    length += n.length + 2;
  }
  return out.length < names.length ? `${out.join('; ')}; and ${names.length - out.length} more` : out.join('; ');
}
