import { useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { studio2, type WorkflowStep } from '../../../../../shared/contract/studio2.ts';
import { ApiError, call } from '../../../api.ts';
import { PipelineSteps } from '../../../motion/PipelineSteps.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { VisuallyHidden } from '../../../ui/VisuallyHidden.tsx';
import { Panel } from '../kit/Panel.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import { Table, type Column } from '../kit/Table.tsx';
import kit from '../kit/kit.module.css';
import { ago } from '../projects/derive.ts';
import { NEEDS_ENGINE, STEP_KINDS, newStep, stepLabel } from './steps.ts';
import styles from './workflows.module.css';

type Saved = Out<typeof studio2.workflows>['workflows'][number];
interface Draft {
  id: string | null;
  name: string;
  steps: WorkflowStep[];
}
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
const snapshot = (d: Draft | null): string => (d ? JSON.stringify([d.name, d.steps]) : '');
const FIELD = { confidence: 'How sure the reading was (%)', pages: 'Number of pages' } as const;

/** S5-11: build a workflow out of steps and simple conditions, and keep it. A saved workflow is a plan the workspace keeps: nothing sends files through it yet. */
export function WorkflowBuilder({
  workflows,
  canEdit,
  onChanged,
}: {
  workflows: readonly Saved[];
  canEdit: boolean;
  onChanged: () => void;
}): ReactNode {
  const me = useMe();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [base, setBase] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [done, setDone] = useState('');
  const dirty = draft !== null && snapshot(draft) !== base;
  const start = (d: Draft, saved: boolean): void => {
    setDraft(d);
    setBase(saved ? snapshot(d) : '');
    setProblem('');
    setDone('');
  };
  const change = (next: Partial<Draft>): void => {
    setDone('');
    setDraft((d) => (d ? { ...d, ...next } : d));
  };
  const setStep = (id: string, next: Partial<WorkflowStep>): void =>
    change({ steps: (draft?.steps ?? []).map((s) => (s.id === id ? { ...s, ...next } : s)) });
  const move = (at: number, by: -1 | 1): void => {
    const steps = [...(draft?.steps ?? [])];
    const [one] = steps.splice(at, 1);
    if (one) steps.splice(at + by, 0, one);
    change({ steps });
  };
  const remove = (id: string): void =>
    change({
      steps: (draft?.steps ?? [])
        .filter((s) => s.id !== id)
        .map((s) => (s.when?.yesTo === id ? { ...s, when: { ...s.when, yesTo: null } } : s)),
    });
  const save = async (): Promise<void> => {
    if (!draft) return;
    setBusy(true);
    setProblem('');
    try {
      const body = { name: draft.name.trim(), steps: draft.steps };
      const r = draft.id ? await call(studio2.saveWorkflow, body, { id: draft.id }) : await call(studio2.addWorkflow, body);
      start({ id: r.workflow.id, name: r.workflow.name, steps: [...r.workflow.steps] }, true);
      setDone('Saved.');
      onChanged();
    } catch (e) {
      setProblem(say(e));
    }
    setBusy(false);
  };
  const erase = async (): Promise<void> => {
    if (!draft?.id) return;
    setBusy(true);
    try {
      await call(studio2.removeWorkflow, undefined, { id: draft.id });
      setRemoving(false);
      setDraft(null);
      setBase('');
      onChanged();
    } catch (e) {
      setRemoving(false);
      setProblem(say(e));
    }
    setBusy(false);
  };
  const now = Date.now();
  const columns: Column<Saved>[] = [
    { id: 'name', head: 'Workflow', cell: (w) => <b>{w.name}</b> },
    { id: 'steps', head: 'Steps', cell: (w) => w.steps.map((s) => stepLabel(s.kind)).join(' → ') },
    { id: 'by', head: 'Made by', cell: (w) => w.by },
    { id: 'when', head: 'Changed', cell: (w) => ago(w.updated, now) },
    {
      id: 'open',
      head: 'Open',
      cell: (w) => (
        <Button size="sm" variant="ghost" onClick={() => start({ id: w.id, name: w.name, steps: [...w.steps] }, true)}>
          {canEdit ? 'Edit' : 'Look'}
          <VisuallyHidden> {w.name}</VisuallyHidden>
        </Button>
      ),
    },
  ];
  return (
    <>
      <Panel
        title="Saved workflows"
        aside={
          canEdit ? (
            <Button size="sm" icon="plus" onClick={() => start({ id: null, name: '', steps: [newStep('upload')] }, false)}>
              New workflow
            </Button>
          ) : (
            <Chip>Only an Admin can change these</Chip>
          )
        }
      >
        {workflows.length ? (
          <Table rows={workflows} rowKey={(w) => w.id} columns={columns} caption="Workflows saved for this workspace" />
        ) : (
          <p className={kit.empty}>No workflow is saved yet. Choose New workflow to make the first one.</p>
        )}
      </Panel>
      {draft ? (
        <Panel
          title={draft.id ? `Workflow: ${draft.name || 'Untitled'}` : 'New workflow'}
          aside={
            <>
              <StatusWord word="Working" />
              <Chip tone={dirty ? 'amber' : 'ok'}>{dirty ? 'Not saved' : 'Saved'}</Chip>
            </>
          }
        >
          <div className={styles.nameRow}>
            <label htmlFor="wf-name">Name</label>
            <input
              id="wf-name"
              className={styles.field}
              value={draft.name}
              maxLength={80}
              disabled={!canEdit}
              onChange={(e) => change({ name: e.target.value })}
            />
          </div>
          {canEdit ? (
            <div role="group" aria-label="Add a step" className={styles.palette}>
              {STEP_KINDS.map((k) => (
                <Button
                  key={k.kind}
                  size="sm"
                  variant="ghost"
                  icon="plus"
                  title={k.hint}
                  disabled={draft.steps.length >= 30}
                  onClick={() => change({ steps: [...draft.steps, newStep(k.kind)] })}
                >
                  {k.label}
                </Button>
              ))}
            </div>
          ) : null}
          {draft.steps.length ? (
            <PipelineSteps
              label="The order of the steps"
              steps={draft.steps.map((s) => ({ id: s.id, label: stepLabel(s.kind), state: 'waiting' as const }))}
            />
          ) : null}
          <ol className={styles.steps} aria-label="Steps, in order">
            {draft.steps.map((s, at) => {
              const others = draft.steps.map((o, n) => ({ o, n })).filter(({ o }) => o.id !== s.id);
              return (
                <li key={s.id} className={styles.step}>
                  <span className={styles.num} aria-hidden="true">
                    {at + 1}
                  </span>
                  <div className={styles.body}>
                    <span className={styles.title}>
                      {stepLabel(s.kind)}
                      {NEEDS_ENGINE.has(s.kind) && !me.engine.connected ? <StatusWord word="Not connected" /> : null}
                    </span>
                    <p className={styles.hint}>
                      {STEP_KINDS.find((k) => k.kind === s.kind)?.hint}
                      {NEEDS_ENGINE.has(s.kind) && !me.engine.connected ? ' It cannot run until the reading engine is switched on.' : ''}
                    </p>
                    <input
                      className={styles.field}
                      aria-label={`Note for step ${at + 1}, ${stepLabel(s.kind)}`}
                      placeholder="A note for people (optional)"
                      value={s.note}
                      maxLength={120}
                      disabled={!canEdit}
                      onChange={(e) => setStep(s.id, { note: e.target.value })}
                    />
                    {s.when ? (
                      <div className={styles.when}>
                        <span>If</span>
                        <select
                          className={styles.field}
                          aria-label={`Step ${at + 1}: what to look at`}
                          value={s.when.field}
                          disabled={!canEdit}
                          onChange={(e) =>
                            s.when && setStep(s.id, { when: { ...s.when, field: e.target.value === 'pages' ? 'pages' : 'confidence' } })
                          }
                        >
                          {Object.entries(FIELD).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                        <select
                          className={styles.field}
                          aria-label={`Step ${at + 1}: below or above`}
                          value={s.when.op}
                          disabled={!canEdit}
                          onChange={(e) =>
                            s.when && setStep(s.id, { when: { ...s.when, op: e.target.value === 'above' ? 'above' : 'below' } })
                          }
                        >
                          <option value="below">is below</option>
                          <option value="above">is above</option>
                        </select>
                        <input
                          className={styles.field}
                          type="number"
                          min={0}
                          max={100000}
                          aria-label={`Step ${at + 1}: the number`}
                          value={s.when.value}
                          disabled={!canEdit}
                          onChange={(e) =>
                            s.when &&
                            setStep(s.id, { when: { ...s.when, value: Math.min(100000, Math.max(0, Number(e.target.value) || 0)) } })
                          }
                        />
                        <span>yes, go to</span>
                        <select
                          className={styles.field}
                          aria-label={`Step ${at + 1}: where yes goes`}
                          value={s.when.yesTo ?? ''}
                          disabled={!canEdit}
                          onChange={(e) => s.when && setStep(s.id, { when: { ...s.when, yesTo: e.target.value || null } })}
                        >
                          <option value="">carry on to the next step</option>
                          {others.map(({ o, n }) => (
                            <option key={o.id} value={o.id}>
                              step {n + 1}, {stepLabel(o.kind)}
                            </option>
                          ))}
                        </select>
                        <span>If not, it carries on to the next step.</span>
                      </div>
                    ) : null}
                    {s.when?.field === 'confidence' ? (
                      <p className={styles.hint}>How sure the reading was is not recorded yet, so this condition is kept as a plan.</p>
                    ) : null}
                  </div>
                  {canEdit ? (
                    <div className={styles.buttons}>
                      <Button size="sm" variant="ghost" disabled={at === 0} onClick={() => move(at, -1)}>
                        Move earlier<VisuallyHidden> step {at + 1}</VisuallyHidden>
                      </Button>
                      <Button size="sm" variant="ghost" disabled={at === draft.steps.length - 1} onClick={() => move(at, 1)}>
                        Move later<VisuallyHidden> step {at + 1}</VisuallyHidden>
                      </Button>
                      <Button size="sm" variant="quiet" icon="trash" onClick={() => remove(s.id)}>
                        Remove<VisuallyHidden> step {at + 1}</VisuallyHidden>
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          {draft.steps.length === 0 ? <p className={kit.empty}>This workflow has no steps. Add one above.</p> : null}
          <p className={kit.mutInline}>
            A saved workflow is a plan the workspace keeps. Files are not sent through it by themselves yet, and the steps marked Not
            connected need the reading engine.
          </p>
          {problem ? (
            <p className={kit.problemText} role="alert">
              {problem}
            </p>
          ) : null}
          {done ? <p role="status">{done}</p> : null}
          <div className={styles.foot}>
            {canEdit ? (
              <>
                <Button
                  state={busy ? 'loading' : 'idle'}
                  disabled={!dirty || !draft.name.trim() || draft.steps.length === 0}
                  onClick={() => void save()}
                >
                  Save workflow
                </Button>
                {draft.id ? (
                  <Button variant="danger" icon="trash" onClick={() => setRemoving(true)}>
                    Remove workflow
                  </Button>
                ) : null}
              </>
            ) : null}
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(null);
                setBase('');
              }}
            >
              {dirty ? 'Close without saving' : 'Close'}
            </Button>
          </div>
        </Panel>
      ) : null}
      <Dialog
        open={removing}
        onClose={() => setRemoving(false)}
        title="Remove this workflow?"
        note="The steps are deleted. Files that were already handled are not changed."
        buttons={
          <>
            <Button variant="ghost" onClick={() => setRemoving(false)}>
              Keep it
            </Button>
            <Button variant="danger" state={busy ? 'loading' : 'idle'} onClick={() => void erase()}>
              Remove
            </Button>
          </>
        }
      >
        <p>{draft?.name}</p>
      </Dialog>
    </>
  );
}
