import { useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { studio2 } from '../../../../../shared/contract/studio2.ts';
import type { Out } from '../../../../../shared/api.ts';
import { Action } from '../../../../../shared/schema.ts';
import { ApiError, call } from '../../../api.ts';
import { useMe } from '../../../session.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import { WorkflowBuilder } from './WorkflowBuilder.tsx';
import styles from './workflows.module.css';

type Rule = Out<typeof admin.workflows>['rules'][number];
const ACTION_WORDS: Record<string, string> = {
  view: 'Look at it',
  run: 'Run a tool on it',
  correct: 'Correct it',
  approve: 'Accept or reject a result',
  export: 'Export it',
  admin: 'Change its settings',
};
/** One card for each kind of work, holding its actions in the order the server sent them. */
function groupByKind(rules: readonly Rule[]): { key: string; label: string; rules: Rule[] }[] {
  const groups = new Map<string, { key: string; label: string; rules: Rule[] }>();
  for (const r of rules) {
    const g = groups.get(r.classKey) ?? { key: r.classKey, label: r.classLabel, rules: [] };
    g.rules.push(r);
    groups.set(r.classKey, g);
  }
  return [...groups.values()];
}
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-11: workflows people build out of steps and conditions, and who has to approve which kind of action. Both are real and kept; only a person who may can change them. */
export function WorkflowsPage(): ReactNode {
  useCrumb('Workflows');
  const me = useMe();
  const q = useResource(() => call(admin.workflows), 'studio-workflows');
  const saved = useResource(() => call(studio2.workflows), 'studio-saved-workflows');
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
            <PageHeader
              title="Workflows"
              sub="Build the steps a file goes through, and choose who has to say yes before something is changed."
            />
            {saved.status === 'ready' ? (
              <WorkflowBuilder workflows={saved.data.workflows} canEdit={saved.data.may.edit} onChanged={saved.reload} />
            ) : (
              <Panel title="Saved workflows">
                <p className={kit.empty}>
                  {saved.status === 'loading'
                    ? 'Loading.'
                    : 'Saved workflows are for an Admin to make and change. The approvals below show who says yes.'}
                </p>
              </Panel>
            )}
            <Panel
              title="Who approves"
              aside={<Chip tone={may ? 'ok' : 'neutral'}>{may ? 'You can change these' : 'Only an Admin can change these'}</Chip>}
            >
              {d.rules.length ? (
                <ul className={styles.kinds} aria-label="Who approves each kind of change">
                  {groupByKind(d.rules).map((g) => (
                    <li key={g.key} className={styles.kind}>
                      <h3>{g.label}</h3>
                      {g.rules.map((r) => {
                        const id = `approver-${r.classKey}-${r.action}`;
                        return (
                          <div key={r.action} className={styles.kindRow}>
                            <label htmlFor={id}>{ACTION_WORDS[r.action] ?? r.action}</label>
                            <select
                              id={id}
                              className={kit.select}
                              disabled={!may}
                              value={r.custom ? r.approver : ''}
                              onChange={(e) => void set(r, e.target.value)}
                              aria-describedby={r.custom ? undefined : `${id}-usual`}
                            >
                              <option value="">The usual approver</option>
                              {d.approvers.map((a) => (
                                <option key={a} value={a}>
                                  {a}
                                </option>
                              ))}
                            </select>
                            {r.custom ? null : (
                              <small id={`${id}-usual`} className={kit.mutInline}>
                                Usually: {r.approver}
                              </small>
                            )}
                          </div>
                        );
                      })}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={kit.empty}>No approval rules are set.</p>
              )}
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
