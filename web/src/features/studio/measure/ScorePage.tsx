import { useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { features } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { studio2 } from '../../../../../shared/contract/studio2.ts';
import { ApiError, call } from '../../../api.ts';
import { navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, Dialog, type Column } from '../../../ui/index.ts';
import { cx } from '../../../ui/cx.ts';
import { Icon } from '../../../ui/Icon.tsx';
import { Legend, TAG_TONE } from '../catalogue/Legend.tsx';
import { useFileCrumb, useStudio } from '../context.tsx';
import { useSiblings } from '../editor/useSiblings.ts';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import { newStep, newStepId } from '../workflows/steps.ts';
import { CleanPanel, History, ResultReport, TuneLog } from './RestoreStudio.tsx';
import { Compare } from '../../record/Compare.tsx';
import { restoration } from '../../../../../shared/contract/restoration.ts';
import { RESTORE_TOOLS } from './data.ts';
import kit from '../kit/kit.module.css';
import styles from './measure.module.css';

const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
type Mode = 'slider' | 'side' | 'spots';

/** S5-30: every restoration tool as a step, with the settings it used and a before-and-after score. Scores exist only when a restoring engine has run; until then the page says "not measured yet" and shows no made-up number. */
export function ScorePage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const { level, ready } = useStudio();
  const q = useResource(() => call(library.file, {}, { id }), `score-${id}`);
  if (ready && level(14) === 'Hidden') return <Closed who="people who may restore files" />;
  return (
    <div className={kit.page}>
      <Status q={q} rows={6} missing="This file is not here.">
        {(d) => <Score file={d.file} />}
      </Status>
    </div>
  );
}

