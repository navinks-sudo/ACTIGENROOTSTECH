import { useRef, useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { features } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import { useFileCrumb, useStudio } from '../context.tsx';
import { FileResults } from '../files/FileResults.tsx';
import { Workbench } from '../../audio/Workbench.tsx';
import { RestorePanel, type Manual } from '../editor/RestorePanel.tsx';
import { AUDIO_TOOL, FILM_TOOL, type EditorTool } from '../editor/tools.ts';
import { useSiblings } from '../editor/useSiblings.ts';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import { TRACKS } from './data.ts';
import editor from '../editor/editor.module.css';
import styles from './media.module.css';

type File = Out<typeof library.file>['file'];
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-12 (a tape) and S5-24 (a film): the recording or the film, what a repair would change, and the words or scenes found in it. */
export function MediaPage({ params, kind }: { params: StudioParams; kind: 'audio' | 'video' }): ReactNode {
  const id = params.id ?? '';
  const tool = kind === 'audio' ? AUDIO_TOOL : FILM_TOOL;
  const { level, ready } = useStudio();
  const q = useResource(() => call(library.file, {}, { id }), `media-${id}`);
  if (ready && level(tool.feature) === 'Hidden')
    return <Closed who={kind === 'audio' ? 'people who may clean up sound' : 'people who may clean up film'} />;
  return (
    <div className={editor.page}>
      <Status q={q} rows={6}>
        {(d) => <Media key={id} file={d.file} kind={kind} tool={tool} />}
      </Status>
    </div>
  );
}

function Media({ file, kind, tool }: { file: File; kind: 'audio' | 'video'; tool: EditorTool }): ReactNode {
  const me = useMe();
  const { level } = useStudio();
  const may = level(tool.feature);
  const canRun = may === 'Full' || may === 'Limited' || may === 'Request approval';
  useFileCrumb(file);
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
      {kind === 'audio' ? <AudioFacts /> : <FilmFacts sample={me.sample} />}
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
        <Link to="/studio/audio" className={editor.where}>
          All recordings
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
          {kind === 'audio' ? <AudioStage file={file} /> : <FilmStage file={file} url={url} sample={me.sample} />}
        </div>
        {settings}
      </div>
      <FileResults fileId={file.id} />
    </>
  );
}

/** S5-12: the recording with its words, speakers, chapters and named moments (Module 4). */
function AudioStage({ file }: { file: File }): ReactNode {
  return <Workbench file={file} view="studio" />;
}

function AudioFacts(): ReactNode {
  return (
    <div className={editor.extras}>
      <h3>Quality</h3>
      <p className={styles.mut}>The sound is measured from the file itself: see "How this was made" beside the transcript.</p>
    </div>
  );
}

function FilmStage({ file, url, sample }: { file: File; url: string; sample: boolean }): ReactNode {
  const isVideo = file.mime.startsWith('video/');
  const film = useRef<HTMLVideoElement>(null);
  return (
    <>
      <p className={styles.sub}>
        {file.note ? file.note : 'Film'} {sample ? '' : ''}
      </p>
      <section className={styles.card} aria-label="Film">
        <div className={styles.screen}>
          {isVideo ? (
            <video ref={film} className={styles.video} src={url} controls preload="metadata" aria-label={`Film ${file.name}`} />
          ) : (
            <img className={styles.video} src={url} alt={`${file.name}: a still frame stands in for the film`} />
          )}
          <span className={styles.over}>Original kept.</span>
          {sample ? <span className={styles.subtitle}>Subtitle (AI, may be wrong): sample line</span> : null}
        </div>
      </section>
      <section className={styles.card} aria-label="Scenes and signs">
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
          <NotConnected what="Scenes and signs" why="They are found by a reading engine, and none is connected, so no mark is drawn." />
        )}
      </section>
      {isVideo ? <Workbench file={file} view="studio" player={film} /> : null}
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
        <Button
          size="sm"
          variant="ghost"
          icon="file"
          disabled
          title="Subtitles are exported under the transcript, from the words typed for the sound track."
        >
          Subtitles file
        </Button>
      </div>
    </div>
  );
}
