// A small PNG reader and writer (8-bit, RGB or RGBA, no interlace), so pictures can be compared without any package.
import { deflateSync, inflateSync, crc32 } from 'node:zlib';

export interface Img {
  w: number;
  h: number;
  /** RGBA, 4 bytes per pixel */
  px: Uint8Array;
}

export function decode(buf: Buffer): Img {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Not a PNG');
  let at = 8;
  let w = 0;
  let h = 0;
  let type = 0;
  const parts: Buffer[] = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at);
    const kind = buf.toString('ascii', at + 4, at + 8);
    const data = buf.subarray(at + 8, at + 8 + len);
    if (kind === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      if (data[8] !== 8 || data[12] !== 0 || (data[9] !== 2 && data[9] !== 6))
        throw new Error('Only 8-bit RGB or RGBA PNGs without interlace');
      type = data[9] ?? 0;
    } else if (kind === 'IDAT') parts.push(data);
    else if (kind === 'IEND') break;
    at += 12 + len;
  }
  const bpp = type === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(parts));
  const stride = w * bpp;
  const out = new Uint8Array(w * h * 4);
  const prev = new Uint8Array(stride);
  const cur = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)] ?? 0;
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i] ?? 0;
      const a = i >= bpp ? (cur[i - bpp] ?? 0) : 0;
      const b = prev[i] ?? 0;
      const c = i >= bpp ? (prev[i - bpp] ?? 0) : 0;
      let v: number;
      if (f === 0) v = x;
      else if (f === 1) v = x + a;
      else if (f === 2) v = x + b;
      else if (f === 3) v = x + ((a + b) >> 1);
      else {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      out[o] = cur[x * bpp] ?? 0;
      out[o + 1] = cur[x * bpp + 1] ?? 0;
      out[o + 2] = cur[x * bpp + 2] ?? 0;
      out[o + 3] = bpp === 4 ? (cur[x * bpp + 3] ?? 255) : 255;
    }
    prev.set(cur);
  }
  return { w, h, px: out };
}

export function encode(img: Img): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(img.w, 0);
  head.writeUInt32BE(img.h, 4);
  head[8] = 8;
  head[9] = 6;
  const raw = Buffer.alloc(img.h * (img.w * 4 + 1));
  for (let y = 0; y < img.h; y++) {
    raw[y * (img.w * 4 + 1)] = 0;
    Buffer.from(img.px.buffer, img.px.byteOffset + y * img.w * 4, img.w * 4).copy(raw, y * (img.w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export interface Diff {
  /** share of pixels that are the same, 0 to 100 */
  match: number;
  /** the same share among the pixels that carry content (an edge in either picture, or a difference): text, lines, pictures. A page that is mostly flat background cannot hide a missing word here. */
  detail: number;
  /** the same share inside each cell of a grid of 12 by 8 */
  cells: { x: number; y: number; w: number; h: number; match: number }[];
  /** canvas | app | difference, side by side */
  sheet: Img;
}

/** Two pixels are the same when their three channels differ by at most 60 added together (a hair of anti-aliasing, nothing visible). */
export const TOLERANCE = 60;
/** A pixel is an edge when it differs from the pixel to its left and the one above it by more than this, added together. */
const EDGE = 40;

export function compare(canvas: Img, app: Img): Diff {
  const w = Math.max(canvas.w, app.w);
  const h = Math.max(canvas.h, app.h);
  const sheet: Img = { w: w * 3 + 20, h, px: new Uint8Array((w * 3 + 20) * h * 4).fill(255) };
  const cols = 12;
  const rows = 8;
  const same = new Array<number>(cols * rows).fill(0);
  const total = new Array<number>(cols * rows).fill(0);
  let ok = 0;
  const get = (i: Img, x: number, y: number): [number, number, number] | null => {
    if (x >= i.w || y >= i.h) return null;
    const o = (y * i.w + x) * 4;
    return [i.px[o] ?? 0, i.px[o + 1] ?? 0, i.px[o + 2] ?? 0];
  };
  let content = 0;
  let contentSame = 0;
  const edge = (i: Img, x: number, y: number): boolean => {
    const c = get(i, x, y);
    if (!c) return false;
    const l = x > 0 ? get(i, x - 1, y) : null;
    const u = y > 0 ? get(i, x, y - 1) : null;
    const dl = l ? Math.abs(c[0] - l[0]) + Math.abs(c[1] - l[1]) + Math.abs(c[2] - l[2]) : 0;
    const du = u ? Math.abs(c[0] - u[0]) + Math.abs(c[1] - u[1]) + Math.abs(c[2] - u[2]) : 0;
    return dl + du > EDGE;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = get(canvas, x, y);
      const b = get(app, x, y);
      const cell = Math.min(rows - 1, Math.floor((y * rows) / h)) * cols + Math.min(cols - 1, Math.floor((x * cols) / w));
      total[cell] = (total[cell] ?? 0) + 1;
      const d = a && b ? Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) : 999;
      if (d <= TOLERANCE) {
        ok++;
        same[cell] = (same[cell] ?? 0) + 1;
      }
      if (d > TOLERANCE || edge(canvas, x, y) || edge(app, x, y)) {
        content++;
        if (d <= TOLERANCE) contentSame++;
      }
      const put = (ox: number, c: [number, number, number]): void => {
        const o = (y * sheet.w + ox + x) * 4;
        sheet.px[o] = c[0];
        sheet.px[o + 1] = c[1];
        sheet.px[o + 2] = c[2];
        sheet.px[o + 3] = 255;
      };
      if (a) put(0, a);
      if (b) put(w + 10, b);
      put(2 * w + 20, d <= TOLERANCE ? [255, 255, 255] : [Math.min(255, 120 + d / 2), 20, 20]);
    }
  }
  const cells = same.map((s, i) => {
    const cx = i % cols;
    const cy = Math.floor(i / cols);
    return {
      x: Math.round((cx * w) / cols),
      y: Math.round((cy * h) / rows),
      w: Math.round(w / cols),
      h: Math.round(h / rows),
      match: (100 * s) / Math.max(1, total[i] ?? 1),
    };
  });
  return { match: (100 * ok) / (w * h), detail: content ? (100 * contentSame) / content : 100, cells, sheet };
}
