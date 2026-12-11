import { useEffect, useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { studio } from '../../../../../shared/contract/studio.ts';
import { PageChip } from '../batches/PageChip.tsx';
import { ApiError, call } from '../../../api.ts';
import { navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { useToast } from '../../../ui/Toast.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { PhotoPanels } from '../../photos/PhotoDetails.tsx';
import { useFileCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { FileResults } from '../files/FileResults.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import kit from '../kit/kit.module.css';
import styles from './reading.module.css';

const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-08: the page beside its text. The text is what a person typed or confirmed; nothing is read by a machine until a reading engine is connected. */
export function ReadingPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const q = useResource(() => call(library.file, {}, { id }), `read-${id}`);
  return (
    <div className={kit.page}>
      <Status q={q} rows={6} missing="This file is not here.">
        {(d) => <Reader file={d.file} pages={d.pages} steps={d.steps} reload={q.reload} />}
      </Status>
    </div>
  );
}

function Reader({
  file,
  pages,
  steps,
  reload,
}: {
  file: Out<typeof library.file>['file'];
  pages: Out<typeof library.file>['pages'];
  steps: Out<typeof library.file>['steps'];
  reload: () => void;
}): ReactNode {
  useFileCrumb(file);
  const { level } = useStudio();
  const may = level(153) === 'Full' || level(153) === 'Limited';
  const total = Math.max(file.pages, pages.length, 1);
  const [page, setPage] = useState(1);
  const row = pages.find((p) => p.page === page);
  const step = steps.find((p) => p.page === page);
  const mayRun = level(152) === 'Full' || level(152) === 'Limited';
  const [text, setText] = useState(row?.text ?? '');
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  useEffect(() => {
    setText(row?.text ?? '');
    setProblem('');
  }, [page, row?.text]);
  const me = useMe();
  const toast = useToast();
  const home = file.collectionId
    ? `/studio/${me.accountType === 'archives' ? 'collections' : 'projects'}/${file.collectionId}`
    : '/studio/files';
  const run = async (f: () => Promise<unknown>, done = ''): Promise<void> => {
    setBusy('loading');
    setProblem('');
    try {
      await f();
      reload();
      // after a step is done, offer the next place to go
      if (done)
        toast(done, {
          tone: 'ok',
          action:
            page < total
              ? { label: `Go to page ${page + 1}`, onAction: () => setPage(page + 1) }
              : {
                  label: file.collectionId ? `Back to the ${me.accountType === 'archives' ? 'collection' : 'project'}` : 'Back to Files',
                  onAction: () => navigate(home),
                },
        });
      setBusy('success');
      window.setTimeout(() => setBusy('idle'), 1500);
    } catch (e) {
      setProblem(say(e));
      setBusy('idle');
    }
  };
  const shows = file.kind === 'photo' || file.kind === 'paper';
  return (
    <>
      <PageHeader
        title={file.name}
        sub={`${total} ${total === 1 ? 'page' : 'pages'} · ${row ? (row.state === 'checked' ? 'This page is checked' : 'This page is a draft') : 'No text on this page yet'}`}
        actions={
          <>
            {total > 1 ? (
              <Tabs
                label="Page"
                idBase="pg"
                value={String(page)}
                onChange={(v) => setPage(Number(v))}
                items={Array.from({ length: Math.min(total, 12) }, (_x, i) => ({ id: String(i + 1), label: `Page ${i + 1}` }))}
              />
            ) : null}
            {mayRun ? (
              <Button
                variant="ghost"
                icon="play"
                onClick={() =>
                  void run(async () => {
                    const r = await call(studio.startRun, { fileIds: [file.id] });
                    navigate(`/studio/batches/${r.batch.id}`);
                  })
                }
              >
                {steps.length > 0 ? 'Run the pages again' : 'Run the pages'}
              </Button>
            ) : null}
            <Button variant="ghost" icon="wand" onClick={() => navigate(`/studio/files/${file.id}/edit`)}>
              Repair
            </Button>
            <Button variant="ghost" icon="flag" onClick={() => navigate(`/studio/files/${file.id}/checks`)}>
              Reading checks
            </Button>
          </>
        }
      />
      <div className={styles.split}>
        <Panel title="Page" aside={step ? <PageChip state={step.state} /> : <Chip>Not run yet</Chip>}>
          <dl className={styles.facts}>
            <div>
              <dt>Where it stands</dt>
              <dd>{step ? step.reason || 'No problems.' : 'This page has not been through a run.'}</dd>
            </div>
            {step && step.ruleFailures.length > 0 ? (
              <div>
                <dt>Project rules not met</dt>
                <dd>{step.ruleFailures.join(', ')}</dd>
              </div>
            ) : null}
            <div>
              <dt>How sure</dt>
              <dd>Not connected. No reading engine says how sure it is.</dd>
            </div>
            <div>
              <dt>Model and version</dt>
              <dd>Not connected. No model read this page.</dd>
            </div>
          </dl>
          {step?.notCleaned ? <p className={styles.flag}>Not cleaned: the original was used.</p> : null}
          {shows ? (
            <img className={styles.page} src={`/api/files/${file.id}/content?inline=1`} alt={`Page ${page} of ${file.name}`} />
          ) : (
            <p className={kit.empty}>This kind of file has no page picture here.</p>
          )}
        </Panel>
        <Panel
          title="Text"
          aside={row ? <Chip tone={row.state === 'checked' ? 'ok' : 'amber'}>{row.state === 'checked' ? 'Checked' : 'Draft'}</Chip> : null}
        >
          <label className={styles.label} htmlFor="page-text">
            Text of page {page}
          </label>
          <textarea
            id="page-text"
            className={styles.text}
            value={text}
            readOnly={!may}
            onChange={(e) => setText(e.target.value)}
            rows={16}
          />
          <div className={styles.actions}>
            <Button
              size="sm"
              variant="ghost"
              state={busy}
              disabled={!may || text === (row?.text ?? '')}
              onClick={() => void run(() => call(library.savePage, { text }, { id: file.id, page }))}
            >
              Save the text
            </Button>
            <Button
              size="sm"
              disabled={!may || !row || row.state === 'checked'}
              onClick={() => void run(() => call(library.checkPage, {}, { id: file.id, page }), `Page ${page} is checked.`)}
            >
              Mark checked
            </Button>
            {!may ? (
              <span className={kit.mutInline}>Only a checker can change the text.</span>
            ) : !row ? (
              <span className={kit.mutInline}>Type or save text first.</span>
            ) : null}
          </div>
          {problem ? (
            <p className={kit.problemText} role="alert">
              {problem}
            </p>
          ) : null}
          {row ? (
            <p className={kit.mutInline}>Last changed by {row.by || 'someone'}.</p>
          ) : (
            <NotConnected
              what="Reading"
              why="No reading engine is switched on for this workspace yet, so nothing was read from this page. Type the text yourself, or connect an engine."
            />
          )}
        </Panel>
      </div>
      <FileResults fileId={file.id} />
      <PhotoPanels file={file} studio />
    </>
  );
}
