import { useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { features } from '../../../../../shared/contract/features.ts';
import { studio } from '../../../../../shared/contract/studio.ts';
import { studio2 } from '../../../../../shared/contract/studio2.ts';
import type { Out } from '../../../../../shared/api.ts';
import { ApiError, call } from '../../../api.ts';
import { Link, navigate } from '../../../router.tsx';
import { useToast } from '../../../ui/Toast.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, Dialog, type Column } from '../../../ui/index.ts';
import { Tabs } from '../../../ui/Tabs.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { ToolLinks } from '../files/ToolCatalog.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';
import { ago } from '../projects/derive.ts';

type Item = Out<typeof admin.queue>['items'][number];
const KIND: Record<Item['kind'], string> = { result: 'A result to check', page: 'A page to check', request: 'A request for access' };
const key = (i: Pick<Item, 'kind' | 'id'>): string => `${i.kind}:${i.id}`;
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-10: everything that waits for a person, in one list. Real items from the review queue; no made-up confidence or due dates. */
export function ReviewPage(): ReactNode {
  useCrumb('Review queue');
  const toast = useToast();
  const { level } = useStudio();
  const q = useResource(() => call(admin.queue), 'studio-queue', 20000);
  const given = useResource(() => call(studio2.assignments), 'studio-assignments', 20000);
  const [tab, setTab] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return t === 'mine' || t === 'unassigned' ? t : 'all';
  });
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [back, setBack] = useState<Item | null>(null);
  const [why, setWhy] = useState('');
  const [backProblem, setBackProblem] = useState('');
  const sendBack = async (): Promise<void> => {
    if (!back?.fileId) return;
    setBusy(true);
    setBackProblem('');
    try {
      await call(studio.sendBack, { note: why.trim() }, { id: back.fileId, page: back.page });
      setNote(`${back.title} was sent back.`);
      toast(`${back.title} was sent back to be done again.`);
      setBack(null);
      setWhy('');
    } catch (e) {
      setBackProblem(say(e));
    }
    setBusy(false);
    q.reload();
    given.reload();
  };
  const may = level(153) === 'Full' || level(153) === 'Limited';
  const act = async (run: () => Promise<unknown>, done = ''): Promise<void> => {
    setProblem('');
    try {
      await run();
      // the next step after a decision: see it counted
      if (done) toast(done, { action: { label: 'See Reports', onAction: () => navigate('/studio/reports') } });
    } catch (e) {
      setProblem(say(e));
    }
    q.reload();
    given.reload();
  };
  const holder = new Map((given.data?.assignments ?? []).map((a) => [key(a), a]));
  const now = Date.now();
  const doCell = (i: Item): ReactNode => {
    if (i.kind === 'page' && i.fileId) {
      const fileId = i.fileId;
      return (
        <span className={kit.rowActions}>
          {may ? (
            <Button
              size="sm"
              onClick={() =>
                void act(() => call(studio.approvePage, {}, { id: fileId, page: i.page }), `${i.title} is approved and counts as checked.`)
              }
            >
              Approve
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" icon="edit" onClick={() => navigate(`/studio/files/${fileId}/read`)}>
            Correct
          </Button>
          {may ? (
            <Button
              size="sm"
              variant="quiet"
              onClick={() => {
                setBackProblem('');
                setBack(i);
              }}
            >
              Send back
            </Button>
          ) : null}
        </span>
      );
    }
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
        <Button size="sm" variant="ghost" onClick={() => void act(() => call(admin.decideRequest, { decision: 'decline' }, { id: i.id }))}>
          Decline
        </Button>
      </span>
    );
  };
  const columns: Column<Item>[] = [
    {
      id: 'what',
      header: 'What',
      sortValue: (i) => i.title,
      cell: (i) => (
        <span>
          <b>{i.title}</b>
          {i.mine ? <span className={kit.mutInline}> · made by you</span> : null}
        </span>
      ),
    },
    {
      id: 'kind',
      header: 'Kind',
      sortValue: (i) => KIND[i.kind],
      cell: (i) => <Chip tone={i.kind === 'request' ? 'teal' : 'amber'}>{KIND[i.kind]}</Chip>,
    },
    { id: 'by', header: 'From', sortValue: (i) => i.by, cell: (i) => i.by },
    {
      id: 'given',
      header: 'Given to',
      sortValue: (i) => holder.get(key(i))?.assigneeName ?? '',
      cell: (i) =>
        i.kind === 'request' ? (
          <span className={kit.mutInline}>An Admin decides</span>
        ) : holder.get(key(i)) ? (
          <Chip tone="teal">{holder.get(key(i))?.assigneeName}</Chip>
        ) : (
          <span className={kit.mutInline}>Nobody yet</span>
        ),
    },
    {
      id: 'when',
      header: 'Waiting',
      sortValue: (i) => i.at,
      sortWords: ['longest waiting first', 'newest first'],
      cell: (i) => ago(i.at, now),
    },
    { id: 'do', header: 'Do', cell: doCell },
  ];
  return (
    <div className={kit.page}>
      <Status q={q} rows={5}>
        {(d) => {
          const sorted = [...d.items].sort((a, b) => a.at.localeCompare(b.at));
          const people = given.data?.people ?? [];
          const me = people.find((p) => p.me);
          const mine = sorted.filter((i) => me !== undefined && holder.get(key(i))?.assignee === me.id);
          const free = sorted.filter((i) => i.kind !== 'request' && !holder.has(key(i)));
          const rows = tab === 'mine' ? mine : tab === 'unassigned' ? free : sorted;
          const chosen = sorted.filter((i) => picked.has(key(i)));
          const giveable = chosen.filter((i) => i.kind !== 'request');
          const may2 = given.data?.may.assign === true;
          const assign = async (): Promise<void> => {
            setBusy(true);
            setProblem('');
            try {
              const r = await call(studio2.assign, {
                items: giveable.map((i) => ({ kind: i.kind === 'result' ? ('result' as const) : ('page' as const), id: i.id })),
                assignee: who === '' ? null : who,
              });
              setNote(
                `${r.changed} ${r.changed === 1 ? 'thing' : 'things'} ${who === '' ? 'taken back' : 'given'}${r.unchanged > 0 ? `, ${r.unchanged} already ${who === '' ? 'nobody\u2019s' : 'with that person'}` : ''}${chosen.length > giveable.length ? `. ${chosen.length - giveable.length} access ${chosen.length - giveable.length === 1 ? 'request was' : 'requests were'} left out: an Admin decides those` : ''}.`,
              );
              setOpen(false);
              setPicked(new Set());
            } catch (e) {
              setProblem(say(e));
            }
            setBusy(false);
            q.reload();
            given.reload();
          };
          return (
            <>
              <PageHeader
                title="Review queue"
                sub={`${sorted.length} ${sorted.length === 1 ? 'thing waits' : 'things wait'} for a person. The one waiting longest is first.`}
                actions={
                  <>
                    <ToolLinks title="Also" nos={[153, 144]} />
                    <Link to="/studio/claims" className={kit.link}>
                      What the AI claims
                    </Link>
                    {may2 && giveable.length > 0 ? (
                      <Button
                        icon="users"
                        onClick={() => {
                          setWho(me && !given.data?.may.anyone ? me.id : '');
                          setOpen(true);
                        }}
                      >
                        Assign selected ({giveable.length})
                      </Button>
                    ) : null}
                    <Tabs
                      label="Show"
                      idBase="review"
                      value={tab}
                      onChange={setTab}
                      items={[
                        { id: 'all', label: `All (${sorted.length})` },
                        { id: 'mine', label: `Mine (${mine.length})` },
                        { id: 'unassigned', label: `Not given to anyone (${free.length})` },
                      ]}
                    />
                  </>
                }
              />
              <Panel title="Waiting for a person">
                {rows.length === 0 ? (
                  <p className={kit.empty}>
                    {tab === 'mine'
                      ? 'Nothing has been given to you.'
                      : tab === 'unassigned'
                        ? 'Everything that waits has been given to someone.'
                        : 'Nothing is waiting. Every page and result has been checked.'}{' '}
                    <Link to="/studio/intake" className={kit.link}>
                      Add files →
                    </Link>
                  </p>
                ) : (
                  <Collection
                    id="studio-review"
                    label="Things waiting for a person"
                    items={rows}
                    getKey={key}
                    getLabel={(i) => i.title}
                    columns={columns}
                    defaultView="table"
                    selection={may2 ? { selected: picked, onChange: setPicked } : undefined}
                    renderCard={(i) => (
                      <CollectionCard
                        icon="flag"
                        badge={<Chip tone={i.kind === 'request' ? 'teal' : 'amber'}>{KIND[i.kind]}</Chip>}
                        title={i.title}
                        facts={[i.by, `waiting ${ago(i.at, now)}`, holder.get(key(i))?.assigneeName ?? 'Not given to anyone']}
                        actions={doCell(i)}
                      />
                    )}
                    renderThumb={(i) => (
                      <CollectionThumb icon="flag" badge={<Chip tone="amber">{ago(i.at, now)}</Chip>} caption={i.title} />
                    )}
                  />
                )}
                {problem && !open ? (
                  <p className={kit.problemText} role="alert">
                    {problem}
                  </p>
                ) : null}
                {note ? <p role="status">{note}</p> : null}
                <p className={kit.mutInline}>
                  How sure the reading was and a due date are not recorded yet, so the list is ordered by how long each has waited.
                </p>
              </Panel>
              <Dialog
                open={back !== null}
                onClose={() => setBack(null)}
                title="Send back"
                note={`${back?.title ?? ''} goes back to the person before you, or to the queue. Say what needs doing.`}
                buttons={
                  <>
                    <Button variant="ghost" onClick={() => setBack(null)}>
                      Cancel
                    </Button>
                    <Button state={busy ? 'loading' : 'idle'} disabled={why.trim() === ''} onClick={() => void sendBack()}>
                      Send back
                    </Button>
                  </>
                }
              >
                <label className={layout.legend} htmlFor="send-back-note">
                  Note (needed)
                </label>
                <textarea
                  id="send-back-note"
                  className={kit.select}
                  rows={4}
                  maxLength={500}
                  required
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                />
                {backProblem ? (
                  <p className={kit.problemText} role="alert">
                    {backProblem}
                  </p>
                ) : null}
              </Dialog>
              <Dialog
                open={open}
                onClose={() => setOpen(false)}
                title="Give to a person"
                note={`${giveable.length} ${giveable.length === 1 ? 'thing' : 'things'} selected.${chosen.length > giveable.length ? ' Access requests are left out: an Admin decides those.' : ''}`}
                buttons={
                  <>
                    <Button variant="ghost" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button state={busy ? 'loading' : 'idle'} onClick={() => void assign()}>
                      {who === '' ? 'Take back' : 'Give'}
                    </Button>
                  </>
                }
              >
                <fieldset className={layout.choices}>
                  <legend className={layout.legend}>Who should check them</legend>
                  {people.map((p) => (
                    <label key={p.id} className={layout.choice}>
                      <input type="radio" name="assignee" checked={who === p.id} onChange={() => setWho(p.id)} />
                      <span>
                        <b>{p.me ? `${p.name} (you)` : p.name}</b>
                        <small>{p.roleLabel}</small>
                      </span>
                    </label>
                  ))}
                  <label className={layout.choice}>
                    <input type="radio" name="assignee" checked={who === ''} onChange={() => setWho('')} />
                    <span>
                      <b>Nobody</b>
                      <small>Takes them back, so they are not given to anyone.</small>
                    </span>
                  </label>
                </fieldset>
                {!given.data?.may.anyone ? (
                  <p className={kit.mutInline}>Your role can take work for yourself, not give it to someone else.</p>
                ) : null}
                {problem ? (
                  <p className={kit.problemText} role="alert">
                    {problem}
                  </p>
                ) : null}
              </Dialog>
            </>
          );
        }}
      </Status>
    </div>
  );
}
