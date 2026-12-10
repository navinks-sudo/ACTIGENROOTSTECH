import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { features } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { Waveform } from '../../../motion/Waveform.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import { cx } from '../../../ui/cx.ts';
import { Icon } from '../../../ui/Icon.tsx';
import { useCrumb, useDarkShell, useStudio } from '../context.tsx';
import { RestorePanel, type Manual } from '../editor/RestorePanel.tsx';
import { AUDIO_TOOL, FILM_TOOL, type EditorTool } from '../editor/tools.ts';
import { useSiblings } from '../editor/useSiblings.ts';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import { SAMPLE_LINES, TRACKS } from './data.ts';
import { useWaveform } from './useWaveform.ts';
import editor from '../editor/editor.module.css';
import styles from './media.module.css';

type File = Out<typeof library.file>['file'];
type Pages = Out<typeof library.file>['pages'];
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
const clock = (sec: number): string => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** S5-12 (a tape) and S5-24 (a film): the recording or the film, what a repair would change, and the words or scenes found in it. */
export function MediaPage({ params, kind }: { params: StudioParams; kind: 'audio' | 'video' }): ReactNode {
  useDarkShell();
  const id = params.id ?? '';
  const tool = kind === 'audio' ? AUDIO_TOOL : FILM_TOOL;
  const { level, ready } = useStudio();
  const q = useResource(() => call(library.file, {}, { id }), `media-${id}`);
  if (ready && level(tool.feature) === 'Hidden')
    return <Closed who={kind === 'audio' ? 'people who may clean up sound' : 'people who may clean up film'} />;
  return (
    <div className={editor.page}>
      <Status q={q} rows={6}>
        {(d) => <Media key={id} file={d.file} pages={d.pages} kind={kind} tool={tool} reload={q.reload} />}
      </Status>
    </div>
  );
}

function Media({
  file,
  pages,
  kind,
  tool,
  reload,
}: {
  file: File;
  pages: Pages;
  kind: 'audio' | 'video';
  tool: EditorTool;
  reload: () => void;
}): ReactNode {
  const me = useMe();
  const { level } = useStudio();
  const may = level(tool.feature);
  const canRun = may === 'Full' || may === 'Limited' || may === 'Request approval';
  useCrumb(file.name);
  const sibs = useSiblings(file.collectionId, file.id);
  const [manual, setManual] = useState<Manual>({});
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [said, setSaid] = useState('');
  const url = `/api/files/${file.id}/content?inline=1`;
  const run = async (): Promise<void> => {
    setBusy('loading');
    setSaid('');
    try {
      const r = await call(
        features.runJob,
        { fileIds: [file.id], options: { mode: Object.keys(manual).length ? 'manual' : 'auto', ...manual } },
        { n: tool.feature },
      );
      setSaid(
        r.approval
          ? 'This is waiting for an approval before it can start.'
          : r.job?.status === 'not_connected'
            ? 'Saved as a request. No repair engine is connected, so nothing was changed and the original is untouched.'
            : 'Started.',
      );
      setBusy('success');
      window.setTimeout(() => setBusy('idle'), 1500);
    } catch (e) {
      setSaid(say(e));
      setBusy('idle');
    }
  };
  const settings = (
    <RestorePanel
      tool={tool}
      manual={manual}
      onManual={setManual}
      sample={me.sample}
      canRun={canRun}
      busy={busy}
      onRerun={() => void run()}
      onBatch={() => void run()}
    >
      {kind === 'audio' ? <AudioFacts sample={me.sample} /> : <FilmFacts sample={me.sample} />}
    </RestorePanel>
  );
  return (
    <>
      <header className={editor.bar}>
        <h1 tabIndex={-1}>{file.name}</h1>
        <Chip tone="neutral">{kind === 'audio' ? 'Audio studio' : 'Film'}</Chip>
        <span className={editor.where}>{sibs ? `${sibs.name} · file ${sibs.at} of ${sibs.of}` : 'Not in a project'}</span>
        <Link to={`/studio/files/${file.id}/measurements`} className={editor.where}>
          Repair measurements
        </Link>
        <span className={editor.grow} />
        <Button variant="ghost" size="sm" disabled title="There is no repaired copy to reject yet.">
          Reject
        </Button>
        <Button variant="ghost" size="sm" icon="refresh" iconMotion="spin" state={busy} disabled={!canRun} onClick={() => void run()}>
          Re-run
        </Button>
        <Button size="sm" icon="check" disabled title="There is no repaired copy to accept yet.">
          Accept
        </Button>
      </header>
      {said ? (
        <p className={editor.said} role="status">
          {said}
        </p>
      ) : null}
      <div className={editor.body}>
        <div className={styles.main}>
          {kind === 'audio' ? (
            <AudioStage file={file} pages={pages} url={url} sample={me.sample} reload={reload} />
          ) : (
            <FilmStage file={file} url={url} sample={me.sample} />
          )}
        </div>
        {settings}
      </div>
    </>
  );
}

