import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Chip } from '../../ui/Chip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { usePrefersReducedMotion } from '../../motion/preference.tsx';
import k from './Roots.module.css';

/** The Memory Fun and Time Lens guardrails (tool 150). Always visible on a page that imagines a picture. */
export const GUARDRAILS: readonly string[] = [
  'Every picture or clip carries an “AI imagined” label.',
  'Family only: nothing leaves your space unless you choose to share it.',
  'Never added to the tree and never kept as a record.',
  'A person who may be alive is used only with their own agreement.',
  'No cloned voice for a person who has died, and nothing romantic, political, violent or mocking.',
];

export function Guardrails(): ReactNode {
  return (
    <section className={k.panel} aria-labelledby="guardrails-title">
      <h2 id="guardrails-title">Guardrails, always on</h2>
      <ul className={k.checks}>
        {GUARDRAILS.map((g) => (
          <li key={g}>
            <Icon name="check" size={15} /> {g}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Runs a short "working" beat and then shows the preview. No picture is ever made: the result is the steps, and says so. */
export function usePreviewRun(): { state: 'idle' | 'working' | 'done'; run: () => void; reset: () => void } {
  const reduced = usePrefersReducedMotion();
  const [state, setState] = useState<'idle' | 'working' | 'done'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    state,
    run: () => {
      window.clearTimeout(timer.current);
      setState('working');
      timer.current = window.setTimeout(() => setState('done'), reduced ? 0 : 1100);
    },
    reset: () => {
      window.clearTimeout(timer.current);
      setState('idle');
    },
  };
}

/** What a run shows: the reference picture under a veil, the label every result will carry, an honest Not connected, and the exact words that would be sent. */
export function ImaginedPreview({
  state,
  src,
  alt,
  what,
  prompt,
}: {
  state: 'idle' | 'working' | 'done';
  src: string;
  alt: string;
  what: string;
  prompt: string;
}): ReactNode {
  if (state === 'idle') return null;
  return (
    <div className={k.imagined} role="status">
      <div className={k.imgbox}>
        <img src={src} alt={alt} />
        <span className={k.veil}>
          {state === 'working' ? (
            <>
              <span className={k.spinner} aria-hidden="true" /> Getting ready…
            </>
          ) : (
            <>
              <Icon name="sparkle" size={18} /> <b>{what}</b>
            </>
          )}
        </span>
        <span className={k.stamp}>AI imagined</span>
      </div>
      {state === 'done' ? (
        <>
          <NotConnected title="Making the picture: not connected">
            No picture engine is switched on, so nothing was made and nothing was charged. This is a preview of the steps. A real result
            would carry the “AI imagined” label shown here.
          </NotConnected>
          <details className={k.details}>
            <summary>Exactly what would be asked</summary>
            <p>{prompt}</p>
          </details>
        </>
      ) : null}
    </div>
  );
}

/** A photo of your own face. It is only shown on this screen: it is not uploaded, saved or matched. */
export function SelfieBox({
  value,
  onChange,
  label,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  label: string;
}): ReactNode {
  const id = useId();
  const last = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (last.current) URL.revokeObjectURL(last.current);
    },
    [],
  );
  const pick = (e: ChangeEvent<HTMLInputElement>): void => {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith('image/')) return;
    if (last.current) URL.revokeObjectURL(last.current);
    last.current = URL.createObjectURL(f);
    onChange(last.current);
  };
  return (
    <div className={k.selfie}>
      <label htmlFor={id} className={k.selfieBox}>
        {value ? (
          <img src={value} alt={label} />
        ) : (
          <span>
            <Icon name="face" size={28} />
            {label}
          </span>
        )}
      </label>
      <input id={id} type="file" accept="image/*" onChange={pick} className={k.fileIn} aria-label={label} />
      <p className={k.hint}>Stays on this screen. It is not uploaded or saved.</p>
    </div>
  );
}

export function Consent({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}): ReactNode {
  return (
    <label className={k.consent}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {children}
    </label>
  );
}

export const ImaginedChip = (): ReactNode => (
  <Chip tone="amber" icon="sparkle">
    AI imagined
  </Chip>
);
