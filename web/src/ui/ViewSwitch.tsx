import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { SlidingPill } from '../motion/SlidingPill.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { arrowTarget, type View } from './collection.ts';
import { cx } from './cx.ts';
import styles from './ViewSwitch.module.css';

const ITEMS: readonly { id: View; label: string; icon: IconName }[] = [
  { id: 'grid', label: 'Grid', icon: 'grid' },
  { id: 'thumbs', label: 'Thumbnails', icon: 'image' },
  { id: 'table', label: 'Table', icon: 'list' },
];

export interface ViewSwitchProps {
  value: View;
  onChange: (view: View) => void;
  /** Names the group for screen readers. */
  label?: string;
}

/** Three buttons that change how a list is shown: Grid, Thumbnails, Table. The pressed one has a highlight that glides to the next. Arrow keys, Home and End move between them. */
export function ViewSwitch({ value, onChange, label = 'Show as' }: ViewSwitchProps): ReactNode {
  const group = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent<HTMLDivElement>): void => {
    const to = arrowTarget(value, e.key);
    if (!to) return;
    e.preventDefault();
    onChange(to);
    group.current?.querySelector<HTMLElement>(`[data-pill-id="${to}"]`)?.focus();
  };
  return (
    <SlidingPill activeId={value} className={styles.track}>
      <div ref={group} role="group" aria-label={label} className={styles.group} onKeyDown={move}>
        {ITEMS.map((v) => (
          <button
            key={v.id}
            type="button"
            data-pill-id={v.id}
            data-icon-scope=""
            aria-pressed={v.id === value}
            className={cx(styles.btn, v.id === value && styles.on)}
            onClick={() => onChange(v.id)}
          >
            <Icon name={v.icon} size={16} motion="pop" />
            <span>{v.label}</span>
          </button>
        ))}
      </div>
    </SlidingPill>
  );
}