function AudioStage({
  file,
  pages,
  url,
  sample,
  reload,
}: {
  file: File;
  pages: Pages;
  url: string;
  sample: boolean;
  reload: () => void;
}): ReactNode {
  const wave = useWaveform(url);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const total = wave ? wave.seconds : 0;
  const toggle = (): void => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setPlaying(false));
    else a.pause();
  };
  return (
    <>
      <p className={styles.sub}>
        Audio studio
        {wave
          ? ` · ${Math.floor(wave.seconds / 60)} min ${Math.round(wave.seconds % 60)} s · ${wave.channels === 1 ? 'mono' : 'stereo'}, ${Math.round(wave.rate / 1000)} kHz`
          : ''}
      </p>
      <section className={styles.card} aria-label="Waveforms">
        <h2 className={styles.cap}>ORIGINAL</h2>
        {wave ? (
          <Waveform
            peaks={wave.peaks}
            label={`Original recording of ${file.name}`}
            progress={total ? at / total : 0}
            durationSec={total}
            onSeek={(f) => {
              if (audio.current && total) audio.current.currentTime = f * total;
            }}
          />
        ) : (
          <p className={styles.mut}>
            {wave === null ? 'Drawing the waveform.' : 'The shape of this recording could not be drawn here, but it can still be played.'}
          </p>
        )}
        <h2 className={cx(styles.cap, styles.accent)}>ENHANCED</h2>
        {sample && wave ? (
          <Waveform
            peaks={wave.peaks.map((p) => Math.min(1, p * 0.9 + 0.03))}
            label="Enhanced waveform (sample preview)"
            durationSec={total}
          />
        ) : (
          <p className={styles.mut}>Enhanced copy: not connected. No sound repair engine is switched on, so only the original exists.</p>
        )}
        <audio
          ref={audio}
          src={url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
          onEnded={() => setPlaying(false)}
        />
        <div className={styles.player}>
          <button type="button" className={styles.play} onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            <Icon name={playing ? 'pause' : 'play'} size={18} />
          </button>
          <span className={styles.time}>
            {clock(at)} / {wave ? clock(total) : '--:--'}
          </span>
          <span className={editor.grow} />
          <div className={editor.seg} role="group" aria-label="Which to hear">
            <button type="button" aria-pressed="true" className={cx(editor.segBtn, editor.segOn)}>
              Original
            </button>
            <button type="button" className={editor.segBtn} disabled title="There is no enhanced copy to hear yet.">
              Enhanced
            </button>
            <button type="button" className={editor.segBtn} disabled title="There is no enhanced copy to compare yet.">
              A/B
            </button>
          </div>
        </div>
      </section>
      <Transcript file={file} pages={pages} sample={sample} reload={reload} />
    </>
  );
}

