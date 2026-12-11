import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { clock, segAt } from '../../../../shared/audioText.ts';
import { audio, type Job } from '../../../../shared/contract/audio.ts';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { call, contentUrl } from '../../api.ts';
import { useRoute } from '../../router.tsx';
import { useLevel, useMe } from '../../session.tsx';
import { msg, Skeleton, useToast } from '../../ui.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { Lines } from './Lines.tsx';
import { pickJob, speakerNames, working } from './model.ts';
import { People, Review, StartPanel, StudioFacts } from './Panels.tsx';
import { Timeline, type Range } from './Timeline.tsx';
import { useSound } from './useSound.ts';
import s from './Audio.module.css';

export type View = 'simple' | 'studio';
type Player = { current: HTMLMediaElement | null };
const OK = (l: string | undefined): boolean => l === 'Full' || l === 'Limited';

/**
 * Module 4 for one recording, the same screen for families (view "simple": play, the words that follow the sound, chapters, Person 1 and 2)
 * and for the Studio (also how the job was made, measures, confidence, review and exports). The server decides what each view may see.
 * `player` is a sound or film element the page already shows; without it the workbench plays the file itself.
 */
export function Workbench({ file, view: asked, player }: { file: FileOut; view: View; player?: Player }): ReactNode {
  const toast = useToast();
  const level = useLevel();
  // The server gives the Studio view only to people who work on recordings; a viewer in the Studio gets the simple one.
  const view: View = asked === 'studio' && OK(level(43)) ? 'studio' : 'simple';
  const [job, setJob] = useState<Job | null | undefined>(undefined);
  const [problem, setProblem] = useState('');
  const load = useCallback(async (): Promise<void> => {
    try {
      const { jobs } = await call(audio.jobs, { fileId: file.id });
      const row = pickJob(jobs);
      setJob(row ? (await call(audio.job, { view }, { id: row.id })).job : null);
    } catch (e) {
      setProblem(msg(e));
    }
  }, [file.id, view]);
  useEffect(() => void load(), [load]);
  // While the worker has the job, ask again every 1.5 seconds; stop as soon as it is done with it.
  const status = job?.status;
  useEffect(() => {
    if (!job || !status || !working(status)) return;
    const t = window.setTimeout(() => {
      call(audio.job, { view }, { id: job.id }).then(
        (r) => setJob(r.job),
        () => undefined,
      );
    }, 1500);
    return () => window.clearTimeout(t);
  }, [job, status, view]);

  const act = async (run: () => Promise<{ job: Job }>, done?: string): Promise<boolean> => {
    try {
      setJob((await run()).job);
      if (done) toast(done);
      return true;
    } catch (e) {
      toast(msg(e));
      return false;
    }
  };
  if (problem)
    return (
      <p role="alert" className={s.problem}>
        {problem}
      </p>
    );
  if (job === undefined) return <Skeleton rows={4} />;
  const canRun = OK(level(43));
  // Before any words exist the recording can still be played and its shape seen; the start card stands where the words will be.
  const start =
    job === null || job.status === 'cancelled' ? (
      <StartPanel file={file} view={view} canRun={canRun} cancelled={job?.status === 'cancelled'} onStarted={() => void load()} />
    ) : null;
  return <Loaded file={file} view={view} job={start ? null : job} start={start} player={player} act={act} reload={() => void load()} />;
}

