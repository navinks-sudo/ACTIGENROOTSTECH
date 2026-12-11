import { useState, type ReactNode } from 'react';
import { KIND_WORDS, research, type Project } from '../../../../../shared/contract/research.ts';
import { call } from '../../../api.ts';
import { Link, navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import { Switch } from '../kit/Switch.tsx';
import { Table } from '../kit/Table.tsx';
import kit from '../kit/kit.module.css';
import { say } from './common.tsx';
import { DiaryTab, GapsTab, MembersTab, PlacesTab } from './ProjectTabs.tsx';
import styles from './research.module.css';

const TABS = [
  { id: 'conflicts', label: 'Conflict board' },
  { id: 'gaps', label: 'Gaps' },
  { id: 'places', label: 'Places' },
  { id: 'diary', label: 'Diary' },
  { id: 'members', label: 'Members' },
] as const;
type Tab = (typeof TABS)[number]['id'];
const isTab = (v: string): v is Tab => TABS.some((t) => t.id === v);

/** S5-25: one research project. The conflicts of its people side by side, the gaps in their lives, the places, and the notes and tasks of the team. */
export function ProjectPage({ params }: { params: Record<string, string> }): ReactNode {
  const id = params.id ?? '';
  const [tab, setTab] = useState<Tab>('conflicts');
  const [gap, setGap] = useState(10);
  const q = useResource(() => call(research.project, { gap }, { id }), `research-${id}-${gap}`);
  useCrumb(q.data ? q.data.project.name : 'Research project', [{ label: 'Research', to: '/studio/research' }]);
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(p) => <Body p={p} id={id} tab={tab} setTab={setTab} gap={gap} setGap={setGap} reload={q.reload} />}
      </Status>
    </div>
  );
}

