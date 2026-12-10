import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { call, contentUrl } from '../../api.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { msg, useData } from '../../ui.tsx';
import { Closed } from '../capture/parts.tsx';
import { COMMANDS, SAY, commandOfKey, useVoice, type Command } from './voice.ts';
import s from './SpaceTools.module.css';

/** Hands-free archive mode (11): type and check one page after another by voice, or with the same steps on the keyboard. */
export function HandsFreePage(): ReactNode {
  const level = useLevel();
  const lv = level(11);
  if (lv === undefined) return <PageHeader title="Hands-free archive mode" sub="Opening" />;
  if (lv === 'Hidden') return <Closed title="Hands-free archive mode" tool={11} />;
  return <Work canRun={lv === 'Full' || lv === 'Limited'} />;
}

function Work({ canRun }: { canRun: boolean }): ReactNode {
  const files = useData(() => call(library.files, { limit: 100, offset: 0 }), 'handsfree-files');
  const [fileId, setFileId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const one = useData(() => (fileId ? call(library.file, {}, { id: fileId }) : Promise.resolve(null)), `handsfree-${fileId ?? ''}`);
  const list = (files.data?.files ?? []).filter((f) => f.kind === 'paper' || f.kind === 'photo' || f.kind === 'text');
  const file: FileOut | null = one.data?.file ?? null;
  const pageText = one.data?.pages.find((p) => p.page === page) ?? null;
  const { reload } = one;
  useEffect(() => setText(pageText?.text ?? ''), [pageText?.text, fileId, page]);

  const run = useCallback(
    async (c: Command): Promise<void> => {
      if (c === 'newfile') {
        setFileId(null);
        setPage(1);
        return setSaid('Pick the next file.');
      }
      if (!file) return setSaid('Pick a file first.');
      if (c === 'next') return setPage((p) => Math.min(file.pages, p + 1));
      if (c === 'previous') return setPage((p) => Math.max(1, p - 1));
      try {
        if (c === 'save') {
          await call(library.savePage, { text }, { id: file.id, page });
          setSaid(`Page ${page} saved.`);
        } else {
          await call(library.checkPage, {}, { id: file.id, page });
          setSaid(`Page ${page} marked checked.`);
        }
        reload();
      } catch (e) {
        setSaid(msg(e));
      }
    },
    [file, page, text, reload],
  );
  const voice = useVoice((c) => void run(c));
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const c = commandOfKey(e);
      if (!c) return;
      e.preventDefault();
      void run(c);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run]);

  return (
    <div className={s.page}>
      <PageHeader
        title="Hands-free archive mode"
        sub="Type and check pages without the mouse: say a command, or press its keys."
        actions={
          voice.available ? (
            <Button variant={voice.state === 'listening' ? 'danger' : 'primary'} icon="mic" disabled={!canRun} onClick={voice.toggle}>
              {voice.state === 'listening' ? 'Stop listening' : 'Listen for commands'}
            </Button>
          ) : null
        }
      />
      {voice.available ? null : (
        <NotConnected title="Voice commands: not in this browser">
          This browser has no speech recognition, so it cannot hear commands. Every command below works with its keys instead.
        </NotConnected>
      )}
      {voice.state === 'blocked' ? (
        <p className={s.problem} role="alert">
          The microphone is blocked for this page. Allow it in the address bar, then press Listen again. The keys still work.
        </p>
      ) : null}
      <div className={s.split}>
        <Card as="section" className={s.card}>
          {file ? (
            <>
              <div className={s.between}>
                <h2 className={s.h2}>
                  {file.name}: page {page} of {file.pages}
                </h2>
                <span className={s.state} data-checked={pageText?.state === 'checked'}>
                  {pageText ? (pageText.state === 'checked' ? 'Checked' : 'Typed, not checked') : 'Nothing typed yet'}
                </span>
              </div>
              {file.kind === 'photo' ? <img className={s.pagePic} src={contentUrl(file.id)} alt={`Page ${page} of ${file.name}`} /> : null}
              {file.kind === 'paper' ? (
                <p className={s.hint}>
                  <Link to={`/app/files/${file.id}`}>Open the file</Link> beside this window to see the page.
                </p>
              ) : null}
              <label className={s.field}>
                <span>What the page says</span>
                <textarea rows={10} value={text} disabled={!canRun} onChange={(e) => setText(e.target.value)} />
              </label>
              <div className={s.actions}>
                {COMMANDS.map((c) => (
                  <Button key={c} variant={c === 'save' ? 'primary' : 'ghost'} size="sm" disabled={!canRun} onClick={() => void run(c)}>
                    {SAY[c].words[0]?.toUpperCase()}
                    {SAY[c].words.slice(1)}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className={s.h2}>Pick a file to work on</h2>
              {files.status === 'error' ? <p role="alert">{files.error?.message}</p> : null}
              {list.length === 0 && files.status !== 'loading' ? (
                <p>
                  No pages or photos yet. <Link to="/app/add">Add a file</Link> first.
                </p>
              ) : null}
              <ul className={s.picks}>
                {list.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      className={s.pick}
                      onClick={() => {
                        setFileId(f.id);
                        setPage(1);
                        setSaid('');
                      }}
                    >
                      <b>{f.name}</b> <span>{f.pages === 1 ? '1 page' : `${f.pages} pages`}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className={s.said} role="status" aria-live="polite">
            {said}
          </p>
        </Card>
        <Card as="section" className={s.card}>
          <h2 className={s.h2}>Commands</h2>
          <table className={s.keys}>
            <thead>
              <tr>
                <th scope="col">Say</th>
                <th scope="col">Or press</th>
              </tr>
            </thead>
            <tbody>
              {COMMANDS.map((c) => (
                <tr key={c}>
                  <td>“{SAY[c].words}”</td>
                  <td>
                    <kbd>{SAY[c].key}</kbd>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {voice.heard ? <p className={s.hint}>Last heard: “{voice.heard}”</p> : null}
          <p className={s.hint}>
            Listening uses the speech recognition built into your browser. Some browsers send the sound to their maker to do this; the words
            are not kept by ACTIGEN. A page you type yourself must be checked by a second person.
          </p>
        </Card>
      </div>
    </div>
  );
}
