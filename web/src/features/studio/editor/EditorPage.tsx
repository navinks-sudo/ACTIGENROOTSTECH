import { useMemo, useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { features } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { Link, navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { useCrumb, useDarkShell, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import { HistoryView, SideBySideView, SliderView } from './Views.tsx';
import { RestorePanel, type Manual } from './RestorePanel.tsx';
import { PAGE_TOOL, type EditorTool } from './tools.ts';
import { useSiblings } from './useSiblings.ts';
import styles from './editor.module.css';

export type EditorView = 'slider' | 'side' | 'history';
type FileResp = Out<typeof library.file>;

const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
const TABS = [
  { id: 'slider', label: 'Slider' },
  { id: 'side', label: 'Side by side' },
  { id: 'history', label: 'History' },
] as const;
const PATH: Record<EditorView, string> = { slider: 'edit', side: 'edit/side-by-side', history: 'edit/history' };
export const editorPath = (id: string, view: EditorView, tool: EditorTool): string =>
  `/studio/${tool.id === 'stone' ? 'stones' : 'files'}/${id}/${PATH[view]}`;

/** S5-04, S5-05, S5-06 (the page editor) and S5-19 (the headstone editor): one dark screen with three views of the same file. */
export function EditorPage({ params, view, tool = PAGE_TOOL }: { params: StudioParams; view: EditorView; tool?: EditorTool }): ReactNode {
  useDarkShell();
  const id = params.id ?? '';
  const { level, ready } = useStudio();
  const q = useResource(() => call(library.file, {}, { id }), `edit-${id}`);
  if (ready && level(tool.feature) === 'Hidden') return <Closed who="people who may restore files" />;
  return (
    <div className={styles.page}>
      <Status q={q} rows={6}>
        {(d) => <Editor key={`${id}-${tool.id}`} d={d} view={view} tool={tool} />}
      </Status>
    </div>
  );
}

function Editor({ d, view, tool }: { d: FileResp; view: EditorView; tool: EditorTool }): ReactNode {
  const { file, pages } = d;
  const me = useMe();
  const { level } = useStudio();
  const can = level(tool.feature);
  const canRun = can === 'Full' || can === 'Limited' || can === 'Request approval';
  useCrumb(file.name);
  const [manual, setManual] = useState<Manual>({});
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [said, setSaid] = useState('');
  const sibs = useSiblings(file.collectionId, file.id);
  const jobs = useResource(() => call(features.jobs, {}, { n: tool.feature }), `edit-jobs-${tool.feature}`);
  const mine = useMemo(() => (jobs.data?.jobs ?? []).filter((j) => j.fileIds.includes(file.id)), [jobs.data, file.id]);
  const draft = pages.some((p) => p.state === 'draft');
  const word = draft
    ? 'Needs review'
    : file.pages > 0 && pages.length >= file.pages && pages.every((p) => p.state === 'checked')
      ? 'Accepted'
      : 'Not read yet';
  const picture = file.mime.startsWith('image/') ? `/api/files/${file.id}/content?inline=1` : null;

  const run = async (fileIds: string[]): Promise<void> => {
    setBusy('loading');
    setSaid('');
    try {
      const options = Object.fromEntries(Object.entries(manual).map(([k, v]) => [k, v] as const));
      const r = await call(
        features.runJob,
        { fileIds, options: { mode: Object.keys(options).length ? 'manual' : 'auto', ...options } },
        { n: tool.feature },
      );
      jobs.reload();
      setSaid(
        r.approval
          ? 'This is waiting for an approval before it can start.'
          : r.job?.status === 'not_connected'
            ? 'Saved as a request. No restoring engine is connected, so nothing was changed and the original is untouched.'
            : 'Started.',
      );
      setBusy('success');
      window.setTimeout(() => setBusy('idle'), 1500);
    } catch (e) {
      setSaid(say(e));
      setBusy('idle');
    }
  };
  const batch = async (): Promise<void> => {
    if (!file.collectionId) return void run([file.id]);
    const all = await call(library.files, { collection: file.collectionId, limit: 50 }).catch(() => null);
    await run(all ? all.files.filter((f) => f.kind === file.kind).map((f) => f.id) : [file.id]);
  };
  const settings = (
    <RestorePanel
      tool={tool}
      manual={manual}
      onManual={setManual}
      sample={me.sample}
      canRun={canRun}
      busy={busy}
      onRerun={() => void run([file.id])}
      onBatch={() => void batch()}
    >
      {view === 'slider' && tool.id === 'stone' ? <StoneExtras sample={me.sample} /> : null}
    </RestorePanel>
  );
  return (
    <>
      <header className={styles.bar}>
        <h1 tabIndex={-1}>{file.name}</h1>
        <Chip tone={word === 'Accepted' ? 'ok' : word === 'Needs review' ? 'amber' : 'neutral'}>{word}</Chip>
        <span className={styles.where}>{sibs ? `${sibs.name} · file ${sibs.at} of ${sibs.of}` : 'Not in a project'}</span>
        {tool.id === 'page' ? (
          <Link to={`/studio/files/${file.id}/restoration`} className={styles.where}>
            Tool scores
          </Link>
        ) : null}
        <span className={styles.grow} />
        <Tabs
          label="View"
          idBase="ed"
          value={view}
          onChange={(v) => navigate(editorPath(file.id, TABS.find((t) => t.id === v)?.id ?? 'slider', tool))}
          items={TABS}
        />
        <Button variant="ghost" size="sm" disabled title="There is no enhanced copy to reject yet.">
          Reject
        </Button>
        <Button
          variant="ghost"
          size="sm"
          icon="refresh"
          iconMotion="spin"
          state={busy}
          disabled={!canRun}
          onClick={() => void run([file.id])}
        >
          Re-run
        </Button>
        <Button size="sm" icon="check" disabled title="There is no enhanced copy to accept yet.">
          Accept
        </Button>
      </header>
      {said ? (
        <p className={styles.said} role="status">
          {said}
        </p>
      ) : null}
      <div className={styles.body}>
        {view === 'slider' ? <SliderView file={file} picture={picture} sample={me.sample} settings={settings} /> : null}
        {view === 'side' ? <SideBySideView file={file} picture={picture} sample={me.sample} /> : null}
        {view === 'history' ? (
          <HistoryView file={file} picture={picture} sample={me.sample} jobs={mine} onRerun={() => void run([file.id])} canRun={canRun} />
        ) : null}
      </div>
      {!canRun ? <NotConnected what="Re-run" why="Your role may look at this file but not start a run." /> : null}
    </>
  );
}

function StoneExtras({ sample }: { sample: boolean }): ReactNode {
  const [az, setAz] = useState(-32);
  const [hi, setHi] = useState(14);
  return (
    <div className={styles.extras}>
      <h3>Light direction</h3>
      <svg
        viewBox="-60 -60 120 120"
        width="112"
        height="112"
        role="img"
        aria-label={`Virtual light from ${az} degrees across, ${hi} degrees high`}
      >
        <circle r="50" className={styles.dial} />
        <circle r="30" className={styles.dialIn} />
        <line x1="0" y1="0" x2={Math.sin((az * Math.PI) / 180) * 44} y2={-Math.cos((az * Math.PI) / 180) * 44} className={styles.needle} />
        <circle cx={Math.sin((az * Math.PI) / 180) * 44} cy={-Math.cos((az * Math.PI) / 180) * 44} r="5" className={styles.sun} />
      </svg>
      <label className={styles.mini}>
        <span>Azimuth</span>
        <input
          type="range"
          min={-180}
          max={180}
          value={az}
          onChange={(e) => setAz(Number(e.currentTarget.value))}
          aria-label="Azimuth in degrees"
        />
        <output>{az} deg</output>
      </label>
      <label className={styles.mini}>
        <span>Height</span>
        <input
          type="range"
          min={0}
          max={90}
          value={hi}
          onChange={(e) => setHi(Number(e.currentTarget.value))}
          aria-label="Height in degrees"
        />
        <output>{hi} deg</output>
      </label>
      <h3>Quality{sample ? ' (sample)' : ''}</h3>
      {sample ? (
        <dl className={styles.q}>
          <dt>Carving contrast</dt>
          <dd>0.28 to 0.71</dd>
          <dt>Legibility</dt>
          <dd>0.62 to 0.84</dd>
        </dl>
      ) : (
        <NotConnected what="Quality scores" why="They are measured by a restoring engine, and none is connected." />
      )}
    </div>
  );
}
