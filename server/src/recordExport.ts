import { Writable } from 'node:stream';
import { splitLines, longDate } from '../../shared/recordText.ts';
import { ZipWriter } from './zip.ts';

// Takes one record out as a spreadsheet, a Word file or a PDF. Nothing here reads the database or the disk: it only turns words into bytes,
// so it can be tested on its own. No packages: a Word file is a zip of small XML parts (the zip writer the full export uses),
// and the PDF is written by hand.

export interface RecordDoc {
  name: string;
  kind: string;
  added: string;
  space: string;
  pages: { page: number; text: string; state: 'draft' | 'checked' }[];
  /** The source note, when the person asked for it. */
  source: string | null;
}

const stateWord = (s: 'draft' | 'checked'): string => (s === 'checked' ? 'checked by a second person' : 'draft');
/** What the file holds, as plain text: used for the preview, for Copy, and as the plan for Word and PDF. */
export function plainText(d: RecordDoc): string {
  const out = [d.name, `${d.kind} added ${longDate(d.added)} to ${d.space}`, ''];
  if (d.pages.length === 0) out.push('There are no typed words for this record yet.', '');
  for (const p of d.pages) {
    out.push(`Page ${p.page} (${stateWord(p.state)})`);
    for (const l of splitLines(p.text)) out.push(`${l.n}. ${l.text}`);
    out.push('');
  }
  if (d.source) out.push(`Source: ${d.source}`);
  return `${out.join('\n').trimEnd()}\n`;
}

// ---- spreadsheet ----
/** A cell that starts with = + - or @ would run as a formula when the file is opened in a spreadsheet, so it gets a quote in front. */
export const cell = (v: string | number): string => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const BOM = String.fromCharCode(0xfeff);
export function csv(d: RecordDoc): string {
  const rows: (string | number)[][] = [['Page', 'Line', 'Text', 'State']];
  for (const p of d.pages) for (const l of splitLines(p.text)) rows.push([p.page, l.n, l.text, stateWord(p.state)]);
  if (d.source) rows.push(['Source', '', d.source, '']);
  // The byte order mark makes Excel read the file as UTF-8, so names with accents stay whole.
  return `${BOM}${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}

// ---- Word ----
const xml = (s: string): string =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
export const para = (text: string, style?: string): string =>
  `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
const STYLES = `${HEAD}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style></w:styles>`;
const TYPES = `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;
const RELS = `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
const DOC_RELS = `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

export async function docx(d: RecordDoc): Promise<Buffer> {
  const body = [para(d.name, 'Title'), para(`${d.kind} added ${longDate(d.added)} to ${d.space}`)];
  if (d.pages.length === 0) body.push(para('There are no typed words for this record yet.'));
  for (const p of d.pages) {
    body.push(para(`Page ${p.page} (${stateWord(p.state)})`, 'Heading1'));
    for (const l of splitLines(p.text)) body.push(para(l.text));
  }
  if (d.source) body.push(para(`Source: ${d.source}`));
  return docxFromParagraphs(body);
}
/** Packs paragraphs (made with `para`) into a Word file. */
export async function docxFromParagraphs(body: readonly string[]): Promise<Buffer> {
  const document = `${HEAD}<w:document ${W}><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const chunks: Buffer[] = [];
  const sink = new Writable({
    write(chunk: Buffer, _enc, done) {
      chunks.push(chunk);
      done();
    },
  });
  const zip = new ZipWriter(sink);
  // A fixed time keeps the same words giving the same bytes.
  const when = new Date(2026, 0, 1);
  await zip.addBuffer('[Content_Types].xml', Buffer.from(TYPES), when);
  await zip.addBuffer('_rels/.rels', Buffer.from(RELS), when);
  await zip.addBuffer('word/document.xml', Buffer.from(document), when);
  await zip.addBuffer('word/_rels/document.xml.rels', Buffer.from(DOC_RELS), when);
  await zip.addBuffer('word/styles.xml', Buffer.from(STYLES), when);
  await zip.close();
  return Buffer.concat(chunks);
}

// ---- PDF ----
// Helvetica letter widths per 1000 units for the printable ASCII range (space to tilde), from the standard font's published metrics.
export const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278,
  278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722,
  667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556,
  556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
// The typographic marks a person is likely to type, in the PDF's basic Western encoding.
const SPECIAL: Record<string, [number, number]> = {
  '‘': [0x91, 222],
  '’': [0x92, 222],
  '“': [0x93, 333],
  '”': [0x94, 333],
  '–': [0x96, 556],
  '—': [0x97, 1000],
  '…': [0x85, 1000],
  '•': [0x95, 350],
  '€': [0x80, 556],
};
/** The byte and the width of one character. shortcut: the PDF uses a basic built-in font, so letters outside Western European languages print as "?"; embed a font when other scripts matter. */
export function glyph(ch: string): [number, number] {
  const c = ch.codePointAt(0) ?? 63;
  if (c >= 32 && c < 127) return [c, WIDTHS[c - 32] ?? 556];
  const s = SPECIAL[ch];
  if (s) return s;
  if (c >= 0xa0 && c <= 0xff) return [c, 556];
  return [63, 556];
}
const widthOf = (s: string, size: number, bold: boolean): number =>
  (Array.from(s).reduce((n, ch) => n + glyph(ch)[1], 0) * size * (bold ? 1.07 : 1)) / 1000;
