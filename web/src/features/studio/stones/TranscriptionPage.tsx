import { useEffect, useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { useFileCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import kit from '../kit/kit.module.css';
import styles from './stones.module.css';

type File = Out<typeof library.file>['file'];
type Pages = Out<typeof library.file>['pages'];
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-20: the words typed from one stone, shown letter by letter. A person types and checks them; reading the carving and scoring each letter need an engine that is not connected. */
export function TranscriptionPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const { level, ready } = useStudio();
  const q = useResource(async () => {
    const one = await call(library.file, {}, { id });
    const near = one.file.collectionId
      ? await call(library.files, { collection: one.file.collectionId, kind: 'photo', limit: 200, offset: 0 })
      : null;
    return { ...one, ids: (near?.files ?? []).map((f) => f.id) };
  }, `stone-${id}`);
  if (ready && level(3) === 'Hidden') return <Closed who="people who may work on headstones" />;
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(d) => <Transcription key={id} file={d.file} pages={d.pages} ids={d.ids} reload={q.reload} />}
      </Status>
    </div>
  );
}

function Transcription({ file, pages, ids, reload }: { file: File; pages: Pages; ids: string[]; reload: () => void }): ReactNode {
  useFileCrumb(file);
  const { level } = useStudio();
  const may = level(153) === 'Full' || level(153) === 'Limited' || level(3) === 'Full';
  const row = pages.find((p) => p.page === 1);
  const [text, setText] = useState(row?.text ?? '');
  const [pick, setPick] = useState<{ line: number; at: number } | null>(null);
  const [own, setOwn] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  useEffect(() => setText(row?.text ?? ''), [row?.text]);
  const lines = text.split('\n');
  const at = ids.indexOf(file.id);
  const go = (to: number): void => {
    const next = ids[to];
    if (next) navigate(`/studio/stones/${next}/transcription`);
  };
  const save = async (check: boolean): Promise<void> => {
    setState('loading');
    setProblem('');
    try {
      await call(library.savePage, { text }, { id: file.id, page: 1 });
      if (check) await call(library.checkPage, {}, { id: file.id, page: 1 });
      reload();
      setState('success');
      window.setTimeout(() => setState('idle'), 1500);
    } catch (e) {
      setProblem(say(e));
      setState('idle');
    }
  };
  const use = (): void => {
    if (!pick) return;
    const next = lines.map((l, i) => (i === pick.line ? `${l.slice(0, pick.at)}${own}${l.slice(pick.at + 1)}` : l));
    setText(next.join('\n'));
    setPick(null);
    setOwn('');
  };
  const letter = pick ? lines[pick.line]?.charAt(pick.at) : '';
  return (
    <>
      <PageHeader
        title={`Transcription: ${file.name}`}
        sub="Words typed from the stone. Pick a letter to correct it."
        actions={
          <>
            <Button variant="ghost" disabled={at <= 0} onClick={() => go(at - 1)}>
              Previous
            </Button>
            <Button variant="ghost" disabled={at < 0 || at >= ids.length - 1} onClick={() => go(at + 1)}>
              Next stone
            </Button>
            <Button icon="check" state={state} disabled={!may || !text.trim()} onClick={() => void save(true)}>
              Save and mark checked
            </Button>
          </>
        }
      />
      <div className={styles.tcols}>
        <Panel title="Stone">
          <img className={styles.stone} src={`/api/files/${file.id}/content?inline=1`} alt={`Photograph of ${file.name}`} />
        </Panel>
        <div className={styles.stack}>
          <Panel
            title="Letters"
            aside={
              <Chip tone={row?.state === 'checked' ? 'ok' : 'amber'}>
                {row?.state === 'checked' ? 'Checked' : row?.text ? 'Needs check' : 'Not read'}
              </Chip>
            }
          >
            {text.trim() ? (
              <div className={styles.letters}>
                {lines.map((l, i) => (
                  <div key={i}>
                    <h3>{`LINE ${i + 1}`}</h3>
                    <div className={styles.tiles}>
                      {Array.from(l).map((ch, k) =>
                        ch === ' ' ? (
                          <span key={k} className={styles.gap} aria-hidden="true" />
                        ) : (
                          <button
                            key={k}
                            type="button"
                            className={styles.tile}
                            aria-pressed={pick?.line === i && pick.at === k}
                            aria-label={`Line ${i + 1}, letter ${k + 1}: ${ch}`}
                            onClick={() => {
                              setPick({ line: i, at: k });
                              setOwn(ch);
                            }}
                          >
                            {ch}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className={kit.mutInline}>Nothing has been typed from this stone yet. Type what you can read below.</p>
            )}
            <label className={kit.mutInline} htmlFor="stone-text">
              Words you type, one line for each row of the carving
            </label>
            <textarea
              id="stone-text"
              className={styles.area}
              rows={6}
              value={text}
              readOnly={!may}
              onChange={(e) => setText(e.target.value)}
            />
            <div className={styles.nav}>
              <Button size="sm" variant="ghost" disabled={!may || text === (row?.text ?? '')} onClick={() => void save(false)}>
                Save the words
              </Button>
              {row ? <span className={kit.mutInline}>Last changed by {row.by || 'someone'}.</span> : null}
              {!may ? <span className={kit.mutInline}>Only a checker can change the words.</span> : null}
            </div>
            {problem ? (
              <p className={kit.problemText} role="alert">
                {problem}
              </p>
            ) : null}
          </Panel>
        </div>
        <div className={styles.stack}>
          <Panel title="Selected letter">
            {pick ? (
              <>
                <p className={kit.mutInline}>{`Line ${pick.line + 1}, letter ${pick.at + 1}: ${letter}`}</p>
                <label className={kit.mutInline} htmlFor="stone-own">
                  Type your own
                </label>
                <input id="stone-own" className={styles.area} maxLength={1} value={own} onChange={(e) => setOwn(e.target.value)} />
                <div className={styles.nav}>
                  <Button size="sm" disabled={!may || !own} onClick={use}>
                    {own ? `Use ${own}` : 'Use'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!may}
                    onClick={() => {
                      setOwn('?');
                    }}
                  >
                    Cannot tell
                  </Button>
                </div>
              </>
            ) : (
              <p className={kit.mutInline}>Pick a letter to correct it.</p>
            )}
            <NotConnected
              what="Other letters it could be"
              why="They come from a reading engine, and none is connected, so no confidence is measured."
            />
          </Panel>
          <Panel title="Structured fields">
            <NotConnected what="Surname, died, age and symbols" why="They are picked out by a reading engine, and none is connected." />
          </Panel>
        </div>
      </div>
    </>
  );
}
