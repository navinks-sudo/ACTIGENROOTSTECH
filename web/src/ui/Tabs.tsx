import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { SlidingPill } from '../motion/SlidingPill.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { cx } from './cx.ts';
import styles from './Tabs.module.css';

export interface TabItem {
  id: string;
  label: string;
  icon?: IconName;
}
export interface TabsProps {
  items: readonly TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** Names the group for screen readers. */
  label: string;
  /** Prefix for the ids, so a panel can point back with aria-labelledby={`${idBase}-tab-${id}`}. */
  idBase: string;
}

/** Tabs with a pill that glides under the active one. Arrow keys, Home and End move between them. */
export function Tabs({ items, value, onChange, label, idBase }: TabsProps): ReactNode {
  const list = useRef<HTMLDivElement>(null);
  // a row that scrolls sideways on a phone keeps the open tab in sight (also when its tab arrives later, once permissions load)
  const present = items.some((t) => t.id === value);
  useEffect(() => {
    if (present) list.current?.querySelector(`[data-pill-id="${value}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [value, present]);
  const move = (e: KeyboardEvent<HTMLDivElement>): void => {
    const at = items.findIndex((t) => t.id === value);
    const to =
      e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = items[(to + items.length) % items.length];
    if (!next) return;
    onChange(next.id);
    list.current?.querySelector<HTMLElement>(`[data-pill-id="${next.id}"]`)?.focus();
  };
  return (
    <SlidingPill activeId={value} className={styles.tabs}>
      <div ref={list} role="tablist" aria-label={label} className={styles.list} onKeyDown={move}>
        {items.map((t) => (
          <button
            key={t.id}
            id={`${idBase}-tab-${t.id}`}
            type="button"
            role="tab"
            data-pill-id={t.id}
            data-icon-scope=""
            aria-selected={t.id === value}
            tabIndex={t.id === value ? 0 : -1}
            className={cx(styles.tab, t.id === value && styles.on)}
            onClick={() => onChange(t.id)}
          >
            {t.icon ? <Icon name={t.icon} motion="nudge" /> : null}
            {t.label}
          </button>
        ))}
      </div>
    </SlidingPill>
  );
}
