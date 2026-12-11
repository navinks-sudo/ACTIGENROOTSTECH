import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { ASK_MAX, type ChatOut, type MessageOut } from '../../../../shared/contract/chat.ts';
import { clockText, relativeTime } from '../../time.ts';
import { Button, IconButton } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { cx } from '../../ui/cx.ts';
import { maker, type Recognizer } from '../spacetools/voice.ts';
import { groupChats } from './logic.ts';
import { CiteChip, Markdown } from './Markdown.tsx';
import styles from './Ask.module.css';

// ---------------------------------------------------------------- the list of chats ----------------------------------------------------------------

export function Sidebar(p: {
  chats: readonly ChatOut[];
  activeId: string | null;
  query: string;
  onQuery: (q: string) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => void;
  onPin: (c: ChatOut) => void;
  onDelete: (c: ChatOut) => void;
  onHide: () => void;
  now: number;
}): ReactNode {
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const groups = groupChats(p.chats, p.now);
  return (
    <>
      <div className={styles.sideTop}>
        <Button icon="plus" variant="ghost" onClick={p.onNew} aria-keyshortcuts="Control+K" title="New chat (Ctrl K)">
          New chat
        </Button>
        <IconButton icon="sidebar" label="Hide the list of chats" onClick={p.onHide} />
      </div>
      <label className={styles.find}>
        <Icon name="search" size={16} />
        <input
          type="search"
          aria-label="Search chats"
          placeholder="Search chats"
          value={p.query}
          onChange={(e) => p.onQuery(e.target.value)}
        />
      </label>
      <nav className={styles.chatNav} aria-label="Your chats">
        {groups.length === 0 ? (
          <p className={styles.sideEmpty}>{p.query ? 'No chat holds those words.' : 'Your chats will be kept here.'}</p>
        ) : null}
        {groups.map((g) => (
          <section key={g.group} aria-labelledby={`grp-${g.group.replace(/\W/g, '')}`}>
            <h2 id={`grp-${g.group.replace(/\W/g, '')}`} className={styles.groupTitle}>
              {g.group}
            </h2>
            <ul>
              {g.chats.map((c) => (
                <li key={c.id} className={cx(styles.chatItem, c.id === p.activeId && styles.chatOn)}>
                  {renaming === c.id ? (
                    <input
                      className={styles.renameBox}
                      aria-label="New name for this chat"
                      defaultValue={c.title}
                      maxLength={120}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setRenaming(null);
                        if (e.key === 'Enter') {
                          const v = e.currentTarget.value.trim();
                          if (v) p.onRename(c.id, v);
                          setRenaming(null);
                        }
                      }}
                      onBlur={(e) => {
                        const v = e.currentTarget.value.trim();
                        if (v && v !== c.title) p.onRename(c.id, v);
                        setRenaming(null);
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className={styles.chatLink}
                      aria-current={c.id === p.activeId ? 'page' : undefined}
                      onClick={() => p.onOpen(c.id)}
                      title={c.title}
                    >
                      {c.pinned ? <Icon name="pin" size={14} /> : null}
                      <span>{c.title}</span>
                    </button>
                  )}
                  <span className={styles.itemMenu}>
                    <IconButton
                      size="sm"
                      icon="dots"
                      label={`More for ${c.title}`}
                      aria-haspopup="menu"
                      aria-expanded={menu === c.id}
                      onClick={() => setMenu(menu === c.id ? null : c.id)}
                    />
                    {menu === c.id ? (
                      <ItemMenu
                        onClose={() => setMenu(null)}
                        items={[
                          { icon: 'edit', label: 'Rename', run: () => setRenaming(c.id) },
                          { icon: 'pin', label: c.pinned ? 'Unpin' : 'Pin', run: () => p.onPin(c) },
                          { icon: 'trash', label: 'Delete', run: () => p.onDelete(c), danger: true },
                        ]}
                      />
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </>
  );
}

/** A small menu under its button: arrow keys move, Escape or a click elsewhere closes it, focus goes to the first item. */
export function ItemMenu({
  items,
  onClose,
}: {
  items: {
    icon: 'edit' | 'pin' | 'trash' | 'download' | 'file' | 'upload' | 'folder' | 'link' | 'copy';
    label: string;
    run: () => void;
    danger?: boolean;
  }[];
  onClose: () => void;
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('button')?.focus();
    const away = (e: PointerEvent): void => {
      if (e.target instanceof Node && !ref.current?.parentElement?.contains(e.target)) onClose();
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [onClose]);
  const keys = (e: KeyboardEvent<HTMLDivElement>): void => {
    const all = [...(ref.current?.querySelectorAll('button') ?? [])];
    const at = all.findIndex((b) => b === document.activeElement);
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      ref.current?.parentElement?.querySelector('button')?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    }
  };
  return (
    <div ref={ref} role="menu" className={styles.menu} onKeyDown={keys}>
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          role="menuitem"
          className={cx(styles.menuItem, it.danger && styles.danger)}
          onClick={() => {
            onClose();
            it.run();
          }}
        >
          <Icon name={it.icon} size={16} />
          {it.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- one message ----------------------------------------------------------------

/** "< 2/3 >": the versions of a message, after an edit or asking again. */
function BranchSwitch({ at, of, onGo }: { at: number; of: number; onGo: (i: number) => void }): ReactNode {
  if (of < 2) return null;
  return (
    <span className={styles.branch} role="group" aria-label={`Version ${at + 1} of ${of}`}>
      <IconButton size="sm" icon="chevLeft" label="Previous version" disabled={at === 0} onClick={() => onGo(at - 1)} />
      <span aria-hidden="true">
        {at + 1}/{of}
      </span>
      <IconButton size="sm" icon="chev" label="Next version" disabled={at === of - 1} onClick={() => onGo(at + 1)} />
    </span>
  );
}

function When({ at, now }: { at: string; now: number }): ReactNode {
  return (
    <time className={styles.when} dateTime={at} title={new Date(at).toLocaleString()}>
      {Date.parse(at) > now - 60_000 ? clockText(at) : relativeTime(at, now)}
    </time>
  );
}

export interface MessageActions {
  onEdit: (m: MessageOut, text: string) => void;
  onRegenerate: (m: MessageOut) => void;
  onCopy: (m: MessageOut) => void;
  onRate: (m: MessageOut, rating: number, note: string) => void;
  onSpeak: (m: MessageOut) => void;
  onShare: (m: MessageOut) => void;
  /** Makes a read-only link to this answer. Null when the role may not make links. */
  onShareLink: ((m: MessageOut) => void) | null;
  onBranch: (m: MessageOut, i: number) => void;
}
export function MessageView({
  m,
  branch,
  streaming,
  error,
  speaking,
  canSpeak,
  busy,
  now,
  act,
}: {
  m: MessageOut;
  branch: { at: number; of: number };
  streaming: boolean;
  error: string | null;
  speaking: boolean;
  canSpeak: boolean;
  busy: boolean;
  now: number;
  act: MessageActions;
}): ReactNode {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.text);
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState(m.ratingNote);
  const [sharing, setSharing] = useState(false);
  const temp = m.id.startsWith('tmp-');
  if (m.role === 'user')
    return (
      <article className={cx(styles.msg, styles.user)} aria-label="Your question">
        {editing ? (
          <form
            className={styles.editBox}
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              setEditing(false);
              act.onEdit(m, draft.trim());
            }}
          >
            <textarea
              aria-label="Edit your question"
              value={draft}
              maxLength={ASK_MAX}
              autoFocus
              rows={3}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <div className={styles.editRow}>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button size="sm" type="submit" disabled={busy || !draft.trim()}>
                Send
              </Button>
            </div>
          </form>
        ) : (
          <div className={styles.bubble}>
            {m.files.length ? (
              <ul className={styles.fileChips} aria-label="Asked about">
                {m.files.map((f) => (
                  <li key={f.id}>
                    <Icon name="clip" size={12} />
                    {f.name}
                  </li>
                ))}
              </ul>
            ) : null}
            <p>{m.text}</p>
          </div>
        )}
        {editing ? null : (
          <div className={styles.actions}>
            <When at={m.created} now={now} />
            <BranchSwitch at={branch.at} of={branch.of} onGo={(i) => act.onBranch(m, i)} />
            <IconButton
              size="sm"
              icon="edit"
              label="Edit and ask again"
              disabled={busy || temp}
              onClick={() => {
                setDraft(m.text);
                setEditing(true);
              }}
            />
            <IconButton size="sm" icon="copy" label="Copy" onClick={() => act.onCopy(m)} />
          </div>
        )}
      </article>
    );
  const engineWrote = m.engine !== 'none';
  // an answer cut short lists only the sources its words got as far as citing
  const cited = m.status === 'stopped' ? m.sources.filter((s) => m.text.includes(`[${String(s.n)}]`)) : m.sources;
  return (
    <article className={cx(styles.msg, styles.bot)} aria-label="Answer" aria-busy={streaming || undefined}>
      <span className={styles.mark} aria-hidden="true">
        <Icon name="sparkle" size={16} />
      </span>
      <div className={styles.botBody}>
        <p className={styles.draftLabel}>
          <Icon name="alert" size={12} />
          {engineWrote ? 'AI draft — check before you rely on it' : 'Found in your files, not written by AI — check before you rely on it'}
        </p>
        {streaming && !m.text ? (
          <p className={styles.typing}>
            <span className={styles.dots} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            Looking in your files
          </p>
        ) : (
          <div className={cx(streaming && styles.streaming)}>
            <Markdown text={m.text} sources={m.sources} />
          </div>
        )}
        {m.status === 'stopped' && !streaming ? <p className={styles.stopped}>Stopped. The answer above is cut short.</p> : null}
        {error || (m.status === 'failed' && !streaming && !temp) ? (
          <div className={styles.error} role="alert">
            <Icon name="alert" size={16} />
            <span>{error ?? 'Something went wrong while answering.'}</span>
            <Button size="sm" variant="ghost" icon="refresh" disabled={busy} onClick={() => act.onRegenerate(m)}>
              Retry
            </Button>
          </div>
        ) : null}
        {cited.length && !streaming ? (
          <div className={styles.sources}>
            <h3>Sources</h3>
            <ul>
              {cited.map((s) => (
                <li key={s.n}>
                  <CiteChip n={s.n} source={s} />
                  <span>{s.title}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {streaming || temp ? null : (
          <div className={styles.actions}>
            <When at={m.created} now={now} />
            <BranchSwitch at={branch.at} of={branch.of} onGo={(i) => act.onBranch(m, i)} />
            <IconButton size="sm" icon="copy" label="Copy" onClick={() => act.onCopy(m)} />
            <IconButton size="sm" icon="refresh" label="Ask again" disabled={busy} onClick={() => act.onRegenerate(m)} />
            <IconButton
              size="sm"
              icon="thumbUp"
              label={m.rating === 1 ? 'Helpful (press to take back)' : 'Helpful'}
              aria-pressed={m.rating === 1}
              onClick={() => act.onRate(m, m.rating === 1 ? 0 : 1, '')}
            />
            <IconButton
              size="sm"
              icon="thumbDown"
              label={m.rating === -1 ? 'Not helpful (press to take back)' : 'Not helpful'}
              aria-pressed={m.rating === -1}
              onClick={() => {
                if (m.rating === -1) act.onRate(m, 0, '');
                else setNoting(true);
              }}
            />
            {canSpeak ? (
              <IconButton
                size="sm"
                icon={speaking ? 'stop' : 'sound'}
                label={speaking ? 'Stop reading' : 'Read aloud'}
                onClick={() => act.onSpeak(m)}
              />
            ) : null}
            {act.onShareLink && !temp && m.status === 'done' ? (
              <span className={styles.itemMenu}>
                <IconButton
                  size="sm"
                  icon="share"
                  label="Share this answer"
                  aria-haspopup="menu"
                  aria-expanded={sharing}
                  onClick={() => setSharing((v) => !v)}
                />
                {sharing ? (
                  <ItemMenu
                    onClose={() => setSharing(false)}
                    items={[
                      { icon: 'link', label: 'Make a link to view it', run: () => act.onShareLink?.(m) },
                      { icon: 'copy', label: 'Copy as text', run: () => act.onShare(m) },
                    ]}
                  />
                ) : null}
              </span>
            ) : (
              <IconButton size="sm" icon="share" label="Share as text" onClick={() => act.onShare(m)} />
            )}
          </div>
        )}
        {noting ? (
          <form
            className={styles.noteBox}
            onSubmit={(e) => {
              e.preventDefault();
              setNoting(false);
              act.onRate(m, -1, note.trim());
            }}
          >
            <label htmlFor={`note-${m.id}`}>What was wrong? (you may leave it empty)</label>
            <input id={`note-${m.id}`} value={note} maxLength={500} autoFocus onChange={(e) => setNote(e.target.value)} />
            <Button size="sm" variant="ghost" onClick={() => setNoting(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit">
              Send
            </Button>
          </form>
        ) : null}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------- the composer ----------------------------------------------------------------

/** Dictation into the composer with the browser's own speech recognition. Not offered where the browser has none. */
export function useDictation(onText: (t: string) => void): { available: boolean; on: boolean; toggle: () => void } {
  const [on, setOn] = useState(false);
  const rec = useRef<Recognizer | null>(null);
  const cb = useRef(onText);
  useEffect(() => {
    cb.current = onText;
  }, [onText]);
  useEffect(() => () => rec.current?.stop(), []);
  const toggle = (): void => {
    if (rec.current) {
      rec.current.stop();
      return;
    }
    const M = maker();
    if (!M) return;
    const r = new M();
    r.continuous = false;
    r.interimResults = false;
    r.lang = document.documentElement.lang || 'en-GB';
    r.onresult = (ev): void => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const text = res?.[0]?.transcript ?? '';
        if (res?.isFinal && text) cb.current(text.trim());
      }
    };
    r.onerror = (): void => undefined;
    r.onend = (): void => {
      rec.current = null;
      setOn(false);
    };
    rec.current = r;
    r.start();
    setOn(true);
  };
  return { available: maker() !== null, on, toggle };
}

export function Composer(p: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  offline: boolean;
  files: { id: string; name: string; pct?: number }[];
  onUnattach: (id: string) => void;
  onPickLibrary: () => void;
  onUpload: (f: File) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onVoice?: () => void;
}): ReactNode {
  const [attach, setAttach] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const voice = useDictation((t) => p.onChange(p.value ? `${p.value} ${t}` : t));
  const { inputRef, value } = p;
  // grows with the words, up to about eight lines, then scrolls
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value, inputRef]);
  const left = ASK_MAX - p.value.length;
  const uploading = p.files.some((f) => f.pct !== undefined);
  const canSend = p.value.trim().length > 0 && !p.offline && !uploading;
  return (
    <form
      className={styles.composer}
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend && !p.busy) p.onSend();
      }}
    >
      {p.files.length ? (
        <ul className={styles.attached} aria-label="Attached files">
          {p.files.map((f) => (
            <li key={f.id}>
              <Icon name="clip" size={14} />
              <span>{f.name}</span>
              {f.pct !== undefined ? <span className={styles.pct}>{f.pct}%</span> : null}
              <IconButton size="sm" icon="x" label={`Take off ${f.name}`} onClick={() => p.onUnattach(f.id)} />
            </li>
          ))}
        </ul>
      ) : null}
      <div className={styles.inputRow}>
        <label htmlFor="ask-input" className={styles.srOnly}>
          Your question
        </label>
        <textarea
          id="ask-input"
          ref={p.inputRef}
          rows={1}
          value={p.value}
          maxLength={ASK_MAX}
          placeholder="Ask about a person, a place or a year in your files"
          aria-describedby="ask-hint"
          onChange={(e) => p.onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSend && !p.busy) p.onSend();
            }
          }}
        />
      </div>
      <div className={styles.toolRow}>
        <span className={styles.itemMenu}>
          <IconButton icon="clip" label="Attach a file" aria-haspopup="menu" aria-expanded={attach} onClick={() => setAttach((v) => !v)} />
          {attach ? (
            <ItemMenu
              onClose={() => setAttach(false)}
              items={[
                { icon: 'folder', label: 'From your library', run: p.onPickLibrary },
                { icon: 'upload', label: 'Upload a file', run: () => fileRef.current?.click() },
              ]}
            />
          ) : null}
        </span>
        <input
          ref={fileRef}
          type="file"
          hidden
          aria-label="Upload a file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onUpload(f);
            e.target.value = '';
          }}
        />
        {voice.available ? (
          <IconButton
            icon={voice.on ? 'stop' : 'mic'}
            label={voice.on ? 'Stop listening' : 'Speak your question'}
            aria-pressed={voice.on}
            onClick={voice.toggle}
          />
        ) : null}
        <span id="ask-hint" className={cx(styles.count, left < 400 && styles.countNear, voice.on && styles.countOn)}>
          {voice.on
            ? 'Listening… speak now'
            : left < 400
              ? `${left.toLocaleString()} characters left`
              : 'Enter to send · Shift Enter for a new line'}
        </span>
        {p.busy ? (
          <IconButton icon="stop" variant="primary" label="Stop answering" onClick={p.onStop} />
        ) : !p.value.trim() && p.onVoice && voice.available && !p.offline ? (
          <IconButton icon="wave" variant="primary" label="Talk with voice" onClick={p.onVoice} />
        ) : (
          <IconButton type="submit" icon="send" variant="primary" label={p.offline ? 'Offline: cannot send' : 'Send'} disabled={!canSend} />
        )}
      </div>
    </form>
  );
}
