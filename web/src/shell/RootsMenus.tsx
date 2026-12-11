import type { ReactNode } from 'react';
import { useLevel, useMe } from '../session.tsx';
import { navigate } from '../router.tsx';
import { Chip } from '../ui/Chip.tsx';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { hasMenu } from './access.ts';
import { MenuItem, Popover } from './Popover.tsx';
import styles from './RootsMenus.module.css';

export type Dialog = 'palette' | 'keys' | 'how' | 'support' | 'space' | null;

/** The space you are in, with its plan. A person is in one space today, so the list has one line and adding another is Not connected. */
export function WorkspaceSwitcher({ open }: { open: (d: Dialog) => void }): ReactNode {
  const me = useMe();
  return (
    <Popover
      wide
      label="Switch space"
      icon="home"
      text={
        <span className={styles.space}>
          <span className={styles.name}>{me.spaceName}</span>
          <Chip tone={me.sample ? 'amber' : 'neutral'}>{me.sample ? 'Family \u00b7 sample' : 'No plan'}</Chip>
          <VisuallyHidden>, switch space</VisuallyHidden>
        </span>
      }
    >
      {(close) => (
        <>
          <p className={styles.head}>Your spaces</p>
          <MenuItem icon="check" onSelect={close}>
            {me.spaceName}
          </MenuItem>
          <MenuItem
            icon="plus"
            onSelect={() => {
              close();
              open('space');
            }}
          >
            Add another space (not connected)
          </MenuItem>
        </>
      )}
    </Popover>
  );
}

/** Starting something new, only where this person's role allows it: each line is shown only if the same page is in their own menu. */
export function NewMenu(): ReactNode {
  const me = useMe();
  const level = useLevel();
  const canAdd = !['Hidden', 'View only', undefined].includes(level(1));
  const lines = [
    canAdd ? { to: '/app/add', text: 'Add records', icon: 'upload' as const } : null,
    hasMenu(me, '/app/stories') ? { to: '/app/stories', text: 'New story', icon: 'play' as const } : null,
    hasMenu(me, '/app/profiles') ? { to: '/app/profiles', text: 'Start a profile', icon: 'user' as const } : null,
  ].filter((l) => l !== null);
  if (lines.length === 0) return null;
  return (
    <Popover wide label="New" icon="plus" text="New">
      {(close) =>
        lines.map((l) => (
          <MenuItem
            key={l.to}
            icon={l.icon}
            onSelect={() => {
              close();
              navigate(l.to);
            }}
          >
            {l.text}
          </MenuItem>
        ))
      }
    </Popover>
  );
}

export function HelpMenu({ open }: { open: (d: Dialog) => void }): ReactNode {
  const pick = (d: Dialog, close: () => void) => (): void => {
    close();
    open(d);
  };
  return (
    <Popover wide label="Help" icon="book" text="Help">
      {(close) => (
        <>
          <MenuItem
            icon="book"
            onSelect={() => {
              close();
              navigate('/app/help');
            }}
          >
            Help and first steps
          </MenuItem>
          <MenuItem icon="key" onSelect={pick('keys', close)}>
            Keyboard shortcuts
          </MenuItem>
          <MenuItem icon="sparkle" onSelect={pick('how', close)}>
            How reading works
          </MenuItem>
          <MenuItem icon="mail" onSelect={pick('support', close)}>
            Contact support (not connected)
          </MenuItem>
        </>
      )}
    </Popover>
  );
}