function wrap(text: string, size: number, bold: boolean, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let w = word;
    // A word longer than the line is cut where it no longer fits.
    while (widthOf(w, size, bold) > max) {
      let cut = w.length;
      while (cut > 1 && widthOf(w.slice(0, cut), size, bold) > max) cut--;
      if (line) out.push(line);
      line = '';
      out.push(w.slice(0, cut));
      w = w.slice(cut);
    }
    const next = line ? `${line} ${w}` : w;
    if (widthOf(next, size, bold) <= max) line = next;
    else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out.length ? out : [''];
}
const pdfString = (s: string): Buffer => {
  const bytes: number[] = [0x28];
  for (const ch of s) {
    const [b] = glyph(ch);
    if (b === 0x28 || b === 0x29 || b === 0x5c) bytes.push(0x5c);
    bytes.push(b);
  }
  bytes.push(0x29);
  return Buffer.from(bytes);
};

export interface Row {
  text: string;
  size: number;
  bold: boolean;
  before: number;
}
const PAGE_W = 595;
const PAGE_H = 842;
const M = 56;
/** One paragraph as lines that fit the page width. `before` is the space above the first line. */
export const wrapRows = (text: string, size: number, bold: boolean, before: number): Row[] =>
  wrap(text, size, bold, PAGE_W - 2 * M).map((t, i) => ({ text: t, size, bold, before: i === 0 ? before : 0 }));
/** Adds one paragraph to `rows` as wrapped lines (the typed-pages export uses this). */
export function addRows(rows: Row[], text: string, size: number, bold: boolean, before: number): void {
  rows.push(...wrapRows(text, size, bold, before));
}
export function pdf(d: RecordDoc): Buffer {
  const rows: Row[] = [];
  const add = (text: string, size: number, bold: boolean, before: number): void => void rows.push(...wrapRows(text, size, bold, before));
  add(d.name, 18, true, 0);
  add(`${d.kind} added ${longDate(d.added)} to ${d.space}`, 10, false, 4);
  if (d.pages.length === 0) add('There are no typed words for this record yet.', 11, false, 14);
  for (const p of d.pages) {
    add(`Page ${p.page} (${stateWord(p.state)})`, 13, true, 16);
    for (const l of splitLines(p.text)) add(`${l.n}. ${l.text}`, 11, false, 6);
  }
  if (d.source) add(`Source: ${d.source}`, 10, false, 18);
  return pdfFromRows(rows);
}
/** Lays rows of text onto A4 pages and writes the PDF. */
export function pdfFromRows(rows: readonly Row[]): Buffer {
  // Lay the rows onto pages: the first baseline is one line below the top margin.
  const pages: { y: number; row: Row }[][] = [[]];
  let y = PAGE_H - M;
  for (const row of rows) {
    const lead = row.size * 1.3;
    if (y - row.before - lead < M && (pages.at(-1)?.length ?? 0) > 0) {
      pages.push([]);
      y = PAGE_H - M;
    }
    const top = (pages.at(-1)?.length ?? 0) === 0 ? 0 : row.before;
    y -= top + lead;
    pages.at(-1)?.push({ y: y + row.size * 0.3, row });
  }

  // Objects: 1 catalog, 2 pages, 3 regular font, 4 bold font, then a page and its content for each page.
  const objects: Buffer[] = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_p, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`),
    Buffer.from(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica ${WIN} >>`),
    Buffer.from(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold ${WIN} >>`),
  ];
  pages.forEach((rowsOnPage, i) => {
    const content: Buffer[] = [];
    for (const { y: base, row } of rowsOnPage)
      content.push(
        Buffer.from(`BT /${row.bold ? 'F2' : 'F1'} ${row.size} Tf ${M} ${base.toFixed(2)} Td `),
        pdfString(row.text),
        Buffer.from(' Tj ET\n'),
      );
    objects.push(
      Buffer.from(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      ),
      stream('', Buffer.concat(content)),
    );
  });
  return writePdf(objects);
}
const WIN = '/Encoding /WinAnsiEncoding';
const stream = (dict: string, data: Buffer): Buffer =>
  Buffer.concat([Buffer.from(`<< ${dict}/Length ${data.length} >>\nstream\n`), data, Buffer.from('\nendstream')]);
/** Writes the objects (the first is object 1, the catalog) with a cross-reference table that points at where each one starts. */
function writePdf(objects: readonly Buffer[]): Buffer {
  const head = Buffer.from('%PDF-1.4\n%âãÏÓ\n', 'latin1');
  const parts: Buffer[] = [head];
  const offsets: number[] = [];
  let at = head.length;
  objects.forEach((body, i) => {
    offsets.push(at);
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), body, Buffer.from('\nendobj\n')]);
    parts.push(b);
    at += b.length;
  });
  const count = objects.length + 1;
  const xref = [`xref\n0 ${count}\n`, '0000000000 65535 f \n', ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)];
  xref.push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`);
  parts.push(Buffer.from(xref.join('')));
  return Buffer.concat(parts);
}

