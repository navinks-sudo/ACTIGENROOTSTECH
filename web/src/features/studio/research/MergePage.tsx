import { useState, type ReactNode } from 'react';
import { research, type MergeRecord, type Side } from '../../../../../shared/contract/research.ts';
import { call } from '../../../api.ts';
import { Link, navigate, useRoute } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import kit from '../kit/kit.module.css';
import { day, Field, say, usePeople } from './common.tsx';
import styles from './research.module.css';

type Choice = 'keep' | 'remove';
type Picks = { name: Choice; born: Choice; died: Choice; notes: Choice };
const FIELD_ROWS: { id: keyof Picks; label: string }[] = [
  { id: 'name', label: 'Name' },
  { id: 'born', label: 'Born' },
  { id: 'died', label: 'Died' },
  { id: 'notes', label: 'Notes' },
];

/** S5-22: two profiles that may be one person. A person chooses, field by field, what to keep; the merge is kept in history and can be undone. */
export function MergePage(): ReactNode {
  useCrumb('Merge two profiles', [{ label: 'People', to: '/studio/people' }]);
  const { query } = useRoute();
  const a = query.get('a') ?? '';
  const b = query.get('b') ?? '';
  const [version, setVersion] = useState(0);
  return (
    <div className={kit.page}>
      {a && b ? (
        <Compare a={a} b={b} onMerged={() => setVersion((v) => v + 1)} />
      ) : (
        <>
          <PageHeader
            title="Merge two profiles"
            sub={
              <>
                Find people who may be the same person, then choose what to keep. <StatusWord word="Working" />
              </>
            }
          />
          <Pairs a={a} />
        </>
      )}
      <History key={version} />
    </div>
  );
}

/** Suggested pairs, and a way to choose two people by hand. */
function Pairs({ a }: { a: string }): ReactNode {
  const q = useResource(() => call(research.pairs, {}), 'research-pairs');
  const who = usePeople();
  const [first, setFirst] = useState(a);
  const [second, setSecond] = useState('');
  const options = who.data ?? [];
  return (
    <>
      <Panel title="Possible duplicates" aside={<span className={kit.mutInline}>Found by comparing names, dates and places</span>}>
        <Status q={q} rows={3}>
          {(d) =>
            d.pairs.length === 0 ? (
              <p className={kit.mutInline}>
                No possible duplicates found.
                {d.dismissed ? ` ${d.dismissed} ${d.dismissed === 1 ? 'pair was' : 'pairs were'} marked "not the same".` : ''}
              </p>
            ) : (
              <ul className={styles.pairs}>
                {d.pairs.map((p) => (
                  <li key={`${p.a.id}-${p.b.id}`} className={styles.pairRow}>
                    <span className={styles.src}>
                      <b>
                        {p.a.name} and {p.b.name}
                      </b>
                      <span>{p.reasons.join(', ')}</span>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="compare"
                      onClick={() => navigate(`/studio/people/merge?a=${p.a.id}&b=${p.b.id}`)}
                    >
                      Compare
                    </Button>
                  </li>
                ))}
              </ul>
            )
          }
        </Status>
      </Panel>
      <Panel title="Choose two people yourself">
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            if (first && second && first !== second) navigate(`/studio/people/merge?a=${first}&b=${second}`);
          }}
        >
          <div className={styles.formRow}>
            <Field label="First profile">
              {(id) => (
                <select id={id} value={first} onChange={(e) => setFirst(e.target.value)}>
                  <option value="">Choose a person</option>
                  {options.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.born ? `, born ${p.born}` : ''}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Second profile">
              {(id) => (
                <select id={id} value={second} onChange={(e) => setSecond(e.target.value)}>
                  <option value="">Choose a person</option>
                  {options
                    .filter((p) => p.id !== first)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.born ? `, born ${p.born}` : ''}
                      </option>
                    ))}
                </select>
              )}
            </Field>
          </div>
          <div className={styles.buttons}>
            <Button type="submit" disabled={!first || !second || first === second}>
              Compare these two
            </Button>
          </div>
        </form>
      </Panel>
    </>
  );
}

const card = (s: Side, label: string): ReactNode => (
  <Panel title={label}>
    <div className={styles.profile}>
      <h3>{s.name}</h3>
      <dl>
        <dt>Profile</dt>
        <dd>
          {s.code}
          {s.sample ? ' (sample)' : ''}
        </dd>
        <dt>Born</dt>
        <dd>{s.born || 'Not added'}</dd>
        <dt>Died</dt>
        <dd>{s.died || 'Not added'}</dd>
        <dt>Events</dt>
        <dd>{s.events}</dd>
        <dt>Files linked</dt>
        <dd>{s.files}</dd>
        <dt>Other spellings</dt>
        <dd>{s.spellings}</dd>
        <dt>Facts with sources</dt>
        <dd>{s.facts}</dd>
      </dl>
      <Link className={kit.link} to={`/studio/people/${s.id}/evidence`}>
        See their evidence
      </Link>
    </div>
  </Panel>
);

