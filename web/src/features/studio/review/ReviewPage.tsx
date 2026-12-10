import { useMemo, useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { features } from '../../../../../shared/contract/features.ts';
import type { Out } from '../../../../../shared/api.ts';
import { ApiError, call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { Table, type Column } from '../kit/Table.tsx';
import kit from '../kit/kit.module.css';
import { ago } from '../projects/derive.ts';

type Item = Out<typeof admin.queue>['items'][number];
const KIND: Record<Item['kind'], string> = { result: 'A result to check', page: 'A page to check', request: 'A request for access' };
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-10: everything that waits for a person, in one list. Real items from the review queue; no made-up confidence or due dates. */
export function ReviewPage(): ReactNode {
  useCrumb('Review queue');
  const { level } = useStudio();
  const q = useResource(() => call(admin.queue), 'studio-queue', 20000);
  const [tab, setTab] = useState('all');
  const [problem, setProblem] = useState('');
  const may = level(153) === 'Full' || level(153) === 'Limited';
  const act = async (run: () => Promise<unknown>): Promise<void> => {
    setProblem('');
    try {
      await run();
    } catch (e) {
      setProblem(say(e));
    }
    q.reload();
  };
  const now = Date.now();
  const columns = useMemo<Column<Item>[]>(
    () => [
      {
        id: 'what',
        head: 'What',
        cell: (i) => (
          <span>
            <b>{i.title}</b>
            {i.mine ? <span className={kit.mutInline}> · asked of you</span> : null}
          </span>
        ),
      },
      { id: 'kind', head: 'Kind', cell: (i) => <Chip tone={i.kind === 'request' ? 'teal' : 'amber'}>{KIND[i.kind]}</Chip> },
      { id: 'by', head: 'From', cell: (i) => i.by },
      { id: 'when', head: 'Waiting', cell: (i) => ago(i.at, now) },
      {
        id: 'do',
        head: 'Do',
        cell: (i) => {
          if (i.kind === 'page' && i.fileId)
            return (
              <Link className={kit.link} to={`/studio/files/${i.fileId}/read`}>
                Open the page
              </Link>
            );
          if (!may) return <span className={kit.mutInline}>A checker decides</span>;
          if (i.kind === 'result')
            return (
              <span className={kit.rowActions}>
                <Button
                  size="sm"
                  onClick={() => void act(() => call(features.decide, { decision: 'accept', note: '' }, { n: i.featureNo, id: i.id }))}
                >
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void act(() => call(features.decide, { decision: 'reject', note: '' }, { n: i.featureNo, id: i.id }))}
                >
                  Reject
                </Button>
              </span>
            );
          return (
            <span className={kit.rowActions}>
              <Button size="sm" onClick={() => void act(() => call(admin.decideRequest, { decision: 'approve' }, { id: i.id }))}>
                Approve
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void act(() => call(admin.decideRequest, { decision: 'decline' }, { id: i.id }))}
              >
                Decline
              </Button>
            </span>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `act` only reloads; the columns need to change when the permission does
    [may, now],
  );
  return (
    <div className={kit.page}>
      <Status q={q} rows={5}>
        {(d) => {
          const sorted = [...d.items].sort((a, b) => a.at.localeCompare(b.at));
          const mine = sorted.filter((i) => i.mine);
          const rows = tab === 'mine' ? mine : sorted;
          return (
            <>
              <PageHeader
                title="Review queue"
                sub={`${sorted.length} ${sorted.length === 1 ? 'thing waits' : 'things wait'} for a person. The one waiting longest is first.`}
                actions={
                  <Tabs
                    label="Show"
                    idBase="review"
                    value={tab}
                    onChange={setTab}
                    items={[
                      { id: 'all', label: `All (${sorted.length})` },
                      { id: 'mine', label: `Asked of me (${mine.length})` },
                    ]}
                  />
                }
              />
              <Panel title="Waiting for a person">
                {rows.length === 0 ? (
                  <p className={kit.empty}>
                    {tab === 'mine' ? 'Nothing is waiting for you.' : 'Nothing is waiting. Every page and result has been checked.'}
                  </p>
                ) : (
                  <Table rows={rows} rowKey={(i) => `${i.kind}${i.id}`} columns={columns} caption="Things waiting for a person" />
                )}
                {problem ? (
                  <p className={kit.problemText} role="alert">
                    {problem}
                  </p>
                ) : null}
                <p className={kit.mutInline}>
                  How sure the reading was and a due date are not recorded yet, so the list is ordered by how long each has waited.
                </p>
              </Panel>
            </>
          );
        }}
      </Status>
    </div>
  );
}
