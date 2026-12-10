import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { research } from '../../../../../shared/contract/research.ts';
import { call } from '../../../api.ts';
import { Link, navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import { Table } from '../kit/Table.tsx';
import kit from '../kit/kit.module.css';
import { Field, say } from './common.tsx';
import styles from './research.module.css';

/** The research projects of this workspace, and a way to start one. A research project is a question, the people it is about, and the notes and tasks of the people working on it. */
export function ResearchListPage(): ReactNode {
  useCrumb('Research');
  const { level } = useStudio();
  const q = useResource(() => call(research.projects, {}), 'research-projects');
  const [making, setMaking] = useState(false);
  return (
    <div className={kit.page}>
      <Status q={q} rows={4}>
        {(d) => (
          <>
            <PageHeader
              title="Research projects"
              sub={
                <>
                  A question, the people it is about, and the notes and tasks of the people working on it. <StatusWord word="Working" />
                </>
              }
              actions={
                <>
                  {level(85) !== 'Hidden' ? (
                    <Button variant="ghost" icon="compare" onClick={() => navigate('/studio/people/merge')}>
                      Find duplicate profiles
                    </Button>
                  ) : null}
                  {d.may.create ? (
                    <Button icon="plus" iconMotion="spin" onClick={() => setMaking((v) => !v)}>
                      New research project
                    </Button>
                  ) : null}
                </>
              }
            />
            {making ? (
              <Panel title="New research project">
                <NewProject
                  onDone={(id) => {
                    setMaking(false);
                    navigate(`/studio/research/${id}`);
                  }}
                />
              </Panel>
            ) : null}
            <Panel title="Projects">
              {d.projects.length === 0 ? (
                <p className={kit.mutInline}>
                  There are no research projects yet.{' '}
                  {d.may.create ? 'Start one with "New research project".' : 'An Admin or an Operator can start one.'}
                </p>
              ) : (
                <Table
                  caption="Research projects"
                  rows={d.projects}
                  rowKey={(p) => p.id}
                  columns={[
                    {
                      id: 'name',
                      head: 'Project',
                      cell: (p) => (
                        <span className={styles.src}>
                          <b>
                            <Link className={kit.link} to={`/studio/research/${p.id}`}>
                              {p.name}
                            </Link>
                          </b>
                          {p.question ? <span>{p.question}</span> : null}
                        </span>
                      ),
                    },
                    { id: 'people', head: 'People', end: true, cell: (p) => p.people },
                    {
                      id: 'conflicts',
                      head: 'Open conflicts',
                      end: true,
                      cell: (p) => (p.openConflicts > 0 ? <Chip tone="amber">{p.openConflicts}</Chip> : 0),
                    },
                    { id: 'tasks', head: 'Open tasks', end: true, cell: (p) => p.openTasks },
                  ]}
                />
              )}
            </Panel>
          </>
        )}
      </Status>
    </div>
  );
}

function NewProject({ onDone }: { onDone: (id: string) => void }): ReactNode {
  const [name, setName] = useState('');
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem('');
    try {
      const r = await call(research.createProject, { name: name.trim(), question: question.trim() });
      setState('success');
      window.setTimeout(() => onDone(r.project.id), 500);
    } catch (err) {
      setProblem(say(err));
      setState('idle');
    }
  };
  return (
    <form className={styles.form} onSubmit={(e) => void go(e)}>
      <Field label="Name of the project">
        {(id) => <input id={id} required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label="The question you are trying to answer (optional)">
        {(id) => <input id={id} maxLength={300} value={question} onChange={(e) => setQuestion(e.target.value)} />}
      </Field>
      {problem ? (
        <p className={styles.err} role="alert">
          {problem}
        </p>
      ) : null}
      <div className={styles.buttons}>
        <Button type="submit" state={state} disabled={!name.trim()}>
          Start project
        </Button>
      </div>
    </form>
  );
}
