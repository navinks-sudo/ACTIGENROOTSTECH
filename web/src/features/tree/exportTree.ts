// The tree as a picture: an SVG drawn from the same layout the screen uses, turned into a PNG in the browser, or sent as a JPEG to the
// server's PDF writer. Each card shows the same portrait the screen shows (or initials when there is none); a hidden living person never gets one.
import type { PersonOut } from '../../../../shared/contract/people.ts';
import { tree, type TreeCard } from '../../../../shared/contract/tree.ts';
import { ApiError, contentUrl, csrfHeaders } from '../../api.ts';
import { toPixels } from '../photos/geometry.ts';
import { CARD, FAN, segmentCentre, segmentPath, type Layout, type Segment } from './layout.ts';

const esc = (t: string): string => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const years = (p: PersonOut): string => (p.masked ? 'Living' : [p.born, p.died].filter(Boolean).join(' – '));
export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();
const clip = (t: string, n: number): string => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
/** A small shape for the recorded sex: square, circle or diamond, the way family charts have long drawn it. */
export function sexShape(sex: PersonOut['sex'], cx: number, cy: number, r: number): string {
  if (sex === 'male') return `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" rx="1.5"/>`;
  if (sex === 'female') return `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  return `<path d="M${cx} ${cy - r - 1}L${cx + r + 1} ${cy}L${cx} ${cy + r + 1}L${cx - r - 1} ${cy}Z"/>`;
}

const GEN = ['#bcd9d3', '#cbe2dd', '#d8e9e5', '#e3efec', '#ebf3f1', '#ebf3f1', '#ebf3f1', '#ebf3f1'];
const BRANCH = ['#c4e0da', '#cfdcf0', '#f3e2bd', '#efd4d0'];

/** The drawing as SVG text, with a title line on top. */
export function treeSvg(o: {
  title: string;
  people: ReadonlyMap<string, PersonOut>;
  places: ReadonlyMap<string, string>;
  layout: Layout | null;
  fan: { segments: readonly Segment[]; colour: 'generation' | 'branch' } | null;
  /** Portrait pictures (data: addresses) by person id, from loadPortraits. */
  portraits?: ReadonlyMap<string, string>;
}): { svg: string; width: number; height: number } {
  const top = 56;
  const parts: string[] = [];
  let clipN = 0;
  let w = 400;
  let h = 200;
  if (o.layout) {
    const l = o.layout;
    w = Math.max(400, l.width + 24);
    h = l.height + 24 + top;
    parts.push(`<g transform="translate(0 ${top})" fill="none" stroke="#b9ae97" stroke-width="2">`);
    for (const line of l.lines)
      parts.push(
        `<path d="${line.d}"${line.kind === 'partner' ? ' stroke="#138379"' : ''}${line.suggested ? ' stroke="#8a5a0b" stroke-dasharray="6 5"' : ''}/>`,
      );
    parts.push('</g>');
    for (const b of l.boxes) {
      const p = o.people.get(b.id);
      if (!p) continue;
      const x = b.x;
      const y = b.y + top;
      const place = o.places.get(b.id) ?? '';
      const photo = p.masked ? undefined : o.portraits?.get(b.id);
      const cy = y + CARD.h / 2;
      parts.push(
        `<g><rect x="${x}" y="${y}" width="${CARD.w}" height="${CARD.h}" rx="12" fill="${b.gen === 0 ? '#e1f0ec' : '#fffdf8'}" stroke="#d2c8b4"${b.repeat ? ' stroke-dasharray="5 4"' : ''}/>`,
        `<circle cx="${x + 32}" cy="${cy}" r="22" fill="#e1f0ec"/>`,
        photo
          ? `<clipPath id="pc${clipN}"><circle cx="${x + 32}" cy="${cy}" r="22"/></clipPath><image href="${esc(photo)}" x="${x + 10}" y="${cy - 22}" width="44" height="44" clip-path="url(#pc${clipN++})"/>`
          : `<text x="${x + 32}" y="${cy + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#0b554f">${esc(p.masked ? '?' : initials(p.name))}</text>`,
        `<g fill="#fffdf8" stroke="#3b4440" stroke-width="1.5">${sexShape(p.sex, x + 50, y + CARD.h / 2 + 16, 5)}</g>`,
        `<text x="${x + 64}" y="${y + 30}" font-size="14" font-weight="650" fill="#1d2321">${esc(clip(p.name, 22))}</text>`,
        `<text x="${x + 64}" y="${y + 49}" font-size="12" fill="#5c655f">${esc(years(p))}</text>`,
        place ? `<text x="${x + 64}" y="${y + 66}" font-size="12" fill="#5c655f">${esc(clip(place, 24))}</text>` : '',
        '</g>',
      );
    }
  } else if (o.fan) {
    const R = FAN.inner + Math.max(1, ...o.fan.segments.map((x) => x.gen)) * FAN.ring;
    const cx = R + 20;
    const cy = R + 20 + top;
    w = 2 * R + 40;
    h = R + 60 + top;
    for (const seg of o.fan.segments) {
      const p = seg.id ? o.people.get(seg.id) : undefined;
      if (!p) continue;
      const fill = o.fan.colour === 'branch' ? (seg.gen === 0 ? '#e3e5e4' : (BRANCH[seg.branch] ?? BRANCH[0])) : (GEN[seg.gen] ?? GEN[7]);
      const c = segmentCentre(seg, cx, cy);
      parts.push(
        `<path d="${segmentPath(seg, cx, cy)}" fill="${fill}" stroke="#fffdf8" stroke-width="2"/>`,
        `<text x="${c.x}" y="${c.y}" text-anchor="middle" font-size="${seg.gen > 3 ? 10 : 12}" fill="#1d2321" transform="${labelTurn(seg, c)}">${esc(clip(p.masked ? 'Living' : p.name, seg.gen > 2 ? 16 : 22))}</text>`,
      );
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Inter, Arial, sans-serif"><rect width="${w}" height="${h}" fill="#ffffff"/><text x="24" y="34" font-size="18" font-weight="700" fill="#1d2321">${esc(o.title)}</text>${parts.join('')}</svg>`;
  return { svg, width: w, height: h };
}

