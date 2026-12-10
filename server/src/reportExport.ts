import { docxFromParagraphs, para, pdfFromRows, wrapRows, type Row } from './recordExport.ts';

// A short report (a proof report, a "what is missing" list) as a PDF or a Word file. It reuses the writers of the record export, so no package is needed.
export interface Block {
  kind: 'title' | 'note' | 'heading' | 'text';
  text: string;
}

const ROW: Record<Block['kind'], { size: number; bold: boolean; before: number }> = {
  title: { size: 18, bold: true, before: 0 },
  note: { size: 10, bold: false, before: 4 },
  heading: { size: 13, bold: true, before: 16 },
  text: { size: 11, bold: false, before: 6 },
};
export const reportPdf = (blocks: readonly Block[]): Buffer =>
  pdfFromRows(blocks.flatMap((b): Row[] => wrapRows(b.text, ROW[b.kind].size, ROW[b.kind].bold, ROW[b.kind].before)));

export const reportDocx = (blocks: readonly Block[]): Promise<Buffer> =>
  docxFromParagraphs(blocks.map((b) => para(b.text, b.kind === 'title' ? 'Title' : b.kind === 'heading' ? 'Heading1' : undefined)));

export const REPORT_MIME = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const;
