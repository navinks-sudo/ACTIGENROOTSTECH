import type { ReactNode } from 'react';
import { LEVELS, type Level } from '../../../../../shared/schema.ts';
import { admin } from '../../../../../shared/contract/admin.ts';
import { label } from '../../../messages.ts';
import { Icon, type IconName } from '../../../ui/Icon.tsx';
import { call, useData } from '../data.ts';
import styles from './admin.module.css';

const ICON: Record<Level, IconName> = {
  Full: 'check',
  Limited: 'sliders',
  'View only': 'eye',
  'Request approval': 'clock',
  Hidden: 'eyeoff',
};

/** Reads a level the server sent as plain text; anything unknown is shown as Hidden. */
export const toLevel = (v: string): Level => LEVELS.find((l) => l === v) ?? 'Hidden';

/** One level of access as a coloured pill with a picture and the words, never colour alone. */
export function LevelPill({ level, locked = false }: { level: Level; locked?: boolean }): ReactNode {
  return (
    <span className={styles.pill} data-level={level} data-locked={locked}>
      <Icon name={ICON[level]} size={14} />
      {level}
      {locked ? <Icon name="lock" size={12} /> : null}
    </span>
  );
}

/** A role name with its first letter in a circle. */
export function RoleChip({ name }: { name: string }): ReactNode {
  return (
    <span className={styles.role}>
      <i aria-hidden="true">{name.slice(0, 1).toUpperCase()}</i>
      {name}
    </span>
  );
}

/** The menu a role would see, as the server builds it. Used to preview a role before anyone is given it. */
export function NavPreview({ role }: { role: string }): ReactNode {
  const q = useData(() => call(admin.navPreview, {}, { role }), `nav-${role}`);
  if (!q.data) return <p className={styles.hint}>{q.error ? 'The menu could not be loaded.' : 'Loading the menu.'}</p>;
  const names = q.data.items.map((i) => label(i.key));
  return (
    <div>
      <ul className={styles.list} aria-label={`Menu for ${role}`}>
        {names.map((n, i) => (
          <li key={`${n}-${i}`}>{n}</li>
        ))}
      </ul>
      <p className={styles.hint}>
        {q.data.hidden === 0
          ? 'Nothing is hidden from this menu.'
          : `${q.data.hidden} menu items are hidden, so no link can lead to a refusal.`}
      </p>
    </div>
  );
}