/** Small round-ready portraits for the people drawn in a tree picture: the box of the photo chosen for them, cut out at 96 pixels, the
 * same box the card on screen shows. Hidden living people and people with no chosen picture are left out, so their card keeps initials.
 * A photo that will not load is skipped too. */
export async function loadPortraits(
  ids: Iterable<string>,
  people: ReadonlyMap<string, PersonOut>,
  cards: ReadonlyMap<string, TreeCard>,
): Promise<Map<string, string>> {
  const want = new Map<string, NonNullable<TreeCard['picture']>>();
  for (const id of ids) {
    const pic = cards.get(id)?.picture;
    if (pic && people.get(id)?.masked === false) want.set(id, pic);
  }
  const images = new Map<string, Promise<HTMLImageElement | null>>(); // one download per photo, however many faces it holds
  const image = (fileId: string): Promise<HTMLImageElement | null> => {
    const known = images.get(fileId);
    if (known) return known;
    const img = new Image();
    img.src = contentUrl(fileId);
    const p = img.decode().then(
      () => img,
      () => null,
    );
    images.set(fileId, p);
    return p;
  };
  const out = new Map<string, string>();
  const queue = [...want];
  // A few at a time, so a tree of hundreds does not open hundreds of downloads at once.
  const worker = async (): Promise<void> => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [id, pic] = next;
      const img = await image(pic.fileId);
      if (!img) continue;
      const px = toPixels(pic, img.naturalWidth, img.naturalHeight);
      const cv = document.createElement('canvas');
      cv.width = 96;
      cv.height = 96;
      const cx = cv.getContext('2d');
      if (!cx) continue;
      cx.drawImage(img, px.sx, px.sy, px.sw, px.sh, 0, 0, 96, 96);
      out.set(id, cv.toDataURL('image/jpeg', 0.85));
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

/** Turns a fan label so it reads along the ring near the middle and outwards further out, never upside down. */
export function labelTurn(seg: Segment, c: { x: number; y: number }): string {
  if (seg.gen <= 2) {
    const deg = (((seg.a0 + seg.a1) / 2) * 180) / Math.PI + 90;
    return `rotate(${Math.round(deg <= 360 && deg > 270 ? deg - 360 : deg)} ${c.x} ${c.y})`;
  }
  let deg = (((seg.a0 + seg.a1) / 2) * 180) / Math.PI;
  if (deg < 270) deg -= 180;
  return `rotate(${Math.round(deg)} ${c.x} ${c.y})`;
}

/** Draws the SVG onto a canvas at the given scale. Very large trees are drawn smaller so the browser can make the picture. */
async function draw(svg: { svg: string; width: number; height: number }, scale: number): Promise<HTMLCanvasElement> {
  const k = Math.min(scale, 8000 / Math.max(svg.width, svg.height));
  const url = URL.createObjectURL(new Blob([svg.svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = Math.round(svg.width * k);
    cv.height = Math.round(svg.height * k);
    const cx = cv.getContext('2d');
    if (!cx) throw new Error('This browser cannot make pictures.');
    cx.fillStyle = '#fff';
    cx.fillRect(0, 0, cv.width, cv.height);
    cx.drawImage(img, 0, 0, cv.width, cv.height);
    return cv;
  } finally {
    URL.revokeObjectURL(url);
  }
}
const blobOf = (cv: HTMLCanvasElement, type: string, q?: number): Promise<Blob> =>
  new Promise((ok, fail) => cv.toBlob((b) => (b ? ok(b) : fail(new Error('The picture could not be made.'))), type, q));
function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileName = (title: string): string => title.replace(/[^\w -]+/g, '').trim() || 'Family tree';

export async function savePng(svg: { svg: string; width: number; height: number }, title: string): Promise<void> {
  save(await blobOf(await draw(svg, 2), 'image/png'), `${fileName(title)}.png`);
}
/** The picture is made here and the app's own PDF writer on the server puts it on a page. */
export async function savePdf(svg: { svg: string; width: number; height: number }, title: string): Promise<void> {
  const jpeg = await blobOf(await draw(svg, 1.5), 'image/jpeg', 0.9);
  const res = await fetch(`${tree.pdf.path}?${new URLSearchParams({ title: title.slice(0, 120) }).toString()}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { ...csrfHeaders(), 'content-type': 'image/jpeg' },
    body: jpeg,
  }).catch(() => {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.', 'offline', null);
  });
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    const said = typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string' ? body.error : null;
    throw new ApiError(res.status, said ?? 'The PDF could not be made.', 'pdf', null);
  }
  save(await res.blob(), `${fileName(title)}.pdf`);
}
/** Prints the same picture: it is put in a hidden frame of its own so only the tree is printed. */
export async function printTree(svg: { svg: string; width: number; height: number }, title: string): Promise<void> {
  const url = (await draw(svg, 2)).toDataURL('image/png');
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.title = title;
  frame.style.position = 'fixed';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.append(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    throw new Error('This browser would not print.');
  }
  const img = doc.createElement('img');
  img.alt = title;
  img.src = url;
  img.style.width = '100%';
  doc.title = title;
  doc.body.style.margin = '0';
  doc.body.append(img);
  await img.decode();
  win.addEventListener('afterprint', () => frame.remove());
  win.focus();
  win.print();
  setTimeout(() => frame.remove(), 60_000);
}
