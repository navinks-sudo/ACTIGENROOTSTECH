import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { navigate } from '../../../router.tsx';
import { Reveal } from '../../../motion/Reveal.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { cx } from '../../../ui/cx.ts';
import { Loaded, Page } from '../components/Page.tsx';
import { Toggle } from '../components/Toggle.tsx';
import { ApprovalPending, call, msg, tableView, useData, useMe, useToast, when } from '../data.ts';
import { RoleChip } from './parts.tsx';
import styles from './admin.module.css';
import mine from './PeoplePage.module.css';

const initials = (name: string): string =>
  name
    .split(' ')
    .map((w) => w.slice(0, 1))
    .join('')
    .slice(0, 2)
    .toUpperCase();
const ENDS = [
  { v: '', label: 'Never' },
  { v: '30', label: 'After 30 days' },
  { v: '90', label: 'After 90 days' },
  { v: '365', label: 'After a year' },
] as const;

/** S10-02: people, invitations and the invite form. People are listed here; the roles themselves are on the Roles tab. */
export function PeoplePage(): ReactNode {
  const q = useData(() => call(admin.members, {}), 'members');
  const roles = useData(() => call(admin.roles, {}).catch(() => null), 'members-roles');
  const [tab, setTab] = useState('people');
  const n = q.data;
  return (
    <Page
      title="People and roles"
      sub={
        n
          ? `${n.members.length} people. A role is the most a person can do; sharing a collection narrows it further.`
          : 'Who can sign in, and what each person may do.'
      }
    >
      <Loaded q={q}>
        {(d) => (
          <div className={styles.split}>
            <div className={styles.stack}>
              <Tabs
                label="People sections"
                idBase="people"
                value={tab}
                onChange={setTab}
                items={[
                  { id: 'people', label: `People (${d.members.length})` },
                  { id: 'invites', label: `Invitations (${d.invites.length})` },
                  { id: 'roles', label: 'Roles' },
                  { id: 'sso', label: 'Single sign-on' },
                ]}
              />
              <div role="tabpanel" aria-labelledby={`people-tab-${tab}`}>
                {tab === 'people' ? <People d={d} reload={q.reload} roles={roles.data?.roles ?? []} /> : null}
                {tab === 'invites' ? <Invites d={d} reload={q.reload} /> : null}
                {tab === 'roles' ? (
                  <Card as="section" className={styles.card}>
                    <h2 className={styles.h2}>Roles</h2>
                    <p className={styles.hint}>What each role can do is set on its own page.</p>
                    <div className={styles.actions}>
                      <Button variant="ghost" onClick={() => navigate('/admin/roles')}>
                        Open roles and permissions
                      </Button>
                    </div>
                  </Card>
                ) : null}
                {tab === 'sso' ? (
                  <Card as="section" className={styles.card}>
                    <h2 className={styles.h2}>Single sign-on</h2>
                    <p className={styles.note}>
                      <Icon name="alert" size={18} />
                      Not connected. Setting up single sign-on is not available here yet, so people sign in with their e-mail and password.
                    </p>
                  </Card>
                ) : null}
              </div>
            </div>
            <Reveal as="div">
              <Invite roles={roles.data?.roles ?? []} reload={q.reload} />
            </Reveal>
          </div>
        )}
      </Loaded>
    </Page>
  );
}

type Members = Awaited<ReturnType<typeof admin.members.out.parseAsync>>;

type Person = Members['members'][number];

/** The people list with its own loading. Used by the Admin area (S5-15), where `area` adds the Sign-in column and keeps the table narrow. */
export function PeopleCard({ area = false }: { area?: boolean }): ReactNode {
  const q = useData(() => call(admin.members, {}), 'members');
  const roles = useData(() => call(admin.roles, {}).catch(() => null), 'members-roles');
  return <Loaded q={q}>{(d) => <People d={d} reload={q.reload} roles={roles.data?.roles ?? []} area={area} />}</Loaded>;
}