function Loaded({
  file,
  view,
  job,
  start,
  player,
  act,
  reload,
}: {
  file: FileOut;
  view: View;
  /** null before any words exist; `start` is shown instead of them. */
  job: Job | null;
  start: ReactNode;
  player?: Player;
  act: (run: () => Promise<{ job: Job }>, done?: string) => Promise<boolean>;
  reload: () => void;
}): ReactNode {
  const level = useLevel();
  const me = useMe();
  const url = contentUrl(file.id);
  const sound = useSound(url);
  const own = useRef<HTMLAudioElement>(null);
  const media = (): HTMLMediaElement | null => player?.current ?? own.current;
  const [atMs, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selection, setSelection] = useState<Range | null>(null);
  const { query } = useRoute();
  // Follow the sound: time and play state from whichever element plays it.
  useEffect(() => {
    const el = player?.current ?? own.current;
    if (!el) return;
    const tick = (): void => setAt(el.currentTime * 1000);
    const on = (): void => setPlaying(!el.paused);
    const events = ['timeupdate', 'seeked', 'loadedmetadata'] as const;
    events.forEach((e) => el.addEventListener(e, tick));
    (['play', 'pause', 'ended'] as const).forEach((e) => el.addEventListener(e, on));
    return () => {
      events.forEach((e) => el.removeEventListener(e, tick));
      (['play', 'pause', 'ended'] as const).forEach((e) => el.removeEventListener(e, on));
    };
  }, [player]);
  // A link from a search result opens at the moment it found: ?t=milliseconds.
  const startAt = Number(query.get('t'));
  useEffect(() => {
    const el = player?.current ?? own.current;
    if (el && Number.isInteger(startAt) && startAt > 0) el.currentTime = startAt / 1000;
  }, [startAt, player]);
  const seek = (ms: number, play = false): void => {
    const el = media();
    if (!el) return;
    el.currentTime = ms / 1000;
    setAt(ms);
    if (play) void el.play().catch(() => undefined);
  };
  const toggle = (): void => {
    const el = media();
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  };
  const names = useMemo(() => (job ? speakerNames(job) : new Map<string, string>()), [job]);
  const durationMs = job?.durationMs ?? (sound ? sound.durationMs : null);
  const list = job?.list ?? [];
  const current = list[segAt(list, atMs)]?.id ?? null;
  const may = {
    words: OK(level(43)),
    speakers: OK(level(44)),
    chapters: OK(level(46)),
    marks: OK(level(65)),
    run: OK(level(43)),
    approve: level(43) === 'Full' && (me.baseRole === 'Admin' || me.baseRole === 'Checker'),
    exportIt: level(47) === 'Full' && me.baseRole === 'Admin',
    remove: level(43) === 'Full' && me.baseRole === 'Admin',
  };
  const busy = job !== null && working(job.status);
  return (
    <div className={s.bench}>
      <section className={s.stage} aria-label="The recording">
        <div className={s.transport}>
          <button type="button" className={s.play} onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} data-icon-scope>
            <Icon name={playing ? 'pause' : 'play'} size={20} motion="pop" />
          </button>
          <span className={s.time}>
            {clock(atMs)}
            <span className={s.timeOf}> / {durationMs !== null ? clock(durationMs) : '--:--'}</span>
          </span>
          {selection ? (
            <span className={s.selChip}>
              <Icon name="crop" size={14} />
              {clock(selection.fromMs)} to {clock(selection.toMs)}
              <button type="button" className={s.selClear} onClick={() => setSelection(null)} aria-label="Clear the chosen stretch">
                <Icon name="x" size={14} />
              </button>
            </span>
          ) : (
            <span className={s.hint}>Drag on the sound to choose a stretch of time.</span>
          )}
        </div>
        {player ? null : <audio ref={own} src={url} preload="metadata" aria-label={`The recording ${file.name}`} />}
        {durationMs !== null || sound !== null ? (
          <Timeline
            peaks={sound ? sound.peaks : sound === false ? [] : null}
            durationMs={durationMs ?? 1}
            atMs={atMs}
            onSeek={(ms) => seek(ms)}
            list={list}
            names={names}
            chapters={job?.chapters ?? []}
            marks={job?.marks ?? []}
            selection={selection}
            onSelect={setSelection}
            current={current}
          />
        ) : (
          <p className={s.hint}>The shape of this recording could not be drawn in this browser, but it can still be played.</p>
        )}
      </section>

      {job === null ? start : null}
      {busy ? (
        <p className={s.getting} role="status">
          <Icon name="refresh" size={16} motion="spin" />
          {view === 'studio' ? 'The server is preparing this recording.' : 'Getting the recording ready.'}
        </p>
      ) : null}
      {job && job.list.length === 0 && !busy && job.status !== 'failed' ? (
        <NotConnected title="Writing the words down by itself: not connected">
          No speech engine is switched on, so nothing was written down from this recording.
          {may.words
            ? ' Play it and type what is said below; each line keeps its time.'
            : ' Someone who may add words can type them as they listen.'}
        </NotConnected>
      ) : null}

      {job ? (
        <div className={s.cols}>
          <Lines
            job={job}
            view={view}
            names={names}
            atMs={atMs}
            current={current}
            durationMs={durationMs}
            selection={selection}
            canEdit={may.words && !busy}
            canSpeakers={may.speakers}
            onSeek={seek}
            act={act}
          />
          <aside className={s.side} aria-label="About these words">
            {view === 'studio' ? (
              <StudioFacts job={job} sound={sound || null} canRun={may.run} canRemove={may.remove} act={act} reload={reload} />
            ) : null}
            <Review job={job} view={view} canApprove={may.approve} canExport={may.exportIt} act={act} />
            <People
              job={job}
              names={names}
              selection={selection}
              canSpeakers={may.speakers && !busy}
              canChapters={may.chapters && !busy}
              canMarks={may.marks && !busy}
              onSeek={(ms) => seek(ms, true)}
              act={act}
            />
          </aside>
        </div>
      ) : null}
    </div>
  );
}
