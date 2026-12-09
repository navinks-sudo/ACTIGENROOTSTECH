import { useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Icon } from '../ui/Icon.tsx';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { usePrefersReducedMotion } from './preference.tsx';
import styles from './DropZone.module.css';

export interface DropZoneProps {
  onFiles: (files: File[]) => void;
  label: string;
  hint?: string;
  /** For example "image/*,.pdf". */
  accept?: string;
  multiple?: boolean;
  /** When set the zone is switched off and says why, in plain words. */
  disabledReason?: string;
}
interface Speck {
  id: number;
  x: number;
  y: number;
  angle: number;
}
const SPECKS = 12;

/** Where files are dropped or chosen. A solid line draws around the dashed edge while a file hovers over it, and a few specks fly out when it lands. The button inside works with the keyboard. */
export function DropZone({ onFiles, label, hint, accept, multiple = true, disabledReason }: DropZoneProps): ReactNode {
  const input = useRef<HTMLInputElement>(null);
  const note = useId();
  const next = useRef(0);
  const reduced = usePrefersReducedMotion();
  const [over, setOver] = useState(false);
  const [specks, setSpecks] = useState<Speck[]>([]);
  const off = disabledReason !== undefined;
  const burst = (x: number, y: number): void => {
    if (reduced) return;
    const made = Array.from({ length: SPECKS }, (_v, i) => ({ id: next.current++, x, y, angle: (i / SPECKS) * 360 + Math.random() * 20 }));
    setSpecks((s) => [...s, ...made]);
    window.setTimeout(() => setSpecks((s) => s.filter((p) => !made.includes(p))), 900);
  };
  const drop = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setOver(false);
    if (off) return;
    const r = e.currentTarget.getBoundingClientRect();
    burst(e.clientX - r.left, e.clientY - r.top);
    const files = [...e.dataTransfer.files];
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };
  return (
    <div
      className={cx(styles.zone, over && styles.over, off && styles.off)}
      onDragOver={(e) => {
        e.preventDefault();
        if (!off) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <svg className={styles.edge} aria-hidden="true">
        <rect className={styles.dashed} x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx="14" />
        <rect className={styles.solid} x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx="14" pathLength={1} />
      </svg>
      <button
        type="button"
        className={styles.pick}
        data-icon-scope=""
        disabled={off}
        aria-describedby={hint || off ? note : undefined}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (e.detail === 0) burst(r.width / 2, r.height / 2); // keyboard
          input.current?.click();
        }}
      >
        <Icon name="upload" size={28} motion="nudge" />
        <span className={styles.label}>{label}</span>
        {hint || off ? (
          <span id={note} className={styles.hint}>
            {off ? disabledReason : hint}
          </span>
        ) : null}
      </button>
      <input
        ref={input}
        type="file"
        className={styles.file}
        tabIndex={-1}
        aria-hidden="true"
        multiple={multiple}
        {...(accept ? { accept } : {})}
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          if (files.length) onFiles(files);
        }}
      />
      {specks.map((p) => (
        <span
          key={p.id}
          className={styles.speck}
          aria-hidden="true"
          style={cssVars({ '--x': `${p.x}px`, '--y': `${p.y}px`, '--a': `${p.angle}deg` })}
        />
      ))}
      <VisuallyHidden>
        <span role="status">{over ? 'Release to add the files' : ''}</span>
      </VisuallyHidden>
    </div>
  );
}