function People({
  d,
  reload,
  roles,
  area = false,
}: {
  d: Members;
  reload: () => void;
  roles: { key: string; label: string }[];
  area?: boolean;
}): ReactNode {
  const me = useMe();
  const toast = useToast();
  const can = me.platform['members.invite'] === 'Full' || me.platform['members.invite'] === 'Limited';
  const [temp, setTemp] = useState<{ name: string; pw: string } | null>(null);
  const act = async (f: () => Promise<unknown>, ok: string): Promise<void> => {
    try {
      await f();
      toast(ok);
      reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const buttons = (m: Person): ReactNode => (
    <span className={styles.tools}>
      <Button
        size="sm"
        variant="ghost"
        disabled={!can}
        onClick={() =>
          void act(() => call(admin.editMember, { status: m.status === 'active' ? 'disabled' : 'active' }, { id: m.id }), 'Saved.')
        }
      >
        {m.status === 'active' ? 'Turn off' : 'Turn on'}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={!can}
        onClick={() =>
          void call(admin.resetMember, {}, { id: m.id }).then(
            (r) => {
              setTemp({ name: m.name, pw: r.temporaryPassword });
              reload();
            },
            (e: unknown) => toast(msg(e)),
          )
        }
      >
        Reset password
      </Button>
    </span>
  );
  const columns: readonly Column<Person>[] = [
    {
      id: 'person',
      header: 'Person',
      sortValue: (m) => m.name,
      sortWords: ['A to Z', 'Z to A'],
      cell: (m) => (
        <span className={mine.who}>
          <i aria-hidden="true">{initials(m.name)}</i>
          <span>
            <b>{m.name}</b> {area && m.status !== 'active' ? <Chip>Turned off</Chip> : null}
            <span className={styles.sub}>{m.email}</span>
          </span>
        </span>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      sortValue: (m) => m.roleLabel,
      cell: (m) =>
        can && roles.length ? (
          <select
            className={styles.pillSelect}
            aria-label={`Role for ${m.name}`}
            value={m.role}
            onChange={(e) => void act(() => call(admin.editMember, { role: e.target.value }, { id: m.id }), 'Role saved.')}
          >
            {roles.some((r) => r.key === m.role) ? null : <option value={m.role}>{m.roleLabel}</option>}
            {roles.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        ) : (
          <RoleChip name={m.roleLabel} />
        ),
    },
    ...(area
      ? [
          {
            id: 'signin',
            header: 'Sign-in',
            cell: (m: Person) => (m.mfa ? 'Password and second check' : 'Password'),
            sortValue: (m: Person) => (m.mfa ? 'b' : 'a'),
            phoneHidden: true,
          },
        ]
      : []),
    {
      id: 'seen',
      header: 'Last active',
      cell: (m) => when(m.lastSeen),
      sortValue: (m) => m.lastSeen ?? '',
      sortWords: ['longest ago first', 'most recent first'],
      phoneHidden: true,
    },
    ...(area
      ? []
      : [
          {
            id: 'status',
            header: 'Status',
            cell: (m: Person) => (
              <Chip tone={m.status === 'active' ? 'ok' : 'neutral'}>{m.status === 'active' ? 'Active' : 'Turned off'}</Chip>
            ),
            sortValue: (m: Person) => m.status,
          },
        ]),
    { id: 'actions', header: 'Actions', cell: buttons },
  ];
  return (
    <Card as="section" className={styles.card}>
      {temp ? (
        <p className={styles.note} role="status">
          <Icon name="key" size={18} />
          <span>
            Temporary password for {temp.name}: <code>{temp.pw}</code>. Give it to them once; they must change it at their next sign-in.
          </span>
        </p>
      ) : null}
      <Collection<Person>
        id="archive-people"
        label="People"
        items={d.members}
        getKey={(m) => m.id}
        getLabel={(m) => m.name}
        columns={columns}
        defaultView={tableView()}
        renderCard={(m) => (
          <CollectionCard
            icon="user"
            title={m.name}
            facts={[m.roleLabel, m.email]}
            badge={m.status === 'active' ? undefined : 'Turned off'}
            actions={buttons(m)}
          />
        )}
        renderThumb={(m) => <CollectionThumb icon="user" caption={`${m.name}, ${m.roleLabel}`} />}
      />
    </Card>
  );
}

function Invites({ d, reload }: { d: Members; reload: () => void }): ReactNode {
  const toast = useToast();
  return (
    <Card as="section" className={styles.card}>
      {d.invites.length === 0 ? (
        <p className={styles.empty}>No invitations are waiting.</p>
      ) : (
        <ul className={styles.list}>
          {d.invites.map((i) => (
            <li key={i.id} className={styles.tools} style={{ justifyContent: 'space-between' }}>
              <span>
                {i.email}{' '}
                <span className={styles.hint}>
                  {i.roleLabel}, expires {when(i.expires)}
                </span>
              </span>
              <Button
                size="sm"
                variant="quiet"
                onClick={() =>
                  void call(admin.cancelInvite, {}, { id: i.id }).then(
                    () => (toast('Invitation cancelled.'), reload()),
                    (e: unknown) => toast(msg(e)),
                  )
                }
              >
                Cancel
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Invite({ roles, reload }: { roles: { key: string; label: string }[]; reload: () => void }): ReactNode {
  const [emails, setEmails] = useState('');
  const [role, setRole] = useState('Viewer');
  const [mfa, setMfa] = useState(false);
  const [ends, setEnds] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [links, setLinks] = useState<string[]>([]);
  const [waiting, setWaiting] = useState<{ id: string; approver: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const list = emails.split(/[\s,;]+/).filter(Boolean);
  const options = roles.length ? roles : [{ key: 'Viewer', label: 'Viewer' }];
  const go = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setState('loading');
    setProblem(null);
    setLinks([]);
    setWaiting(null);
    const made: string[] = [];
    try {
      for (const email of list) {
        const r = await call(admin.invite, { email, role, mfaRequired: mfa, endsInDays: ends ? Number(ends) : null });
        if (r.approval) setWaiting({ id: r.approval.id, approver: r.approval.approver });
        else if (r.link) made.push(`${email}: ${window.location.origin}${r.link}`);
      }
      setLinks(made);
      setEmails('');
      setState('success');
      reload();
      window.setTimeout(() => setState('idle'), 1400);
    } catch (err) {
      setLinks(made);
      setProblem(msg(err));
      setState('idle');
      reload();
    }
  };
  return (
    <Card as="section" className={styles.card}>
      <h2 className={styles.h2}>Invite people</h2>
      <form className={mine.form} onSubmit={(e) => void go(e)}>
        <div className={styles.field}>
          <label htmlFor="inv-emails">E-mail addresses</label>
          <textarea
            id="inv-emails"
            className={cx(styles.input, mine.area)}
            rows={2}
            value={emails}
            placeholder="Separate several with commas"
            onChange={(e) => setEmails(e.target.value)}
          />
        </div>
        <fieldset className={mine.roles}>
          <legend>Role</legend>
          {options.map((r) => (
            <label key={r.key} className={cx(mine.opt, role === r.key && mine.on)}>
              <input type="radio" name="inv-role" checked={role === r.key} onChange={() => setRole(r.key)} />
              <RoleChip name={r.label} />
            </label>
          ))}
        </fieldset>
        <div className={styles.field}>
          <label htmlFor="inv-ends">Access ends</label>
          <select id="inv-ends" className={cx(styles.input)} value={ends} onChange={(e) => setEnds(e.target.value)}>
            {ENDS.map((x) => (
              <option key={x.v} value={x.v}>
                {x.label}
              </option>
            ))}
          </select>
        </div>
        <Toggle label="Must sign in with a second check" checked={mfa} onChange={setMfa} />
        <p className={cx(styles.note, styles.teal)}>
          <Icon name="clock" size={18} />
          If an Operator sends an invite, it waits for an Admin to approve it. Only Admins can invite an Admin.
        </p>
        {problem ? (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        ) : null}
        {waiting ? <ApprovalPending approver={waiting.approver} requestId={waiting.id} onChange={() => setWaiting(null)} /> : null}
        {links.length ? (
          <div className={mine.links}>
            <b>Send each link yourself. ACTIGEN does not send e-mail from here.</b>
            {links.map((l) => (
              <input
                key={l}
                readOnly
                aria-label="Invitation link"
                className={styles.input}
                value={l}
                onFocus={(e) => e.currentTarget.select()}
              />
            ))}
          </div>
        ) : null}
        <div className={styles.actions}>
          <Button type="submit" icon="send" state={state} disabled={list.length === 0}>
            {list.length > 1 ? `Make ${list.length} invitation links` : 'Make invitation link'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
