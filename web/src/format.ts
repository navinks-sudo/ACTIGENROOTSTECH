// Plain-words dates for the screens. English only. Nothing here reads the clock except through the `now` that is passed in, so it can be tested.

/** "12 Dec 2026". An empty or unreadable value gives an empty string. */
export function dayText(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "10 min ago", "3 h ago", "Yesterday", or the day. */
export function agoText(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const min = Math.floor((now - then) / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  if (min < 48 * 60) return 'Yesterday';
  return dayText(iso);
}
