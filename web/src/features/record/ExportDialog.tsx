import { useState, type ReactNode } from 'react';
import { library, type ExportFormat, type FileOut } from '../../../../shared/contract/library.ts';
import { call } from '../../api.ts';
import { useMe } from '../../session.tsx';
import { msg, useData, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { cx } from '../../ui/cx.ts';
import { mightBeAlive } from './model.ts';
import s from './Record.module.css';

const FORMATS: readonly { id: ExportFormat; picture: boolean; name: string; ext: string; hint: string }[] = [
  { id: 'csv', picture: false, name: 'Spreadsheet', ext: '.csv', hint: 'one line per row' },
  { id: 'docx', picture: false, name: 'Word document', ext: '.docx', hint: 'the words, ready to edit' },
  { id: 'pdf', picture: false, name: 'PDF', ext: '.pdf', hint: 'ready to print' },
  {
    id: 'pdf',
    picture: true,
    name: 'Searchable PDF with the page picture',
    ext: '.pdf',
    hint: 'the picture, with the typed words hidden on top. JPEG pictures only for now',
  },
  { id: 'ged', picture: false, name: 'Family tree file', ext: '.ged', hint: 'for other tree apps' },
];

export interface ExportProps {
  file: FileOut;
  open: boolean;
  onClose: () => void;
  /** True when the role has to ask the Owner first (the server decides; this only words the button). */
  asks: boolean;
}

/** Takes one record out as a spreadsheet, a Word file, a PDF or a tree file. The server builds the file and checks the role, the export gate and the living-people rule. */
export function ExportDialog({ file, open, onClose, asks }: ExportProps): ReactNode {
  return (
    <Dialog open={open} onClose={onClose} title="Export this record">
      <Body file={file} onClose={onClose} asks={asks} />
    </Dialog>
  );
}

const available = (): boolean => typeof navigator !== 'undefined' && 'clipboard' in navigator;

function Body({ file, onClose, asks }: { file: FileOut; onClose: () => void; asks: boolean }): ReactNode {
  const me = useMe();
  const toast = useToast();
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [picture, setPicture] = useState(false);
  const [notes, setNotes] = useState(true);
  const [living, setLiving] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'waiting'>('idle');
  const owner = me.baseRole === 'Admin';
  const alive = mightBeAlive(file);
  const blocked = alive && format !== 'ged' && !(owner && living);
  const q = useData(
    () =>
      call(
        library.exportPreview,
        { format, notes: notes ? '1' : '0', living: owner && living ? '1' : '0', picture: picture ? '1' : '0' },
        { id: file.id },
      ),
    `${file.id}-${format}-${String(notes)}-${String(living)}-${String(picture)}`,
  );
  const preview = q.data;
  const query = `format=${format}&notes=${notes ? '1' : '0'}&living=${owner && living ? '1' : '0'}&picture=${picture ? '1' : '0'}`;

  const download = async (): Promise<void> => {
    setState('busy');
    try {
      const res = await fetch(`/api/files/${file.id}/export?${query}`, { credentials: 'same-origin' });
      if (res.status === 202) return setState('waiting');
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => null);
        throw new Error(
          typeof body === 'object' && body && 'error' in body && typeof body.error === 'string'
            ? body.error
            : 'Something went wrong. Try again.',
        );
      }
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = href;
      a.download = preview?.filename ?? `record.${format}`;
      document.body.append(a);
      a.click();
      a.remove();
      // Some browsers start the save a moment after the click, so the address is kept for a while.
      setTimeout(() => URL.revokeObjectURL(href), 30_000);
      toast('Downloaded. The original file is unchanged.');
      setState('idle');
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      setState('idle');
    }
  };
  const copy = async (): Promise<void> => {
    if (!preview) return;
    try {
      await navigator.clipboard.writeText(preview.text);
      toast('Copied.');
    } catch {
      toast('This browser would not copy. Select the preview and copy it yourself.');
    }
  };

  return (
    <div className={s.stack}>
      <fieldset className={s.formats}>
        <legend>Format</legend>
        {FORMATS.map((f) => (
          <label key={`${f.id}-${String(f.picture)}`} className={cx(s.format, f.id === format && f.picture === picture && s.on)}>
            <input
              type="radio"
              name="rec-format"
              checked={f.id === format && f.picture === picture}
              onChange={() => {
                setFormat(f.id);
                setPicture(f.picture);
              }}
            />
            <span>
              <strong>
                {f.name} <span className={s.small}>{f.ext}</span>
              </strong>
              <span className={s.small}>{f.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className={s.check}>
        <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} />
        <span>Include source notes</span>
      </label>
      {alive ? (
        <div className={s.hint} role="note">
          This file might show someone who is alive.{' '}
          {format === 'ged'
            ? 'In the tree file, people who might be alive are always left out.'
            : owner
              ? ''
              : 'Only the Owner can export it.'}
          {owner && format !== 'ged' ? (
            <label className={s.check}>
              <input type="checkbox" checked={living} onChange={(e) => setLiving(e.target.checked)} />
              <span>I know who is in it. Include it anyway.</span>
            </label>
          ) : null}
        </div>
      ) : null}
      <section aria-label="Preview">
        <p className={s.label}>Preview</p>
        {q.status === 'error' ? (
          <p className={s.hint} role="alert">
            {q.error?.message ?? msg(null)}
          </p>
        ) : preview ? (
          <>
            <pre className={s.preview}>{preview.text}</pre>
            {preview.truncated ? <p className={s.small}>Only the start is shown here. The file holds everything.</p> : null}
            {preview.people !== null ? (
              <p className={s.small}>
                {preview.people} {preview.people === 1 ? 'person' : 'people'} included
                {preview.leftOut ? `; ${preview.leftOut} who might be alive left out` : ''}.
              </p>
            ) : null}
          </>
        ) : (
          <p className={s.small}>Loading the preview</p>
        )}
      </section>
      {state === 'waiting' ? (
        <p className={s.hint} role="status">
          Your request was sent to the Owner. When they approve it, choose Download again.
        </p>
      ) : null}
      <div className={s.footBtns}>
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        {available() ? (
          <Button variant="ghost" icon="link" disabled={!preview} onClick={() => void copy()}>
            Copy
          </Button>
        ) : null}
        <Button
          icon="download"
          state={state === 'busy' ? 'loading' : 'idle'}
          disabled={blocked || q.status === 'error' || !preview}
          onClick={() => void download()}
        >
          {asks ? 'Ask to download' : 'Download'}
        </Button>
      </div>
    </div>
  );
}
