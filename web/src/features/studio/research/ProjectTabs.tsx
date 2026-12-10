import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { research, type Project } from '../../../../../shared/contract/research.ts';
import { call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { useStudio } from '../context.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Table } from '../kit/Table.tsx';
import kit from '../kit/kit.module.css';
import { day, Field, say, useSaveFile, usePeople } from './common.tsx';
import styles from './research.module.css';

const GAPS = [5, 10, 20, 30, 50];

/** Years with nothing recorded between two events of the same person, and what is still missing for each person. */
export function GapsTab({ p, id, gap, setGap }: { p: Project; id: string; gap: number; setGap: (n: number) => void }): ReactNode {
  const { level } = useStudio();
  const save = useSaveFile();
  const mayRun = level(105) === 'Full' || level(105) === 'Limited';
  const get = (format: 'pdf' | 'docx'): Promise<void> =>
    save(`/api/research/projects/${id}/report?format=${format}`, `What is missing.${format}`);
  return (
    <>
      <Panel
        title="Gaps in their lives"
        aside={
          <Field label="Show gaps of at least">
            {(fid) => (
              <select id={fid} value={gap} onChange={(e) => setGap(Number(e.target.value))}>
                {GAPS.map((g) => (
                  <option key={g} value={g}>
                    {g} years
                  </option>
                ))}
              </select>
            )}
          </Field>
        }
      >
        {p.gaps.length === 0 ? (
          <p className={kit.mutInline}>No person in this project has {p.gapYears} or more years between two recorded events.</p>
        ) : (
          <Table
            caption="Gaps between events"
            rows={p.gaps}
            rowKey={(g) => `${g.personId}-${g.from.year}-${g.to.year}`}
            columns={[
              {
                id: 'person',
                head: 'Person',
                cell: (g) => (
                  <Link className={kit.link} to={`/studio/people/${g.personId}/evidence`}>
                    {g.personName}
                  </Link>
                ),
              },
              { id: 'from', head: 'From', cell: (g) => `${g.from.year}, ${g.from.title}` },
              { id: 'to', head: 'To', cell: (g) => `${g.to.year}, ${g.to.title}` },
              { id: 'years', head: 'Years', end: true, cell: (g) => g.years },
            ]}
          />
        )}
      </Panel>
      <Panel
        title="Brick-wall report: what is still missing"
        aside={
          mayRun ? (
            <span className={styles.buttons}>
              <Button size="sm" variant="ghost" icon="download" onClick={() => void get('pdf')}>
                Download PDF
              </Button>
              <Button size="sm" variant="ghost" icon="download" onClick={() => void get('docx')}>
                Download Word
              </Button>
            </span>
          ) : null
        }
      >
        {p.missing.length === 0 ? (
          <p className={kit.mutInline}>
            Nothing is missing by these rules: parents known, a birth date, dated events, and no fact resting on one source.
          </p>
        ) : (
          <ul className={styles.missing}>
            {p.missing.map((m) => (
              <li key={m.personId}>
                <b>{m.name}</b>
                <ul>
                  {m.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
        <p className={kit.mutInline}>
          Made from the records of this workspace by fixed rules. It lists what is missing; it does not guess the answers.
        </p>
      </Panel>
      <NotConnected
        what="Searching outside records and suggesting where to look"
        why="This needs a search service and a reading engine, and neither is switched on. Nothing outside this workspace is searched."
      />
    </>
  );
}

/** Places the people's events mention, with the name each has today. Editing the list changes only the notes of this project. */
export function PlacesTab({ p, id, reload }: { p: Project; id: string; reload: () => void }): ReactNode {
  const [old, setOld] = useState('');
  const [current, setCurrent] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const put = async (o: string, c: string): Promise<void> => {
    setState('loading');
    setProblem('');
    try {
      await call(research.setPlace, { old: o.trim(), current: c.trim() }, { id });
      setState('success');
      setOld('');
      setCurrent('');
      window.setTimeout(() => {
        setState('idle');
        reload();
      }, 400);
    } catch (e) {
      setProblem(say(e));
      setState('idle');
    }
  };
  return (
    <Panel title="Places and old place names">
      {p.places.length === 0 ? (
        <p className={kit.mutInline}>The people in this project have no events with a place yet.</p>
      ) : (
        <Table
          caption="Places in this project"
          rows={p.places}
          rowKey={(x) => x.place}
          columns={[
            { id: 'place', head: 'Place as written', cell: (x) => <b>{x.place}</b> },
            { id: 'count', head: 'Events', end: true, cell: (x) => x.count },
            { id: 'now', head: 'Called today', cell: (x) => x.current ?? <span className={kit.mutInline}>Not noted</span> },
            {
              id: 'do',
              head: 'Do',
              cell: (x) =>
                p.may.edit ? (
                  <span className={styles.rowTools}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setOld(x.place);
                        setCurrent(x.current ?? '');
                      }}
                    >
                      Edit
                      <span className={kit.cap}> {x.place}</span>
                    </Button>
                    {x.current ? (
                      <Button size="sm" variant="quiet" onClick={() => void put(x.place, '')}>
                        Remove note
                        <span className={kit.cap}> for {x.place}</span>
                      </Button>
                    ) : null}
                  </span>
                ) : null,
            },
          ]}
        />
      )}
      {p.may.edit ? (
        <form
          className={styles.form}
          onSubmit={(e: SyntheticEvent) => {
            e.preventDefault();
            void put(old, current);
          }}
        >
          <div className={styles.formRow}>
            <Field label="Old place name">
              {(fid) => <input id={fid} required maxLength={120} value={old} onChange={(e) => setOld(e.target.value)} />}
            </Field>
            <Field label="What it is called today">
              {(fid) => <input id={fid} required maxLength={120} value={current} onChange={(e) => setCurrent(e.target.value)} />}
            </Field>
          </div>
          {problem ? (
            <p className={styles.err} role="alert">
              {problem}
            </p>
          ) : null}
          <div className={styles.buttons}>
            <Button type="submit" state={state} disabled={!old.trim() || !current.trim()}>
              Save the name
            </Button>
          </div>
        </form>
      ) : (
        <p className={kit.mutInline}>Your role can read the place list but not change it.</p>
      )}
      <p className={kit.mutInline}>This list is typed in by people. No map or place service is used.</p>
    </Panel>
  );
}

/** Notes and tasks of the team. */
export function DiaryTab({ p, id, reload }: { p: Project; id: string; reload: () => void }): ReactNode {
  const me = useMe();
  const [kind, setKind] = useState<'note' | 'task'>('note');
  const [body, setBody] = useState('');
  const [who, setWho] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const add = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem('');
    try {
      await call(research.addNote, { kind, body: body.trim(), personId: who || null }, { id });
      setState('success');
      setBody('');
      window.setTimeout(() => {
        setState('idle');
        reload();
      }, 400);
    } catch (err) {
      setProblem(say(err));
      setState('idle');
    }
  };
  const tick = async (nid: string, done: boolean): Promise<void> => {
    setProblem('');
    try {
      await call(research.setNote, { done }, { id: nid });
      reload();
    } catch (err) {
      setProblem(say(err));
    }
  };
  const remove = async (nid: string): Promise<void> => {
    setProblem('');
    try {
      await call(research.removeNote, {}, { id: nid });
      reload();
    } catch (err) {
      setProblem(say(err));
    }
  };
  return (
    <Panel title="Diary: notes and tasks">
      {p.may.edit ? (
        <form className={styles.form} onSubmit={(e) => void add(e)}>
          <div className={styles.formRow}>
            <Field label="What is it?">
              {(fid) => (
                <select id={fid} value={kind} onChange={(e) => setKind(e.target.value === 'task' ? 'task' : 'note')}>
                  <option value="note">A note</option>
                  <option value="task">A task to do</option>
                </select>
              )}
            </Field>
            <Field label="About which person? (optional)">
              {(fid) => (
                <select id={fid} value={who} onChange={(e) => setWho(e.target.value)}>
                  <option value="">Nobody in particular</option>
                  {p.people.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <Field label={kind === 'task' ? 'What needs to be done?' : 'What did you find or think?'}>
            {(fid) => <textarea id={fid} required rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />}
          </Field>
          <div className={styles.buttons}>
            <Button type="submit" state={state} disabled={!body.trim()}>
              {kind === 'task' ? 'Add task' : 'Add note'}
            </Button>
          </div>
        </form>
      ) : (
        <p className={kit.mutInline}>Your role can read the diary but not add to it.</p>
      )}
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
      {p.notes.length === 0 ? (
        <p className={kit.mutInline}>Nothing has been written yet.</p>
      ) : (
        <ul className={styles.notes}>
          {p.notes.map((n) => (
            <li key={n.id} className={styles.noteRow} data-done={n.done || undefined}>
              {n.kind === 'task' ? (
                <input
                  type="checkbox"
                  className={styles.check}
                  checked={n.done}
                  disabled={!p.may.edit}
                  aria-label={`Done: ${n.body}`}
                  onChange={(e) => void tick(n.id, e.target.checked)}
                />
              ) : (
                <Chip tone="neutral">Note</Chip>
              )}
              <span>
                <p className={styles.body}>{n.body}</p>
                <small>
                  {n.by}, {day(n.at)}
                  {n.personName ? `. About ${n.personName}` : ''}
                  {n.done && n.doneBy ? `. Done by ${n.doneBy}` : ''}
                </small>
              </span>
              {p.may.edit && (n.by === me.name || me.baseRole === 'Admin') ? (
                <Button size="sm" variant="quiet" onClick={() => void remove(n.id)}>
                  Remove
                  <span className={kit.cap}>: {n.body.slice(0, 30)}</span>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** The people of this project. */
export function MembersTab({ p, id, reload }: { p: Project; id: string; reload: () => void }): ReactNode {
  const all = usePeople();
  const [who, setWho] = useState('');
  const [problem, setProblem] = useState('');
  const mine = new Set(p.people.map((x) => x.id));
  const act = async (run: () => Promise<unknown>): Promise<void> => {
    setProblem('');
    try {
      await run();
      setWho('');
      reload();
    } catch (e) {
      setProblem(say(e));
    }
  };
  return (
    <Panel title="Members: the people this project is about">
      {p.people.length === 0 ? (
        <p className={kit.mutInline}>No people yet. Add the people you are researching.</p>
      ) : (
        <Table
          caption="People in this project"
          rows={p.people}
          rowKey={(x) => x.id}
          columns={[
            {
              id: 'name',
              head: 'Person',
              cell: (x) => (
                <Link className={kit.link} to={`/studio/people/${x.id}/evidence`}>
                  {x.name}
                </Link>
              ),
            },
            { id: 'lived', head: 'Lived', cell: (x) => (x.born || x.died ? `${x.born || '?'} to ${x.died || '?'}` : 'Dates not added') },
            { id: 'conflicts', head: 'Open conflicts', end: true, cell: (x) => x.conflicts },
            {
              id: 'do',
              head: 'Do',
              cell: (x) =>
                p.may.edit ? (
                  <Button size="sm" variant="quiet" onClick={() => void act(() => call(research.removePerson, {}, { id, pid: x.id }))}>
                    Remove
                    <span className={kit.cap}> {x.name}</span>
                  </Button>
                ) : null,
            },
          ]}
        />
      )}
      {p.may.edit ? (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            if (who) void act(() => call(research.addPerson, { personId: who }, { id }));
          }}
        >
          <Field label="Add a person">
            {(fid) => (
              <select id={fid} value={who} onChange={(e) => setWho(e.target.value)}>
                <option value="">Choose a person</option>
                {(all.data ?? [])
                  .filter((x) => !mine.has(x.id))
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                      {x.born ? `, born ${x.born}` : ''}
                    </option>
                  ))}
              </select>
            )}
          </Field>
          <div className={styles.buttons}>
            <Button type="submit" disabled={!who}>
              Add to project
            </Button>
          </div>
        </form>
      ) : null}
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
    </Panel>
  );
}
