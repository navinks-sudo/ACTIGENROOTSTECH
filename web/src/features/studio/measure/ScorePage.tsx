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
import { Icon } from '../../../ui/Icon.tsx';
import { Legend, TAG_TONE } from '../catalogue/Legend.tsx';
import { useCrumb, useDarkShell, useStudio } from '../context.tsx';
import { CompareSlider } from '../editor/CompareSlider.tsx';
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
import { AUTOTUNE, RESTORE_TOOLS, SAMPLE_TOOL } from './data.ts';
import kit from '../kit/kit.module.css';
import styles from './measure.module.css';

const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
type Mode = 'slider' | 'side' | 'spots';

/** S5-30: every restoration tool as a step, with the settings it used and a before-and-after score. Scores exist only when a restoring engine has run; here they are samples, and the page says so. */
export function ScorePage({ params }: { params: StudioParams }): ReactNode {
  useDarkShell();
  const id = params.id ?? '';
  const { level, ready } = useStudio();
  const q = useResource(() => call(library.file, {}, { id }), `score-${id}`);
  if (ready && level(14) === 'Hidden') return <Closed who="people who may restore files" />;
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(d) => <Score file={d.file} />}
      </Status>
    </div>
  );
}

function Score({ file }: { file: Out<typeof library.file>['file'] }): ReactNode {
  const me = useMe();
  const { level } = useStudio();
  const sample = me.sample;
  useCrumb(file.name);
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
      cell: (r) => (sample ? SAMPLE_TOOL[r.no]?.settings : <span className={styles.mut}>default</span>),
    },
    {
      id: 'meas',
      header: 'Measured',
      phoneHidden: true,
      cell: (r) => (sample ? SAMPLE_TOOL[r.no]?.measured : <span className={styles.mut}>not measured</span>),
    },
    {
      id: 'ba',
      header: 'Before to after',
      cell: (r) =>
        sample && SAMPLE_TOOL[r.no] ? (
          <span className={styles.num}>
            {SAMPLE_TOOL[r.no]?.before} to <b className={styles.good}>{SAMPLE_TOOL[r.no]?.after}</b>
          </span>
        ) : (
          <span className={styles.mut}>none yet</span>
        ),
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
          {sample ? <Chip tone="amber">Tool numbers are samples</Chip> : null}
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
        <section className={styles.pic} aria-label="Picture">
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
              {sample ? (
                <img className={styles.tuned} src={picture} alt={`${file.name}, after the tools (sample preview)`} />
              ) : (
                <p className={styles.mut}>No cleaned copy yet. Run the clean-up to make one.</p>
              )}
            </div>
          ) : sample ? (
            <CompareSlider src={picture} alt={file.name} width="100%" />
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
                <h2>{sample ? 'Run summary (sample)' : 'Run summary'}</h2>
                <div className={styles.big}>
                  <div>
                    <b>{sample ? '0.61 to 0.86' : 'not measured'}</b>
                    <span>quality score</span>
                  </div>
                  <div>
                    <b>{sample ? '4' : '0'}</b>
                    <span>tools ran</span>
                  </div>
                  <div>
                    <b>{sample ? '3' : String(later)}</b>
                    <span>tools not built</span>
                  </div>
                </div>
                <dl className={styles.kv}>
                  <dt>Auto-tune loop</dt>
                  <dd>{sample ? 'try, score, keep the best' : 'not connected'}</dd>
                  <dt>Rounds used</dt>
                  <dd>{sample ? '2 of 5' : 'none'}</dd>
                  <dt>Best round</dt>
                  <dd>{sample ? '2' : 'none'}</dd>
                </dl>
                <Chip tone="ok" icon="shield">
                  Original kept as fallback
                </Chip>
                <p className={styles.mut}>If no round beats the original by 0.05, the original is kept and the file is flagged.</p>
              </section>
            )}
            <section className={styles.card} aria-label="Auto-tune log">
              <h2>Auto-tune log</h2>
              {latest ? (
                <TuneLog r={latest} />
              ) : sample ? (
                <ol className={styles.log}>
                  {AUTOTUNE.map((r) => (
                    <li key={r.round}>
                      <span className={styles.mut}>Round {r.round}</span>
                      <span>{r.what}</span>
                      <span className={styles.num}>{r.score}</span>
                    </li>
                  ))}
                </ol>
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
              facts={[`Tool ${r.no}`, sample ? (SAMPLE_TOOL[r.no]?.measured ?? '') : 'not measured']}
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
      <p className={styles.mut}>
        {sample
          ? 'Pictures are public-domain samples; the second picture is made on screen to show the idea.'
          : 'The original is never changed. Numbers appear here when a restoring engine has run.'}
      </p>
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
