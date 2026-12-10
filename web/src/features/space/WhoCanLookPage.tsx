import { useMemo, useState, type ReactNode } from 'react';
import { admin } from '../../../../shared/contract/admin.ts';
import { RequestAccessCard } from '../../access.tsx';
import { call } from '../../api.ts';
import { agoText } from '../../format.ts';
import { useMe } from '../../session.tsx';
import { StateView, Switch, msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Link } from '../../router.tsx';
import styles from './Space.module.css';

interface Person {
  key: string;
  name: string;
  line: string;
  role: string;
  open: string;
  seen: string;
  invite: string | null;
  mine: boolean;
}
const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

/** Who can look: the people who have a sign-in to this space, what each can open, the rules for the whole space, and anyone waiting for an answer. */
export function WhoCanLookPage(): ReactNode {
  const me = useMe();
  const q = useData(async () => {
    const [members, who, privacy] = await Promise.all([call(admin.members), call(admin.whoCanLook), call(admin.privacy)]);
    const [gate, inbox, roles] = await Promise.all([
      call(admin.exportGate).catch(() => null),
      call(admin.requests, { scope: 'inbox' }).catch(() => null),
      call(admin.roles).catch(() => null),
    ]);
    return { members, who: who.people, privacy, gate, requests: inbox?.requests ?? [], roles };
  }, 'who-can-look');
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const canInvite = (me.platform['members.invite'] ?? 'Hidden') === 'Full';
  const canPrivacy = (me.platform['privacy.rules'] ?? 'Hidden') === 'Full';
  const canGate = (me.platform['export.gate'] ?? 'Hidden') === 'Full';
  const canDecide = (me.platform['requests.decide'] ?? 'Hidden') === 'Full';

  const guard = async (work: () => Promise<unknown>): Promise<void> => {
    setFailed(null);
    try {
      await work();
      q.reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };

  const people = useMemo<Person[]>(() => {
    const d = q.data;
    if (!d) return [];
    const now = Date.now();
    const members = d.members.members
      .filter((m) => m.status === 'active')
      .map((m): Person => {
        const w = d.who.find((x) => x.id === m.id);
        const tools = w ? w.areas.reduce((n, a) => n + a.count, 0) : 0;
        const mine = m.id === me.id;
        return {
          key: m.id,
          name: m.name,
          line: mine ? 'You' : m.email,
          role: m.roleLabel,
          open:
            m.role === 'Admin'
              ? 'Everything'
              : w
                ? `${tools} tools. ${w.seesLiving ? 'Can see living people.' : 'Living people are hidden.'}`
                : '',
          seen: m.lastSeen ? agoText(m.lastSeen, now) : 'Not yet',
          invite: null,
          mine,
        };
      });
    const invited = d.members.invites
      .filter((v) => v.status === 'open')
      .map((v): Person => ({
        key: v.id,
        name: v.email,
        line: 'Invited, has not joined yet',
        role: v.roleLabel,
        open: '',
        seen: '',
        invite: v.id,
        mine: false,
      }));
    return [...members, ...invited];
  }, [q.data, me.id]);

  const invitable = (q.data?.roles?.roles ?? []).filter((r) => r.key !== 'Admin' && !r.custom);
  const send = async (): Promise<void> => {
    setBusy('loading');
    setLink(null);
    try {
      const r = await call(admin.invite, {
        email: email.trim(),
        role: role || invitable[0]?.key || 'Viewer',
        mfaRequired: false,
        endsInDays: null,
      });
      // The server gives the whole address; keep the part from /invite/ on, under the address this browser is using.
      setLink(r.link ? window.location.origin + r.link.slice(r.link.lastIndexOf('/invite/')) : null);
      setEmail('');
      setBusy('success');
      q.reload();
      window.setTimeout(() => setBusy('idle'), 1400);
    } catch (e) {
      setFailed(msg(e));
      setBusy('idle');
    }
  };

  const cancel = (p: Person): ReactNode =>
    p.invite && canInvite ? (
      <Button
        size="sm"
        variant="ghost"
        icon="x"
        onClick={() => void guard(() => call(admin.cancelInvite, undefined, { id: p.invite ?? '' }))}
      >
        Cancel invite
      </Button>
    ) : null;
  const columns: readonly Column<Person>[] = [
    {
      id: 'name',
      header: 'Person',
      cell: (p) => (
        <span className={styles.who}>
          <span className={styles.av} aria-hidden>
            {initials(p.name)}
          </span>
          <span>
            <b>{p.name}</b>
            <span className={styles.sub}>{p.line}</span>
          </span>
        </span>
      ),
      sortValue: (p) => p.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'open', header: 'What they can open', cell: (p) => p.open, phoneHidden: true },
    {
      id: 'role',
      header: 'Kind of person',
      cell: (p) => <Chip tone={p.invite ? 'amber' : 'teal'}>{p.invite ? `Invited as ${p.role}` : p.role}</Chip>,
      sortValue: (p) => p.role,
    },
    { id: 'seen', header: 'Last here', cell: (p) => p.seen, phoneHidden: true },
    { id: 'act', header: 'Actions', cell: cancel },
  ];

  return (
    <div className={styles.cols}>
      <div className={styles.main} style={{ gridColumn: '1 / -1' }}>
        <PageHeader
          title="Who can look"
          sub={`${me.spaceName}. You decide who can see what.`}
          actions={
            canInvite ? (
              <Button icon="plus" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
                Invite someone
              </Button>
            ) : null
          }
        />
      </div>
      <StateView q={q} denied={(e) => <RequestAccessCard error={e} what="Who can look" />}>
        {(d) => (
          <>
            <div className={styles.main}>
              {open ? (
                <form
                  className={styles.panel}
                  aria-label="Invite someone"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send();
                  }}
                >
                  <h2>Invite someone</h2>
                  <div className={styles.form}>
                    <label className={styles.field}>
                      Their e-mail address
                      <input type="email" required value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
                    </label>
                    <label className={styles.field}>
                      What kind of person
                      <select value={role || invitable[0]?.key || ''} onChange={(e) => setRole(e.target.value)}>
                        {invitable.map((r) => (
                          <option key={r.key} value={r.key}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className={styles.row}>
                    <Button type="submit" state={busy} disabled={email.trim().length < 5}>
                      Make the invitation
                    </Button>
                  </div>
                  {link ? (
                    <>
                      <p>No e-mail is sent yet. Give this link to the person. It works for 7 days.</p>
                      <div className={styles.link}>
                        <span>{link}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon="link"
                          onClick={() =>
                            void navigator.clipboard.writeText(link).then(() => {
                              setCopied(true);
                              window.setTimeout(() => setCopied(false), 1800);
                            })
                          }
                        >
                          {copied ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                    </>
                  ) : null}
                </form>
              ) : null}
              {failed ? (
                <p className={styles.error} role="alert">
                  {failed}
                </p>
              ) : null}
              <section aria-labelledby="access-title">
                <h2 id="access-title" className={styles.h2}>
                  People with access ({people.filter((p) => !p.invite).length})
                </h2>
                <Collection<Person>
                  id="who-can-look"
                  label="People with access"
                  items={people}
                  defaultView="table"
                  getKey={(p) => p.key}
                  getLabel={(p) => p.name}
                  columns={columns}
                  empty={<p>Only you have a sign-in so far. Invite someone to share the space.</p>}
                  renderCard={(p) => (
                    <CollectionCard
                      title={p.name}
                      icon="user"
                      badge={<Chip tone="teal">{p.role}</Chip>}
                      facts={[p.line, p.open].filter(Boolean)}
                      actions={cancel(p)}
                    />
                  )}
                  renderThumb={(p) => <CollectionThumb caption={p.name} icon="user" badge={<Chip tone="teal">{p.role}</Chip>} />}
                />
              </section>
              {d.roles ? (
                <section className={styles.panel} aria-labelledby="kinds-title">
                  <h2 id="kinds-title">What each kind of person can do</h2>
                  <div className={styles.roles}>
                    {d.roles.presets.map((p) => (
                      <div key={p.key} className={styles.role}>
                        <Chip tone="teal">{d.roles?.roles.find((r) => r.key === p.key)?.label ?? p.label}</Chip>
                        <p>{p.summary}</p>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
            <div className={styles.side}>
              <section className={styles.panel} aria-labelledby="privacy-title">
                <h2 id="privacy-title">Privacy for the whole space</h2>
                <div className={styles.setting}>
                  <Switch
                    label="Hide people who may be alive"
                    on={d.privacy.roles.every((r) => d.privacy.hideFrom.includes(r))}
                    disabled={!canPrivacy}
                    onChange={(on) => void guard(() => call(admin.setPrivacy, { hideFrom: on ? d.privacy.roles : [] }))}
                  />
                  <small>They show as “Private person” to everyone but you.</small>
                </div>
                <div className={styles.setting}>
                  <b>Anyone with the link</b>
                  <small>
                    Not one setting for the whole space. Each link is made on purpose, with an end date, in{' '}
                    <Link to="/app/share">Sharing</Link>.
                  </small>
                </div>
                <div className={styles.setting}>
                  <b>Face tools</b>
                  <small>
                    Off for each person until they say yes. Only you can switch one on, in <Link to="/app/faces">Faces</Link>.
                  </small>
                </div>
                {d.gate ? (
                  <div className={styles.setting}>
                    <Switch
                      label="Only I can take copies out"
                      on={d.gate.mode === 'admin_only'}
                      disabled={!canGate}
                      onChange={(on) => void guard(() => call(admin.setExportGate, { mode: on ? 'admin_only' : 'roles' }))}
                    />
                    <small>Off: kinds of people who may export can take a copy.</small>
                  </div>
                ) : null}
              </section>
              {canDecide ? (
                <RequestsCard
                  items={d.requests.filter((r) => r.status === 'pending' && r.kind === 'access')}
                  onAnswer={(id, decision) => void guard(() => call(admin.decideRequest, { decision }, { id }))}
                />
              ) : null}
            </div>
          </>
        )}
      </StateView>
    </div>
  );
}

type Req = { id: string; requester: string; requesterRole: string; featureName: string; wants: string; days: number; reason: string };
function RequestsCard({
  items,
  onAnswer,
}: {
  items: readonly Req[];
  onAnswer: (id: string, decision: 'approve' | 'decline') => void;
}): ReactNode {
  if (items.length === 0)
    return (
      <section className={styles.panel} aria-labelledby="asks-title">
        <h2 id="asks-title">Waiting for your answer</h2>
        <p>No one is waiting. When someone asks to open something, it shows here.</p>
      </section>
    );
  return (
    <>
      {items.slice(0, 3).map((r) => (
        <section key={r.id} className={`${styles.panel} ${styles.ask}`} aria-label={`${r.requester} asked for ${r.featureName}`}>
          <h2>
            {r.requester} asked to open {r.featureName}
          </h2>
          <p>
            {r.requester} is a {r.requesterRole}. For {r.days} {r.days === 1 ? 'day' : 'days'}, {r.wants.toLowerCase()}.
            {r.reason ? ` They said: “${r.reason}”` : ''}
          </p>
          <div className={styles.row}>
            <Button size="sm" onClick={() => onAnswer(r.id, 'approve')}>
              Let them look
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onAnswer(r.id, 'decline')}>
              Not now
            </Button>
          </div>
        </section>
      ))}
    </>
  );
}
