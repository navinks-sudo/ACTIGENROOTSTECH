import { useEffect, useRef, useState, type SubmitEvent, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { contentUrl } from '../../api.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { fitWithin, flipAcross, lighten } from './imageOps.ts';
import { commandFor, type Command } from './leftovers.ts';
import s from './Record.module.css';

const MAX = 1200;
const SUGGESTED = [
  'Remove the spots',
  'Brighter and less yellow',
  'Flip the mirror image',
  'When was this taken?',
  'This is Uncle Frank',
  'Profile cut-out',
  'Go back to the original',
];
const NOTHING = 'Nothing was changed. Your original is never touched.';
const NOT: Partial<Record<Command, string>> = {
  spots: `Removing spots is not connected: no photo-repair engine is switched on. ${NOTHING}`,
  cutout: `Cutting a person out is not connected: no picture engine is switched on. ${NOTHING}`,
  date: `Dating a photo from how it looks is not connected, so nothing was guessed. ${NOTHING} If you know when it was taken, write it in Notes.`,
  name: `Names are only ever added by you, never matched to a face. ${NOTHING} Draw a box around the face under Names on this photo, or write who is in it in Notes.`,
};

/** Change the photo by typing what you want. Mirror and brighter-and-less-yellow really run, on a copy in this browser; the rest say Not connected and change nothing. */
export function PhotoWords({
  file,
  onResult,
  onNotes,
}: {
  file: FileOut;
  onResult: (url: string | null, label: string) => void;
  onNotes: () => void;
}): ReactNode {
  const [text, setText] = useState('');
  const [reply, setReply] = useState<{ words: string; notes: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const work = useRef<{ cv: HTMLCanvasElement; done: string[] } | null>(null);
  const url = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (url.current) URL.revokeObjectURL(url.current);
    },
    [],
  );
  const forget = (): void => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    work.current = null;
  };
  const edit = async (op: 'flip' | 'brighter'): Promise<void> => {
    if (!work.current) {
      const res = await fetch(contentUrl(file.id), { credentials: 'same-origin' });
      if (!res.ok) throw new Error('The picture could not be opened.');
      const bmp = await createImageBitmap(await res.blob());
      const { width, height } = fitWithin(bmp.width, bmp.height, MAX);
      const cv = document.createElement('canvas');
      cv.width = width;
      cv.height = height;
      cv.getContext('2d')?.drawImage(bmp, 0, 0, width, height);
      bmp.close();
      work.current = { cv, done: [] };
    }
    const { cv, done } = work.current;
    const ctx = cv.getContext('2d');
    if (!ctx) throw new Error('This browser cannot draw pictures here.');
    const px = ctx.getImageData(0, 0, cv.width, cv.height);
    ctx.putImageData(new ImageData(op === 'flip' ? flipAcross(px) : lighten(px), cv.width, cv.height), 0, 0);
    done.push(op === 'flip' ? 'Mirrored' : 'Brighter, less yellow');
    const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/png'));
    if (!blob) throw new Error('The result could not be made.');
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = URL.createObjectURL(blob);
    onResult(url.current, `${done.join(', ')} (copy)`);
  };
  const run = async (words: string): Promise<void> => {
    const cmd = commandFor(words);
    setBusy(true);
    try {
      if (cmd === 'flip' || cmd === 'brighter') {
        await edit(cmd);
        setReply({
          words: `Done on a copy in this browser: ${cmd === 'flip' ? 'turned left to right' : 'the yellow taken down and the picture lifted'}. Your original is never touched. Say “Go back to the original” to drop the copy.`,
          notes: false,
        });
      } else if (cmd === 'undo') {
        forget();
        onResult(null, '');
        setReply({ words: 'Back to the original. The copy was dropped.', notes: false });
      } else if (cmd === 'unknown') {
        setReply({ words: 'I could not tell what to change. Try one of the suggestions below. Nothing was changed.', notes: false });
      } else setReply({ words: NOT[cmd] ?? NOTHING, notes: cmd === 'date' || cmd === 'name' });
    } catch (e) {
      setReply({ words: `${e instanceof Error ? e.message : 'That did not work.'} ${NOTHING}`, notes: false });
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: SubmitEvent): void => {
    e.preventDefault();
    if (text.trim() && !busy) void run(text);
  };
  return (
    <section className={s.panel} aria-label="Edit with words">
      <p className={s.label}>
        Edit with words <Chip tone="ok">Mirror and brighter run in your browser</Chip>
      </p>
      <h3>Say what to change</h3>
      <form className={s.cmd} onSubmit={submit}>
        <input
          aria-label="Say what to change in the photo"
          value={text}
          maxLength={120}
          placeholder="For example, flip the mirror image"
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" size="sm" state={busy ? 'loading' : 'idle'} disabled={!text.trim()}>
          Do it
        </Button>
      </form>
      <div className={s.row} role="group" aria-label="Suggestions">
        {SUGGESTED.map((w) => (
          <Button
            key={w}
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setText(w);
              void run(w);
            }}
          >
            {w}
          </Button>
        ))}
      </div>
      <div role="status" aria-live="polite">
        {reply ? (
          <p className={s.hint}>
            {reply.words}{' '}
            {reply.notes ? (
              <Button size="sm" variant="quiet" onClick={onNotes}>
                Open the notes
              </Button>
            ) : null}
          </p>
        ) : (
          <p className={s.hint}>
            Mirror, and brighter and less yellow, are done here on a copy. Spots, dating, naming and cut-outs are not connected yet.
          </p>
        )}
      </div>
    </section>
  );
}
