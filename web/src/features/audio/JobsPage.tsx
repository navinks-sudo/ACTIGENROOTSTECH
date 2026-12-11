import { useState, type ReactNode } from 'react';
import { clock } from '../../../../shared/audioText.ts';
import { audio, AUDIO_STATE_WORDS, type Hit } from '../../../../shared/contract/audio.ts';
import { library } from '../../../../shared/contract/library.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { msg, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip, type ChipTone } from '../../ui/Chip.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useCrumb, useStudio } from '../studio/context.tsx';
import { useResource } from '../studio/hooks.ts';
import { Status } from '../studio/kit/Status.tsx';
import s from './Audio.module.css';
import editor from '../studio/editor/editor.module.css';

const TONE: Record<string, ChipTone> = { done: 'ok', needs_review: 'amber', failed: 'red', cancelled: 'neutral' };

/** Studio: every recording's job with where it stands, a batch start, and a search that returns the moment the words were said. */
export function AudioJobsPage(): ReactNode {
  useCrumb('Recordings');
  const { level, ready } = useStudio();
  const q = useResource(() => call(audio.jobs, {}), 'audio-jobs', 3000);
  const files = useResource(
    () => Promise.all([call(library.files, { kind: 'tape', limit: 200 }), call(library.files, { kind: 'film', limit: 200 })]),
    'audio-files',
  );
  const toast = useToast();
  const lv = useLevel();
  const canRun = lv(43) === 'Full' || lv(43) === 'Limited';
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [text, setText] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  if (ready && level(43) === 'Hidden') return <p className={s.hint}>Recordings are not part of your role.</p>;
  const start = async (): Promise<void> => {
    setState('loading');
    try {
      const r = await call(audio.start, { fileIds: [...picked], settings: { languages: ['en'], speakers: true, improve: 'auto' } });
      toast(`${r.jobs.length} ${r.jobs.length === 1 ? 'job' : 'jobs'} started${r.batchId ? ' as one batch' : ''}.`);
      setPicked(new Set());
      q.reload();
      setState('success');
      window.setTimeout(() => setState('idle'), 1200);
    } catch (e) {
      toast(msg(e));
      setState('idle');
    }
  };
  const search = async (): Promise<void> => {
    if (!text.trim()) return setHits(null);
    try {
      setHits((await call(audio.search, { q: text.trim() })).hits);
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <div className={editor.page}>
      <header className={editor.bar}>
        <h1 tabIndex={-1}>Recordings</h1>
        <Chip icon="wave">Speech to words: not connected, typed by hand</Chip>
      </header>
      <div className={s.jobs}>
        <form
          className={s.panel}
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <h3>Find the moment something was said</h3>
          <div className={s.formRow}>
            <label className={s.find}>
              <Icon name="search" size={15} />
              <span className={s.vh}>Words to find</span>
              <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Words in any transcript" />
            </label>
            <Button size="sm" type="submit" variant="ghost">
              Find
            </Button>
          </div>
          {hits ? (
            hits.length ? (
              <ul className={s.hits}>
                {hits.map((h) => (
                  <li key={h.segmentId}>
                    <Link to={`/studio/audio/${h.fileId}?t=${h.fromMs}`}>
                      <b>{clock(h.fromMs)}</b>
                      <span className={s.small}>{h.fileName}</span>
                      <span>{h.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.small} role="status">
                Not said in any transcript you may open.
              </p>
            )
          ) : null}
        </form>

        {canRun ? (
          <div className={s.panel}>
            <h3>Start several recordings as one batch</h3>
            <Status q={files} rows={2}>
              {([tapes, films]) => {
                const all = [...tapes.files, ...films.files];
                return all.length ? (
                  <>
                    <div className={s.pick}>
                      {all.map((f) => (
                        <label key={f.id}>
                          <input
                            type="checkbox"
                            checked={picked.has(f.id)}
                            onChange={(e) => {
                              const n = new Set(picked);
                              if (e.target.checked) n.add(f.id);
                              else n.delete(f.id);
                              setPicked(n);
                            }}
                          />
                          <Icon name={f.kind === 'film' ? 'video' : 'mic'} size={15} />
                          {f.name}
                        </label>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      icon="play"
                      state={state}
                      disabled={picked.size === 0 || picked.size > 50}
                      onClick={() => void start()}
                    >
                      {picked.size ? `Start ${picked.size}` : 'Choose recordings'}
                    </Button>
                  </>
                ) : (
                  <p className={s.small}>No recordings or films in this space yet.</p>
                );
              }}
            </Status>
          </div>
        ) : null}

        <div className={s.panel}>
          <h3>Jobs</h3>
          <Status q={q} rows={4}>
            {(d) =>
              d.jobs.length ? (
                <table className={s.jobTable}>
                  <thead>
                    <tr>
                      <th>Recording</th>
                      <th>Where it stands</th>
                      <th>Progress</th>
                      <th>Lines</th>
                      <th>Started by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.jobs.map((j) => (
                      <tr key={j.id}>
                        <td>
                          <Link to={`/studio/audio/${j.fileId}`}>{j.fileName}</Link>
                          {j.batchId ? <span className={s.small}> · batch</span> : null}
                        </td>
                        <td>
                          <Chip tone={TONE[j.status] ?? 'teal'}>{AUDIO_STATE_WORDS[j.status]}</Chip>
                        </td>
                        <td>
                          <span
                            className={s.mini}
                            role="progressbar"
                            aria-valuenow={j.progress}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${j.fileName}: ${j.progress} percent`}
                          >
                            <i style={cssVars({ '--v': j.progress / 100 })} />
                          </span>
                        </td>
                        <td>{j.segments}</td>
                        <td>{j.by}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className={s.small}>No recording has been started yet. Open a recording, or choose several above.</p>
              )
            }
          </Status>
        </div>
      </div>
    </div>
  );
}
