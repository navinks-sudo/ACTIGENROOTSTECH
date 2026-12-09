// Decides what a file really is from its first bytes, never from its name. Anything not listed is refused.
export interface Detected {
  ext: string;
  mime: string;
  kind: 'paper' | 'photo' | 'tape' | 'film' | 'text';
  /** Safe to show inside the page (pictures and media only). Everything else is download-only. */
  inline: boolean;
}
const ascii = (b: Buffer, from: number, to: number): string => b.subarray(from, to).toString('latin1');
const starts = (b: Buffer, ...bytes: number[]): boolean => bytes.every((v, i) => b[i] === v);

const SCRIPTY = /<\s*(script|html|!doctype|svg|iframe|\?xml|\?php)|^#!|javascript:/i;

export function detect(head: Buffer, isTextWhole: (b: Buffer) => boolean = () => true): Detected | null {
  if (head.length < 4) return null;
  if (starts(head, 0xff, 0xd8, 0xff)) return { ext: 'jpg', mime: 'image/jpeg', kind: 'photo', inline: true };
  if (starts(head, 0x89, 0x50, 0x4e, 0x47)) return { ext: 'png', mime: 'image/png', kind: 'photo', inline: true };
  if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp', kind: 'photo', inline: true };
  if (ascii(head, 0, 3) === 'GIF') return { ext: 'gif', mime: 'image/gif', kind: 'photo', inline: true };
  if (starts(head, 0x49, 0x49, 0x2a, 0x00) || starts(head, 0x4d, 0x4d, 0x00, 0x2a)) return { ext: 'tif', mime: 'image/tiff', kind: 'photo', inline: false };
  if (ascii(head, 0, 5) === '%PDF-') return { ext: 'pdf', mime: 'application/pdf', kind: 'paper', inline: false };
  if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 12) === 'WAVE') return { ext: 'wav', mime: 'audio/wav', kind: 'tape', inline: true };
  if (ascii(head, 0, 3) === 'ID3' || (head[0] === 0xff && ((head[1] ?? 0) & 0xe0) === 0xe0)) return { ext: 'mp3', mime: 'audio/mpeg', kind: 'tape', inline: true };
  if (ascii(head, 0, 4) === 'OggS') return { ext: 'ogg', mime: 'audio/ogg', kind: 'tape', inline: true };
  if (ascii(head, 0, 4) === 'fLaC') return { ext: 'flac', mime: 'audio/flac', kind: 'tape', inline: true };
  if (ascii(head, 4, 8) === 'ftyp') {
    const brand = ascii(head, 8, 12);
    if (brand === 'M4A ') return { ext: 'm4a', mime: 'audio/mp4', kind: 'tape', inline: true };
    return { ext: 'mp4', mime: 'video/mp4', kind: 'film', inline: true };
  }
  if (starts(head, 0x1a, 0x45, 0xdf, 0xa3)) return { ext: 'webm', mime: 'video/webm', kind: 'film', inline: true };
  // Plain text: UTF-8, no NUL, nothing that looks like a web page or a script. Family-tree files are recognised by their first line.
  if (head.includes(0) || !isTextWhole(head)) return null;
  const text = head.toString('utf8');
  if (SCRIPTY.test(text.slice(0, 4096).trimStart())) return null;
  if (/^\s*0\s+HEAD\b/.test(text)) return { ext: 'ged', mime: 'text/plain; charset=utf-8', kind: 'text', inline: false };
  return { ext: 'txt', mime: 'text/plain; charset=utf-8', kind: 'text', inline: false };
}
export function isUtf8(b: Buffer): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(b);
    return true;
  } catch {
    return false;
  }
}

const BAD_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\u061c\ufeff<>:"/\\|?*]/g;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
/** A file name that is safe to store and show: no paths, no hidden direction marks, and the extension is the one we detected. */
export function safeName(supplied: string, ext: string): string {
  const base = (supplied.split(/[\\/]/).pop() ?? '').normalize('NFC');
  const dot = base.lastIndexOf('.');
  let stem = (dot > 0 ? base.slice(0, dot) : base).replace(BAD_CHARS, '_').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
  if (!stem || RESERVED.test(stem)) stem = `file-${stem || 'upload'}`;
  stem = Array.from(stem).slice(0, 100).join('');
  return `${stem}.${ext}`;
}
/** Removes the Exif block (where the GPS position lives) from a JPEG. Other formats are returned unchanged. */
export function stripJpegExif(buf: Buffer): Buffer {
  if (!(buf[0] === 0xff && buf[1] === 0xd8)) return buf;
  const parts: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) break;
    const marker = buf[i + 1] ?? 0;
    if (marker === 0xda) break; // start of picture data
    const len = buf.readUInt16BE(i + 2);
    const isExif = marker === 0xe1 && ascii(buf, i + 4, i + 8) === 'Exif';
    if (!isExif) parts.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  parts.push(buf.subarray(i));
  return Buffer.concat(parts);
}
