import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { chat, type ChatOut, type MessageOut } from '../../../../shared/contract/chat.ts';
import { library } from '../../../../shared/contract/library.ts';
import { Refusal } from '../../../../shared/schema.ts';
import { call, csrfHeaders, upload } from '../../api.ts';
import { navigate, useRoute } from '../../router.tsx';
import { useLevel, useMe } from '../../session.tsx';
import { dayText } from '../../format.ts';
import { msg, useData } from '../../ui.tsx';
import { Button, IconButton } from '../../ui/Button.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { VisuallyHidden } from '../../ui/VisuallyHidden.tsx';
import { cx } from '../../ui/cx.ts';
import { useNow } from '../../useNow.ts';
import { chatAsText, leafOf, pathTo, plainText, readEvents, siblingsOf, spoken } from './logic.ts';
import { Composer, ItemMenu, MessageView, Sidebar } from './Parts.tsx';
import { VoiceMode } from './VoiceMode.tsx';
import { say } from './speech.ts';
import styles from './Ask.module.css';

type Attached = { id: string; name: string; pct?: number };
const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const phone = (): boolean => window.matchMedia('(max-width: 860px)').matches;

function useOnline(): boolean {
  const [on, setOn] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = (): void => setOn(true);
    const down = (): void => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

/** Ask about your family: a chat whose every answer comes from the person's own files and says where. Conversations are kept on the
 * server for this person only; editing a question or asking again makes a new version beside the old one (switch with < 1/2 >). */
export function AskPage(): ReactNode {
  const me = useMe();
  const toast = useToast();
  const level = useLevel();
  const canLink = level(142) === 'Full' || level(142) === 'Limited';
  const now = useNow();
  const online = useOnline();
  const { query } = useRoute();
  const urlChat = query.get('c');
  const [activeId, setActiveId] = useState<string | null>(urlChat);
  const [chats, setChats] = useState<ChatOut[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [find, setFind] = useState('');
  const [messages, setMessages] = useState<MessageOut[]>([]);
  const [loading, setLoading] = useState(false);
  const [leaf, setLeaf] = useState<string | null>(null);
  const [streamId, setStreamId] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Attached[]>([]);
  const [sideOpen, setSideOpen] = useState(() => !phone());
  const [picker, setPicker] = useState(false);
  const [exportMenu, setExportMenu] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [voiceOn, setVoiceOn] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const abort = useRef<AbortController | null>(null);
  const fresh = useRef<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const pendingDelete = useRef(new Set<string>());
  const busy = streamId !== null;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // ---- the list of chats (searched on the server: titles and the words inside) ----
  const loadChats = useCallback(async (q: string): Promise<void> => {
    try {
      setChats((await call(chat.list, q.trim().length >= 1 ? { q: q.trim() } : {})).chats);
    } catch {
      // the list stays as it was; the thread shows its own errors
    }
  }, []);
  useEffect(() => {
    const t = window.setTimeout(() => void loadChats(find), find ? 250 : 0);
    return () => window.clearTimeout(t);
  }, [find, loadChats]);
  const suggestions = useData(() => call(chat.suggestions), me.spaceId ?? '');

  // ---- the open chat ----
  useEffect(() => setActiveId(urlChat), [urlChat]);
  useEffect(() => {
    setFailure(null);
    if (!activeId) {
      setMessages([]);
      setLeaf(null);
      return;
    }
    if (fresh.current === activeId) return; // just made by the first question: its messages are arriving already
    let live = true;
    setLoading(true);
    call(chat.get, {}, { id: activeId })
      .then((r) => {
        if (!live) return;
        setMessages(r.messages);
        setLeaf(null);
      })
      .catch((e: unknown) => {
        if (!live) return;
        toast(msg(e), { tone: 'bad' });
        navigate('/app/ask', true);
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [activeId, toast]);

  // "Ask about these" in the Library sends records as ?in=: they arrive attached.
  const inList = query.get('in') ?? '';
  useEffect(() => {
    const ids = inList
      .split(',')
      .filter((x) => /^[0-9a-f-]{36}$/.test(x))
      .slice(0, 5);
    if (!ids.length) return;
    void Promise.all(
      ids.map((id) =>
        call(library.file, {}, { id }).then(
          (r) => ({ id, name: r.file.name }),
          () => null,
        ),
      ),
    ).then((got) => setFiles(got.filter((x): x is Attached => x !== null)));
  }, [inList]);

  const path = useMemo(() => pathTo(messages, leaf), [messages, leaf]);
  const active = chats.find((c) => c.id === activeId) ?? null;

  // ---- scrolling: follow the answer while it arrives, unless the person scrolled up to read ----
  const toBottom = useCallback((smooth = true): void => {
    const el = scroller.current;
    if (el)
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto',
      });
  }, []);
  useEffect(() => {
    if (atBottom) toBottom(false);
  }, [path, atBottom, toBottom]);
  const onScroll = (): void => {
    const el = scroller.current;
    if (el) setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 48);
  };

  // ---- asking ----
  const ask = useCallback(
    async (parentId: string | null, text: string | undefined, attached: readonly Attached[]): Promise<string | null> => {
      if (abort.current) return null;
      let id = activeId;
      setFailure(null);
      setAtBottom(true);
      try {
        if (!id) {
          const c = await call(chat.create, {});
          id = c.id;
          fresh.current = c.id;
          setChats((p) => [c, ...p]);
          setActiveId(c.id);
          navigate(`/app/ask?c=${c.id}`, true);
        }
      } catch (e) {
        toast(msg(e), { tone: 'bad' });
        return null;
      }
      const at = new Date().toISOString();
      const blank = { sources: [], status: 'done' as const, engine: 'none', rating: 0, ratingNote: '', created: at };
      const q: MessageOut | null =
        text === undefined
          ? null
          : { ...blank, id: 'tmp-q', parentId, role: 'user', text, files: attached.map(({ id: f, name }) => ({ id: f, name })) };
      const a: MessageOut = { ...blank, id: 'tmp-a', parentId: q ? 'tmp-q' : parentId, role: 'assistant', text: '', files: [] };
      setMessages((p) => [...p.filter((m) => !m.id.startsWith('tmp-')), ...(q ? [q] : []), a]);
      setLeaf('tmp-a');
      setStreamId('tmp-a');
      setSaid('');
      const ac = new AbortController();
      abort.current = ac;
      let answerId = 'tmp-a';
      let finished = false;
      let result: string | null = null;
      try {
        const res = await fetch(`/api/chats/${id}/ask`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { ...csrfHeaders(), 'content-type': 'application/json' },
          body: JSON.stringify({ parentId, text, files: attached.map((f) => f.id) }),
          signal: ac.signal,
        });
        if (!res.ok || !res.body) {
          const r = Refusal.safeParse(await res.json().catch(() => null));
          throw new Error(r.success ? r.data.error : 'The answer could not be made. Try again.');
        }
        for await (const e of readEvents(res.body)) {
          if (e.type === 'start') {
            const real = e.answer;
            answerId = real.id;
            setMessages((p) => p.map((m) => (m.id === 'tmp-q' && e.question ? e.question : m.id === 'tmp-a' ? real : m)));
            setLeaf(real.id);
            setStreamId(real.id);
            setChats((p) => [e.chat, ...p.filter((c) => c.id !== e.chat.id)]);
          } else if (e.type === 'delta') {
            const piece = e.text;
            setMessages((p) => p.map((m) => (m.id === answerId ? { ...m, text: m.text + piece } : m)));
          } else {
            finished = true;
            const done = e.answer;
            setMessages((p) => p.map((m) => (m.id === answerId ? done : m)));
            result = done.text;
            setSaid(`Answer ready, with ${done.sources.length} ${done.sources.length === 1 ? 'source' : 'sources'}.`);
          }
        }
        if (!finished && !ac.signal.aborted) throw new Error('The answer stopped part way. Try again.');
      } catch (e) {
        if (ac.signal.aborted) {
          setMessages((p) => p.map((m) => (m.id === answerId ? { ...m, status: 'stopped' } : m)));
          setSaid('Stopped.');
        } else {
          const text2 =
            e instanceof TypeError
              ? 'Cannot reach the server. Check your connection and try again.'
              : e instanceof Error
                ? e.message
                : 'Something went wrong.';
          setFailure({ id: answerId, text: text2 });
          setSaid(text2);
        }
      } finally {
        abort.current = null;
        fresh.current = null;
        setStreamId(null);
      }
      return result;
    },
    [activeId, toast],
  );

  const send = (): void => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    const att = files;
    setFiles([]);
    void ask(path.at(-1)?.id ?? null, text, att);
  };
  // voice chat asks under the newest message, like typing would
  const lastId = useRef<string | null>(null);
  useEffect(() => {
    lastId.current = path.at(-1)?.id ?? null;
  }, [path]);
  const voiceAsk = useCallback((text: string) => ask(lastId.current, text, []), [ask]);
  const newChat = useCallback((): void => {
    abort.current?.abort();
    setActiveId(null);
    navigate('/app/ask');
    setDraft('');
    if (phone()) setSideOpen(false);
    window.setTimeout(() => input.current?.focus(), 0);
  }, []);

  // ---- keys: Ctrl or Cmd K starts a new chat here (before the app's own Ctrl K), / goes to the question box ----
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopImmediatePropagation();
        newChat();
      } else if (e.key === '/' && !typing(e.target) && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === 'Escape' && phone()) setSideOpen(false);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [newChat]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  // ---- chat list actions ----
  const rename = (id: string, title: string): void =>
    void call(chat.update, { title }, { id }).then(
      (c) => setChats((p) => p.map((x) => (x.id === c.id ? c : x))),
      (e: unknown) => toast(msg(e), { tone: 'bad' }),
    );
  const pin = (c: ChatOut): void =>
    void call(chat.update, { pinned: !c.pinned }, { id: c.id }).then(
      (n) => {
        setChats((p) => p.map((x) => (x.id === n.id ? n : x)));
        toast(n.pinned ? 'Pinned to the top.' : 'Unpinned.', { tone: 'ok' });
      },
      (e: unknown) => toast(msg(e), { tone: 'bad' }),
    );
  const remove = (c: ChatOut): void => {
    setHidden((h) => new Set(h).add(c.id));
    pendingDelete.current.add(c.id);
    if (c.id === activeId) newChat();
    // The chat goes from the list at once; it is deleted on the server only when the note goes without Undo.
    toast(`Deleted “${c.title}”.`, {
      action: {
        label: 'Undo',
        onAction: () => {
          pendingDelete.current.delete(c.id);
          setHidden((h) => new Set([...h].filter((x) => x !== c.id)));
        },
      },
      onDone: () => {
        if (!pendingDelete.current.delete(c.id)) return;
        void call(chat.remove, {}, { id: c.id }).catch((e: unknown) => {
          toast(msg(e), { tone: 'bad' });
          setHidden((h) => new Set([...h].filter((x) => x !== c.id)));
        });
      },
    });
  };
  // leaving the page while a delete waits: it happens now
  useEffect(() => {
    const waiting = pendingDelete.current;
    return () => {
      for (const id of waiting) void call(chat.remove, {}, { id }).catch(() => undefined);
      waiting.clear();
    };
  }, []);

  // ---- message actions ----
  const copy = (text: string, what: string): void =>
    void (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('no clipboard'))).then(
      () => toast(`${what} copied.`, { tone: 'ok' }),
      () => toast('Copying is not allowed in this browser.', { tone: 'bad' }),
    );
  const act = {
    onEdit: (m: MessageOut, text: string) => void ask(m.parentId, text, m.files),
    onRegenerate: (m: MessageOut) => {
      const q = m.role === 'assistant' ? m.parentId : m.id;
      const question = messages.find((x) => x.id === q);
      if (q && question && !q.startsWith('tmp-')) void ask(q, undefined, []);
      else if (question) void ask(question.parentId, question.text, question.files); // never reached the server: send it again
    },
    onCopy: (m: MessageOut) => copy(m.role === 'user' ? m.text : plainText(m.text), m.role === 'user' ? 'Question' : 'Answer'),
    onRate: (m: MessageOut, rating: number, note: string) => {
      if (!activeId) return;
      void call(chat.rate, { rating, note }, { id: activeId, mid: m.id }).then(
        (n) => {
          setMessages((p) => p.map((x) => (x.id === n.id ? n : x)));
          if (rating !== 0) toast('Thank you. Your note is kept with this answer.', { tone: 'ok' });
        },
        (e: unknown) => toast(msg(e), { tone: 'bad' }),
      );
    },
    onSpeak: (m: MessageOut) => {
      window.speechSynthesis.cancel();
      if (speaking === m.id) return setSpeaking(null);
      setSpeaking(m.id);
      say(spoken(m.text), () => setSpeaking(null));
    },
    onShare: (m: MessageOut) => {
      const q = messages.find((x) => x.id === m.parentId);
      copy(chatAsText(active?.title ?? 'Ask', q ? [q, m] : [m]), 'Question and answer, as text,');
    },
    onShareLink:
      canLink && activeId
        ? (m: MessageOut) =>
            void call(chat.share, { kind: 'family_link', days: 14 }, { id: activeId, mid: m.id }).then(
              (r) => {
                // The server gives the whole address; keep the part from /s/ on, under the address this browser is using.
                const link = window.location.origin + r.link.slice(r.link.lastIndexOf('/s/'));
                void (navigator.clipboard?.writeText(link) ?? Promise.reject(new Error('no clipboard'))).then(
                  () =>
                    toast(
                      `Link copied. It shows only this question and answer, until ${dayText(r.share.expires)}. Stop it any time in Sharing.`,
                      { tone: 'ok' },
                    ),
                  () => toast(`Link made: ${link}`, { tone: 'ok' }),
                );
              },
              (e: unknown) => toast(msg(e), { tone: 'bad' }),
            )
        : null,
    onBranch: (m: MessageOut, i: number) => {
      const sib = siblingsOf(messages, m)[i];
      if (sib) setLeaf(leafOf(messages, sib).id);
    },
  };

  // ---- attaching ----
  const onUpload = (f: File): void => {
    const key = `up-${String(Date.now())}`;
    setFiles((p) => [...p, { id: key, name: f.name, pct: 0 }]);
    void upload(1, f, { living: 'unsure' }, (pct) => setFiles((p) => p.map((x) => (x.id === key ? { ...x, pct } : x)))).then(
      (out) => {
        setFiles((p) => p.map((x) => (x.id === key ? { id: out.id, name: out.name } : x)));
        toast(`${out.name} is in your library and attached.`, { tone: 'ok' });
      },
      (e: unknown) => {
        setFiles((p) => p.filter((x) => x.id !== key));
        toast(msg(e), { tone: 'bad' });
      },
    );
  };

  const shown = chats.filter((c) => !hidden.has(c.id));
  const hour = new Date(now).getHours();
  const greet = `${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, ${me.name.split(' ')[0] ?? me.name}`;
  const exportHref = (format: string): string =>
    `/api/chats/${activeId ?? ''}/export?format=${format}${leaf && !leaf.startsWith('tmp-') ? `&leaf=${leaf}` : ''}`;

  return (
    <div className={cx(styles.page, !sideOpen && styles.sideClosed)}>
      {sideOpen ? (
        <button
          type="button"
          className={styles.scrim}
          aria-label="Close the list of chats"
          tabIndex={-1}
          onClick={() => setSideOpen(false)}
        />
      ) : null}
      <aside className={styles.side} aria-label="Chats" id="ask-chats" data-open={sideOpen} inert={!sideOpen}>
        <Sidebar
          chats={shown}
          activeId={activeId}
          query={find}
          onQuery={setFind}
          onOpen={(id) => {
            setActiveId(id);
            navigate(`/app/ask?c=${id}`);
            if (phone()) setSideOpen(false);
          }}
          onNew={newChat}
          onRename={rename}
          onPin={pin}
          onDelete={remove}
          onHide={() => setSideOpen(false)}
          now={now}
        />
      </aside>
      <section className={styles.thread} aria-labelledby="page-title">
        <header className={styles.top}>
          {sideOpen ? null : (
            <IconButton
              icon="menu"
              label="Show the list of chats"
              aria-controls="ask-chats"
              aria-expanded={false}
              onClick={() => setSideOpen(true)}
            />
          )}
          <div className={styles.titles}>
            <h1 id="page-title" tabIndex={-1}>
              Ask about your family
            </h1>
            {active ? <p>{active.title}</p> : null}
          </div>
          {activeId && path.length ? (
            <>
              <IconButton
                icon="share"
                label="Share the chat as text"
                onClick={() => copy(chatAsText(active?.title ?? 'Ask', path), 'The chat, as text,')}
              />
              <span className={styles.itemMenu}>
                <IconButton
                  icon="download"
                  label="Export the chat"
                  aria-haspopup="menu"
                  aria-expanded={exportMenu}
                  onClick={() => setExportMenu((v) => !v)}
                />
                {exportMenu ? (
                  <ItemMenu
                    onClose={() => setExportMenu(false)}
                    items={[
                      { icon: 'file', label: 'Markdown (.md)', run: () => window.location.assign(exportHref('md')) },
                      { icon: 'file', label: 'PDF', run: () => window.location.assign(exportHref('pdf')) },
                      { icon: 'file', label: 'Word (.docx)', run: () => window.location.assign(exportHref('docx')) },
                    ]}
                  />
                ) : null}
              </span>
            </>
          ) : null}
          <IconButton icon="plus" label="New chat (Ctrl K)" onClick={newChat} />
        </header>
        {online ? null : (
          <p className={styles.offline} role="status">
            <Icon name="alert" size={16} />
            You are offline. Your chats are safe; you can ask again when the connection is back.
          </p>
        )}
        <div ref={scroller} className={styles.scroll} onScroll={onScroll}>
          {!activeId || (!loading && path.length === 0) ? (
            <div className={styles.empty}>
              <span className={styles.bigMark} aria-hidden="true">
                <Icon name="sparkle" size={28} />
              </span>
              <h2>{greet}</h2>
              <p>Ask about the people, places and years in your files. Every answer shows where it came from, and nothing is made up.</p>
              {me.engine.connected ? null : (
                <p className={styles.note}>
                  <b>Written answers: Not connected.</b> You get what your files say, with the sources, instead of a written answer.
                </p>
              )}
              {suggestions.data?.suggestions.length ? (
                <ul className={styles.suggest} aria-label="Questions to start with">
                  {suggestions.data.suggestions.map((s) => (
                    <li key={s}>
                      <button type="button" data-icon-scope="" onClick={() => void ask(null, s, files).then(() => setFiles([]))}>
                        <Icon name="sparkle" size={14} motion="pop" />
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <div className={styles.log} role="log" aria-label="Conversation" aria-busy={busy || loading}>
              {loading && !path.length ? <p className={styles.typing}>Opening the chat</p> : null}
              {path.map((m) => {
                const sib = siblingsOf(messages, m);
                return (
                  <MessageView
                    key={m.id}
                    m={m}
                    branch={{ at: sib.findIndex((x) => x.id === m.id), of: sib.length }}
                    streaming={m.id === streamId}
                    error={failure?.id === m.id ? failure.text : null}
                    speaking={speaking === m.id}
                    canSpeak={canSpeak}
                    busy={busy}
                    now={now}
                    act={act}
                  />
                );
              })}
            </div>
          )}
        </div>
        {atBottom || !path.length ? null : (
          <button type="button" className={styles.jump} data-icon-scope="" onClick={() => toBottom()}>
            <Icon name="down" size={16} />
            {busy ? 'Jump to latest' : 'Scroll to the bottom'}
          </button>
        )}
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={send}
          onStop={() => abort.current?.abort()}
          busy={busy}
          offline={!online}
          files={files}
          onUnattach={(id) => setFiles((p) => p.filter((f) => f.id !== id))}
          onPickLibrary={() => setPicker(true)}
          onUpload={onUpload}
          inputRef={input}
          onVoice={() => setVoiceOn(true)}
        />
        <p className={styles.foot}>
          Answers come only from your own files and can be wrong. Check the sources. Ctrl K: new chat · /: type a question
        </p>
        {voiceOn ? (
          <VoiceMode
            ask={voiceAsk}
            onClose={() => {
              setVoiceOn(false);
              input.current?.focus();
            }}
          />
        ) : null}
        <VisuallyHidden>
          <span role="status" aria-live="polite">
            {said}
          </span>
        </VisuallyHidden>
      </section>
      <LibraryPicker
        open={picker}
        onClose={() => setPicker(false)}
        chosen={files.map((f) => f.id)}
        onPick={(picked) => setFiles((p) => [...p.filter((f) => f.pct !== undefined), ...picked].slice(0, 5))}
      />
    </div>
  );
}

/** Choose up to five files from the library to ask about. */
function LibraryPicker({
  open,
  onClose,
  chosen,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  chosen: readonly string[];
  onPick: (f: Attached[]) => void;
}): ReactNode {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    if (open) setSel(new Map());
  }, [open]);
  const list = useData(
    async () => (open ? (await call(library.files, { limit: 50, ...(q.trim().length ? { q: q.trim() } : {}) })).files : []),
    `${String(open)}|${q}`,
  );
  const toggle = (id: string, name: string): void =>
    setSel((p) => {
      const n = new Map(p);
      if (n.has(id)) n.delete(id);
      else if (n.size + chosen.length < 5) n.set(id, name);
      return n;
    });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Attach from your library"
      note={`${String(sel.size)} chosen · up to five files per question`}
      buttons={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={sel.size === 0}
            onClick={() => {
              onPick([...sel].map(([id, name]) => ({ id, name })));
              onClose();
            }}
          >
            Attach
          </Button>
        </>
      }
    >
      <label className={styles.find}>
        <Icon name="search" size={16} />
        <input type="search" aria-label="Find a file" placeholder="Find a file" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {list.status === 'error' ? <p role="alert">{list.error?.message ?? 'The library could not be opened.'}</p> : null}
      <ul className={styles.pickList}>
        {(list.data ?? []).map((f) => (
          <li key={f.id}>
            <label>
              <input
                type="checkbox"
                checked={sel.has(f.id) || chosen.includes(f.id)}
                disabled={chosen.includes(f.id)}
                onChange={() => toggle(f.id, f.name)}
              />
              <Icon name={f.kind === 'photo' ? 'image' : f.kind === 'tape' ? 'mic' : f.kind === 'film' ? 'video' : 'file'} size={16} />
              <span>{f.name}</span>
            </label>
          </li>
        ))}
        {list.data && list.data.length === 0 ? <li className={styles.sideEmpty}>No file has that name.</li> : null}
      </ul>
    </Dialog>
  );
}
