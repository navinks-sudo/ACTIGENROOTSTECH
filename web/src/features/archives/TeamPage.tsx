import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { admin } from '../../../../shared/contract/admin.ts';
import { people } from '../../../../shared/contract/people.ts';
import type { z } from 'zod';
import { Link, navigate } from '../../router.tsx';
import { Reveal } from '../../motion/Reveal.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Chip, type ChipTone } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import styles from './admin/admin.module.css';
import { Loaded, Page } from './components/Page.tsx';
import { call, msg, tableView, useData, useLevel, useMe, useToast, when } from './data.ts';
import mine from './TeamPage.module.css';

const VOLUNTEERS = 154;
const PROJECTS = 155;
type Team = z.output<typeof admin.team.out>;
type Project = z.output<typeof people.items.out>['items'][number];
interface Helper {
  id: string;
  name: string;
  sub: string;
  checked: number;
  state: 'Active' | 'Invited' | 'Turned off';
  seen: string | null;
}
const TONE: Record<Helper['state'], ChipTone> = { Active: 'ok', Invited: 'neutral', 'Turned off': 'neutral' };
const initials = (name: string): string =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .map((w) => w.slice(0, 1))
    .join('')
    .slice(0, 2)
    .toUpperCase();
const helpers = (d: Team): Helper[] => [
  ...d.volunteers.map((v): Helper => ({
    id: v.id,
    name: v.name,
    sub: v.email,
    checked: v.checked,
    state: v.status === 'active' ? 'Active' : 'Turned off',
    seen: v.lastSeen,
  })),
  ...d.invited.map((i): Helper => ({
    id: `invite-${i.email}`,
    name: i.email,
    sub: `Invitation open until ${when(i.expires)}`,
    checked: 0,
    state: 'Invited',
    seen: null,
  })),
];

/** S5-28: the people who check, the client projects, and what is waiting to be checked. Volunteers are Checker accounts; client projects are the small list of feature 155. */
export function TeamPage(): ReactNode {
  const me = useMe();
  const q = useData(() => call(admin.team), 'team');
  const canInvite = (me.platform['members.invite'] ?? 'Hidden') !== 'Hidden';
  return (
    <Page
      title="Volunteers, clients and checking"
      sub={me.spaceName}
      actions={
        canInvite ? (
          <Button variant="ghost" icon="plus" onClick={() => navigate('/admin/users/invite')}>
            Invite a volunteer
          </Button>
        ) : undefined
      }
    >
      <Loaded q={q} feature={VOLUNTEERS}>
        {(d) => (
          <div className={mine.grid}>
            <div className={styles.stack}>
              <Volunteers rows={helpers(d)} />
              <CheckQueue />
            </div>
            <Projects />
          </div>
        )}
      </Loaded>
    </Page>
  );
}

function Volunteers({ rows }: { rows: Helper[] }): ReactNode {
  const columns: readonly Column<Helper>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (h) => (
        <span className={mine.who}>
          <i aria-hidden="true">{initials(h.name)}</i>
          <span>
            <b>{h.name}</b>
            <span className={styles.sub}>{h.sub}</span>
          </span>
        </span>
      ),
      sortValue: (h) => h.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'checked',
      header: 'Checked',
      cell: (h) => String(h.checked),
      sortValue: (h) => h.checked,
      sortWords: ['fewest first', 'most first'],
      align: 'end',
    },
    { id: 'state', header: 'State', cell: (h) => <Chip tone={TONE[h.state]}>{h.state}</Chip>, sortValue: (h) => h.state },
  ];
  return (
    <Card as="section" className={styles.card}>
      <h2 className={styles.h2}>Volunteers</h2>
      <Collection<Helper>
        id="archive-team-volunteers"
        label="Volunteers"
        items={rows}
        getKey={(h) => h.id}
        getLabel={(h) => h.name}
        columns={columns}
        defaultView={tableView()}
        mirrorUrl={false}
        renderCard={(h) => (
          <CollectionCard icon="user" title={h.name} facts={[h.state, `Checked ${h.checked}`, h.sub, `Last active ${when(h.seen)}`]} />
        )}
        renderThumb={(h) => <CollectionThumb icon="user" caption={`${h.name}, ${h.state}`} />}
        empty={<p>No one is checking yet. Invite a volunteer.</p>}
      />
      <p className={mine.note}>
        Checked counts the catalogue records and readings this person has accepted. Every change is written to the audit log.
      </p>
    </Card>
  );
}

