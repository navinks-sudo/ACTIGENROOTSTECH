import type { ReactNode } from 'react';
import { Button, ToggleButton } from '../../../ui/Button.tsx';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import { assetUrl, SampleCompare } from './SampleCompare.tsx';
import type { Block, Tone } from './sample.ts';
import styles from './blocks.module.css';

export type Value = string | number | boolean | string[];
export type Values = Record<string, Value>;
export interface BlockCtx {
  values: Values;
  set: (key: string, v: Value) => void;
  /** True when the role being looked at may not change anything here. */
  locked: boolean;
  /** What a sample button does: point to the real action further down the page. */
  act: () => void;
  /** Rewords sample text for the account (a family reads Owner where the Studio says Admin). */
  words?: (text: string) => string;
}

const CHIP: Record<Tone, ChipTone> = { ok: 'ok', warn: 'amber', bad: 'red', info: 'teal', plain: 'neutral' };
const num = (v: Value | undefined, d: number): number => (typeof v === 'number' ? v : d);
const str = (v: Value | undefined, d: string): string => (typeof v === 'string' ? v : d);
const list = (v: Value | undefined, d: string[]): string[] => (Array.isArray(v) ? v : d);

/** The settings and values a block list starts with, so "save" and "back to defaults" know what the page began as. */
export function defaultsOf(blocks: Block[], path: string, into: Values = {}): Values {
  blocks.forEach((b, i) => {
    const k = `${path}.${i}`;
    if (b.t === 'group') defaultsOf(b.kids, k, into);
    else if (b.t === 'toggle') into[k] = b.on;
    else if (b.t === 'slider') into[k] = b.pct;
    else if (b.t === 'seg') into[k] = b.options[b.on] ?? '';
    else if (b.t === 'chips') into[k] = b.on.flatMap((x) => b.options[x] ?? []);
    else if (b.t === 'select') into[k] = b.value;
  });
  return into;
}
/** A readable name for each setting that can be saved: its label, or for a group of choices the words of the choices. */
export function labelsOf(blocks: Block[], path: string, into: Record<string, string> = {}): Record<string, string> {
  blocks.forEach((b, i) => {
    const k = `${path}.${i}`;
    if (b.t === 'group') labelsOf(b.kids, k, into);
    else if (b.t === 'toggle' || b.t === 'slider' || b.t === 'select') into[k] = b.label;
    else if (b.t === 'seg' || b.t === 'chips') into[k] = b.options.join(' or ');
  });
  return into;
}

/** Draws the sample blocks of a board. Controls work on the screen; nothing is sent anywhere until the page's own buttons are used. */
export function BlockView({ blocks, path, ctx }: { blocks: Block[]; path: string; ctx: BlockCtx }): ReactNode {
  return (
    <>
      {blocks.map((b, i) => (
        <One key={`${path}.${i}`} b={b} k={`${path}.${i}`} ctx={ctx} />
      ))}
    </>
  );
}

function One({ b, k, ctx }: { b: Block; k: string; ctx: BlockCtx }): ReactNode {
  const { values, set } = ctx;
  const w = ctx.words ?? ((x: string): string => x);
  switch (b.t) {
    case 'group':
      return (
        <div className={b.row ? styles.row : styles.col} data-wrap={b.wrap || undefined}>
          <BlockView blocks={b.kids} path={k} ctx={ctx} />
        </div>
      );
    case 'text':
      if (b.badge) return <Chip tone={CHIP[b.tone ?? 'plain']}>{w(b.text)}</Chip>;
      if (b.head) return <h3 className={styles.head}>{w(b.text)}</h3>;
      return (
        <p className={styles.text} data-small={b.small || undefined} data-strong={b.strong || undefined}>
          {w(b.text)}
        </p>
      );
    case 'kv':
      return (
        <div className={styles.kv}>
          <span>{b.label}</span>
          <span className={styles.mono}>{b.value}</span>
          {b.tag ? <Chip tone={CHIP[b.tone]}>{b.tag}</Chip> : null}
        </div>
      );
    case 'note':
      return (
        <p className={styles.note} role="note" data-tone={b.tone}>
          {w(b.text)}
        </p>
      );
    case 'image':
      return (
        <img
          className={styles.pic}
          src={assetUrl(b.pic.src)}
          alt="Sample picture"
          loading="lazy"
          style={cssVars({ '--at': b.pic.pos || '50% 50%' })}
        />
      );
    case 'compare':
      return <SampleCompare before={b.before} after={b.after} beforeLabel={b.beforeLabel} afterLabel={b.afterLabel} />;
    case 'button':
      return (
        <Button variant={b.primary ? 'primary' : 'ghost'} size="sm" disabled={ctx.locked || b.off} onClick={ctx.act}>
          {b.label}
        </Button>
      );
    case 'toggle': {
      const on = values[k] === true;
      const off = ctx.locked || b.off;
      return (
        <label className={styles.toggle} data-off={off || undefined}>
          <input type="checkbox" role="switch" checked={on} disabled={off} onChange={(e) => set(k, e.target.checked)} />
          <span className={styles.knob} aria-hidden="true" />
          <span>{b.label}</span>
        </label>
      );
    }
    case 'slider': {
      const v = num(values[k], b.pct);
      const moved = v !== b.pct;
      const off = ctx.locked || b.off;
      const id = `s-${k.replace(/\W/g, '')}`;
      return (
        <div className={styles.slider} data-off={off || undefined}>
          <div className={styles.row}>
            <label htmlFor={id}>{b.label}</label>
            {b.mode ? <Chip tone="amber">{b.mode}</Chip> : null}
            <span className={styles.mono}>{moved ? `${Math.round(v)} of 100` : b.value}</span>
          </div>
          <input
            id={id}
            type="range"
            min={0}
            max={100}
            value={v}
            disabled={off}
            aria-valuetext={moved ? `${Math.round(v)} of 100` : b.value}
            onChange={(e) => set(k, Number(e.target.value))}
          />
        </div>
      );
    }
    case 'select': {
      const id = `s-${k.replace(/\W/g, '')}`;
      return (
        <div className={styles.field}>
          <label htmlFor={id}>{b.label}</label>
          <select id={id} value={str(values[k], b.value)} disabled={ctx.locked || b.off} onChange={(e) => set(k, e.target.value)}>
            <option>{b.value}</option>
          </select>
        </div>
      );
    }
    case 'seg': {
      const cur = str(values[k], b.options[b.on] ?? '');
      return (
        <div className={styles.seg} role="group" aria-label={b.options.join(', ')}>
          {b.options.map((o) => (
            <ToggleButton key={o} size="sm" pressed={cur === o} disabled={ctx.locked || b.off} onPressedChange={() => set(k, o)}>
              {o}
            </ToggleButton>
          ))}
        </div>
      );
    }
    case 'chips': {
      const cur = list(
        values[k],
        b.on.flatMap((x) => b.options[x] ?? []),
      );
      return (
        <div className={styles.row} data-wrap role="group" aria-label={b.options.join(', ')}>
          {b.options.map((o) => (
            <Chip
              key={o}
              tone="teal"
              selected={cur.includes(o)}
              onClick={ctx.locked || b.off ? undefined : () => set(k, cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o])}
            >
              {o}
            </Chip>
          ))}
        </div>
      );
    }
  }
}
