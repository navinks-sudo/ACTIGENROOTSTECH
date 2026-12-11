import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { clock, findIn, parseClock } from '../../../../shared/audioText.ts';
import { audio, type Job, type Segment } from '../../../../shared/contract/audio.ts';
import { call } from '../../api.ts';
import { Button } from '../../ui/Button.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import { nextStart, speakerChoices, wordTime } from './model.ts';
import type { Range } from './Timeline.tsx';
import type { View } from './Workbench.tsx';
import s from './Audio.module.css';

type Act = (run: () => Promise<{ job: Job }>, done?: string) => Promise<boolean>;
interface Props {
  job: Job;
  view: View;
  names: Map<string, string>;
  atMs: number;
  current: number | null;
  durationMs: number | null;
  selection: Range | null;
  canEdit: boolean;
  canSpeakers: boolean;
  onSeek: (ms: number, play?: boolean) => void;
  act: Act;
}
const laneOf = (job: Job, speaker: string | null): number =>
  speaker === null
    ? 0
    : [...new Set(job.list.map((x) => x.speaker))]
        .sort((a, b) => (a ?? 'S999').localeCompare(b ?? 'S999', undefined, { numeric: true }))
        .indexOf(speaker) % 4;

/** The words that follow the sound. The line playing now is lit and kept in view; a click on a word jumps to about that moment. */
export function Lines({ job, view, names, atMs, current, durationMs, selection, canEdit, canSpeakers, onSeek, act }: Props): ReactNode {
  const [q, setQ] = useState('');
  const [hit, setHit] = useState(0);
  const [editing, setEditing] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const found = q.trim() ? findIn(job.list, q) : [];
  const foundIds = new Set(found.map((x) => x.id));
  useEffect(() => {
    if (current === null) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.current?.querySelector(`[data-seg="${current}"]`)?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [current]);
  const jump = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key !== 'Enter' || found.length === 0) return;
    e.preventDefault();
    const next = found[hit % found.length];
    if (next) onSeek(next.fromMs, true);
    setHit((h) => h + 1);
  };
  return (
    <section className={s.lines} aria-label="Transcript">
      <div className={s.linesHead}>
        <h2>{view === 'studio' ? 'Transcript' : 'What is said'}</h2>
        <label className={s.find}>
          <Icon name="search" size={15} />
          <span className={s.vh}>Find in these words</span>
          <input
            type="search"
            value={q}
            placeholder="Find a word"
            onChange={(e) => {
              setQ(e.target.value);
              setHit(0);
            }}
            onKeyDown={jump}
          />
        </label>
        {q.trim() ? (
          <span className={s.count} role="status">
            {found.length === 0 ? 'Not said here' : `${found.length} found, Enter jumps to each`}
          </span>
        ) : null}
      </div>
      {job.list.length > 0 && job.list.every((x) => x.confidence === null) ? (
        <p className={s.small}>Typed by people. Speech to words is not connected, so nothing here was written by a machine.</p>
      ) : null}
      {job.list.length === 0 ? (
        <p className={s.empty}>
          <Icon name="wave" size={18} />
          No words yet.
        </p>
      ) : (
        <ol ref={list} className={s.lineList}>
          {job.list.map((x) =>
            editing === x.id ? (
              <li key={x.id} className={s.editRow}>
                <SegForm
                  job={job}
                  seg={x}
                  names={names}
                  durationMs={durationMs}
                  canSpeakers={canSpeakers}
                  onDone={() => setEditing(null)}
                  act={act}
                />
              </li>
            ) : (
              <Line
                key={x.id}
                seg={x}
                job={job}
                view={view}
                name={x.speaker ? (names.get(x.speaker) ?? x.speaker) : null}
                lane={laneOf(job, x.speaker)}
                on={current === x.id}
                atMs={atMs}
                q={foundIds.has(x.id) ? q : ''}
                canEdit={canEdit}
                onSeek={onSeek}
                onEdit={() => setEditing(x.id)}
                act={act}
              />
            ),
          )}
        </ol>
      )}
      {canEdit ? (
        <SegForm job={job} names={names} durationMs={durationMs} canSpeakers={canSpeakers} atMs={atMs} selection={selection} act={act} />
      ) : null}
    </section>
  );
}

