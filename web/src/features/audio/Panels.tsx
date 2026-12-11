import { useState, type ReactNode } from 'react';
import { clock, FILTER_WORDS, filtersFor, type Filter } from '../../../../shared/audioText.ts';
import { audio, AUDIO_STATE_WORDS, MARK_KINDS, type Catalogue, type Job } from '../../../../shared/contract/audio.ts';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { call } from '../../api.ts';
import { useMe } from '../../session.tsx';
import { msg, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { exportUrl, steps } from './model.ts';
import type { Range } from './Timeline.tsx';
import type { Sound } from './useSound.ts';
import type { View } from './Workbench.tsx';
import s from './Audio.module.css';

type Act = (run: () => Promise<{ job: Job }>, done?: string) => Promise<boolean>;

/** No job yet for this recording: one button for families; for the Studio, the settings and (for libraries and archives) catalogue details. */
export function StartPanel({
  file,
  view,
  canRun,
  cancelled,
  onStarted,
}: {
  file: FileOut;
  view: View;
  canRun: boolean;
  cancelled: boolean;
  onStarted: () => void;
}): ReactNode {
  const toast = useToast();
  const me = useMe();
  const [improve, setImprove] = useState<'auto' | 'off'>('auto');
  const [speakers, setSpeakers] = useState(true);
  const [language, setLanguage] = useState('en');
  const [cat, setCat] = useState<Catalogue>({ reference: '', title: '', date: '', place: '', notes: '' });
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const start = async (): Promise<void> => {
    setState('loading');
    try {
      await fetchStart();
      setState('success');
      onStarted();
    } catch (e) {
      toast(msg(e));
      setState('idle');
    }
  };
  // A Button that is working ignores clicks, so a double click starts one job.
  const fetchStart = (): Promise<unknown> =>
    call(audio.start, {
      fileIds: [file.id],
      settings: { languages: [language], speakers, improve },
      ...(view === 'studio' && Object.values(cat).some((v) => v.trim()) ? { catalogue: cat } : {}),
    });
  if (!canRun)
    return (
      <div className={s.startCard}>
        <Icon name="wave" size={22} />
        <p>Nobody has written down the words of this recording yet. Speech to words is not connected, so a person types them.</p>
      </div>
    );
  return (
    <div className={s.startCard}>
      <span className={s.startIcon} aria-hidden="true">
        <Icon name="mic" size={22} />
      </span>
      <div className={s.startBody}>
        <h2>{view === 'studio' ? 'Transcribe this recording' : 'Write down what is said'}</h2>
        <p>
          {view === 'studio'
            ? 'The server checks and measures the sound, cuts it into five-minute pieces and makes chapters from pauses. Speech to words and speaker finding are not connected, so the words are typed by a person.'
            : 'Play the recording and type what each person says. Every line keeps its time, so the words follow the sound.'}
          {cancelled ? ' The last one was cancelled.' : ''}
        </p>
        {view === 'studio' ? (
          <div className={s.settings}>
            <label>
              Spoken language
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="en">English</option>
                <option value="ga">Irish</option>
                <option value="hi">Hindi</option>
                <option value="ml">Malayalam</option>
                <option value="es">Spanish</option>
              </select>
            </label>
            <label className={s.check}>
              <input type="checkbox" checked={improve === 'auto'} onChange={(e) => setImprove(e.target.checked ? 'auto' : 'off')} />
              Choose sound improvement from the measures (the original is kept)
            </label>
            <label className={s.check}>
              <input type="checkbox" checked={speakers} onChange={(e) => setSpeakers(e.target.checked)} />
              Mark who is speaking
            </label>
            {me.accountType !== 'individual' ? (
              <fieldset className={s.catalogue}>
                <legend>Catalogue details (optional)</legend>
                {(['reference', 'title', 'date', 'place'] as const).map((k) => (
                  <label key={k}>
                    {k[0]?.toUpperCase()}
                    {k.slice(1)}
                    <input value={cat[k]} onChange={(e) => setCat({ ...cat, [k]: e.target.value })} maxLength={k === 'title' ? 200 : 120} />
                  </label>
                ))}
              </fieldset>
            ) : null}
          </div>
        ) : null}
        <Button icon={view === 'studio' ? 'play' : 'edit'} state={state} onClick={() => void start()}>
          {view === 'studio' ? 'Start' : 'Start typing the words'}
        </Button>
      </div>
    </div>
  );
}

/** Studio only: the job's steps, pieces, what the measures say, the engines, catalogue details, and cancel, retry or remove. */
export function StudioFacts({
  job,
  sound,
  canRun,
  canRemove,
  act,
  reload,
}: {
  job: Job;
  sound: Sound | null;
  canRun: boolean;
  canRemove: boolean;
  act: Act;
  reload: () => void;
}): ReactNode {
  const toast = useToast();
  const st = job.studio;
  if (!st) return null;
  const m = st.measures ?? sound?.measures ?? null;
  const fromBrowser = !st.measures && sound;
  const asked: Filter[] = m ? (st.measures ? st.filtersAsked.filter((f): f is Filter => f in FILTER_WORDS) : filtersFor(m)) : [];
  return (
    <div className={s.panel}>
      <h3>How this was made</h3>
      <ol className={s.steps} aria-label={`Progress: ${job.progress} percent`}>
        {steps(job).map((x) => (
          <li key={x.key} className={s[`step_${x.state}`]}>
            <span className={s.dot} aria-hidden="true">
              {x.state === 'done' ? (
                <Icon name="check" size={11} motion="draw" />
              ) : x.state === 'stopped' ? (
                <Icon name="x" size={11} />
              ) : null}
            </span>
            {x.label}
          </li>
        ))}
      </ol>
      <div
        className={s.meter}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={job.progress}
        aria-label="How far it has got"
      >
        <i style={cssVars({ '--v': job.progress / 100 })} />
      </div>
      {st.reason ? <p className={s.reason}>{st.reason}</p> : null}
      {st.pieces.length ? (
        <p className={s.pieces}>
          {st.pieces.map((p) => (
            <span
              key={p.piece}
              className={s[`piece_${p.status}`]}
              title={`Piece ${p.piece}: ${clock(p.fromMs)} to ${p.toMs === null ? 'the end' : clock(p.toMs)}, ${p.status.replace('_', ' ')}`}
            />
          ))}
          <span>
            {st.pieces.length} {st.pieces.length === 1 ? 'piece' : 'pieces'} of five minutes
          </span>
        </p>
      ) : null}
      {st.filmSoundOnly ? <Chip icon="video">Film: the sound track only</Chip> : null}
      <dl className={s.facts}>
        <dt>Speech to words</dt>
        <dd>Not connected (no engine switched on)</dd>
        <dt>Who is speaking</dt>
        <dd>{st.settings.speakers ? 'Not connected: marked by hand' : 'Switched off'}</dd>
        <dt>Words by</dt>
        <dd>A person, typed and timed by hand</dd>
      </dl>
      <h3>Sound measures</h3>
      {m ? (
        <>
          <dl className={s.facts}>
            <dt>Loudness</dt>
            <dd>{m.loudnessDb} dB</dd>
            <dt>Quiet parts</dt>
            <dd>{m.noiseFloorDb} dB</dd>
            <dt>Peak</dt>
            <dd>{m.peakDb} dB</dd>
            <dt>Hum</dt>
            <dd>{Math.round(m.hum * 100)}%</dd>
            <dt>Clicks</dt>
            <dd>{m.clicksPerMin} a minute</dd>
            <dt>At the limit</dt>
            <dd>{(m.clipping * 100).toFixed(2)}%</dd>
            <dt>Pauses</dt>
            <dd>{m.silences.length}</dd>
          </dl>
          <p className={s.small}>
            {st.measuredBy === 'server'
              ? 'Measured by the server.'
              : st.measuredBy === 'browser'
                ? 'Measured in a browser and saved.'
                : 'Measured in this browser, not saved yet.'}{' '}
            {asked.length ? `Asks for: ${asked.map((a) => FILTER_WORDS[a]).join('; ')}.` : 'Nothing asks for improvement.'}
          </p>
          {fromBrowser && canRun ? (
            <Button
              size="sm"
              variant="ghost"
              icon="sliders"
              onClick={() =>
                void act(
                  () => call(audio.measures, { measures: sound.measures, durationMs: sound.durationMs }, { id: job.id }),
                  'Saved the measures.',
                )
              }
            >
              Save these measures
            </Button>
          ) : null}
        </>
      ) : (
        <p className={s.small}>{sound === null ? 'Measuring in this browser.' : 'This browser could not read the sound to measure it.'}</p>
      )}
      {st.improveNote ? <NotConnected title="Improved copy">{st.improveNote}</NotConnected> : null}
      <CatalogueForm job={job} canEdit={canRun} act={act} />
      <div className={s.rowBtns}>
        {job.status === 'failed' && canRun ? (
          <Button
            size="sm"
            icon="refresh"
            iconMotion="spin"
            onClick={() => void act(() => call(audio.retry, {}, { id: job.id }), 'Trying again.')}
          >
            Try again
          </Button>
        ) : null}
        {job.status !== 'done' && canRun ? (
          <Button size="sm" variant="ghost" icon="x" onClick={() => void act(() => call(audio.cancel, {}, { id: job.id }), 'Cancelled.')}>
            Cancel the job
          </Button>
        ) : null}
        {canRemove ? (
          <Button
            size="sm"
            variant="danger"
            icon="trash"
            onClick={() => {
              if (!window.confirm('Remove this job with all its typed words, chapters and marks? The recording itself stays.')) return;
              call(audio.remove, {}, { id: job.id }).then(reload, (e: unknown) => toast(msg(e)));
            }}
          >
            Remove the job
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function CatalogueForm({ job, canEdit, act }: { job: Job; canEdit: boolean; act: Act }): ReactNode {
  const me = useMe();
  const [cat, setCat] = useState<Catalogue>(job.catalogue ?? { reference: '', title: '', date: '', place: '', notes: '' });
  if (me.accountType === 'individual') return null;
  return (
    <details className={s.catDetails} open={job.catalogue !== null}>
      <summary>Catalogue details</summary>
      <form
        className={s.catalogue}
        onSubmit={(e) => {
          e.preventDefault();
          void act(() => call(audio.catalogue, cat, { id: job.id }), 'Catalogue details saved.');
        }}
      >
        {(['reference', 'title', 'date', 'place', 'notes'] as const).map((k) => (
          <label key={k}>
            {k[0]?.toUpperCase()}
            {k.slice(1)}
            <input
              value={cat[k]}
              readOnly={!canEdit}
              onChange={(e) => setCat({ ...cat, [k]: e.target.value })}
              maxLength={k === 'notes' ? 1000 : 200}
            />
          </label>
        ))}
        {canEdit ? (
          <Button size="sm" variant="ghost" type="submit" icon="check">
            Save details
          </Button>
        ) : null}
      </form>
    </details>
  );
}

const FORMATS = [
  ['txt', 'Text', 'file'],
  ['srt', 'Subtitles (SRT)', 'list'],
  ['vtt', 'Subtitles (VTT)', 'list'],
  ['json', 'Data (JSON)', 'cpu'],
] as const satisfies readonly (readonly ['txt' | 'srt' | 'vtt' | 'json', string, IconName])[];

/** Checking and taking the words away: approve (a checker or the owner), then text, subtitles or data. */
export function Review({
  job,
  view,
  canApprove,
  canExport,
  act,
}: {
  job: Job;
  view: View;
  canApprove: boolean;
  canExport: boolean;
  act: Act;
}): ReactNode {
  const done = job.status === 'done';
  return (
    <div className={s.panel}>
      <h3>{view === 'studio' ? 'Review and export' : 'Checked and shared'}</h3>
      <p className={cx(s.state, done ? s.stateOk : s.stateWait)}>
        <Icon name={done ? 'check' : 'eye'} size={15} motion={done ? 'draw' : 'none'} />
        {done
          ? `Checked by ${job.approvedBy ?? 'someone'}.`
          : view === 'studio'
            ? `${AUDIO_STATE_WORDS[job.status]}. Words are drafts until a checker approves them.`
            : 'Not checked yet.'}
      </p>
      {canApprove && job.status === 'needs_review' ? (
        <Button
          size="sm"
          icon="check"
          disabled={job.list.length === 0}
          onClick={() => void act(() => call(audio.approve, {}, { id: job.id }), 'Approved.')}
        >
          {view === 'studio' ? 'Approve the transcript' : 'Mark as checked'}
        </Button>
      ) : null}
      {canExport && job.list.length ? (
        <div className={s.exports}>
          {FORMATS.map(([f, label, icon]) => (
            <a key={f} className={s.exportLink} href={exportUrl(job.id, f)} download data-icon-scope>
              <Icon name={icon} size={15} motion="nudge" />
              {label}
            </a>
          ))}
          {!done ? <p className={s.small}>An export before approval is marked as a draft.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

const KIND_ICON = { person: 'user', place: 'pin', date: 'cal' } as const satisfies Record<(typeof MARK_KINDS)[number], IconName>;
const KIND_WORD = { person: 'Person', place: 'Place', date: 'Date' } as const;

/** Who speaks, the chapters, and the people, places and dates said at a moment, each with the words said then. */
export function People({
  job,
  names,
  selection,
  canSpeakers,
  canChapters,
  canMarks,
  onSeek,
  act,
}: {
  job: Job;
  names: Map<string, string>;
  selection: Range | null;
  canSpeakers: boolean;
  canChapters: boolean;
  canMarks: boolean;
  onSeek: (ms: number) => void;
  act: Act;
}): ReactNode {
  const [kind, setKind] = useState<(typeof MARK_KINDS)[number]>('person');
  const [value, setValue] = useState('');
  const [titles, setTitles] = useState<Record<number, string>>({});
  return (
    <>
      {names.size ? (
        <div className={s.panel}>
          <h3>Who is speaking</h3>
          <ul className={s.speakerList}>
            {[...names].map(([label, name], i) => (
              <li key={label}>
                <span className={cx(s.swatch, s[`who${i % 4}`])} aria-hidden="true" />
                {canSpeakers ? (
                  <SpeakerName label={label} name={job.speakers[label] ?? ''} shown={name} job={job} act={act} />
                ) : (
                  <span>{name}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className={s.panel}>
        <h3>Chapters</h3>
        {job.chapters.length ? (
          <ol className={s.chapters}>
            {job.chapters.map((c, i) => (
              <li key={`${c.fromMs}-${i}`}>
                <button type="button" className={s.at} onClick={() => onSeek(c.fromMs)} aria-label={`Play chapter from ${clock(c.fromMs)}`}>
                  <Icon name="play" size={11} />
                  {clock(c.fromMs)}
                </button>
                {canChapters ? (
                  <input
                    className={s.chapterTitle}
                    aria-label={`Name of the chapter at ${clock(c.fromMs)}`}
                    value={titles[i] ?? c.title}
                    onChange={(e) => setTitles({ ...titles, [i]: e.target.value })}
                    onBlur={() => {
                      const t = titles[i]?.trim();
                      if (!t || t === c.title) return;
                      void act(() =>
                        call(audio.chapters, { chapters: job.chapters.map((x, n) => (n === i ? { ...x, title: t } : x)) }, { id: job.id }),
                      );
                    }}
                  />
                ) : (
                  <span>{c.title}</span>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className={s.small}>No chapters yet. They are made from the pauses between the words and from who speaks.</p>
        )}
        {canChapters && job.list.length ? (
          <Button
            size="sm"
            variant="ghost"
            icon="layers"
            onClick={() =>
              void act(() => call(audio.autoChapters, { pauseMs: 4000 }, { id: job.id }), 'Chapters made from pauses and speakers.')
            }
          >
            {job.chapters.length ? 'Make them again from pauses' : 'Make chapters from pauses'}
          </Button>
        ) : null}
      </div>
      <div className={s.panel}>
        <h3>People, places and dates said</h3>
        {job.marks.length ? (
          <ul className={s.marks}>
            {job.marks.map((m) => (
              <li key={m.id}>
                <button type="button" className={s.markBtn} onClick={() => onSeek(m.fromMs)} data-icon-scope>
                  <Icon name={KIND_ICON[m.kind]} size={15} motion="pop" />
                  <b>{m.value}</b>
                  <span>
                    {KIND_WORD[m.kind]} at {clock(m.fromMs)}
                  </span>
                </button>
                {m.quote ? <q className={s.quote}>{m.quote}</q> : <span className={s.small}>No words were typed for that moment yet.</span>}
                {canMarks ? (
                  <button
                    type="button"
                    className={s.iconBtn}
                    aria-label={`Remove ${m.value}`}
                    onClick={() => void act(() => call(audio.delMark, {}, { id: job.id, mark: m.id }))}
                  >
                    <Icon name="x" size={14} />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.small}>Nothing marked yet. Nothing is found by itself: a person marks a name on the moment it is said.</p>
        )}
        {canMarks ? (
          <form
            className={s.markForm}
            onSubmit={(e) => {
              e.preventDefault();
              if (!selection || !value.trim()) return;
              void act(
                () => call(audio.addMark, { kind, value: value.trim(), fromMs: selection.fromMs, toMs: selection.toMs }, { id: job.id }),
                'Marked.',
              ).then((ok) => ok && setValue(''));
            }}
          >
            <div className={s.kindPick} role="radiogroup" aria-label="What it is">
              {MARK_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  className={cx(s.kindBtn, kind === k && s.kindOn)}
                  onClick={() => setKind(k)}
                >
                  <Icon name={KIND_ICON[k]} size={14} />
                  {KIND_WORD[k]}
                </button>
              ))}
            </div>
            <input
              aria-label="The name, place or date"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="As it is said"
              maxLength={120}
            />
            <Button size="sm" variant="ghost" type="submit" icon="tag" disabled={!selection || !value.trim()}>
              {selection ? `Mark ${clock(selection.fromMs)} to ${clock(selection.toMs)}` : 'Drag on the sound first'}
            </Button>
          </form>
        ) : null}
      </div>
    </>
  );
}

function SpeakerName({ label, name, shown, job, act }: { label: string; name: string; shown: string; job: Job; act: Act }): ReactNode {
  const [v, setV] = useState(name);
  return (
    <input
      className={s.speakerInput}
      aria-label={`Name for ${shown}`}
      placeholder={shown}
      value={v}
      maxLength={80}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        if (v.trim() !== name)
          void act(
            () => call(audio.speaker, { label, name: v.trim() }, { id: job.id }),
            v.trim() ? `Named ${v.trim()}.` : 'Name taken away.',
          );
      }}
    />
  );
}
