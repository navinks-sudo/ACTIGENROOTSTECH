// Small pieces every kind of result uses: sureness and source chips, and pictures that keep their room while they load.
import type { ReactNode } from 'react';
import { Chip, cx, type ChipTone } from '../../../ui/index.ts';
import { PICS } from '../pictures.ts';
import type { PicId, Sure, Tone } from '../types.ts';
import styles from '../Sample.module.css';

const TONE: Record<Sure, ChipTone> = { high: 'ok', medium: 'amber', low: 'red' };
const WORD: Record<Sure, string> = { high: 'High', medium: 'Medium', low: 'Low' };

/** How sure the sample says it is, in words. Never only a colour. */
export function SureChip({ sure }: { sure: Sure }): ReactNode {
  return <Chip tone={TONE[sure]}>Sureness: {WORD[sure]}</Chip>;
}

export function SourceChip({ children }: { children: ReactNode }): ReactNode {
  return (
    <Chip tone="neutral" icon="link">
      Source: {children}
    </Chip>
  );
}

/** One sample picture. The size is known, so nothing jumps when it loads. */
export function Picture({ id, tone, className }: { id: PicId; tone?: Tone; className?: string }): ReactNode {
  const p = PICS[id];
  return (
    <img
      className={cx(styles.img, tone && styles[`tone_${tone}`], className)}
      src={p.src}
      width={p.w}
      height={p.h}
      alt={p.alt}
      loading="lazy"
      decoding="async"
    />
  );
}

export function Figure({ id, tone, caption }: { id: PicId; tone?: Tone; caption?: string }): ReactNode {
  return (
    <figure className={styles.figure}>
      <Picture id={id} {...(tone ? { tone } : {})} />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

/** Wraps the first match of `word` in a mark, so an unsure word stands out in its line. */
export function marked(text: string, word: string | undefined): ReactNode {
  const at = word ? text.toLowerCase().indexOf(word.toLowerCase()) : -1;
  if (!word || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className={styles.mark}>{text.slice(at, at + word.length)}</mark>
      {text.slice(at + word.length)}
    </>
  );
}