function Line({
  seg,
  job,
  view,
  name,
  lane,
  on,
  atMs,
  q,
  canEdit,
  onSeek,
  onEdit,
  act,
}: {
  seg: Segment;
  job: Job;
  view: View;
  name: string | null;
  lane: number;
  on: boolean;
  atMs: number;
  q: string;
  canEdit: boolean;
  onSeek: (ms: number, play?: boolean) => void;
  onEdit: () => void;
  act: Act;
}): ReactNode {
  const words = seg.text.split(/(\s+)/);
  const count = words.filter((w) => w.trim()).length;
  const share = on ? Math.max(0, Math.min(1, (atMs - seg.fromMs) / Math.max(1, seg.toMs - seg.fromMs))) : 0;
  const needles = q.toLowerCase().split(/\s+/).filter(Boolean);
  const [history, setHistory] = useState<{ old: string; new: string; by: string; at: string }[] | null>(null);
  let n = -1;
  return (
    <li
      data-seg={seg.id}
      className={cx(s.line, on && s.lineOn)}
      style={cssVars({ '--share': share })}
      aria-current={on ? 'time' : undefined}
    >
      <button type="button" className={s.at} onClick={() => onSeek(seg.fromMs, true)} aria-label={`Play from ${clock(seg.fromMs)}`}>
        <Icon name="play" size={11} />
        {clock(seg.fromMs)}
      </button>
      <div className={s.lineBody}>
        {name ? <span className={cx(s.who, s[`who${lane}`])}>{name}</span> : null}
        <p className={s.words}>
          {words.map((w, i) => {
            if (!w.trim()) return w;
            n++;
            const at = wordTime(seg, n, count);
            const said = on && at <= atMs;
            const match = needles.some((x) => w.toLowerCase().includes(x));
            return (
              <span
                key={i}
                className={cx(s.word, said && s.said, match && s.match)}
                onClick={() => onSeek(at, true)}
                title={`About ${clock(at)} (word times are spread evenly over the line)`}
              >
                {w}
              </span>
            );
          })}
        </p>
        {view === 'studio' ? (
          <div className={s.lineMeta}>
            <span>
              {clock(seg.fromMs)} to {clock(seg.toMs)}
            </span>
            {seg.confidence !== null ? (
              <span className={cx(s.conf, seg.confidence < 0.7 && s.low)}>confidence {seg.confidence.toFixed(2)}</span>
            ) : (
              <span>typed by {seg.by}</span>
            )}
            {seg.version > 1 ? (
              <button
                type="button"
                className={s.linkBtn}
                aria-expanded={history !== null}
                onClick={() =>
                  history
                    ? setHistory(null)
                    : void call(audio.history, {}, { id: job.id, seg: seg.id }).then(
                        (r) => setHistory(r.edits),
                        () => setHistory([]),
                      )
                }
              >
                {history ? 'Hide changes' : `${seg.version - 1} ${seg.version === 2 ? 'change' : 'changes'}`}
              </button>
            ) : null}
          </div>
        ) : null}
        {history ? (
          <ul className={s.history}>
            {history.map((e, i) => (
              <li key={i}>
                <b>{e.by}</b> changed <q>{textOf(e.old)}</q> to <q>{textOf(e.new)}</q>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {canEdit ? (
        <div className={s.lineTools}>
          <button
            type="button"
            className={s.iconBtn}
            onClick={onEdit}
            aria-label={`Change the words at ${clock(seg.fromMs)}`}
            data-icon-scope
          >
            <Icon name="edit" size={15} motion="tilt" />
          </button>
          <button
            type="button"
            className={s.iconBtn}
            aria-label={`Remove the words at ${clock(seg.fromMs)}`}
            data-icon-scope
            onClick={() => void act(() => call(audio.delSegment, {}, { id: job.id, seg: seg.id }), 'Removed.')}
          >
            <Icon name="trash" size={15} motion="nudge" />
          </button>
        </div>
      ) : null}
    </li>
  );
}
const textOf = (json: string): string => {
  try {
    const v: unknown = JSON.parse(json);
    return typeof v === 'object' && v !== null && 'text' in v && typeof v.text === 'string' ? v.text : '';
  } catch {
    return '';
  }
};

/** Types a new stretch, or changes one. Times are written as 1:05 or 1:02:03; Enter saves and the next stretch starts where this one ended. */
function SegForm({
  job,
  seg,
  names,
  durationMs,
  canSpeakers,
  atMs = 0,
  selection = null,
  onDone,
  act,
}: {
  job: Job;
  seg?: Segment;
  names: Map<string, string>;
  durationMs: number | null;
  canSpeakers: boolean;
  atMs?: number;
  selection?: Range | null;
  onDone?: () => void;
  act: Act;
}): ReactNode {
  const id = useId();
  const startFor = (): number => selection?.fromMs ?? nextStart(job.list, atMs);
  const [from, setFrom] = useState(seg ? clock(seg.fromMs) : '');
  const [to, setTo] = useState(seg ? clock(seg.toMs) : '');
  const [speaker, setSpeaker] = useState<string>(seg?.speaker ?? job.list.at(-1)?.speaker ?? '');
  const [text, setText] = useState(seg?.text ?? '');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  // A chosen stretch on the sound fills in the times of a new line.
  useEffect(() => {
    if (seg || !selection) return;
    setFrom(clock(selection.fromMs));
    setTo(clock(selection.toMs));
  }, [seg, selection]);
  const submit = async (e?: { preventDefault: () => void }): Promise<void> => {
    e?.preventDefault();
    const f = from.trim() ? parseClock(from) : startFor();
    const t = to.trim() ? parseClock(to) : f === null ? null : Math.min(f + 5000, durationMs ?? f + 5000);
    if (f === null || t === null) return setProblem('Write the times as minutes and seconds, like 1:05.');
    if (t <= f) return setProblem('The end must come after the start.');
    if (durationMs !== null && t > durationMs) return setProblem(`The recording is only ${clock(durationMs)} long.`);
    if (!text.trim()) return setProblem('Type the words that are said.');
    setProblem('');
    setState('loading');
    const body = { fromMs: f, toMs: t, speaker: speaker || null, text: text.trim() };
    const ok = await act(() =>
      seg
        ? call(audio.putSegment, { ...body, version: seg.version }, { id: job.id, seg: seg.id })
        : call(audio.addSegment, body, { id: job.id }),
    );
    setState(ok ? 'success' : 'idle');
    if (!ok) return;
    window.setTimeout(() => setState('idle'), 900);
    if (seg) onDone?.();
    else {
      setText('');
      setFrom(clock(t));
      setTo(clock(Math.min(t + 5000, durationMs ?? t + 5000)));
    }
  };
  const choices = speakerChoices(job.list);
  return (
    <form
      className={cx(s.segForm, !seg && s.addForm)}
      onSubmit={(e) => void submit(e)}
      aria-label={seg ? 'Change these words' : 'Add the words said'}
    >
      {seg ? null : (
        <h3>
          <Icon name="plus" size={16} /> Type what is said
        </h3>
      )}
      <div className={s.formRow}>
        <label>
          From
          <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder={clock(startFor())} inputMode="decimal" size={7} />
        </label>
        <label>
          To
          <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="+5 s" inputMode="decimal" size={7} />
        </label>
        <label>
          Who
          <select value={speaker} onChange={(e) => setSpeaker(e.target.value)} disabled={!canSpeakers && !!seg}>
            <option value="">Nobody chosen</option>
            {choices.map((c) => (
              <option key={c} value={c}>
                {names.get(c) ?? `Person ${c.slice(1)} (new)`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={s.textLabel} htmlFor={`${id}-t`}>
        Words
      </label>
      <textarea
        id={`${id}-t`}
        className={s.textArea}
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
        }}
        placeholder="Enter saves. Shift and Enter starts a new line."
      />
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <div className={s.formRow}>
        <Button type="submit" size="sm" icon="check" state={state}>
          {seg ? 'Save the change' : 'Save and go on'}
        </Button>
        {seg ? (
          <Button type="button" size="sm" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
