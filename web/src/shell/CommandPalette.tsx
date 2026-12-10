import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { features } from '../../../shared/contract/features.ts';
import { people } from '../../../shared/contract/people.ts';
import { call } from '../api.ts';
import { toHits, KIND_PLURAL, type Hit } from '../features/search/hits.ts';
import { label } from '../messages.ts';
import { navigate } from '../router.tsx';
import { useLevel, useMe } from '../session.tsx';
import { useData } from '../ui.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { hasMenu } from './access.ts';
import { Modal } from './Modal.tsx';
import type { useTheme } from './theme.ts';
import styles from './CommandPalette.module.css';

interface Entry {
  id: string;
  group: string;
  title: string;
  hint?: string;
  icon: IconName;
  run: () => void;
}
const GO_ICON: Record<string, IconName> = {
  '/app/home': 'home',
  '/app/library': 'file',
  '/app/photos': 'image',
  '/app/videos': 'video',
  '/app/audio': 'mic',
  '/app/tree': 'tree',
};

/** Search and commands (Ctrl K). It lists only what this person's role may open: pages come from their own menu, tools from the tool list the server already filtered, and people, files, pages and events from the same search the Search screen uses. */
export function CommandPalette({
  onClose,
  theme,
  onKeys,
}: {
  onClose: () => void;
  theme: ReturnType<typeof useTheme>;
  onKeys: () => void;
}): ReactNode {
  const me = useMe();
  const level = useLevel();
  const tools = useData(() => call(features.list, {}), `palette-${me.id}`);
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const [hits, setHits] = useState<Hit[]>([]);
  const list = useRef<HTMLUListElement>(null);
  const canSearch = hasMenu(me, '/app/ask');
  const word = text.trim().toLowerCase();

  useEffect(() => {
    const w = text.trim();
    if (!canSearch || w.length < 2) {
      setHits([]);
      return;
    }
    let live = true;
    const id = window.setTimeout(() => {
      call(people.search, { q: w }).then(
        (r) => live && setHits(toHits(r).slice(0, 8)),
        () => live && setHits([]),
      );
    }, 200);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [text, canSearch]);

  const entries = useMemo(() => {
    const go = (to: string) => (): void => navigate(to);
    const canAdd = !['Hidden', 'View only', undefined].includes(level(1));
    const canOut = !['Hidden', undefined].includes(level(151));
    const commands = (
      [
        canAdd ? { id: 'c-add', group: 'Commands', title: 'Add records', icon: 'upload', run: go('/app/add') } : null,
        hasMenu(me, '/app/ask')
          ? { id: 'c-ask', group: 'Commands', title: 'Ask', hint: 'Ask your archive', icon: 'sparkle', run: go('/app/ask') }
          : null,
        hasMenu(me, '/app/features')
          ? { id: 'c-feat', group: 'Commands', title: 'Open Features', icon: 'grid', run: go('/app/features') }
          : null,
        canOut
          ? {
              id: 'c-out',
              group: 'Commands',
              title: 'Take everything out',
              hint: 'Export everything',
              icon: 'download',
              run: go('/app/export'),
            }
          : null,
        {
          id: 'c-theme',
          group: 'Commands',
          title: theme.theme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme',
          icon: 'sun',
          run: theme.toggle,
        },
        { id: 'c-keys', group: 'Commands', title: 'Keyboard shortcuts', icon: 'key', run: onKeys },
      ] satisfies (Entry | null)[]
    ).filter((e) => e !== null);
    const pages: Entry[] = me.nav
      .filter((n) => n.group !== 'admin' || n.to.startsWith('/app/'))
      .map((n) => ({ id: `g-${n.to}`, group: 'Go to', title: label(n.key), icon: GO_ICON[n.to] ?? 'list', run: go(n.to) }));
    const tool: Entry[] = word
      ? (tools.data?.features ?? [])
          .filter((f) => f.level !== 'Hidden' && f.name.toLowerCase().includes(word))
          .slice(0, 8)
          .map((f) => ({ id: `t-${f.no}`, group: 'Features', title: f.name, hint: f.subtitle, icon: 'grid', run: go(f.route) }))
      : [];
    const found: Entry[] = hits.map((h) => ({
      id: h.key,
      group: KIND_PLURAL[h.kind],
      title: h.title,
      hint: h.why,
      icon: h.icon,
      run: go(h.to),
    }));
    const own = [...commands, ...pages].filter(
      (e) => !word || e.title.toLowerCase().includes(word) || (e.hint ?? '').toLowerCase().includes(word),
    );
    return [...own, ...tool, ...found];
  }, [me, level, theme, onKeys, tools.data, word, hits]);

  const safeAt = Math.min(at, Math.max(entries.length - 1, 0));
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [safeAt, entries]);
  const choose = (e: Entry | undefined): void => {
    if (!e) return;
    onClose();
    e.run();
  };
  const key = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((safeAt + (e.key === 'ArrowDown' ? 1 : -1) + entries.length) % Math.max(entries.length, 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(entries[safeAt]);
    }
  };
  let last = '';
  return (
    <Modal title="Search and commands" onClose={onClose} wide>
      <div className={styles.box}>
        <label className={styles.input}>
          <Icon name="search" size={18} />
          <input
            data-autofocus=""
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={entries[safeAt] ? `pal-${entries[safeAt].id}` : undefined}
            aria-label="Search people, files, pages, events, features and commands"
            placeholder={canSearch ? 'Search people, files, pages and features, or type a command' : 'Type a page, a feature or a command'}
            value={text}
            maxLength={100}
            onChange={(e) => {
              setText(e.target.value);
              setAt(0);
            }}
            onKeyDown={key}
          />
        </label>
        <VisuallyHidden>
          <span role="status">{entries.length === 0 ? 'No results' : `${entries.length} results`}</span>
        </VisuallyHidden>
        <ul ref={list} id="palette-list" role="listbox" aria-label="Results" className={styles.list}>
          {entries.length === 0 ? (
            <li role="presentation" className={styles.empty}>
              Nothing matches. Try a simpler word.
            </li>
          ) : null}
          {entries.map((e, i) => {
            const head = e.group !== last ? e.group : null;
            last = e.group;
            return (
              <li key={e.id} role="presentation">
                {head ? <p className={styles.group}>{head}</p> : null}
                <div
                  id={`pal-${e.id}`}
                  role="option"
                  aria-selected={i === safeAt}
                  className={styles.row}
                  onMouseMove={() => setAt(i)}
                  onClick={() => choose(e)}
                >
                  <Icon name={e.icon} size={16} />
                  <span className={styles.title}>{e.title}</span>
                  {e.hint ? <span className={styles.hint}>{e.hint}</span> : null}
                </div>
              </li>
            );
          })}
        </ul>
        <p className={styles.foot}>Up and down to move, Enter to open, Esc to close</p>
      </div>
    </Modal>
  );
}
