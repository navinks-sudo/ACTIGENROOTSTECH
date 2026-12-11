import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { library } from '../../../../../shared/contract/library.ts';
import { people } from '../../../../../shared/contract/people.ts';
import {
  FIELDS,
  KINDS,
  KIND_WORDS,
  research,
  type Evidence,
  type Field,
  type Group,
  type Kind,
} from '../../../../../shared/contract/research.ts';
import { call } from '../../../api.ts';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Link, navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import { Switch } from '../kit/Switch.tsx';
import kit from '../kit/kit.module.css';
import { day, Field as Labelled, KindChip, say, WeightChip } from './common.tsx';
import styles from './research.module.css';

const STATE: Record<Group['status'], { word: string; tone: 'ok' | 'amber' | 'neutral' | 'teal' }> = {
  single: { word: 'Single source', tone: 'neutral' },
  agreed: { word: 'Agreed', tone: 'ok' },
  conflict: { word: 'Conflict', tone: 'amber' },
  settled: { word: 'Accepted', tone: 'teal' },
  both: { word: 'Both are true', tone: 'teal' },
};

/** S5-21: everything we know about one person, fact by fact, with the source of each, and a place to settle a disagreement. */
export function EvidencePage({ params }: { params: Record<string, string> }): ReactNode {
  const id = params.id ?? '';
  const q = useResource(() => call(research.evidence, {}, { id }), `evidence-${id}`);
  useCrumb(q.data ? q.data.person.name : 'Person', [{ label: 'People', to: '/studio/people' }]);
  // An address of a profile that was merged away leads to the profile it became.
  useEffect(() => {
    if (q.data?.movedTo) navigate(`/studio/people/${q.data.movedTo}/evidence`, true);
  }, [q.data?.movedTo]);
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(d) =>
          d.movedTo ? (
            <p className={kit.mutInline}>This profile was merged into another one. Opening it.</p>
          ) : (
            <Body d={d} id={id} reload={q.reload} />
          )
        }
      </Status>
    </div>
  );
}

