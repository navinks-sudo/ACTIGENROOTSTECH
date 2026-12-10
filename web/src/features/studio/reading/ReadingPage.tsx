import { useEffect, useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { FaceBoxes } from '../../record/FaceBoxes.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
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
      <Status q={q} rows={6}>
        {(d) => <Reader file={d.file} pages={d.pages} reload={q.reload} />}
      </Status>
    </div>
  );
}

function Reader({
  file,
  pages,
  reload,
}: {
  file: Out<typeof library.file>['file'];
  pages: Out<typeof library.file>['pages'];
  reload: () => void;
}): ReactNode {
  useCrumb(file.name);
  const { level } = useStudio();
  const may = level(153) === 'Full' || level(153) === 'Limited';
  const total = Math.max(file.pages, pages.length, 1);
  const [page, setPage] = useState(1);
  const row = pages.find((p) => p.page === page);
  const [text, setText] = useState(row?.text ?? '');
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  useEffect(() => {
    setText(row?.text ?? '');
    setProblem('');
  }, [page, row?.text]);
  const run = async (f: () => Promise<unknown>): Promise<void> => {
    setBusy('loading');
    setProblem('');
    try {
      await f();
      reload();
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
            <Button variant="ghost" icon="flag" onClick={() => navigate(`/studio/files/${file.id}/checks`)}>
              Reading checks
            </Button>
          </>
        }
      />
      <div className={styles.split}>
        <Panel title="Page">
          {shows ? (
            <img className={styles.page} src={`/api/files/${file.id}/content?inline=1`} alt={`Page ${page} of ${file.name}`} />
          ) : (
            <p className={kit.empty}>This kind of file has no page picture here.</p>
          )}
        </Panel>
        <Panel
          title="Text"
          aside={
            row ? (
              <Chip tone={row.state === 'checked' ? 'ok' : 'amber'}>{row.state === 'checked' ? 'Checked' : 'Draft'}</Chip>
            ) : (
              <Chip>Empty</Chip>
            )
          }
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
              onClick={() => void run(() => call(library.checkPage, {}, { id: file.id, page }))}
            >
              Mark checked
            </Button>
            {!may ? <span className={kit.mutInline}>Only a checker can change the text.</span> : null}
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
      <FaceBoxes file={file} />
    </>
  );
}