function Projects(): ReactNode {
  const q = useData(() => call(people.items, {}, { n: PROJECTS }), 'team-projects');
  const level = useLevel();
  const toast = useToast();
  const [form, setForm] = useState(false);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const may = ['Full', 'Limited'].includes(level(PROJECTS) ?? 'Hidden');
  const save = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    try {
      await call(people.addItem, { title: title.trim(), body: note.trim() }, { n: PROJECTS });
      setTitle('');
      setNote('');
      setForm(false);
      toast('Client project added.');
      q.reload();
    } catch (err) {
      toast(msg(err));
    }
  };
  const set = (p: Project, state: 'open' | 'done'): void =>
    void call(people.setItem, { state }, { n: PROJECTS, id: p.id }).then(q.reload, (err: unknown) => toast(msg(err)));
  const actions = (p: Project): ReactNode =>
    may ? (
      <Button size="sm" variant="ghost" onClick={() => set(p, p.state === 'done' ? 'open' : 'done')}>
        {p.state === 'done' ? 'Open again' : 'Mark delivered'}
      </Button>
    ) : null;
  const columns: readonly Column<Project>[] = [
    {
      id: 'title',
      header: 'Project',
      cell: (p) => (
        <span>
          <b>{p.title}</b>
          <span className={styles.sub}>{p.body || 'No note'}</span>
        </span>
      ),
      sortValue: (p) => p.title,
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'state',
      header: 'State',
      cell: (p) => <Chip tone={p.state === 'done' ? 'ok' : 'amber'}>{p.state === 'done' ? 'Delivered' : 'In progress'}</Chip>,
      sortValue: (p) => p.state,
    },
    {
      id: 'added',
      header: 'Added',
      cell: (p) => when(p.created),
      sortValue: (p) => p.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
    { id: 'actions', header: 'Actions', cell: actions },
  ];
  return (
    <Card as="section" className={styles.card}>
      <div className={styles.between}>
        <h2 className={styles.h2}>Client projects</h2>
        {may ? (
          <Button size="sm" icon="plus" onClick={() => setForm((v) => !v)} aria-expanded={form}>
            New client project
          </Button>
        ) : null}
      </div>
      {form ? (
        <Reveal as="div">
          <form className={mine.form} onSubmit={(e) => void save(e)}>
            <div className={styles.field}>
              <label htmlFor="proj-title">Project name</label>
              <input
                id="proj-title"
                className={styles.input}
                value={title}
                maxLength={200}
                required
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="proj-note">Note (size, due date)</label>
              <input id="proj-note" className={styles.input} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className={styles.actions}>
              <Button type="submit" disabled={!title.trim()}>
                Add the project
              </Button>
            </div>
          </form>
        </Reveal>
      ) : null}
      <Loaded q={q} feature={PROJECTS}>
        {(d) => (
          <Collection<Project>
            id="archive-team-projects"
            label="Client projects"
            items={d.items}
            getKey={(p) => p.id}
            getLabel={(p) => p.title}
            columns={columns}
            defaultView={tableView()}
            mirrorUrl={false}
            renderCard={(p) => (
              <CollectionCard
                icon="folder"
                title={p.title}
                facts={[p.body, p.state === 'done' ? 'Delivered' : 'In progress']}
                actions={actions(p)}
              />
            )}
            renderThumb={(p) => (
              <CollectionThumb icon="folder" caption={`${p.title}, ${p.state === 'done' ? 'delivered' : 'in progress'}`} />
            )}
            empty={<p>No client projects yet.</p>}
          />
        )}
      </Loaded>
      <p className={mine.off}>
        <Button size="sm" variant="ghost" icon="share" disabled aria-describedby="share-why">
          Share a project view
        </Button>
        <span id="share-why" className={styles.hint}>
          Not connected: a page that shows a client their project is not built yet.
        </span>
      </p>
    </Card>
  );
}

/** What is waiting for a person to check. Only an Admin may read the queue, so for anyone else the card says so and links nowhere. */
function CheckQueue(): ReactNode {
  const q = useData(
    () =>
      call(admin.queue).then(
        (r) => r.items,
        () => null,
      ),
    'team-queue',
  );
  const items = q.data;
  const n = (kind: 'result' | 'page' | 'request'): number => items?.filter((i) => i.kind === kind).length ?? 0;
  return (
    <Card as="section" className={styles.card}>
      <div className={styles.between}>
        <h2 className={styles.h2}>Check queue</h2>
        {items ? <Chip tone="amber">{items.length} waiting</Chip> : null}
      </div>
      {items ? (
        <>
          <dl className={mine.counts}>
            <dt>Readings to accept</dt>
            <dd>{n('result')}</dd>
            <dt>Pages to check</dt>
            <dd>{n('page')}</dd>
            <dt>Requests to decide</dt>
            <dd>{n('request')}</dd>
          </dl>
          <p className={styles.actions}>
            <Link to="/studio/review/approvals" className={mine.open}>
              <Icon name="flag" size={16} /> Open the queue
            </Link>
          </p>
        </>
      ) : (
        <p className={styles.hint}>{q.status === 'loading' ? 'Loading.' : 'Only an Admin can see the whole queue from here.'}</p>
      )}
    </Card>
  );
}