function Compare({ a, b, onMerged }: { a: string; b: string; onMerged: () => void }): ReactNode {
  const me = useMe();
  const q = useResource(() => call(research.mergeView, { a, b }), `merge-${a}-${b}`);
  const [picks, setPicks] = useState<Picks>({ name: 'keep', born: 'keep', died: 'keep', notes: 'keep' });
  const [main, setMain] = useState<'a' | 'b'>('a');
  const [sure, setSure] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState<{ id: string; keepId: string } | null>(null);
  return (
    <Status q={q} rows={6}>
      {(d) => {
        // "keep" always means the profile that stays; if the person chooses B as the main profile, the sides swap.
        const keepSide = main === 'a' ? d.a : d.b;
        const goneSide = main === 'a' ? d.b : d.a;
        const from = (f: keyof Picks): string => {
          const s = picks[f] === 'keep' ? keepSide : goneSide;
          return f === 'name' ? s.name : f === 'born' ? s.born : f === 'died' ? s.died : s.notes;
        };
        const merge = async (): Promise<void> => {
          setState('loading');
          setProblem('');
          try {
            const r = await call(research.merge, { keep: keepSide.id, remove: goneSide.id, take: picks, confirmed: true });
            setState('success');
            setSure(false);
            setDone({ id: r.mergeId, keepId: keepSide.id });
            onMerged();
          } catch (e) {
            setState('idle');
            setProblem(say(e));
            setSure(false);
          }
        };
        const notSame = async (): Promise<void> => {
          setProblem('');
          try {
            await call(research.notSame, { a: d.a.id, b: d.b.id });
            navigate('/studio/people/merge');
          } catch (e) {
            setProblem(say(e));
          }
        };
        if (done)
          return (
            <>
              <PageHeader
                title="Merged"
                sub="The two profiles are now one. The merge is in the history below, and you can undo it there."
              />
              <Panel title="What happened">
                <p>
                  {goneSide.name} was merged into {keepSide.name}. Their events, facts and links moved over, and the old name stays as a
                  spelling.
                </p>
                <div className={styles.buttons}>
                  <Button icon="eye" onClick={() => navigate(`/studio/people/${done.keepId}/evidence`)}>
                    Open the merged profile
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/studio/people/merge')}>
                    Find more duplicates
                  </Button>
                </div>
              </Panel>
            </>
          );
        return (
          <>
            <PageHeader
              title="Merge two profiles"
              sub={
                <>
                  Possible duplicate{d.reasons.length ? `: ${d.reasons.join(', ').toLowerCase()}` : ''}.{' '}
                  {me.sample || d.a.sample ? <Chip tone="amber">Sample</Chip> : null} <StatusWord word="Working" />
                </>
              }
              actions={
                <>
                  <Button variant="ghost" disabled={!d.may.dismiss} onClick={() => void notSame()}>
                    Not the same
                  </Button>
                  <Button icon="compare" disabled={!d.may.merge} onClick={() => setSure(true)} state={state}>
                    Merge and keep history
                  </Button>
                </>
              }
            />
            {!d.may.merge ? (
              <div className={kit.problem} role="note">
                <p>Your role can say two profiles are not the same, but it cannot merge them. An Admin or an Operator can.</p>
              </div>
            ) : null}
            <div className={styles.profiles}>
              {card(d.a, 'Profile A')}
              {card(d.b, 'Profile B')}
            </div>
            <Panel title="Why they may match">
              <ul className={styles.reasons}>
                {d.reasons.length === 0 ? (
                  <li className={kit.mutInline}>No reason was found. You chose these two yourself.</li>
                ) : (
                  d.reasons.map((r) => (
                    <li key={r}>
                      <Chip tone="teal" icon="check">
                        {r}
                      </Chip>
                    </li>
                  ))
                )}
              </ul>
            </Panel>
            <Panel title="What to keep">
              <fieldset className={styles.mainPick}>
                <legend className={styles.mut}>Which profile stays as the main one?</legend>
                <div className={styles.inline}>
                  {(['a', 'b'] as const).map((k) => (
                    <label key={k} className={styles.radio}>
                      <input type="radio" name="main" checked={main === k} disabled={!d.may.merge} onChange={() => setMain(k)} />
                      <span>
                        Profile {k.toUpperCase()}: {(k === 'a' ? d.a : d.b).name}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className={kit.tableWrap}>
                <table className={styles.pick}>
                  <caption className={kit.cap}>Choose which value to keep for each field</caption>
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Keep from {main === 'a' ? 'A' : 'B'} (the main profile)</th>
                      <th scope="col">Keep from {main === 'a' ? 'B' : 'A'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {FIELD_ROWS.map((f) => (
                      <tr key={f.id}>
                        <th scope="row">{f.label}</th>
                        {(['keep', 'remove'] as const).map((c) => {
                          const s = c === 'keep' ? keepSide : goneSide;
                          const text = f.id === 'name' ? s.name : f.id === 'born' ? s.born : f.id === 'died' ? s.died : s.notes;
                          return (
                            <td key={c}>
                              <label className={styles.radio}>
                                <input
                                  type="radio"
                                  name={`pick-${f.id}`}
                                  checked={picks[f.id] === c}
                                  disabled={!d.may.merge}
                                  onChange={() => setPicks({ ...picks, [f.id]: c })}
                                />
                                <span>{text || 'Empty'}</span>
                              </label>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr>
                      <th scope="row">Sources and events</th>
                      <td colSpan={2}>Both are kept. Events, files, facts and links from both profiles move to the main profile.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Panel>
            <div className={styles.preview} aria-live="polite">
              <b>Preview of the merged profile</b>
              <h3>{from('name')}</h3>
              <dl className={styles.kv}>
                <dt>Born</dt>
                <dd>{from('born') || 'Not added'}</dd>
                <dt>Died</dt>
                <dd>{from('died') || 'Not added'}</dd>
                <dt>Events</dt>
                <dd>{d.a.events + d.b.events}</dd>
                <dt>Facts with sources</dt>
                <dd>{d.a.facts + d.b.facts}</dd>
              </dl>
            </div>
            <div className={styles.note}>
              <Icon name="history" size={18} />
              <p>
                The merge is kept in history and can be undone. The old profile is not deleted: its address still leads to the merged
                person.
                {d.rules.askBeforeMerging ? ' This workspace asks you to confirm before every merge.' : ''}
              </p>
            </div>
            {problem ? (
              <p className={styles.err} role="alert">
                {problem}
              </p>
            ) : null}
            <Dialog
              open={sure}
              onClose={() => setSure(false)}
              title="Merge these two profiles?"
              note="You can undo it from the history on this page."
              buttons={
                <>
                  <Button variant="ghost" onClick={() => setSure(false)}>
                    Cancel
                  </Button>
                  <Button state={state} onClick={() => void merge()}>
                    Merge {goneSide.name} into {keepSide.name}
                  </Button>
                </>
              }
            >
              <p>
                {goneSide.name} will be marked as merged into {keepSide.name}. Events, files, facts and links move to {keepSide.name}.
                Nothing is deleted, and the other name is kept as a spelling.
              </p>
            </Dialog>
          </>
        );
      }}
    </Status>
  );
}

/** Every merge, newest first, with an undo for the ones still standing. */
function History(): ReactNode {
  const { level } = useStudio();
  const q = useResource(() => call(research.merges, {}), 'research-merges');
  const [problem, setProblem] = useState('');
  const undo = async (m: MergeRecord): Promise<void> => {
    setProblem('');
    try {
      await call(research.undoMerge, {}, { id: m.id });
      q.reload();
    } catch (e) {
      setProblem(say(e));
    }
  };
  return (
    <Panel title="Merge history">
      <Status q={q} rows={2}>
        {(d) =>
          d.merges.length === 0 ? (
            <p className={kit.mutInline}>No profiles have been merged yet.</p>
          ) : (
            <ul className={styles.pairs}>
              {d.merges.map((m) => (
                <li key={m.id} className={styles.pairRow}>
                  <span className={styles.src}>
                    <b>
                      {m.goneName} into {m.keepName}
                    </b>
                    <span>
                      {m.by}, {day(m.at)}
                      {m.undoneAt ? `. Undone by ${m.undoneBy ?? 'someone'}, ${day(m.undoneAt)}` : ''}
                    </span>
                  </span>
                  {m.undoneAt ? (
                    <Chip tone="neutral">Undone</Chip>
                  ) : level(85) === 'Full' ? (
                    <Button size="sm" variant="ghost" icon="undo" onClick={() => void undo(m)}>
                      Undo merge
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        }
      </Status>
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
    </Panel>
  );
}