interface Props {
  p: Project;
  id: string;
  tab: Tab;
  setTab: (t: Tab) => void;
  gap: number;
  setGap: (n: number) => void;
  reload: () => void;
}
function Body({ p, id, tab, setTab, gap, setGap, reload }: Props): ReactNode {
  const me = useMe();
  const { level } = useStudio();
  const open = p.project.openConflicts;
  return (
    <>
      <PageHeader
        title={`Research project: ${p.project.name}`}
        sub={
          <>
            {p.project.question ? `${p.project.question} ` : ''}
            {p.project.people} {p.project.people === 1 ? 'person' : 'people'}, {open} open {open === 1 ? 'conflict' : 'conflicts'}
            {me.sample ? <Chip tone="amber">Sample</Chip> : null} <StatusWord word="Working" />
          </>
        }
        actions={
          <>
            <Button variant="ghost" icon="pin" onClick={() => setTab('places')}>
              Place gazetteer
            </Button>
            {level(105) !== 'Hidden' ? (
              <Button icon="file" onClick={() => setTab('gaps')}>
                Brick-wall report
              </Button>
            ) : null}
          </>
        }
      />
      <div className={styles.tabsRow}>
        <Tabs items={TABS} value={tab} onChange={(v) => isTab(v) && setTab(v)} label="Parts of this research project" idBase="rp" />
      </div>
      <div className={styles.cols}>
        <div className={styles.stack} role="tabpanel" id="rp-panel" aria-labelledby={`rp-tab-${tab}`}>
          {tab === 'conflicts' ? <Conflicts p={p} /> : null}
          {tab === 'gaps' ? <GapsTab p={p} id={id} gap={gap} setGap={setGap} /> : null}
          {tab === 'places' ? <PlacesTab p={p} id={id} reload={reload} /> : null}
          {tab === 'diary' ? <DiaryTab p={p} id={id} reload={reload} /> : null}
          {tab === 'members' ? <MembersTab p={p} id={id} reload={reload} /> : null}
        </div>
        <aside className={styles.stack} aria-label="Rules, places and diary">
          <RulesPanel p={p} reload={reload} />
          <Panel
            title="Old place names"
            aside={
              <Button size="sm" variant="quiet" onClick={() => setTab('places')}>
                Edit
              </Button>
            }
          >
            {p.places.filter((x) => x.current).length === 0 ? (
              <p className={kit.mutInline}>
                No old place names noted yet. Add one on the Places tab, for example an old town name and what it is called now.
              </p>
            ) : (
              <ul className={styles.gaz}>
                {p.places
                  .filter((x) => x.current)
                  .map((x) => (
                    <li key={x.place}>
                      <span>{x.place}</span>
                      <span>{x.current}</span>
                    </li>
                  ))}
              </ul>
            )}
          </Panel>
          <Panel
            title="Diary"
            aside={
              <Button size="sm" variant="quiet" onClick={() => setTab('diary')}>
                Open
              </Button>
            }
          >
            {p.notes.length === 0 ? (
              <p className={kit.mutInline}>No notes or tasks yet.</p>
            ) : (
              <ul className={styles.side}>
                {p.notes.slice(0, 3).map((n) => (
                  <li key={n.id}>
                    <span>{n.body}</span>
                    <small>
                      {n.kind === 'task' ? (n.done ? 'Task, done' : 'Task, open') : 'Note'} by {n.by}
                    </small>
                  </li>
                ))}
              </ul>
            )}
            <p className={kit.mutInline}>
              {p.project.openTasks} open {p.project.openTasks === 1 ? 'task' : 'tasks'}.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}

function Conflicts({ p }: { p: Project }): ReactNode {
  return (
    <Panel title="Conflict board" aside={<span className={kit.mutInline}>Where two sources give different answers</span>}>
      {p.conflicts.length === 0 ? (
        <p className={kit.mutInline}>
          {p.people.length === 0
            ? 'Add people on the Members tab. Their conflicts show up here.'
            : 'None of the people in this project have two sources that disagree.'}
        </p>
      ) : (
        <Table
          caption="Conflicts between sources"
          rows={p.conflicts}
          rowKey={(c) => `${c.personId}-${c.field}`}
          columns={[
            { id: 'person', head: 'Person', cell: (c) => <b>{c.personName}</b> },
            { id: 'fact', head: 'Fact', cell: (c) => c.field },
            { id: 'a', head: 'Source A', cell: (c) => `${c.a.value} (${KIND_WORDS[c.a.kind].toLowerCase()})` },
            { id: 'b', head: 'Source B', cell: (c) => `${c.b.value} (${KIND_WORDS[c.b.kind].toLowerCase()})` },
            {
              id: 'state',
              head: 'State',
              cell: (c) => <Chip tone={c.state === 'Open' ? 'amber' : c.state === 'Resolved' ? 'ok' : 'neutral'}>{c.state}</Chip>,
            },
            {
              id: 'open',
              head: 'Open',
              cell: (c) => (
                <Link className={kit.link} to={`/studio/people/${c.personId}/evidence`}>
                  Open
                  <span className={kit.cap}>
                    : {c.personName}, {c.field}
                  </span>
                </Link>
              ),
            },
          ]}
        />
      )}
      <p className={kit.mutInline}>
        Open means nobody has chosen yet. Spelling is a name written two ways. Resolved means a person decided.{' '}
        <button type="button" className={styles.linkBtn} onClick={() => navigate('/studio/people/merge')}>
          Look for duplicate profiles
        </button>
      </p>
    </Panel>
  );
}

function RulesPanel({ p, reload }: { p: Project; reload: () => void }): ReactNode {
  const [problem, setProblem] = useState('');
  const set = async (patch: Partial<Project['rules']>): Promise<void> => {
    setProblem('');
    try {
      await call(research.setRules, { ...p.rules, ...patch });
      reload();
    } catch (e) {
      setProblem(say(e));
    }
  };
  return (
    <Panel title="Rules for this project">
      <Switch
        label="Records beat memory"
        on={p.rules.recordsBeatMemory}
        disabled={!p.may.edit}
        onChange={(v) => void set({ recordsBeatMemory: v })}
      />
      <Switch
        label="Original beats derived"
        on={p.rules.originalBeatsDerived}
        disabled={!p.may.edit}
        onChange={(v) => void set({ originalBeatsDerived: v })}
      />
      <Switch
        label="Ask before merging"
        hint="Merging two profiles needs a confirmation."
        on={p.rules.askBeforeMerging}
        disabled={!p.may.edit}
        onChange={(v) => void set({ askBeforeMerging: v })}
      />
      <p className={kit.mutInline}>These rules are kept for the whole workspace, so they are the same in every project.</p>
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
    </Panel>
  );
}