// ---- PDF with the page picture ----
export interface Jpeg {
  bytes: Buffer;
  width: number;
  height: number;
  /** 1 grey, 3 colour, 4 print colours (CMYK). */
  parts: 1 | 3 | 4;
}
/** Reads the size of a JPEG from its frame header (the SOF marker). Null when the bytes are not a JPEG a PDF can show as it is. */
export function readJpeg(bytes: Buffer): Jpeg | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const m = bytes[at + 1] ?? 0;
    if (m === 0xff) {
      at++; // a fill byte
      continue;
    }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
      at += 2; // markers with no length
      continue;
    }
    if (m === 0xda || m === 0xd9) return null; // the picture data started before any frame header
    // Baseline, extended and progressive frames are the ones a PDF reader draws (DCTDecode). Lossless and arithmetic ones are not.
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (m > 0xc2 || at + 10 > bytes.length) return null;
      const height = bytes.readUInt16BE(at + 5);
      const width = bytes.readUInt16BE(at + 7);
      const parts = bytes[at + 9];
      return width > 0 && height > 0 && (parts === 1 || parts === 3 || parts === 4) ? { bytes, width, height, parts } : null;
    }
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}
const SPACE = { 1: '/DeviceGray', 3: '/DeviceRGB', 4: '/DeviceCMYK' } as const;
/**
 * One PDF page for each typed page: the picture drawn over the whole page, and the typed words on top of it as invisible text
 * (render mode 3), so the PDF can be searched and the words copied. A picture used by several pages is stored once.
 */
export function picturePdf(pages: readonly { picture: Jpeg; lines: readonly string[] }[]): Buffer {
  const pics = [...new Set(pages.map((p) => p.picture))];
  const first = 4 + pics.length; // 1 catalog, 2 pages, 3 font, then the pictures, then a page and its content for each page
  const objects: Buffer[] = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_p, i) => `${first + i * 2} 0 R`).join(' ')}] >>`),
    Buffer.from(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica ${WIN} >>`),
    ...pics.map((j) =>
      stream(
        `/Type /XObject /Subtype /Image /Width ${j.width} /Height ${j.height} /ColorSpace ${SPACE[j.parts]} /BitsPerComponent 8 /Filter /DCTDecode `,
        j.bytes,
      ),
    ),
  ];
  pages.forEach((p, i) => {
    // The longer side of the page is as long as A4's; the picture fills the page exactly.
    const scale = PAGE_H / Math.max(p.picture.width, p.picture.height);
    const w = Math.round(p.picture.width * scale * 100) / 100;
    const h = Math.round(p.picture.height * scale * 100) / 100;
    const content: Buffer[] = [Buffer.from(`q ${w} 0 0 ${h} 0 0 cm /Im${pics.indexOf(p.picture) + 1} Do Q\n`)];
    // The lines are spread down the page in order, each squeezed to fit its width, so a search lands on roughly the right part.
    const lead = h / (p.lines.length + 1);
    const size = Math.max(1, Math.min(12, lead * 0.8));
    p.lines.forEach((line, n) => {
      const width = widthOf(line, size, false);
      const squeeze = width > w - 8 ? Math.max(1, ((w - 8) * 100) / width) : 100;
      content.push(
        Buffer.from(`BT 3 Tr /F1 ${size.toFixed(2)} Tf ${squeeze.toFixed(2)} Tz 4 ${(h - lead * (n + 1)).toFixed(2)} Td `),
        pdfString(line),
        Buffer.from(' Tj ET\n'),
      );
    });
    objects.push(
      Buffer.from(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /Font << /F1 3 0 R >> /XObject << ${pics.map((_j, k) => `/Im${k + 1} ${4 + k} 0 R`).join(' ')} >> >> /Contents ${first + i * 2 + 1} 0 R >>`,
      ),
      stream('', Buffer.concat(content)),
    );
  });
  return writePdf(objects);
}

/** The tree file with a note added to its header, when the person asked for the source note. */
export function gedWithNote(ged: string, source: string | null): string {
  if (!source) return ged;
  const lines = ged.split('\n');
  const next = lines.findIndex((l, i) => i > 0 && l.startsWith('0 '));
  lines.splice(next < 0 ? lines.length : next, 0, `1 NOTE ${source.replace(/[\r\n@]+/g, ' ')}`);
  return lines.join('\n');
}

export const MIME = {
  csv: 'text/csv; charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
  ged: 'text/plain; charset=utf-8',
} as const;
