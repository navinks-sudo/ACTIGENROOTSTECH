import { useEffect, useId, useState, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { msg } from '../../ui.tsx';
import { Button, type ButtonState } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { VisuallyHidden } from '../../ui/VisuallyHidden.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { usePrefersReducedMotion } from '../../motion/preference.tsx';
import { ROOTS_PAGES, type RootsPage } from './pages.ts';
import type { Picture } from './pictures.ts';
import k from './Roots.module.css';

/** The words every prepared result carries. "Sample" always; "AI draft" for anything an AI would have made. */
export const SAMPLE_NOTE = 'This is a prepared example. It is not a reading of your file.';

export function SampleTags({ ai = true }: { ai?: boolean }): ReactNode {
  return (
    <span className={k.tags}>
      <Chip tone="amber" icon="flag">
        Sample
      </Chip>
      {ai ? (
        <Chip tone="teal" icon="sparkle">
          AI draft · you decide
        </Chip>
      ) : null}
    </span>
  );
}

/** A line under a heading that says a result is a prepared example. */
export function SampleStrip({ ai = true, children }: { ai?: boolean; children?: ReactNode }): ReactNode {
  return (
    <p className={k.strip} role="note">
      <SampleTags ai={ai} />
      <span>{children ?? SAMPLE_NOTE}</span>
    </p>
  );
}

const CONFIDENCE = { sure: ['Sure', 'ok'], likely: ['Likely', 'teal'], possible: ['Possible', 'amber'] } as const;
export type Confidence = keyof typeof CONFIDENCE;
/** How sure the example is, always in words (colour is never the only sign). */
export function ConfidenceChip({ level }: { level: Confidence }): ReactNode {
  return <Chip tone={CONFIDENCE[level][1]}>{CONFIDENCE[level][0]}</Chip>;
}

/** The standard workbench: the original on the left, what ACTIGEN found on the right. One column on a phone. */
export function Workbench({
  original,
  found,
  foundLabel = 'What ACTIGEN found',
}: {
  original: ReactNode;
  found: ReactNode;
  foundLabel?: string;
}): ReactNode {
  return (
    <div className={k.wb}>
      <section className={k.panel} aria-label="Original">
        <p className={k.label}>
          <Icon name="image" size={14} /> Original
        </p>
        {original}
      </section>
      <section className={k.panel} aria-label={foundLabel}>
        <p className={k.label}>
          <Icon name="sparkle" size={14} /> {foundLabel}
        </p>
        {found}
      </section>
    </div>
  );
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A picture with numbered boxes drawn on it, one after another. Pointing at a box or its line lights up the other. */
export function PictureFrame({
  picture,
  boxes = [],
  shown = boxes.length,
  active = null,
  onActive,
  scanKey,
  children,
  caption,
}: {
  picture: Picture;
  boxes?: readonly Box[];
  shown?: number;
  active?: number | null;
  onActive?: (n: number | null) => void;
  /** Change it to play the scanning sweep again. */
  scanKey?: string | number;
  children?: ReactNode;
  caption?: string;
}): ReactNode {
  return (
    <figure className={k.figure}>
      <div className={k.frame} style={cssVars({ '--ratio': picture.ratio })}>
        <img src={picture.src} alt={picture.alt} width={1000} height={Math.round(1000 / picture.ratio)} />
        {scanKey === undefined ? null : <span key={scanKey} className={k.sweep} aria-hidden="true" />}
        {boxes.slice(0, shown).map((b, i) => (
          <span
            key={i}
            className={cx(k.box, active === i + 1 && k.hi)}
            style={cssVars({ '--x': `${b.x}%`, '--y': `${b.y}%`, '--w': `${b.w}%`, '--h': `${b.h}%` })}
            onPointerEnter={() => onActive?.(i + 1)}
            onPointerLeave={() => onActive?.(null)}
            aria-hidden="true"
          >
            <b>{i + 1}</b>
          </span>
        ))}
        {children}
      </div>
      {caption ? <figcaption className={k.caption}>{caption}</figcaption> : null}
    </figure>
  );
}

/** Counts up from 0 to `total`, one step at a time, so results arrive one after another. Shows everything at once with reduced motion. */
export function useStaged(total: number, key: string | number, start = 450, step = 220): number {
  const reduced = usePrefersReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const ids = Array.from({ length: total }, (_, i) => window.setTimeout(() => setN(i + 1), start + i * step));
    return () => {
      setN(0);
      ids.forEach((id) => window.clearTimeout(id));
    };
  }, [total, key, reduced, start, step]);
  return reduced ? total : n;
}