function Transcript({ file, pages, sample, reload }: { file: File; pages: Pages; sample: boolean; reload: () => void }): ReactNode {
  const { level } = useStudio();
  const may = level(153) === 'Full' || level(153) === 'Limited';
  const row = pages.find((p) => p.page === 1);
  const [text, setText] = useState(row?.text ?? '');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  useEffect(() => setText(row?.text ?? ''), [row?.text]);
  const save = async (): Promise<void> => {
    setState('loading');
    setProblem('');
    try {
      await call(library.savePage, { text }, { id: file.id, page: 1 });
      reload();
      setState('success');
      window.setTimeout(() => setState('idle'), 1500);
    } catch (e) {
      setProblem(say(e));
      setState('idle');
    }
  };
  return (
    <section className={styles.card} aria-label="Transcript">
      <div className={styles.tHead}>
        <h2>Transcript</h2>
        {sample ? (
          <Chip icon="sparkle" tone="teal">
            Written by AI (sample)
          </Chip>
        ) : (
          <Chip>Typed by a person</Chip>
        )}
        <span className={editor.grow} />
        {sample ? <span className={styles.mut}>Speakers: 2 found (sample)</span> : null}
      </div>
      {sample ? (
        <ol className={styles.lines}>
          {SAMPLE_LINES.map((l) => (
            <li key={l.at}>
              <span className={styles.at}>{l.at}</span>
              <span className={cx(styles.who, l.who === 2 && styles.who2)}>Speaker {l.who}</span>
              <span>{l.text}</span>
              <span className={cx(styles.conf, l.conf < 0.8 && styles.low)}>{l.conf.toFixed(2)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <NotConnected
          what="Speech to words"
          why="No speech engine is switched on, so nothing was written from this recording. You can type the words yourself below."
        />
      )}
      <label className={styles.label} htmlFor="tape-text">
        Words you type
      </label>
      <textarea id="tape-text" className={styles.text} rows={5} value={text} readOnly={!may} onChange={(e) => setText(e.target.value)} />
      <div className={styles.actions}>
        <Button size="sm" variant="ghost" state={state} disabled={!may || text === (row?.text ?? '')} onClick={() => void save()}>
          Save the words
        </Button>
        {!may ? <span className={styles.mut}>Only a checker can change the words.</span> : null}
        {row ? <span className={styles.mut}>Last changed by {row.by || 'someone'}.</span> : null}
      </div>
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
    </section>
  );
}

function AudioFacts({ sample }: { sample: boolean }): ReactNode {
  return (
    <div className={editor.extras}>
      <h3>Quality</h3>
      {sample ? (
        <dl className={editor.q}>
          <dt>Noise floor</dt>
          <dd>-38 to -52 dB</dd>
          <dt>Speech clarity</dt>
          <dd>0.71 to 0.89</dd>
        </dl>
      ) : (
        <NotConnected what="Quality" why="Noise and clarity are measured by a sound repair engine, and none is connected." />
      )}
    </div>
  );
}

function FilmStage({ file, url, sample }: { file: File; url: string; sample: boolean }): ReactNode {
  const isVideo = file.mime.startsWith('video/');
  return (
    <>
      <p className={styles.sub}>
        {file.note ? file.note : 'Film'} {sample ? '' : ''}
      </p>
      <section className={styles.card} aria-label="Film">
        <div className={styles.screen}>
          {isVideo ? (
            <video className={styles.video} src={url} controls preload="metadata" aria-label={`Film ${file.name}`} />
          ) : (
            <img className={styles.video} src={url} alt={`${file.name}: a still frame stands in for the film`} />
          )}
          <span className={styles.over}>Original kept.</span>
          {sample ? <span className={styles.subtitle}>Subtitle (AI, may be wrong): sample line</span> : null}
        </div>
      </section>
      <section className={styles.card} aria-label="Chapters, speech, scenes and signs">
        {sample ? (
          <div className={styles.tracks}>
            {TRACKS.map((t) => (
              <div key={t.name} className={styles.track}>
                <span>{t.name}</span>
                <div className={styles.lane} role="img" aria-label={`${t.name}: ${t.bars.length} marks (sample)`}>
                  {t.bars.map(([a, b]) => (
                    <i key={a} className={styles[t.tone]} style={cssVars({ '--a': `${a}%`, '--w': `${b - a}%` })} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <NotConnected
            what="Chapters, speech, scenes and signs"
            why="They are found by a reading engine, and none is connected, so no mark is drawn."
          />
        )}
      </section>
    </>
  );
}

function FilmFacts({ sample }: { sample: boolean }): ReactNode {
  return (
    <div className={editor.extras}>
      {sample ? (
        <dl className={editor.q}>
          <dt>Date guess</dt>
          <dd>1946 to 1949 (0.71)</dd>
          <dt>Scene count</dt>
          <dd>4</dd>
          <dt>Subtitles</dt>
          <dd>English, check</dd>
        </dl>
      ) : (
        <NotConnected what="Date guess, scenes and subtitles" why="They come from a reading engine, and none is connected." />
      )}
      <div className={styles.exports}>
        <Button size="sm" variant="ghost" icon="download" disabled title="Exporting a repaired film needs a repair engine.">
          Export film
        </Button>
        <Button size="sm" variant="ghost" icon="file" disabled title="Subtitles need a reading engine.">
          Subtitles file
        </Button>
      </div>
    </div>
  );
}
