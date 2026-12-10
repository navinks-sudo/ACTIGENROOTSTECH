import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { pieces, splitLines, replaceLine, unsureCount } from '../../../../shared/recordText.ts';
import { call } from '../../api.ts';
import { msg, useData, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cx } from '../../ui/cx.ts';
import { dateText } from '../files/areas.ts';
import { SampleStrip } from '../roots/kit.tsx';
import { POSTCARD } from './sample.ts';
import { lineAt, lineTime, markWord, type Part } from './leftovers.ts';
import { KIND_WORDS, type PageRow, type Variant } from './model.ts';
import type { Spoken } from './useListen.ts';
import s from './Record.module.css';

export interface WordsProps {
  file: FileOut;
  variant: Variant;
  pages: readonly PageRow[];
  page: number;
  onPage: (n: number) => void;
  canEdit: boolean;
  canCheck: boolean;
  reload: () => void;
  /** The line being read aloud, as its place in the list of lines. */
  speaking: number | null;
  /** The word being said in that line, when the voice reports words. */
  word: Spoken | null;
  /** Where the recording or film is, in seconds, and a way to jump to a time. Both null for a paper or a photo. */
  time: number | null;
  onSeek: ((seconds: number) => void) | null;
}

/** The words saved for a page, as lines. Everything here is real: it is what a person typed and saved, and every earlier version is kept. */
export function WordsTab({
  file,
  variant,
  pages,
  page,
  onPage,
  canEdit,
  canCheck,
  reload,
  speaking,
  word: said,
  time,
  onSeek,
}: WordsProps): ReactNode {
  const toast = useToast();
  const word = KIND_WORDS[variant];
  const row = pages.find((p) => p.page === page) ?? null;
  const text = row?.text ?? '';
  const lines = splitLines(text);
  const [editing, setEditing] = useState<number | 'all' | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  // A tape or a film: a line that starts with a time (0:45) is a place in it, and the transcript follows the playing.
  const stamps = onSeek ? lines.map((l) => lineTime(l.text)) : [];
  const timedLines = stamps.some((t) => t !== null);
  const follow =
    time === null
      ? -1
      : lineAt(
          stamps.map((t) => t?.at ?? null),
          time,
        );
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (follow < 0) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.current?.children[follow]?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [follow]);

  const save = async (next: string): Promise<void> => {
    setBusy(true);
    try {
      await call(library.savePage, { text: next }, { id: file.id, page });
      toast(`Saved. The earlier ${word} are kept in the history.`);
      setEditing(null);
      reload();
    } catch (e) {
      toast(msg(e));
    } finally {
      setBusy(false);
    }
  };
  const check = async (): Promise<void> => {
    setBusy(true);
    try {
      await call(library.checkPage, {}, { id: file.id, page });
      toast('Checked. Thank you.');
      reload();
    } catch (e) {
      toast(msg(e));
    } finally {
      setBusy(false);
    }
  };
  const edit = (n: number | 'all'): void => {
    if (!canEdit) return;
    setDraft(n === 'all' ? text : (lines.find((l) => l.n === n)?.text ?? ''));
    setEditing(n);
  };
  const done = (): void => {
    if (editing === null || busy) return;
    void save(editing === 'all' ? draft : replaceLine(text, editing, draft));
  };
  const onKey = (e: KeyboardEvent<HTMLLIElement>, n: number): void => {
    if (e.key === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      edit(n);
    }
  };

  return (
    <div className={s.stack}>
      <div className={s.between}>
        <div className={s.row}>
          {file.pages > 1 ? (
            <label className={s.field}>
              <span>Page</span>
              <select value={page} onChange={(e) => onPage(Number(e.target.value))}>
                {Array.from({ length: file.pages }, (_v, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1} of {file.pages}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {row ? (
            row.state === 'checked' ? (
              <Chip tone="ok" icon="check">
                Checked by a second person
              </Chip>
            ) : (
              <Chip tone="amber">Draft: not checked yet</Chip>
            )
          ) : null}
          {row ? (
            <span className={s.small}>
              Last saved by {row.by}, {dateText(row.at)}
            </span>
          ) : null}
        </div>
        <div className={s.row}>
          {canEdit && editing === null ? (
            <Button variant="ghost" size="sm" icon="edit" onClick={() => edit('all')}>
              {row ? `Edit all the ${word}` : `Type the ${word}`}
            </Button>
          ) : null}
          {canCheck && row?.state === 'draft' && editing === null ? (
            <Button variant="ghost" size="sm" icon="check" state={busy ? 'loading' : 'idle'} onClick={() => void check()}>
              Mark as checked
            </Button>
          ) : null}
        </div>
      </div>

      {editing === 'all' ? (
        <div className={s.editor}>
          <label htmlFor="rec-all">
            The {word} for page {page}. One line for each line on the page. A word you are not sure of can be written like [?this?].
          </label>
          <textarea id="rec-all" rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className={s.row}>
            <Button size="sm" icon="check" state={busy ? 'loading' : 'idle'} onClick={done}>
              Save
            </Button>
            <Button size="sm" variant="quiet" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : lines.length === 0 ? (
        <p className={s.empty}>
          {file.kind === 'text' ? 'No words saved for this page yet.' : `No ${word} saved for this item yet.`}{' '}
          {canEdit
            ? `Choose “Type the ${word}” to add them. Your original is never changed.`
            : 'Your role can read saved words but not add them.'}
        </p>
      ) : (
        <ol ref={list} className={s.lines} aria-label={`The ${word} on page ${page}`}>
          {lines.map((l, i) => (
            <li
              key={l.n}
              className={cx(s.line, (speaking === i || follow === i) && s.say, canEdit && s.canEdit)}
              aria-current={follow === i ? 'time' : undefined}
              tabIndex={canEdit ? 0 : undefined}
              onDoubleClick={() => edit(l.n)}
              onKeyDown={(e) => onKey(e, l.n)}
            >
              <span className={s.num} aria-hidden="true">
                {l.n}
              </span>
              {editing === l.n ? (
                <span className={s.inline}>
                  <input
                    aria-label={`Line ${l.n}`}
                    value={draft}
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') done();
                      if (e.key === 'Escape') setEditing(null);
                    }}
                  />
                  <Button size="sm" icon="check" state={busy ? 'loading' : 'idle'} onClick={done}>
                    Save
                  </Button>
                  <Button size="sm" variant="quiet" onClick={() => setDraft(draft.replace(/\[\?(.*?)\?\]/g, '$1'))}>
                    I am sure
                  </Button>
                  <Button size="sm" variant="quiet" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </span>
              ) : (
                <span>
                  {stamps[i] && onSeek ? (
                    <button type="button" className={s.time} onClick={() => onSeek(stamps[i]?.at ?? 0)} title="Play from here">
                      {l.text.slice(0, l.text.length - (stamps[i]?.rest.length ?? 0)).trim()}
                    </button>
                  ) : null}
                  {parts(l.text, stamps[i]?.rest, said?.line === i && speaking === i ? said : null).map((p, k) =>
                    p.unsure ? (
                      <button
                        key={k}
                        type="button"
                        className={cx(s.unsure, p.on && s.word)}
                        data-said={p.on ? 'true' : undefined}
                        disabled={!canEdit}
                        title="Not sure of this word. Open the line to confirm or fix it."
                        onClick={() => edit(l.n)}
                      >
                        {p.text}
                      </button>
                    ) : (
                      <span key={k} className={p.on ? s.word : undefined} data-said={p.on ? 'true' : undefined}>
                        {p.text}
                      </span>
                    ),
                  )}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {onSeek && lines.length > 0 && !timedLines ? (
        <p className={s.hint}>
          These {word} have no times, so they cannot follow the {variant === 'film' ? 'film' : 'recording'} as it plays. Start a line with a
          time, like 0:45, and it will light up when the {variant === 'film' ? 'film' : 'recording'} reaches it. Click a time to play from
          there.
        </p>
      ) : null}
      {lines.length > 0 ? (
        <p className={s.hint}>
          {canEdit
            ? `Double-click a line (or press Enter on it) to correct it. Your fix is saved next to the original.${unsureCount(text) > 0 ? ' Marked words are ones nobody was sure about.' : ''}`
            : 'You can read these words but not change them with your role.'}
        </p>
      ) : null}
      {row ? <History file={file} page={page} stamp={row.at} word={word} canEdit={canEdit} save={save} /> : null}
    </div>
  );
}

/** One line as pieces, with the spoken word marked. `spoken` counts from the start of the whole line, so a time taken off the front moves it. */
function parts(line: string, body: string | undefined, spoken: Spoken | null): Part[] {
  const text = body ?? line;
  const shift = line.length - text.length;
  const ps = pieces(text);
  return spoken ? markWord(ps, spoken.start - shift, spoken.end - shift) : ps.map((p) => ({ ...p, on: false }));
}

function History({
  file,
  page,
  stamp,
  word,
  canEdit,
  save,
}: {
  file: FileOut;
  page: number;
  stamp: string;
  word: string;
  canEdit: boolean;
  save: (text: string) => Promise<void>;
}): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <details className={s.history} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Earlier versions of these {word}</summary>
      {open ? <Versions file={file} page={page} stamp={stamp} canEdit={canEdit} save={save} /> : null}
    </details>
  );
}

function Versions({
  file,
  page,
  stamp,
  canEdit,
  save,
}: {
  file: FileOut;
  page: number;
  stamp: string;
  canEdit: boolean;
  save: (text: string) => Promise<void>;
}): ReactNode {
  const q = useData(() => call(library.history, {}, { id: file.id, page }), `${file.id}-${page}-${stamp}`);
  if (q.status === 'loading' && !q.data) return <p className={s.small}>Loading</p>;
  const list = q.data?.versions ?? [];
  if (list.length === 0) return <p className={s.small}>There are no earlier versions.</p>;
  return (
    <ul className={s.versions}>
      {list.map((v, i) => (
        <li key={`${v.at}-${i}`}>
          <span className={s.small}>
            {v.by}, {dateText(v.at)}
          </span>
          <pre>{v.text}</pre>
          {canEdit ? (
            <Button size="sm" variant="quiet" icon="undo" onClick={() => void save(v.text)}>
              Use this version
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** The prepared reading of the sample postcard. Nothing here was read by anything: it is the example the demonstration shows, and the picks only change this screen. */
export function SampleReading({ speaking, word }: { speaking: number | null; word: Spoken | null }): ReactNode {
  const [pick, setPick] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null);
  const unsure = (id: string, shown: string): ReactNode => {
    const u = POSTCARD.unsure.find((x) => x.id === id);
    if (!u) return shown;
    const chosen = pick[id];
    return (
      <span className={s.pickWrap}>
        <button
          type="button"
          className={cx(s.unsure, chosen !== undefined && s.fixed)}
          aria-expanded={open === id}
          onClick={() => setOpen(open === id ? null : id)}
        >
          {chosen === undefined ? shown : (u.choices[chosen]?.shown ?? shown)}
        </button>
        {open === id ? (
          <span className={s.pick} role="group" aria-label={`Choose for ${shown}`}>
            <span className={s.small}>{u.why}</span>
            {u.choices.map((c, i) => (
              <button
                key={c.label}
                type="button"
                onClick={() => {
                  setPick({ ...pick, [id]: i });
                  setOpen(null);
                }}
              >
                {c.label}
                <span className={s.small}>{c.hint}</span>
              </button>
            ))}
          </span>
        ) : null}
      </span>
    );
  };
  return (
    <div className={s.stack}>
      <SampleStrip>
        This is a prepared example reading of the sample postcard. It is not a reading of your file. Your picks here only change this
        screen.
      </SampleStrip>
      <ol className={s.lines} aria-label="Example reading of the sample postcard">
        {POSTCARD.lines.map((l, i) => (
          <li key={i} className={cx(s.line, speaking === i && s.say)}>
            <span className={s.num} aria-hidden="true">
              {i + 1}
            </span>
            <span>
              {i === 10 ? (
                <>
                  {l.text.replace(/diss-$/, '')}
                  {unsure('diss', 'diss-')}
                </>
              ) : (
                <Said text={l.text} word={speaking === i && word?.line === i ? word : null} />
              )}
            </span>
          </li>
        ))}
        <li className={s.line}>
          <span className={s.num} aria-hidden="true">
            ↗
          </span>
          <span>
            {unsure('name', POSTCARD.extra.word)}
            {POSTCARD.extra.after} <span className={s.small}>{POSTCARD.extra.where}</span>
          </span>
        </li>
      </ol>
      <div className={s.row} aria-label="People named on the card">
        {POSTCARD.people.map((p) => (
          <Chip key={p} icon="user">
            {p}
          </Chip>
        ))}
      </div>
    </div>
  );
}

/** A line of plain text with the word being said marked. */
function Said({ text, word }: { text: string; word: Spoken | null }): ReactNode {
  if (!word) return text;
  return markWord([{ text, unsure: false }], word.start, word.end).map((p, k) => (
    <span key={k} className={p.on ? s.word : undefined} data-said={p.on ? 'true' : undefined}>
      {p.text}
    </span>
  ));
}
