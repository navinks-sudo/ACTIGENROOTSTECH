import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../../ui/index.ts';
import type { CheckState, ChecklistBlock } from '../types.ts';
import styles from '../Sample.module.css';

const ICON: Record<CheckState, IconName> = { done: 'check', next: 'clock', blocked: 'lock', on: 'check', off: 'x' };
const WORD: Record<CheckState, string> = { done: 'Done', next: 'Next', blocked: 'Blocked', on: 'On', off: 'Off' };

export function ChecklistView({ b }: { b: ChecklistBlock }): ReactNode {
  return (
    <ul className={styles.checks} aria-label={b.heading ?? 'Checklist'}>
      {b.items.map((it, i) => (
        <li key={i} data-state={it.state}>
          <Icon name={ICON[it.state]} size={16} />
          <span className={styles.state}>{WORD[it.state]}</span>
          <span>{it.text}</span>
        </li>
      ))}
    </ul>
  );
}
