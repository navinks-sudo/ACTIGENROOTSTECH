import { useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import type { Out } from '../../../../../shared/api.ts';
import { Action } from '../../../../../shared/schema.ts';
import { ApiError, call } from '../../../api.ts';
import { PipelineSteps } from '../../../motion/PipelineSteps.tsx';
import { useMe } from '../../../session.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { Table, type Column } from '../kit/Table.tsx';
import kit from '../kit/kit.module.css';

type Rule = Out<typeof admin.workflows>['rules'][number];
const STEPS = ['Upload', 'Restoration', 'Reading', 'Tags', 'Faces', 'Review', 'Export'];
const ACTION_WORDS: Record<string, string> = {
  view: 'Look at it',
  run: 'Run a tool on it',
  correct: 'Correct it',
  approve: 'Accept or reject a result',
  export: 'Export it',
  admin: 'Change its settings',
};
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-11: the steps a file goes through, and who has to approve which kind of action. The approvals are real and can be changed by a person who may. The steps themselves are a fixed list for now. */
export function WorkflowsPage(): ReactNode {
  useCrumb('Workflows');
  const me = useMe();
  const q = useResource(() => call(admin.workflows), 'studio-workflows');
  const [problem, setProblem] = useState('');
  const may = me.platform['approvals.configure'] === 'Full';
  const set = async (r: Rule, approver: string): Promise<void> => {
    setProblem('');
    const action = Action.safeParse(r.action);
    if (!action.success) return;
    try {
      await call(admin.setWorkflow, { classKey: r.classKey, action: action.data, approver: approver || null });
    } catch (e) {
      setProblem(say(e));
    }
    q.reload();
  };
  return (
    <div className={kit.page}>
      <Status q={q} rows={5}>
        {(d) => (
          <>
            <PageHeader title="Workflows" sub="The steps every file goes through, and who has to say yes before something is changed." />
            <Panel title="Steps" aside={<Chip>Fixed for now</Chip>}>
              <PipelineSteps
                label="Steps every file goes through"
                steps={STEPS.map((s) => ({ id: s, label: s, state: me.engine.connected ? 'waiting' : 'notConnected' }))}
              />
              <p className={kit.mutInline}>
                {me.engine.connected
                  ? 'Each step runs when a file reaches it.'
                  : 'The reading engine is not connected, so no step runs yet. Adding and moving steps is not available yet.'}
              </p>
            </Panel>
            <Panel
              title="Who approves"
              aside={<Chip tone={may ? 'ok' : 'neutral'}>{may ? 'You can change these' : 'Only an Admin can change these'}</Chip>}
            >
              {(() => {
                const columns: Column<Rule>[] = [
                  { id: 'class', head: 'Kind of work', cell: (r) => r.classLabel },
                  { id: 'action', head: 'When someone wants to', cell: (r) => ACTION_WORDS[r.action] ?? r.action },
                  {
                    id: 'who',
                    head: 'Who approves',
                    cell: (r) => (
                      <select
                        className={kit.select}
                        aria-label={`Who approves: ${r.classLabel}, ${ACTION_WORDS[r.action] ?? r.action}`}
                        disabled={!may}
                        value={r.custom ? r.approver : ''}
                        onChange={(e) => void set(r, e.target.value)}
                      >
                        <option value="">{r.custom ? 'The usual approver' : `The usual approver (${r.approver})`}</option>
                        {d.approvers.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    ),
                  },
                ];
                return d.rules.length ? (
                  <Table
                    rows={d.rules}
                    rowKey={(r) => r.classKey + r.action}
                    columns={columns}
                    caption="Who approves each kind of change"
                  />
                ) : (
                  <p className={kit.empty}>No approval rules are set.</p>
                );
              })()}
              {problem ? (
                <p className={kit.problemText} role="alert">
                  {problem}
                </p>
              ) : null}
            </Panel>
          </>
        )}
      </Status>
    </div>
  );
}