function Score({ file }: { file: Out<typeof library.file>['file'] }): ReactNode {
  const me = useMe();
  const { level } = useStudio();
  useFileCrumb(file);
  const sibs = useSiblings(file.collectionId, file.id);
  const cat = useResource(() => call(features.list, {}), 'score-catalogue');
  const [mode, setMode] = useState<Mode>('slider');
  const [said, setSaid] = useState('');
  const [naming, setNaming] = useState(false);
  const [wfName, setWfName] = useState('');
  const [wfBusy, setWfBusy] = useState(false);
  const [wfSaid, setWfSaid] = useState('');
  const lv = level(14);
  const studioView = lv === 'Full' || lv === 'Limited';
  const res = useResource(
    () => call(restoration.results, { view: studioView ? 'studio' : 'simple', page: 1 }, { id: file.id }),
    `restoration-${file.id}-${studioView ? 's' : 'p'}`,
  );
  const history = res.data?.history ?? [];
  const [picked, setPicked] = useState('');
  const [reviewing, setReviewing] = useState<'' | 'accept' | 'reject'>('');
  const latest = history.find((r) => r.id === picked) ?? history[0] ?? null;
  const review = async (decision: 'accept' | 'reject'): Promise<void> => {
    if (!latest) return;
    setReviewing(decision);
    setSaid('');
    try {
      await call(restoration.review, { decision, note: '' }, { rid: latest.id });
      setSaid(
        decision === 'accept'
          ? 'Accepted. This copy is the one shown.'
          : 'Rejected. The original is shown again; the copy stays in the history.',
      );
      res.reload();
    } catch (e) {
      setSaid(say(e));
    }
    setReviewing('');
  };
  const canReview = studioView && latest?.decision === 'enhanced';
  const shown = studioView ? null : (res.data?.shown ?? null);
  const mayFlow = me.platform['approvals.configure'] === 'Full';
  const picture = file.mime.startsWith('image/') ? `/api/files/${file.id}/content?inline=1` : null;
  const rows = (cat.data?.features ?? []).filter((f) => RESTORE_TOOLS.includes(f.no) && f.level !== 'Hidden');
  const later = rows.filter((r) => r.tag === 'Later').length;
  const run = async (n: number): Promise<void> => {
    setSaid('');
    try {
      const r = await call(features.runJob, { fileIds: [file.id], options: {} }, { n });
      setSaid(
        r.approval
          ? 'Waiting for an approval before it can start.'
          : r.job?.status === 'not_connected'
            ? 'Saved as a request. No restoring engine is connected, so nothing was changed.'
            : 'Started.',
      );
    } catch (e) {
      setSaid(say(e));
    }
  };
  // The tools of this page, in order, become a workflow: Upload, one Restoration step for each tool, then Review.
  const saveFlow = async (): Promise<void> => {
    setWfBusy(true);
    setWfSaid('');
    try {
      await call(studio2.addWorkflow, {
        name: wfName.trim(),
        steps: [
          newStep('upload'),
          ...rows.filter((r) => r.tag !== 'Later').map((r) => ({ ...newStep('restore'), id: newStepId(), note: r.name.slice(0, 120) })),
          newStep('review'),
        ],
      });
      navigate('/studio/workflows');
    } catch (e) {
      setWfSaid(say(e));
    }
    setWfBusy(false);
  };
  const columns: Column<(typeof rows)[number]>[] = [
    { id: 'no', header: 'No.', sortValue: (r) => r.no, cell: (r) => <span className={styles.no}>{r.no}</span> },
    { id: 'tool', header: 'Tool', sortValue: (r) => r.name, cell: (r) => <b>{r.name}</b> },
    { id: 'state', header: 'State', sortValue: (r) => r.tag, cell: (r) => <Chip tone={TAG_TONE[r.tag]}>{r.tag}</Chip> },
    {
      id: 'set',
      header: 'Settings used',
      phoneHidden: true,
      cell: () => <span className={styles.mut}>default</span>,
    },
    {
      id: 'meas',
      header: 'Measured',
      phoneHidden: true,
      cell: () => <span className={styles.mut}>not measured yet</span>,
    },
    {
      id: 'ba',
      header: 'Before to after',
      cell: () => <span className={styles.mut}>not measured yet</span>,
    },
    {
      id: 'on',
      header: 'On this file',
      cell: (r) =>
        r.tag === 'Later' ? (
          <Chip>Not built</Chip>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => void run(r.no)}>
            Run
          </Button>
        ),
    },
  ];
  return (
    <>
      <header className={styles.head}>
        <div>
          <h1 tabIndex={-1}>Restoration tools: settings and scores</h1>
          <p>Every tool is a step in the workflow. Each one records its settings and a before and after score.</p>
        </div>
        <div className={styles.headEnd}>
          <Button
            variant="ghost"
            size="sm"
            icon="flow"
            disabled={!mayFlow || rows.length === 0}
            title={mayFlow ? undefined : 'Only an Admin can save a workflow.'}
            onClick={() => {
              setWfName(`Restoration for ${file.name}`.slice(0, 80));
              setWfSaid('');
              setNaming(true);
            }}
          >
            Save as workflow
          </Button>
        </div>
      </header>
      <div className={styles.fileLine}>
        <b>{file.name}</b>
        <span>{sibs ? `${sibs.name}, file ${sibs.at} of ${sibs.of}` : 'Not in a project'}</span>
      </div>
      <div className={styles.cols}>
        <section className={cx(styles.pic, 'dark')} aria-label="Picture">
          {!picture ? (
            <p className={styles.mut}>This kind of file has no picture here.</p>
          ) : !studioView ? (
            // the simple view: the copy that is shown, its label, and the original one drag away; no scores or steps
            shown?.image ? (
              <Compare before={picture} after={shown.image} alt={file.name} afterLabel={shown.label} />
            ) : (
              <img className={styles.solo} src={picture} alt={file.name} />
            )
          ) : mode === 'spots' ? (
            <NotConnected what="Spots found" why="Marking spots needs a restoring engine, and none is connected." />
          ) : latest?.image && mode === 'slider' ? (
            <Compare
              before={picture}
              after={latest.image}
              alt={file.name}
              afterLabel={
                latest.review === 'rejected'
                  ? 'Rejected: the original is shown'
                  : latest.decision === 'enhanced'
                    ? latest.label
                    : 'Not kept'
              }
            />
          ) : latest?.image && mode === 'side' ? (
            <div className={styles.pair}>
              <img src={picture} alt={`${file.name}, original`} />
              <img src={latest.image} alt={`${file.name}, ${latest.label.toLowerCase()} copy`} />
            </div>
          ) : mode === 'side' ? (
            <div className={styles.pair}>
              <img src={picture} alt={`${file.name}, original`} />
              <p className={styles.mut}>No cleaned copy yet. Run the clean-up to make one.</p>
            </div>
          ) : (
            <>
              <img className={styles.solo} src={picture} alt={file.name} />
              <p className={styles.mut}>No cleaned copy yet. Run the clean-up beside it to compare.</p>
            </>
          )}
          {studioView ? (
            <div className={styles.picBar}>
              <div className={styles.seg} role="group" aria-label="View">
                {(
                  [
                    ['Slider', 'slider'],
                    ['Side by side', 'side'],
                    ['Spots found', 'spots'],
                  ] as const
                ).map(([label, k]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={mode === k}
                    className={mode === k ? styles.segOn : styles.segBtn}
                    onClick={() => setMode(k)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className={styles.grow} />
              <Button
                size="sm"
                variant="ghost"
                icon="x"
                state={reviewing === 'reject' ? 'loading' : 'idle'}
                disabled={!canReview || latest?.review === 'rejected'}
                title={canReview ? undefined : 'There is no cleaned copy to reject.'}
                onClick={() => void review('reject')}
              >
                Reject
              </Button>
              <Button
                size="sm"
                icon="check"
                state={reviewing === 'accept' ? 'loading' : 'idle'}
                disabled={!canReview || latest?.review === 'accepted'}
                title={canReview ? undefined : 'There is no cleaned copy to accept.'}
                onClick={() => void review('accept')}
              >
                Accept
              </Button>
            </div>
          ) : null}
        </section>
        {studioView ? null : (
          <div className={styles.cards}>
            <section className={styles.card} aria-label="What is shown">
              <div className={styles.cardHead}>
                <h2>What is shown</h2>
                <Chip tone={shown ? 'teal' : 'neutral'} icon={shown ? 'wand' : 'shield'}>
                  {shown?.label ?? 'Original'}
                </Chip>
              </div>
              <p className={styles.mut}>
                {shown
                  ? 'A cleaned copy is shown. Drag the handle to see the original, which is never changed.'
                  : 'The original is shown. No cleaned copy has been kept for it.'}
              </p>
            </section>
          </div>
        )}
        {studioView ? (
          <div className={styles.cards}>
            {picture && studioView ? (
              <CleanPanel file={file} src={picture} mayRun={lv === 'Full'} latest={latest} onDone={() => (setPicked(''), res.reload())} />
            ) : null}
            {latest ? <ResultReport r={latest} /> : null}
            {history.length > 1 ? (
              <section className={styles.card} aria-label="Earlier results">
                <h2>Earlier results</h2>
                <History rows={history} picked={latest?.id ?? ''} onPick={setPicked} />
              </section>
            ) : null}
            {latest ? null : (
              <section className={styles.card} aria-label="Run summary">
                <h2>Run summary</h2>
                <NotConnected what="Scores" why="The restoring engine reports these numbers once it has run on this file." />
                <p className={styles.mut}>
                  {later === 1 ? '1 tool is not built yet.' : `${later} tools are not built yet.`} The original is always kept.
                </p>
              </section>
            )}
            <section className={styles.card} aria-label="Auto-tune log">
              <h2>Auto-tune log</h2>
              {latest ? (
                <TuneLog r={latest} />
              ) : (
                <NotConnected
                  what="Auto-tune"
                  why="It runs rounds on a restoring engine, and none is connected, so no round has been tried."
                />
              )}
            </section>
          </div>
        ) : null}
      </div>
      {said ? (
        <p className={styles.said} role="status">
          <Icon name="check" size={14} /> {said}
        </p>
      ) : null}
      <section className={styles.tools} aria-label="Tools">
        <Collection
          id="studio-restoration-tools"
          label="Restoration tools"
          items={rows}
          getKey={(r) => String(r.no)}
          getLabel={(r) => r.name}
          columns={columns}
          defaultView="table"
          renderCard={(r) => (
            <CollectionCard
              icon="wand"
              badge={<Chip tone={TAG_TONE[r.tag]}>{r.tag}</Chip>}
              title={r.name}
              facts={[`Tool ${r.no}`, 'not measured yet']}
            />
          )}
          renderThumb={(r) => (
            <CollectionThumb
              picture={picture}
              icon="wand"
              badge={<Chip tone={TAG_TONE[r.tag]}>{r.tag}</Chip>}
              caption={`${r.no} ${r.name}`}
            />
          )}
        />
      </section>
      <Legend />
      <p className={styles.mut}>The original is never changed. Numbers appear here when a restoring engine has run.</p>
      <Dialog
        open={naming}
        onClose={() => setNaming(false)}
        title="Save these steps as a workflow"
        note="It starts with Upload, has one Restoration step for each tool above that is built, and ends with Review. You can change it on the Workflows page."
        buttons={
          <>
            <Button variant="ghost" onClick={() => setNaming(false)}>
              Cancel
            </Button>
            <Button state={wfBusy ? 'loading' : 'idle'} disabled={!wfName.trim()} onClick={() => void saveFlow()}>
              Save workflow
            </Button>
          </>
        }
      >
        <label className={kit.mutInline} htmlFor="wf-save-name">
          Name of the workflow
        </label>
        <input id="wf-save-name" className={kit.select} value={wfName} maxLength={80} onChange={(e) => setWfName(e.target.value)} />
        {wfSaid ? (
          <p className={kit.problemText} role="alert">
            {wfSaid}
          </p>
        ) : null}
      </Dialog>
    </>
  );
}
