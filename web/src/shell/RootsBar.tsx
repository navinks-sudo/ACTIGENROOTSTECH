import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../ui/Icon.tsx';
import { CommandPalette } from './CommandPalette.tsx';
import { HowReadingDialog, NotConnectedDialog, ShortcutsDialog } from './Dialogs.tsx';
import { HelpMenu, NewMenu, WorkspaceSwitcher, type Dialog } from './RootsMenus.tsx';
import type { useTheme } from './theme.ts';
import pop from './Popover.module.css';

const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** The Roots top bar parts for an Individual account: search and commands (Ctrl K), the space and its plan, New, Help. Mounted only for those accounts. */
export function RootsBar({ theme }: { theme: ReturnType<typeof useTheme> }): ReactNode {
  const [dlg, setDlg] = useState<Dialog>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDlg((d) => (d === 'palette' ? null : 'palette'));
      } else if (e.key === '?' && !typing(e.target) && !document.querySelector('dialog[open]')) setDlg('keys');
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const close = (): void => setDlg(null);
  return (
    <>
      <button
        type="button"
        className={`${pop.btn} ${pop.iconOnlyM}`}
        aria-label="Ctrl K, search and commands"
        data-icon-scope=""
        onClick={() => setDlg('palette')}
      >
        <Icon name="search" size={16} motion="pop" />
        <span>Ctrl K</span>
      </button>
      <NewMenu />
      <WorkspaceSwitcher open={setDlg} />
      <HelpMenu open={setDlg} />
      {dlg === 'palette' ? <CommandPalette onClose={close} theme={theme} onKeys={() => setDlg('keys')} /> : null}
      {dlg === 'keys' ? <ShortcutsDialog onClose={close} /> : null}
      {dlg === 'how' ? <HowReadingDialog onClose={close} /> : null}
      {dlg === 'support' ? (
        <NotConnectedDialog
          title="Contact support"
          why="No support desk is connected to this build, so a message cannot be sent from here. Ask the person who set up your space."
          onClose={close}
        />
      ) : null}
      {dlg === 'space' ? (
        <NotConnectedDialog
          title="Add another space"
          why="Adding a space is not connected. For now each person belongs to one space, so nothing here switches to, or reads from, another space."
          onClose={close}
        />
      ) : null}
    </>
  );
}
