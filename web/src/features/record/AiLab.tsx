import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { contentUrl } from '../../api.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { fitWithin, inkOnly, localContrast, type LabResult } from './imageOps.ts';
import s from './Record.module.css';

type Mode = 'ink' | 'faint';
const MODES: readonly { id: Mode; label: string; label2: string }[] = [
  { id: 'ink', label: 'Ink only', label2: 'Ink only' },
  { id: 'faint', label: 'Make faint ink readable', label2: 'Faint ink made readable' },
];
// shortcut: the lab works on a copy shrunk to 1200 px on its longest side, on the page's own thread; use a worker and tiles for full-size scans.
const MAX = 1200;

export interface LabProps {
  file: FileOut;
  /** The cleaned copy for the comparison above, or null when there is none. */
  onResult: (url: string | null, label: string) => void;
}

const pct = (n: number): string => `${n.toFixed(1)}%`;
function facts(mode: Mode, r: LabResult): readonly (readonly [string, string])[] {
  return mode === 'ink'
    ? [
        ['Ink found', `${pct(r.inkPct)} of the picture`],
        ['Paper colour', 'Removed'],
        ['Anything darker than the paper', 'Kept in its own colour'],
        ['Original', 'Never changed'],
      ]
    : [
        ['Light and dark spread', `${Math.round(r.before)} before, ${Math.round(r.after)} after`],
        ['Contrast', 'Raised locally, not everywhere'],
        ['Pencil and faded ink', 'Brought forward'],
        ['Original', 'Never changed'],
      ];
}

/** Real results, worked out from the file itself: plain image processing on a copy of the picture's pixels, in the browser. No reader is involved and nothing is uploaded. */
export function AiLab({ file, onResult }: LabProps): ReactNode {
  const [mode, setMode] = useState<Mode | null>(null);
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'failed'>('idle');
  const [result, setResult] = useState<LabResult | null>(null);
  const [save, setSave] = useState<string | null>(null);
  const url = useRef<string | null>(null);
  // Each run takes a number; only the newest run may show its result, and none may after the page is left.
  const latest = useRef(0);
  useEffect(
    () => () => {
      latest.current = -1;
      if (url.current) URL.revokeObjectURL(url.current);
    },
    [],
  );
  const drop = (): void => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
  };
  const run = async (m: Mode): Promise<void> => {
    const mine = ++latest.current;
    const stale = (): boolean => latest.current !== mine;
    setMode(m);
    setState('working');
    setResult(null);
    setSave(null);
    onResult(null, '');
    drop();
    try {
      const res = await fetch(contentUrl(file.id), { credentials: 'same-origin' });
      if (!res.ok) throw new Error('The picture could not be opened.');
      const bmp = await createImageBitmap(await res.blob());
      if (stale()) {
        bmp.close();
        return;
      }
      const { width, height } = fitWithin(bmp.width, bmp.height, MAX);
      const cv = document.createElement('canvas');
      cv.width = width;
      cv.height = height;
      const ctx = cv.getContext('2d');
      if (!ctx) throw new Error('This browser cannot draw pictures here.');
      ctx.drawImage(bmp, 0, 0, width, height);
      bmp.close();
      const px = ctx.getImageData(0, 0, width, height);
      // Let "Working" show before the sums start.
      await new Promise<void>((r) => setTimeout(r, 30));
      const r = m === 'ink' ? inkOnly(px) : localContrast(px);
      ctx.putImageData(new ImageData(r.out, width, height), 0, 0);
      const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/png'));
      if (stale()) return;
      if (!blob) throw new Error('The result could not be made.');
      url.current = URL.createObjectURL(blob);
      setResult(r);
      setSave(url.current);
      setState('done');
      onResult(url.current, MODES.find((x) => x.id === m)?.label2 ?? 'Cleaned');
    } catch {
      if (!stale()) setState('failed');
    }
  };
  const base = file.name.replace(/\.[^.]+$/, '');
  return (
    <section className={s.panel} aria-label="AI lab">
      <p className={s.label}>
        AI lab <Chip tone="ok">Computed in your browser</Chip>
      </p>
      <h3>Real results, worked out from the file itself</h3>
      <div className={s.row} role="group" aria-label="Choose what to bring out">
        {MODES.map((m) => (
          <Button
            key={m.id}
            size="sm"
            variant={mode === m.id ? 'primary' : 'ghost'}
            aria-pressed={mode === m.id}
            state={state === 'working' && mode === m.id ? 'loading' : 'idle'}
            onClick={() => void run(m.id)}
          >
            {m.label}
          </Button>
        ))}
      </div>
      <div role="status" aria-live="polite">
        {state === 'idle' ? <p className={s.hint}>Choose one. The result appears in the picture above, next to your original.</p> : null}
        {state === 'working' ? <p className={s.hint}>Working on a copy of the picture in this browser…</p> : null}
        {state === 'failed' ? (
          <p className={s.hint}>
            This picture could not be opened by the browser, so the lab cannot work on it. The original is not changed.
          </p>
        ) : null}
      </div>
      {result && mode ? (
        <>
          <dl className={s.facts}>
            {facts(mode, result).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className={s.small}>Computed in your browser from this file. Your original is never changed. Nothing was sent anywhere.</p>
          {save ? (
            <a className="btn btn--ghost" href={save} download={`${base}-${mode === 'ink' ? 'ink-only' : 'faint-ink'}.png`}>
              Save this copy to your device
            </a>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