export interface Thumb<T extends string = string> {
  id: T;
  label: string;
  src: string;
}
/** A choice of pictures. Real radio buttons underneath, so the arrow keys and screen readers work. */
export function Thumbs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly Thumb<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}): ReactNode {
  const name = useId();
  return (
    <fieldset className={k.thumbs}>
      <legend>
        <VisuallyHidden>{label}</VisuallyHidden>
      </legend>
      {items.map((t) => (
        <label key={t.id} className={cx(k.thumb, t.id === value && k.on)} data-icon-scope="">
          <input type="radio" name={name} checked={t.id === value} onChange={() => onChange(t.id)} />
          <img src={t.src} alt="" loading="lazy" />
          <span>{t.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** What a role sees when it may not open any tool a page needs. It points to the tool's own page, which has the Ask for access path. No dead end. */
export function Denied({ page }: { page: RootsPage }): ReactNode {
  const first = page.tools[0];
  return (
    <div className={k.denied} role="note">
      <Icon name="lock" size={20} />
      <div>
        <h2>Your role does not open {page.title}</h2>
        <p>The tools on this page are switched off for your role. You can see what they need and ask the Owner for access.</p>
        {first === undefined ? null : (
          <Link to={`/app/tools/${first}`} className="btn btn--ghost">
            See what is needed
          </Link>
        )}
      </div>
    </div>
  );
}

/** Links to the other pages of the set, only the ones this role may open. */
export function RootsNav({ current, pages }: { current: string; pages: readonly RootsPage[] }): ReactNode {
  const others = pages.filter((p) => p.id !== current);
  if (!others.length) return null;
  return (
    <nav className={k.nav} aria-label="More pages like this">
      {others.map((p) => (
        <Link key={p.id} to={p.path} className={k.navLink} data-icon-scope="">
          <Icon name={p.icon} size={15} motion="nudge" />
          {p.title}
        </Link>
      ))}
    </nav>
  );
}

export const pageById = (id: string): RootsPage => {
  const p = ROOTS_PAGES.find((x) => x.id === id);
  if (!p) throw new Error(`No page ${id}`);
  return p;
};

const DIARY = 146;
/** Puts one next search into the real research diary (tool 146). The person presses it; the note says it came from an example. */
export function DiaryButton({
  title,
  why,
  label = 'Add to my research diary',
  onAdded,
}: {
  title: string;
  why: string;
  label?: string;
  onAdded?: () => void;
}): ReactNode {
  const [state, setState] = useState<ButtonState>('idle');
  const [failed, setFailed] = useState<string | null>(null);
  const add = async (): Promise<void> => {
    setState('loading');
    setFailed(null);
    try {
      await call(people.addItem, { title, body: `${why} (Idea from an example. It is not from your files.)` }, { n: DIARY });
      setState('success');
      onAdded?.();
    } catch (e) {
      setFailed(msg(e));
      setState('idle');
    }
  };
  return (
    <span className={k.diary}>
      <Button size="sm" variant="ghost" icon="plus" state={state} disabled={state === 'success'} onClick={() => void add()}>
        {state === 'success' ? 'Added to your diary' : label}
      </Button>
      {failed ? (
        <span className={k.error} role="alert">
          {failed}
        </span>
      ) : null}
    </span>
  );
}