function Body({ d, id, reload }: { d: Evidence; id: string; reload: () => void }): ReactNode {
  const me = useMe();
  const [tab, setTab] = useState<'facts' | 'timeline'>('facts');
  const [adding, setAdding] = useState(false);
  const firstOpen = d.groups.find((g) => g.status === 'conflict')?.field ?? d.groups[0]?.field ?? 'Birth year';
  const { facts, open, settled } = d.counts;
  return (
    <>
      <PageHeader
        title={`${d.person.name}: evidence and conflicts`}
        sub={
          <>
            {d.counts.facts} {d.counts.facts === 1 ? 'fact' : 'facts'}, {open} {open === 1 ? 'conflict' : 'conflicts'}
            {me.sample || d.person.sample ? <Chip tone="amber">Sample</Chip> : null} <StatusWord word="Working" />
          </>
        }
        actions={
          <>
            <Button variant="ghost" icon="compare" onClick={() => navigate(`/studio/people/merge?a=${id}`)}>
              Merge with another profile
            </Button>
            <Button icon="file" onClick={() => navigate(`/studio/people/${id}/proof?field=${encodeURIComponent(firstOpen)}`)}>
              Open proof report
            </Button>
          </>
        }
      />
      <div className={styles.tabsRow}>
        <Tabs
          items={[
            { id: 'facts', label: 'Evidence' },
            { id: 'timeline', label: 'Timeline' },
          ]}
          value={tab}
          onChange={(v) => setTab(v === 'timeline' ? 'timeline' : 'facts')}
          label="What to show about this person"
          idBase="ev"
        />
      </div>
      <div className={styles.cols}>
        <div className={styles.stack} role="tabpanel" id="ev-panel" aria-labelledby={`ev-tab-${tab}`}>
          {tab === 'facts' ? (
            <Panel
              title="Facts and where they come from"
              aside={
                d.may.add ? (
                  <Button size="sm" icon="plus" variant={adding ? 'quiet' : 'ghost'} onClick={() => setAdding((v) => !v)}>
                    {adding ? 'Close' : 'Add a fact'}
                  </Button>
                ) : null
              }
            >
              {adding ? (
                <AddFact
                  id={id}
                  onDone={() => {
                    setAdding(false);
                    reload();
                  }}
                />
              ) : null}
              {d.groups.length === 0 ? (
                <p className={kit.mutInline}>
                  {d.person.masked
                    ? 'This person may be alive, so their research is closed to your role.'
                    : 'No facts have been added for this person yet.'}
                  {d.may.add ? ' Use "Add a fact" to note a date or a place and the file it came from.' : ''}
                </p>
              ) : (
                d.groups.map((g) => <GroupView key={g.field} g={g} id={id} may={d.may.decide} mayAdd={d.may.add} reload={reload} />)
              )}
            </Panel>
          ) : (
            <TimelineTab id={id} />
          )}
          <NotConnected
            what="Finding more sources by reading files"
            why="No reading engine is switched on, so nothing new is found for you. Every fact above was added by a person."
          />
        </div>
        <aside className={styles.stack} aria-label="Rules and history">
          <Panel title="Rules used" aside={<StatusWord word="Working" />}>
            <Rules d={d} reload={reload} />
          </Panel>
          <Panel title="This person">
            <ProgressBar
              label={`${settled} of ${facts} ${facts === 1 ? 'fact' : 'facts'} settled`}
              value={facts === 0 ? 0 : (settled / facts) * 100}
              tone={open > 0 ? 'amber' : 'teal'}
            />
            <p className={kit.mutInline}>
              {facts} {facts === 1 ? 'fact' : 'facts'}, {open} still in conflict, {settled} agreed or settled. No score is made up: these
              are counts.
            </p>
          </Panel>
          <Panel title="How a source is weighed">
            <ul className={styles.weigh}>
              {KINDS.map((k) => (
                <li key={k}>
                  <span>{KIND_WORDS[k]}</span>
                  <WeightChip weight={k === 'original' ? 'Strong' : k === 'told' ? 'Weak' : 'Fair'} />
                </li>
              ))}
            </ul>
            <p className={kit.mutInline}>The rule is fixed and written here. It only suggests an answer; a person decides.</p>
          </Panel>
          <Panel title="Change history">
            {d.history.length === 0 ? (
              <p className={kit.mutInline}>Nothing has been changed here yet.</p>
            ) : (
              <ul className={styles.side}>
                {d.history.map((h, i) => (
                  <li key={`${h.at}-${i}`}>
                    <span>
                      {h.by} {h.text}
                    </span>
                    <small>{day(h.at)}</small>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}

function Rules({ d, reload }: { d: Evidence; reload: () => void }): ReactNode {
  const [problem, setProblem] = useState('');
  const set = async (patch: Partial<Evidence['rules']>): Promise<void> => {
    setProblem('');
    try {
      await call(research.setRules, { ...d.rules, ...patch });
      reload();
    } catch (e) {
      setProblem(say(e));
    }
  };
  return (
    <>
      <Switch
        label="Records beat memory"
        hint="A remembered date counts for less than a record."
        on={d.rules.recordsBeatMemory}
        disabled={!d.may.rules}
        onChange={(v) => void set({ recordsBeatMemory: v })}
      />
      <Switch
        label="Original beats derived"
        hint="An original record counts for more than one worked out from another."
        on={d.rules.originalBeatsDerived}
        disabled={!d.may.rules}
        onChange={(v) => void set({ originalBeatsDerived: v })}
      />
      <p className={kit.mutInline}>
        These rules apply to the whole workspace. {d.may.rules ? '' : 'Your role can read them but not change them.'}
      </p>
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
    </>
  );
}

function GroupView({ g, id, may, mayAdd, reload }: { g: Group; id: string; may: boolean; mayAdd: boolean; reload: () => void }): ReactNode {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (input: { evidenceId?: string | null; both?: boolean }): Promise<void> => {
    setProblem('');
    setBusy(true);
    try {
      await call(research.decide, { field: g.field, ...input }, { id });
      reload();
    } catch (e) {
      setProblem(say(e));
    }
    setBusy(false);
  };
  const remove = async (factId: string): Promise<void> => {
    setProblem('');
    try {
      await call(research.removeFact, {}, { id: factId });
      reload();
    } catch (e) {
      setProblem(say(e));
    }
  };
  const s = STATE[g.status];
  const decided = g.status === 'settled' || g.status === 'both';
  return (
    <section className={styles.group} aria-label={g.field}>
      <div className={styles.groupHead}>
        <h3>{g.field}</h3>
        <Chip tone={s.tone}>{s.word}</Chip>
        <span className={styles.spacer} />
        {may && g.status === 'conflict' ? (
          <Button size="sm" variant="ghost" state={busy ? 'loading' : 'idle'} onClick={() => void act({ both: true })}>
            Both are true
          </Button>
        ) : null}
        {may && decided ? (
          <Button size="sm" variant="ghost" state={busy ? 'loading' : 'idle'} onClick={() => void act({})}>
            Reopen
          </Button>
        ) : null}
      </div>
      <ul className={styles.facts}>
        {g.rows.map((r) => {
          const chosen = g.choice?.evidenceId === r.id;
          return (
            <li key={r.id} className={styles.fact} data-chosen={chosen || undefined} data-suggested={g.suggested === r.id || undefined}>
              <span className={styles.src}>
                <b>{r.file ? r.file.name : r.fileHidden ? 'A file you may not see' : 'No file named'}</b>
                <span>
                  {r.cite ? `${r.cite}. ` : ''}Added by {r.by}, {day(r.at)}
                </span>
                {r.note ? <span>{r.note}</span> : null}
              </span>
              <span className={styles.val}>
                <strong>{r.value}</strong>
                <span className={styles.chipsRow}>
                  <KindChip kind={r.kind} />
                  <WeightChip weight={r.weight} />
                  {g.suggested === r.id ? <Chip tone="teal">Rules favour this</Chip> : null}
                  {chosen ? <Chip tone="ok">Accepted by {g.choice?.by}</Chip> : null}
                </span>
              </span>
              <span className={styles.factActions}>
                {may && g.rows.length > 1 && !chosen ? (
                  <Button size="sm" variant={g.suggested === r.id ? 'primary' : 'ghost'} onClick={() => void act({ evidenceId: r.id })}>
                    Accept {r.value}
                  </Button>
                ) : null}
                {mayAdd ? (
                  <Button size="sm" variant="quiet" onClick={() => void remove(r.id)}>
                    Remove
                  </Button>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
    </section>
  );
}

function AddFact({ id, onDone }: { id: string; onDone: () => void }): ReactNode {
  const [field, setField] = useState<Field>('Birth year');
  const [kind, setKind] = useState<Kind>('original');
  const [value, setValue] = useState('');
  const [cite, setCite] = useState('');
  const [note, setNote] = useState('');
  const [fileId, setFileId] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const files = useResource(() => call(library.files, { limit: 100, offset: 0 }), 'research-files');
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem('');
    try {
      await call(
        research.addFact,
        { field, value: value.trim(), kind, fileId: fileId || null, cite: cite.trim(), note: note.trim() },
        { id },
      );
      setState('success');
      window.setTimeout(onDone, 500);
    } catch (err) {
      setProblem(say(err));
      setState('idle');
    }
  };
  return (
    <form className={styles.form} onSubmit={(e) => void go(e)} aria-label="Add a fact">
      <div className={styles.formRow}>
        <Labelled label="What is it about?">
          {(fid) => (
            <select id={fid} value={field} onChange={(e) => setField(FIELDS.find((f) => f === e.target.value) ?? 'Birth year')}>
              {FIELDS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          )}
        </Labelled>
        <Labelled label="What does the source say?">
          {(fid) => <input id={fid} required maxLength={200} value={value} onChange={(e) => setValue(e.target.value)} />}
        </Labelled>
      </div>
      <div className={styles.formRow}>
        <Labelled label="What kind of source is it?" hint="This sets how much it counts. See the weighing on the right.">
          {(fid) => (
            <select id={fid} value={kind} onChange={(e) => setKind(KINDS.find((k) => k === e.target.value) ?? 'original')}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_WORDS[k]}
                </option>
              ))}
            </select>
          )}
        </Labelled>
        <Labelled label="Which file?" hint="Optional. Only files you may open are listed.">
          {(fid) => (
            <select id={fid} value={fileId} onChange={(e) => setFileId(e.target.value)}>
              <option value="">No file</option>
              {(files.data?.files ?? []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
        </Labelled>
      </div>
      <div className={styles.formRow}>
        <Labelled label="Where in the file?" hint="For example line 14, or at 0:41.">
          {(fid) => <input id={fid} maxLength={120} value={cite} onChange={(e) => setCite(e.target.value)} />}
        </Labelled>
        <Labelled label="A note (optional)">
          {(fid) => <input id={fid} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Labelled>
      </div>
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
      <div className={styles.buttons}>
        <Button type="submit" state={state} disabled={!value.trim()}>
          Add this fact
        </Button>
      </div>
    </form>
  );
}

/** The person's dated events, in order. These come from the family tree; nothing is read from a file here. */
function TimelineTab({ id }: { id: string }): ReactNode {
  const q = useResource(() => call(people.get, {}, { id }), `evidence-timeline-${id}`);
  return (
    <Panel title="Timeline">
      <Status q={q} rows={3}>
        {(d) =>
          d.events.length === 0 ? (
            <p className={kit.mutInline}>This person has no dated events yet. Events are added on their page in the family tree.</p>
          ) : (
            <ul className={styles.side}>
              {[...d.events]
                .sort((a, b) => a.year - b.year)
                .map((e) => (
                  <li key={e.id}>
                    <span>
                      <b>{e.year}</b> {e.title}
                    </span>
                    <small>{e.place || 'No place noted'}</small>
                  </li>
                ))}
            </ul>
          )
        }
      </Status>
      <p className={kit.mutInline}>
        <Link className={kit.link} to="/studio/research">
          See research projects
        </Link>
      </p>
    </Panel>
  );
}
