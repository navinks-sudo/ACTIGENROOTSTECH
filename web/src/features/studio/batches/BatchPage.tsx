import { useEffect, useState, type ReactNode } from 'react';
import { studio, type StudioBatchDetail, type StudioBatchFile } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { EnginesPanel } from '../../engines/EnginesPanel.tsx';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Link, navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { Icon } from '../../../ui/Icon.tsx';
import { PROJECTS, useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import { ago, kindWords } from '../projects/derive.ts';
import type { StudioParams } from '../routes.ts';
import styles from './batches.module.css';
import { isWorking } from './PageChip.tsx';
import { PagesPanel } from './PagesPanel.tsx';

type Mark = 'done' | 'check' | 'wait' | 'none';
const MARK: Record<Mark, { icon: 'check' | 'alert' | null; word: string }> = {
  done: { icon: 'check', word: 'Done' },
  check: { icon: 'alert', word: 'Needs a check' },
  wait: { icon: null, word: 'Waiting' },
  none: { icon: null, word: 'Not available' },
};
const STEPS = ['Upload', 'Restore', 'Read', 'Tags', 'Faces', 'Review', 'Export'] as const;
type Step = (typeof STEPS)[number];

/** What is true of one file at one step, from the records alone. Restore, Tags, Faces and Export have no engine behind them yet. */
function markOf(f: StudioBatchFile, step: Step): Mark {
  const typed = f.checkedPages + f.draftPages;
  if (step === 'Upload') return 'done';
  if (step === 'Read') return f.pages > 0 && typed >= f.pages ? 'done' : 'wait';
  if (step === 'Review') return f.draftPages > 0 ? 'check' : f.pages > 0 && f.checkedPages >= f.pages ? 'done' : 'wait';
  return 'none';
}
const nowWords = (f: StudioBatchFile, batch: StudioBatchDetail['batch']): string =>
  f.draftPages > 0
    ? `Check ${f.draftPages} ${f.draftPages === 1 ? 'page' : 'pages'}`
    : f.pages > 0 && f.checkedPages >= f.pages
      ? 'Done'
      : batch.status === 'not_connected'
        ? 'Not started: no reading engine'
        : batch.status === 'queued'
          ? 'Waiting its turn'
          : batch.status === 'failed'
            ? 'Did not finish'
            : 'Working';
const picture = (f: StudioBatchFile): string | null => (f.mime.startsWith('image/') ? `/api/files/${f.id}/content?inline=1` : null);

function Glyph({ mark }: { mark: Mark }): ReactNode {
  const m = MARK[mark];
  return (
    <span className={styles.mark} data-mark={mark} role="img" aria-label={m.word}>
      {m.icon ? <Icon name={m.icon} size={16} /> : mark === 'none' ? '–' : '·'}
    </span>
  );
}

/** S5-03: one batch, file by file. Every mark is worked out from the records; the engine's own progress and worker lanes show only when an engine is connected. */
export function BatchPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const [live, setLive] = useState(false);
  // every 3 seconds while any page is still being worked on, otherwise every 15
  const q = useResource(() => call(studio.batch, {}, { id }), `studio-batch-${id}`, live ? 3_000 : 15_000);
  const running = q.data?.pages.some((p) => isWorking(p.state)) === true;
  useEffect(() => setLive(running), [running]);
  const me = useMe();
  useCrumb(
    q.data ? `Batch of ${q.data.batch.featureName}` : 'Batch',
    q.data?.project ? [PROJECTS, { label: q.data.project.name, to: `/studio/projects/${q.data.project.id}` }] : [PROJECTS],
  );
  const mayCompare = me.platform['engines.compare.choose'] !== undefined && me.platform['engines.compare.choose'] !== 'Hidden';
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(d) => {
          const b = d.batch;
          const pages = d.files.reduce((n, f) => n + f.pages, 0);
          const checked = d.files.reduce((n, f) => n + Math.min(f.checkedPages, f.pages), 0);
          const percent = pages === 0 ? 0 : Math.round((checked / pages) * 100);
          const done = d.files.filter((f) => f.pages > 0 && f.checkedPages >= f.pages).length;
          const toCheck = d.files.filter((f) => f.draftPages > 0).length;
          const rest = d.files.length - done - toCheck;
          const pct = (n: number): number => (d.files.length === 0 ? 0 : (n / d.files.length) * 100);
          const columns: Column<StudioBatchFile>[] = [
            {
              id: 'name',
              header: 'File',
              sortValue: (f) => f.name,
              cell: (f) => (
                <Link className={kit.link} to={`/studio/files/${f.id}/read`}>
                  {f.name}
                </Link>
              ),
            },
            ...STEPS.map((s): Column<StudioBatchFile> => ({
              id: s.toLowerCase(),
              header: s,
              phoneHidden: s !== 'Read' && s !== 'Review',
              cell: (f) => <Glyph mark={markOf(f, s)} />,
            })),
            { id: 'now', header: 'Now', align: 'end', sortValue: (f) => nowWords(f, b), cell: (f) => nowWords(f, b) },
          ];
          return (
            <>
              <PageHeader
                title={`Batch of ${b.featureName}`}
                sub={`${d.files.length} ${d.files.length === 1 ? 'file' : 'files'}${d.hidden > 0 ? `, and ${d.hidden} you may not see` : ''} · started ${ago(b.created, Date.now())}${d.project ? ` · ${d.project.name}` : ''}`}
                actions={
                  <>
                    <Button variant="ghost" icon="grid" onClick={() => navigate(`/studio/batches/${id}/files`)}>
                      See the files
                    </Button>
                    <Button icon="upload" onClick={() => navigate('/studio/intake')}>
                      Add files
                    </Button>
                  </>
                }
              />
              {d.pages.length > 0 ? <PagesPanel d={d} reload={q.reload} /> : null}
              <div className={styles.split}>
                <Panel title="Each file, step by step">
                  <Collection
                    id="studio-batch-steps"
                    label={`Files in the batch of ${b.featureName}`}
                    items={d.files}
                    getKey={(f) => f.id}
                    getLabel={(f) => f.name}
                    columns={columns}
                    defaultView="table"
                    onOpen={(f) => navigate(`/studio/files/${f.id}/read`)}
                    empty={<p>This batch has no files you may see.</p>}
                    renderCard={(f) => (
                      <CollectionCard
                        icon="file"
                        picture={picture(f)}
                        badge={<Chip tone={f.draftPages > 0 ? 'amber' : 'neutral'}>{nowWords(f, b)}</Chip>}
                        title={f.name}
                        facts={[kindWords([f.kind]), `${f.pages} ${f.pages === 1 ? 'page' : 'pages'}`]}
                      />
                    )}
                    renderThumb={(f) => <CollectionThumb icon="file" picture={picture(f)} caption={f.name} />}
                  />
                  <p className={kit.cap}>
                    Restore, Tags, Faces and Export are shown as not available until those steps have an engine behind them.
                  </p>
                </Panel>
                <div className={styles.side}>
                  <Panel title="Overall">
                    <p className={styles.big}>
                      {percent}% <span>of {pages} pages checked by a person</span>
                    </p>
                    <ProgressBar value={percent} label="Pages checked by a person" />
                    <ProgressBar value={pct(done)} label={`Done: ${done} files`} tone="ok" />
                    <ProgressBar value={pct(toCheck)} label={`To check: ${toCheck} files`} tone="amber" />
                    <ProgressBar value={pct(rest)} label={`Not started: ${rest} files`} tone="blue" />
                  </Panel>
                  <Panel title="Worker lanes">
                    <NotConnected
                      what="Worker lanes"
                      why="They show how many pages each reading step is working on. That needs a reading engine, and none is switched on for this workspace."
                    />
                  </Panel>
                  {b.status === 'failed' || b.status === 'not_connected' ? (
                    <section
                      className={styles.failed}
                      aria-label={b.status === 'failed' ? 'This batch did not finish' : 'This batch has not started'}
                    >
                      <Icon name="alert" size={18} />
                      <div>
                        <b>{b.status === 'failed' ? 'This batch did not finish' : 'This batch has not started'}</b>
                        <p>{b.message}</p>
                      </div>
                    </section>
                  ) : null}
                </div>
              </div>
              {mayCompare && d.project ? (
                <Panel title="Reading engines for this project">
                  <EnginesPanel collectionId={d.project.id} pages={pages} compareHref={`/studio/projects/${d.project.id}/compare`} />
                </Panel>
              ) : mayCompare ? (
                <Panel title="Reading engines">
                  <p>
                    These files are in more than one project. Choosing engines is done for one project at a time, from the Configuration tab
                    of that project.
                  </p>
                </Panel>
              ) : null}
            </>
          );
        }}
      </Status>
    </div>
  );
}
