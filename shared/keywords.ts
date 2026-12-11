// The words of a question worth looking for. Shared: the Ask page shows them, the server searches by them.
const SMALL = new Set(
  'a an and are as at be by did do does for from how i in is it me my of on or the to was were what when where which who why with about know show tell find'.split(
    ' ',
  ),
);
/** The words of a question that are worth looking for: not the small words, longest first, at most `max` (three unless asked). This matches letters, not meaning. */
export function keywords(question: string, max = 3): string[] {
  const words = question
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .map((w) => w.replace(/^'+|'+$/g, '').replace(/'s$/, ''))
    .filter((w) => w.length >= 2 && !SMALL.has(w));
  return [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, max);
}
