import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin } from '../../../../../shared/contract/admin.ts';
import { ACTIONS } from '../../../../../shared/schema.ts';
import { label } from '../../../messages.ts';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../../ui/Icon.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, tableView, useData, useMe, useToast } from '../data.ts';
import styles from './admin.module.css';
import mine from './WorkflowsPage.module.css';

type Rule = z.output<typeof admin.workflows.out>['rules'][number];

const STEPS: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: 'edit', title: 'Someone makes a change', text: 'It is saved as a draft. Nobody else sees it as final.' },
  { icon: 'clock', title: 'It waits in the review queue', text: 'Everything that needs a second look is listed in one place.' },
  { icon: 'user', title: 'A second person looks', text: 'Never the person who made the change.' },
  { icon: 'check', title: 'They accept or decline', text: 'A note can go with the answer.' },
  { icon: 'history', title: 'The answer is logged', text: 'Who answered, and when, goes to the audit log.' },
];
const ACTION_WORD = (a: string): string => (ACTIONS.some((x) => x === a) ? label(`action.${a}`) : a);

/** S10-05: who approves each kind of action. Until a rule is set here the default shown for it is used. */
export function WorkflowsPage(): ReactNode {
  const q = useData(() => call(admin.workflows), 'workflows');
  const me = useMe();
  const can = me.platform['approvals.configure'] === 'Full';
  return (
    <Page title="Approval workflow" sub="Choose who approves each kind of action. The default is used until you choose.">
      <ol className={mine.steps} aria-label="How approval works">
        {STEPS.map((s, i) => (
          <li key={s.title} className={mine.step}>
            <span className={mine.num} aria-hidden="true">
              <Icon name={s.icon} size={18} />
            </span>
            <b>
              {i + 1}. {s.title}
            </b>
            <span className={styles.hint}>{s.text}</span>
          </li>
        ))}
      </ol>
      <Loaded q={q}>{(d) => <Rules rules={d.rules} approvers={d.approvers} can={can} reload={q.reload} />}</Loaded>
    </Page>
  );
}

function Rules({ rules, approvers, can, reload }: { rules: Rule[]; approvers: string[]; can: boolean; reload: () => void }): ReactNode {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const set = async (r: Rule, approver: string): Promise<void> => {
    const action = ACTIONS.find((x) => x === r.action);
    if (!action) return;
    setBusy(`${r.classKey}:${r.action}`);
    try {
      await call(admin.setWorkflow, { classKey: r.classKey, action, approver: approver || null });
      toast('Saved. The change is written to the audit log.');
      reload();
    } catch (e) {
      toast(msg(e));
    } finally {
      setBusy('');
    }
  };
  const choose = (r: Rule): ReactNode => (
    <select
      className={styles.pillSelect}
      aria-label={`Who approves ${ACTION_WORD(r.action).toLowerCase()} for ${r.classLabel}`}
      disabled={!can || busy === `${r.classKey}:${r.action}`}
      value={r.custom ? r.approver : ''}
      onChange={(e) => void set(r, e.target.value)}
    >
      <option value="">Default{r.custom ? '' : ` (${r.approver})`}</option>
      {approvers.map((a) => (
        <option key={a} value={a}>
          {a}
        </option>
      ))}
    </select>
  );
  const columns: readonly Column<Rule>[] = [
    {
      id: 'class',
      header: 'Kind of record',
      cell: (r) => <b>{r.classLabel}</b>,
      sortValue: (r) => r.classLabel,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'action', header: 'What', cell: (r) => ACTION_WORD(r.action), sortValue: (r) => ACTION_WORD(r.action) },
    { id: 'who', header: 'Who approves', cell: choose },
    {
      id: 'set',
      header: 'Rule',
      cell: (r) => <Chip tone={r.custom ? 'teal' : 'neutral'}>{r.custom ? 'Set by you' : 'Default'}</Chip>,
      sortValue: (r) => (r.custom ? 'a' : 'b'),
      phoneHidden: true,
    },
  ];
  return (
    <Card as="section" className={styles.card}>
      <h2 className={styles.h2}>When an action needs approval</h2>
      {can ? null : <p className={styles.hint}>Only an Admin changes these rules.</p>}
      <Collection<Rule>
        id="archive-workflow"
        label="Approval rules"
        items={rules}
        getKey={(r) => `${r.classKey}:${r.action}`}
        getLabel={(r) => `${r.classLabel}, ${ACTION_WORD(r.action)}`}
        columns={columns}
        defaultView={tableView()}
        renderCard={(r) => (
          <CollectionCard
            icon="shield"
            title={`${r.classLabel}: ${ACTION_WORD(r.action)}`}
            facts={[r.custom ? 'Set by you' : 'Default']}
            actions={choose(r)}
          />
        )}
        renderThumb={(r) => <CollectionThumb icon="shield" caption={`${r.classLabel}: ${ACTION_WORD(r.action)}, ${r.approver}`} />}
      />
    </Card>
  );
}
