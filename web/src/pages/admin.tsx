import { Eye, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { admin, SCOPES } from '../../../shared/contract/admin.ts';
import { credits } from '../../../shared/contract/credits.ts';
import { ACTIONS, LEVELS, type Level } from '../../../shared/schema.ts';
import { call } from '../api.ts';
import { ApprovalPending, ReadOnlyBanner, RequestAccessCard } from '../access.tsx';
import { label, t } from '../messages.ts';
import { Link } from '../router.tsx';
import { useMe } from '../session.tsx';
import {
  Banner,
  Blade,
  Button,
  Card,
  Field,
  LevelPill,
  PageHead,
  Pill,
  RoleChip,
  StateView,
  Switch,
  TextInput,
  msg,
  useData,
  useToast,
  when,
} from '../ui.tsx';
import { PrivacyBody } from './people.tsx';
import { QueueBody } from './library.tsx';

const asLevel = (v: string): Level => LEVELS.find((l) => l === v) ?? 'Hidden';
const bigNumber = { fontSize: 30, fontWeight: 600 } as const;

/** Every admin page: a heading, a read-only note when the role may only look, and a refusal card instead of a dead end. */
function Page({
  k,
  title,
  sub,
  children,
  actions,
}: {
  k: string;
  title: string;
  sub: string;
  children: (can: boolean) => ReactNode;
  actions?: ReactNode;
}): ReactNode {
  const me = useMe();
  const level = me.platform[k] ?? 'Hidden';
  const can = level === 'Full' || level === 'Limited' || level === 'Request approval';
  return (
    <div className="stack-lg">
      <PageHead
        title={title}
        sub={sub}
        crumbs={
          <>
            {t('admin.crumb')} / {title}
          </>
        }
        actions={actions}
      />
      {level === 'View only' ? <ReadOnlyBanner text={t('admin.readOnly')} /> : null}
      {level === 'Limited' ? (
        <Banner tone="warn">
          <b>{t('banner.limited')}</b> {t('admin.limited')}
        </Banner>
      ) : null}
      {children(can)}
    </div>
  );
}
const Denied = (e: Parameters<typeof RequestAccessCard>[0]['error']): ReactNode => <RequestAccessCard error={e} />;

// ---------- S10-01 roles, S10-03 custom role, S10-16 navigation ----------
export function RolesPage(): ReactNode {
  const q = useData(() => call(admin.roles), 'roles');
  const toast = useToast();
  const [staged, setStaged] = useState<Record<string, Level>>({});
  const [preview, setPreview] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const save = async (): Promise<void> => {
    try {
      for (const [k, level] of Object.entries(staged)) {
        const [role, classKey] = k.split('|');
        await call(admin.setCell, { role: role ?? '', classKey: classKey ?? '', level });
      }
      toast(t('roles.saved'));
      setStaged({});
    } catch (e) {
      toast(msg(e));
    }
    q.reload();
  };
  return (
    <Page
      k="roles.manage"
      title={t('admin.roles')}
      sub={t('roles.sub')}
      actions={
        <Button icon={Plus} onClick={() => setBuilding(true)}>
          {t('roles.new')}
        </Button>
      }
    >
      {(can) => (
        <StateView q={q} denied={Denied}>
          {(d) => {
            const cols = d.roles.filter((r) => !r.custom);
            const n = Object.keys(staged).length;
            return (
              <>
                <div className="stack-lg">
                  <Card>
                    <h2>{t('roles.permissions')}</h2>
                    <div className="scroll-x">
                      <table className="tbl matrix">
                        <thead>
                          <tr>
                            <th>{t('roles.what')}</th>
                            {cols.map((r) => (
                              <th key={r.key}>
                                <RoleChip label={r.label} />
                                <div className="mut sm">{t('roles.people', { n: r.users })}</div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {d.classes.map((c) => (
                            <tr key={c.key}>
                              <td>{c.label}</td>
                              {cols.map((r) => {
                                const cell = c.cells[r.key];
                                const key = `${r.key}|${c.key}`;
                                const cur = staged[key] ?? cell?.level ?? 'Hidden';
                                const fixed = c.locked || r.key === 'Admin' || !can;
                                return (
                                  <td key={r.key}>
                                    {fixed ? (
                                      <LevelPill level={cur} locked={c.locked || r.key === 'Admin'} />
                                    ) : (
                                      <select
                                        className="inp"
                                        aria-label={`${r.label}: ${c.label}`}
                                        value={cur}
                                        style={{ minHeight: 32, padding: '2px 6px' }}
                                        onChange={(e) => setStaged((s) => ({ ...s, [key]: asLevel(e.target.value) }))}
                                      >
                                        {LEVELS.map((l) => (
                                          <option key={l} value={l}>
                                            {l}
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                    {cell?.changed || staged[key] ? (
                                      <div>
                                        <Pill tone="warn">{t('roles.changed')}</Pill>
                                      </div>
                                    ) : null}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="hint" style={{ marginTop: 8 }}>
                      {t('roles.locked')}
                    </p>
                  </Card>
                  <div className="grid3">
                    <Card>
                      <h2>{t('roles.list')}</h2>
                      <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {d.roles.map((r) => (
                          <li key={r.key} className="row" style={{ justifyContent: 'space-between' }}>
                            <RoleChip label={r.label} />
                            <span className="row" style={{ gap: 6 }}>
                              <span className="mut sm">{t('roles.people', { n: r.users })}</span>
                              {r.custom ? <Pill tone="teal">{t('roles.customTag')}</Pill> : null}
                              <Button size="sm" icon={Eye} onClick={() => setPreview(r.key)}>
                                {t('roles.preview')}
                              </Button>
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className="hint" style={{ marginTop: 8 }}>
                        {t('roles.fixed')}
                      </p>
                    </Card>
                    {d.custom.length ? (
                      <Card>
                        <h2>{t('roles.customs')}</h2>
                        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                          {d.custom.map((c) => (
                            <li key={c.id} className="row" style={{ justifyContent: 'space-between' }}>
                              <span>
                                {c.name} <span className="mut sm">({t('roles.base', { base: c.base })})</span>
                              </span>
                              <Button
                                size="sm"
                                kind="quiet"
                                icon={Trash2}
                                disabled={!can || c.users > 0}
                                onClick={() =>
                                  void call(admin.removeCustom, undefined, { id: c.id }).then(q.reload, (e: unknown) => toast(msg(e)))
                                }
                              >
                                {c.users > 0 ? t('roles.inUse') : t('common.remove')}
                              </Button>
                            </li>
                          ))}
                        </ul>
                      </Card>
                    ) : null}
                    <Card>
                      <h2>{t('roles.presets')}</h2>
                      <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {d.presets.map((p) => (
                          <li key={p.key}>
                            <b>{p.label}</b>
                            <p className="mut sm">{p.summary}</p>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </div>
                </div>
                <Card>
                  <h2>{t('roles.before')}</h2>
                  {n ? (
                    <Banner tone="warn" live="polite">
                      {t('roles.cellsChanged', { n })}
                    </Banner>
                  ) : (
                    <p className="mut">{t('roles.nothing')}</p>
                  )}
                  <div className="row" style={{ marginTop: 12 }}>
                    <Button kind="primary" disabled={!n} onClick={() => void save()}>
                      {t('roles.save')}
                    </Button>
                    <Button kind="quiet" disabled={!n} onClick={() => setStaged({})}>
                      {t('roles.discard')}
                    </Button>
                  </div>
                  <p className="hint" style={{ marginTop: 8 }}>
                    {t('roles.checked')}
                  </p>
                </Card>
                {preview ? <NavPreview role={preview} onClose={() => setPreview(null)} /> : null}
                {building ? (
                  <CustomRole
                    roles={cols.map((r) => ({ key: r.key, label: r.label }))}
                    classes={d.classes.filter((c) => !c.locked).map((c) => ({ key: c.key, label: c.label }))}
                    onClose={() => setBuilding(false)}
                    onDone={q.reload}
                  />
                ) : null}
              </>
            );
          }}
        </StateView>
      )}
    </Page>
  );
}
function NavPreview({ role, onClose }: { role: string; onClose: () => void }): ReactNode {
  const q = useData(() => call(admin.navPreview, {}, { role }), role);
  return (
    <Blade title={t('roles.navTitle', { role })} onClose={onClose}>
      <StateView q={q}>
        {(d) => (
          <div className="stack">
            <p>{t('roles.navText', { n: d.items.length, hidden: d.hidden })}</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {d.items.map((i) => (
                <li key={i.key}>{label(i.key)}</li>
              ))}
            </ul>
          </div>
        )}
      </StateView>
    </Blade>
  );
}
function CustomRole({
  roles,
  classes,
  onClose,
  onDone,
}: {
  roles: { key: string; label: string }[];
  classes: { key: string; label: string }[];
  onClose: () => void;
  onDone: () => void;
}): ReactNode {
  const [name, setName] = useState('');
  const [base, setBase] = useState(roles.find((r) => r.key === 'Viewer')?.key ?? roles[0]?.key ?? '');
  const [cells, setCells] = useState<Record<string, Level>>({});
  const [err, setErr] = useState<string | null>(null);
  const go = async (): Promise<void> => {
    try {
      await call(admin.addCustom, { name, base, cells });
      onDone();
      onClose();
    } catch (e) {
      setErr(msg(e));
    }
  };
  const pick = (key: string, v: string): void =>
    setCells((x) => {
      return Object.fromEntries([...Object.entries(x).filter(([k]) => k !== key), ...(v ? [[key, asLevel(v)] as const] : [])]);
    });
  return (
    <Blade title={t('roles.new')} onClose={onClose}>
      <div className="stack">
        {err ? (
          <Banner tone="bad" live="assertive">
            {err}
          </Banner>
        ) : null}
        <TextInput label={t('roles.name')} value={name} onChange={setName} maxLength={60} />
        <Field label={t('roles.baseLabel')} hint={t('roles.baseHint')}>
          {(p) => (
            <select {...p} className="inp" value={base} onChange={(e) => setBase(e.target.value)}>
              {roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="lbl">{t('roles.override')}</p>
        {classes.map((c) => (
          <Field key={c.key} label={c.label}>
            {(p) => (
              <select {...p} className="inp" value={cells[c.key] ?? ''} onChange={(e) => pick(c.key, e.target.value)}>
                <option value="">{t('roles.sameAsBase')}</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ))}
        <p className="hint">{t('roles.bounded')}</p>
        <Button kind="primary" disabled={!name.trim()} onClick={() => void go()}>
          {t('roles.create')}
        </Button>
      </div>
    </Blade>
  );
}

// ---------- S10-02 members and invitations ----------
export function MembersPage(): ReactNode {
  const q = useData(() => call(admin.members), 'members');
  const roles = useData(() => call(admin.roles).catch(() => null), 'mroles');
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Viewer');
  const [mfa, setMfa] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<{ id: string; approver: string } | null>(null);
  const [temp, setTemp] = useState<string | null>(null);
  const roleOptions = roles.data?.roles ?? [{ key: 'Viewer', label: 'Viewer', rank: 0, custom: false, base: 'Viewer', users: 0 }];
  const invite = async (): Promise<void> => {
    setLink(null);
    setWaiting(null);
    try {
      const r = await call(admin.invite, { email, role, mfaRequired: mfa, endsInDays: null });
      if (r.approval) setWaiting({ id: r.approval.id, approver: r.approval.approver });
      else if (r.link) setLink(`${window.location.origin}${r.link}`);
      setEmail('');
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const act = async (f: () => Promise<unknown>, ok: string): Promise<void> => {
    try {
      await f();
      toast(ok);
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page k="members.invite" title={t('admin.invite')} sub={t('members.sub')}>
      {(can) => (
        <>
          <Card>
            <h2>{t('members.invite')}</h2>
            <div className="stack">
              <TextInput label={t('field.email')} type="email" value={email} onChange={setEmail} />
              <Field label={t('members.role')}>
                {(p) => (
                  <select {...p} className="inp" value={role} onChange={(e) => setRole(e.target.value)}>
                    {roleOptions.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Switch label={t('members.mfa')} on={mfa} onChange={setMfa} />
              {waiting ? <ApprovalPending approver={waiting.approver} requestId={waiting.id} onChange={() => setWaiting(null)} /> : null}
              {link ? (
                <Banner tone="ok" live="polite">
                  <b>{t('members.linkMade')}</b>
                  <code style={{ overflowWrap: 'anywhere', display: 'block' }}>{link}</code>
                  <span className="sm">{t('members.noMail')}</span>
                </Banner>
              ) : null}
              <div>
                <Button kind="primary" disabled={!can || !email.trim()} onClick={() => void invite()}>
                  {t('members.send')}
                </Button>
              </div>
            </div>
          </Card>
          <Card>
            <h2>{t('members.people')}</h2>
            {temp ? (
              <Banner tone="warn" live="polite">
                <b>{t('members.temp')}</b> <code>{temp}</code> {t('members.tempNote')}
              </Banner>
            ) : null}
            <StateView q={q} denied={Denied}>
              {(d) => (
                <div className="scroll-x">
                  <table className="tbl stackable">
                    <thead>
                      <tr>
                        <th>{t('col.name')}</th>
                        <th>{t('members.role')}</th>
                        <th>{t('col.status')}</th>
                        <th>{t('members.mfaCol')}</th>
                        <th>{t('col.lastSeen')}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {d.members.map((m) => (
                        <tr key={m.id}>
                          <td data-l={t('col.name')}>
                            {m.name}
                            <div className="mut sm">{m.email}</div>
                          </td>
                          <td data-l={t('members.role')}>
                            <select
                              className="inp"
                              aria-label={t('members.roleFor', { name: m.name })}
                              disabled={!can}
                              value={m.role}
                              style={{ minHeight: 32, padding: '2px 6px' }}
                              onChange={(e) =>
                                void act(() => call(admin.editMember, { role: e.target.value }, { id: m.id }), t('members.roleSaved'))
                              }
                            >
                              {roleOptions.some((r) => r.key === m.role) ? null : <option value={m.role}>{m.roleLabel}</option>}
                              {roleOptions.map((r) => (
                                <option key={r.key} value={r.key}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td data-l={t('col.status')}>
                            <Pill tone={m.status === 'active' ? 'ok' : 'mut'}>{m.status}</Pill>
                          </td>
                          <td data-l={t('members.mfaCol')}>{m.mfa ? t('common.yes') : t('common.no')}</td>
                          <td data-l={t('col.lastSeen')}>{when(m.lastSeen)}</td>
                          <td>
                            <div className="row">
                              <Button
                                size="sm"
                                disabled={!can}
                                onClick={() =>
                                  void act(
                                    () => call(admin.editMember, { status: m.status === 'active' ? 'disabled' : 'active' }, { id: m.id }),
                                    t('members.saved'),
                                  )
                                }
                              >
                                {m.status === 'active' ? t('members.disable') : t('members.enable')}
                              </Button>
                              <Button
                                size="sm"
                                disabled={!can}
                                onClick={() =>
                                  void call(admin.resetMember, {}, { id: m.id }).then(
                                    (r) => {
                                      setTemp(r.temporaryPassword);
                                      q.reload();
                                    },
                                    (e: unknown) => toast(msg(e)),
                                  )
                                }
                              >
                                {t('members.reset')}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {d.invites.length ? (
                    <>
                      <h3 style={{ margin: '16px 0 8px' }}>{t('members.pending')}</h3>
                      <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
                        {d.invites.map((i) => (
                          <li key={i.id} className="row" style={{ justifyContent: 'space-between' }}>
                            <span>
                              {i.email}{' '}
                              <span className="mut sm">
                                · {i.roleLabel} · {t('members.expires', { when: when(i.expires) })}
                              </span>
                            </span>
                            <Button
                              size="sm"
                              kind="quiet"
                              disabled={!can}
                              onClick={() => void act(() => call(admin.cancelInvite, undefined, { id: i.id }), t('members.cancelled'))}
                            >
                              {t('members.cancel')}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              )}
            </StateView>
          </Card>
        </>
      )}
    </Page>
  );
}

// ---------- S10-04 sharing ----------
export function SharingPage(): ReactNode {
  const q = useData(() => call(admin.sharing), 'sharing');
  const toast = useToast();
  const [who, setWho] = useState<Record<string, string>>({});
  const [lvl, setLvl] = useState<Record<string, Level>>({});
  const set = async (collectionId: string, userId: string, level: Level | null): Promise<void> => {
    try {
      await call(admin.setAccess, { collectionId, userId, level });
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page k="spaces.share" title={t('admin.sharing')} sub={t('sharing.sub')}>
      {(can) => (
        <StateView q={q} denied={Denied} empty={(d) => d.collections.length === 0} emptyText={t('sharing.none')}>
          {(d) => (
            <div className="stack-lg">
              {d.collections.map((c) => (
                <Card key={c.id}>
                  <h2>
                    {c.name} <span className="mut sm">{t('sharing.files', { n: c.files })}</span>
                  </h2>
                  {c.access.length ? (
                    <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
                      {c.access.map((a) => (
                        <li key={a.userId} className="row" style={{ justifyContent: 'space-between' }}>
                          <span>
                            {a.name} <LevelPill level={a.level} />
                          </span>
                          <Button size="sm" kind="quiet" disabled={!can} onClick={() => void set(c.id, a.userId, null)}>
                            {t('common.remove')}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mut">{t('sharing.everyone')}</p>
                  )}
                  <div className="row" style={{ alignItems: 'flex-end', marginTop: 12 }}>
                    <Field label={t('sharing.person')}>
                      {(p) => (
                        <select
                          {...p}
                          className="inp"
                          value={who[c.id] ?? ''}
                          onChange={(e) => setWho((w) => ({ ...w, [c.id]: e.target.value }))}
                        >
                          <option value="">{t('person.choose')}</option>
                          {d.members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.role})
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                    <Field label={t('sharing.level')}>
                      {(p) => (
                        <select
                          {...p}
                          className="inp"
                          value={lvl[c.id] ?? 'View only'}
                          onChange={(e) => setLvl((l) => ({ ...l, [c.id]: asLevel(e.target.value) }))}
                        >
                          {LEVELS.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                    <Button disabled={!can || !who[c.id]} onClick={() => void set(c.id, who[c.id] ?? '', lvl[c.id] ?? 'View only')}>
                      {t('sharing.give')}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </StateView>
      )}
    </Page>
  );
}

// ---------- S10-05 approval workflow ----------
export function WorkflowsPage(): ReactNode {
  const q = useData(() => call(admin.workflows), 'wf');
  const toast = useToast();
  const set = async (classKey: string, action: string, approver: string): Promise<void> => {
    const a = ACTIONS.find((x) => x === action);
    if (!a) return;
    try {
      await call(admin.setWorkflow, { classKey, action: a, approver: approver || null });
      toast(t('wf.saved'));
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page k="approvals.configure" title={t('admin.workflows')} sub={t('wf.sub')}>
      {(can) => (
        <Card>
          <StateView q={q} denied={Denied}>
            {(d) => (
              <div className="scroll-x">
                <table className="tbl stackable">
                  <thead>
                    <tr>
                      <th>{t('wf.class')}</th>
                      <th>{t('wf.action')}</th>
                      <th>{t('wf.approver')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.rules.map((r) => (
                      <tr key={r.classKey + r.action}>
                        <td data-l={t('wf.class')}>{r.classLabel}</td>
                        <td data-l={t('wf.action')}>{label(`action.${r.action}`)}</td>
                        <td data-l={t('wf.approver')}>
                          <select
                            className="inp"
                            aria-label={`${r.classLabel} ${r.action}`}
                            disabled={!can}
                            value={r.custom ? r.approver : ''}
                            style={{ minHeight: 32, padding: '2px 6px' }}
                            onChange={(e) => void set(r.classKey, r.action, e.target.value)}
                          >
                            <option value="">{t('wf.default', { who: r.custom ? '' : r.approver })}</option>
                            {d.approvers.map((a) => (
                              <option key={a} value={a}>
                                {a}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </StateView>
        </Card>
      )}
    </Page>
  );
}

// ---------- S10-06 review queue ----------
export function ApprovalsPage(): ReactNode {
  return (
    <Page k="approvals.decide" title={t('admin.approvals')} sub={t('queue.sub')}>
      {() => <QueueBody />}
    </Page>
  );
}

// ---------- S10-07 access requests ----------
export function RequestsPage(): ReactNode {
  const me = useMe();
  const inboxAllowed = (me.platform['requests.decide'] ?? 'Hidden') !== 'Hidden';
  const [scope, setScope] = useState<'mine' | 'inbox'>(inboxAllowed ? 'inbox' : 'mine');
  const q = useData(() => call(admin.requests, { scope }), scope);
  const toast = useToast();
  const [days, setDays] = useState(7);
  const decide = async (id: string, decision: 'approve' | 'decline'): Promise<void> => {
    try {
      await call(admin.decideRequest, { decision, days }, { id });
      toast(t('requests.done'));
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <div className="stack-lg">
      <PageHead title={t('admin.requests')} sub={t('requests.sub')} />
      <div className="row">
        {inboxAllowed ? (
          <Button kind={scope === 'inbox' ? 'primary' : 'secondary'} onClick={() => setScope('inbox')}>
            {t('requests.inbox')}
          </Button>
        ) : null}
        <Button kind={scope === 'mine' ? 'primary' : 'secondary'} onClick={() => setScope('mine')}>
          {t('requests.mine')}
        </Button>
      </div>
      <Card>
        <StateView q={q} denied={Denied} empty={(d) => d.requests.length === 0} emptyText={t('requests.none')}>
          {(d) => (
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {d.requests.map((r) => (
                <li key={r.id} className="card card--flat">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <b>{r.featureName}</b>
                    <Pill tone={r.status === 'pending' ? 'warn' : r.status === 'approved' || r.status === 'used' ? 'ok' : 'mut'}>
                      {r.status}
                    </Pill>
                  </div>
                  <p className="mut sm">
                    {r.requester} ({r.requesterRole}) · {label(`action.${r.action}`)} · {when(r.created)}
                  </p>
                  {r.reason ? <p>{r.reason}</p> : null}
                  {r.status === 'pending' && scope === 'inbox' && !r.mine ? (
                    <div className="row" style={{ marginTop: 8 }}>
                      <select
                        className="inp"
                        aria-label={t('requests.days')}
                        style={{ width: 'auto' }}
                        value={days}
                        onChange={(e) => setDays(Number(e.target.value))}
                      >
                        {[1, 3, 7, 14, 30].map((n) => (
                          <option key={n} value={n}>
                            {t('request.daysN', { n })}
                          </option>
                        ))}
                      </select>
                      <Button kind="primary" size="sm" onClick={() => void decide(r.id, 'approve')}>
                        {t('requests.approve')}
                      </Button>
                      <Button size="sm" onClick={() => void decide(r.id, 'decline')}>
                        {t('requests.decline')}
                      </Button>
                    </div>
                  ) : null}
                  {r.status === 'pending' && r.mine ? (
                    <Button
                      size="sm"
                      kind="quiet"
                      onClick={() => void call(admin.cancelRequest, undefined, { id: r.id }).then(q.reload, (e: unknown) => toast(msg(e)))}
                    >
                      {t('approval.cancel')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </StateView>
      </Card>
    </div>
  );
}

// ---------- S10-08 audit ----------
export function AuditPage(): ReactNode {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(0);
  const LIMIT = 25;
  const q = useData(() => call(admin.audit, { limit: LIMIT, offset: page * LIMIT, action: action || undefined }), `${action}|${page}`);
  const [verify, setVerify] = useState<{ ok: boolean; text: string } | null>(null);
  const check = (): void =>
    void call(admin.auditVerify).then(
      (r) => setVerify({ ok: r.intact, text: r.intact ? t('audit.intact', { n: r.lines }) : t('audit.broken', { n: r.brokenAt ?? 0 }) }),
      (e: unknown) => setVerify({ ok: false, text: msg(e) }),
    );
  return (
    <Page k="audit.read" title={t('admin.audit')} sub={t('audit.sub')} actions={<Button onClick={check}>{t('audit.verify')}</Button>}>
      {() => (
        <>
          {verify ? (
            <Banner tone={verify.ok ? 'ok' : 'warn'} live="polite">
              {verify.text}
            </Banner>
          ) : null}
          <Card>
            <TextInput
              label={t('audit.filter')}
              value={action}
              onChange={(v) => {
                setAction(v);
                setPage(0);
              }}
              hint={t('audit.filterHint')}
              maxLength={60}
            />
            <StateView q={q} denied={Denied} empty={(d) => d.total === 0} emptyText={t('audit.none')}>
              {(d) => (
                <>
                  {d.limitedToYou ? <Banner tone="info">{t('audit.yours')}</Banner> : null}
                  <div className="scroll-x">
                    <table className="tbl stackable">
                      <thead>
                        <tr>
                          <th>{t('col.when')}</th>
                          <th>{t('col.who')}</th>
                          <th>{t('col.what')}</th>
                          <th>{t('col.about')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.rows.map((r) => (
                          <tr key={r.seq}>
                            <td data-l={t('col.when')}>{when(r.at)}</td>
                            <td data-l={t('col.who')}>
                              {r.actor} <span className="mut sm">{r.role}</span>
                            </td>
                            <td data-l={t('col.what')} className="mono">
                              {r.action}
                            </td>
                            <td data-l={t('col.about')}>
                              {r.target}
                              {r.detail ? <span className="mut sm"> · {r.detail}</span> : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="row">
                    <Button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                      {t('common.prev')}
                    </Button>
                    <span className="mut sm">{t('common.pageOf', { n: page + 1, of: Math.max(1, Math.ceil(d.total / LIMIT)) })}</span>
                    <Button disabled={(page + 1) * LIMIT >= d.total} onClick={() => setPage((p) => p + 1)}>
                      {t('common.next')}
                    </Button>
                  </div>
                </>
              )}
            </StateView>
          </Card>
        </>
      )}
    </Page>
  );
}

// ---------- S10-09 sessions ----------
export function SessionsPage(): ReactNode {
  const q = useData(() => call(admin.sessions), 'sessions');
  const toast = useToast();
  const end = (id: string): void =>
    void call(admin.endSession, undefined, { id }).then(
      () => {
        toast(t('sessions.ended'));
        q.reload();
      },
      (e: unknown) => toast(msg(e)),
    );
  return (
    <Page k="sessions.manage" title={t('admin.sessions')} sub={t('sessions.sub')}>
      {() => (
        <Card>
          <StateView q={q} denied={Denied} empty={(d) => d.sessions.length === 0} emptyText={t('sessions.none')}>
            {(d) => (
              <>
                {!d.all ? <Banner tone="info">{t('sessions.yours')}</Banner> : null}
                <div className="scroll-x">
                  <table className="tbl stackable">
                    <thead>
                      <tr>
                        <th>{t('col.who')}</th>
                        <th>{t('sessions.device')}</th>
                        <th>{t('sessions.started')}</th>
                        <th>{t('sessions.seen')}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {d.sessions.map((s) => (
                        <tr key={s.id}>
                          <td data-l={t('col.who')}>
                            {s.user} {s.current ? <Pill tone="teal">{t('sessions.this')}</Pill> : null}
                          </td>
                          <td data-l={t('sessions.device')}>
                            {s.device}
                            <div className="mut sm">{s.ip}</div>
                          </td>
                          <td data-l={t('sessions.started')}>{when(s.created)}</td>
                          <td data-l={t('sessions.seen')}>{when(s.seen)}</td>
                          <td>
                            {!s.current ? (
                              <Button size="sm" onClick={() => end(s.id)}>
                                {t('sessions.end')}
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </StateView>
        </Card>
      )}
    </Page>
  );
}

// ---------- S10-10 API keys ----------
export function ApiKeysPage(): ReactNode {
  const q = useData(() => call(admin.keys), 'keys');
  const toast = useToast();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>([]);
  const [secret, setSecret] = useState<string | null>(null);
  const make = async (): Promise<void> => {
    try {
      const picked = SCOPES.filter((s) => scopes.includes(s));
      const r = await call(admin.addKey, { name, scopes: picked });
      setSecret(r.secret);
      setName('');
      setScopes([]);
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page k="apikeys.manage" title={t('admin.apikeys')} sub={t('keys.sub')}>
      {(can) => (
        <>
          <Card>
            <h2>{t('keys.new')}</h2>
            <div className="stack">
              <Banner tone="warn">{t('keys.notUsed')}</Banner>
              <TextInput label={t('keys.name')} value={name} onChange={setName} maxLength={120} />
              <fieldset style={{ border: '1px solid var(--line)', borderRadius: 8 }}>
                <legend className="lbl">{t('keys.scopes')}</legend>
                {SCOPES.map((s) => (
                  <Switch
                    key={s}
                    label={t(`scope.${s}`)}
                    on={scopes.includes(s)}
                    onChange={(v) => setScopes((x) => (v ? [...x, s] : x.filter((y) => y !== s)))}
                  />
                ))}
              </fieldset>
              {secret ? (
                <Banner tone="ok" live="polite">
                  <b>{t('keys.once')}</b>
                  <code style={{ display: 'block', overflowWrap: 'anywhere' }}>{secret}</code>
                </Banner>
              ) : null}
              <div>
                <Button kind="primary" disabled={!can || !name.trim() || !scopes.length} onClick={() => void make()}>
                  {t('keys.make')}
                </Button>
              </div>
            </div>
          </Card>
          <Card>
            <StateView q={q} denied={Denied} empty={(d) => d.keys.length === 0} emptyText={t('keys.none')}>
              {(d) => (
                <div className="scroll-x">
                  <table className="tbl stackable">
                    <thead>
                      <tr>
                        <th>{t('col.name')}</th>
                        <th>{t('keys.scopes')}</th>
                        <th>{t('col.added')}</th>
                        <th>{t('keys.lastUsed')}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {d.keys.map((k) => (
                        <tr key={k.id}>
                          <td data-l={t('col.name')}>
                            {k.name}
                            <div className="mono mut sm">{k.prefix}…</div>
                          </td>
                          <td data-l={t('keys.scopes')}>{k.scopes.join(', ')}</td>
                          <td data-l={t('col.added')}>{when(k.created)}</td>
                          <td data-l={t('keys.lastUsed')}>{when(k.lastUsed)}</td>
                          <td>
                            {k.revoked ? (
                              <Pill tone="mut">{t('keys.revoked')}</Pill>
                            ) : (
                              <Button
                                size="sm"
                                kind="danger"
                                disabled={!can}
                                onClick={() =>
                                  void call(admin.revokeKey, undefined, { id: k.id }).then(q.reload, (e: unknown) => toast(msg(e)))
                                }
                              >
                                {t('keys.revoke')}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </StateView>
          </Card>
        </>
      )}
    </Page>
  );
}

// ---------- S10-11 export gate ----------
export function ExportGatePage(): ReactNode {
  const q = useData(() => call(admin.exportGate), 'gate');
  const toast = useToast();
  const set = async (mode: 'roles' | 'admin_only'): Promise<void> => {
    try {
      await call(admin.setExportGate, { mode });
      toast(t('gate.saved'));
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page k="export.gate" title={t('admin.exportgate')} sub={t('gate.sub')}>
      {(can) => (
        <Card>
          <StateView q={q} denied={Denied}>
            {(d) => (
              <div className="stack">
                <Switch
                  label={t('gate.adminOnly')}
                  on={d.mode === 'admin_only'}
                  disabled={!can}
                  onChange={(v) => void set(v ? 'admin_only' : 'roles')}
                />
                <p className="hint">
                  {d.mode === 'admin_only' ? t('gate.onText') : t('gate.offText', { roles: d.exportRoles.join(', ') })}
                </p>
              </div>
            )}
          </StateView>
        </Card>
      )}
    </Page>
  );
}

// ---------- S10-12 break-glass support ----------
export function SupportPage(): ReactNode {
  const q = useData(() => call(admin.support), 'support');
  const toast = useToast();
  const [staff, setStaff] = useState('');
  const [reason, setReason] = useState('');
  const [hours, setHours] = useState(1);
  const [consent, setConsent] = useState(false);
  const grant = async (): Promise<void> => {
    try {
      await call(admin.grantSupport, { staffId: staff, reason, hours, consent: true });
      toast(t('support.granted'));
      setReason('');
      setConsent(false);
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Page k="support.grant" title={t('admin.support')} sub={t('supportPage.sub')}>
      {(can) => (
        <StateView q={q} denied={Denied}>
          {(d) => (
            <>
              <Card>
                <h2>{t('supportPage.new')}</h2>
                <div className="stack">
                  <Field label={t('supportPage.who')}>
                    {(p) => (
                      <select {...p} className="inp" value={staff} onChange={(e) => setStaff(e.target.value)}>
                        <option value="">{t('person.choose')}</option>
                        {d.staff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                  <Field label={t('supportPage.reason')}>
                    {(p) => <textarea {...p} className="inp" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />}
                  </Field>
                  <Field label={t('supportPage.hours')} hint={t('supportPage.hoursHint', { def: d.defaultHours, max: d.maxHours })}>
                    {(p) => (
                      <input
                        {...p}
                        className="inp"
                        type="number"
                        min={1}
                        max={d.maxHours}
                        value={hours}
                        onChange={(e) => setHours(Math.min(d.maxHours, Math.max(1, Number(e.target.value) || 1)))}
                      />
                    )}
                  </Field>
                  <Switch label={t('supportPage.consent')} on={consent} onChange={setConsent} />
                  <div>
                    <Button kind="primary" disabled={!can || !staff || reason.trim().length < 5 || !consent} onClick={() => void grant()}>
                      {t('supportPage.grant')}
                    </Button>
                  </div>
                </div>
              </Card>
              <Card>
                <h2>{t('supportPage.list')}</h2>
                {d.grants.length === 0 ? (
                  <p className="mut">{t('supportPage.none')}</p>
                ) : (
                  <div className="scroll-x">
                    <table className="tbl stackable">
                      <thead>
                        <tr>
                          <th>{t('supportPage.who')}</th>
                          <th>{t('supportPage.reason')}</th>
                          <th>{t('col.expires')}</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {d.grants.map((g) => (
                          <tr key={g.id}>
                            <td data-l={t('supportPage.who')}>{g.supportName}</td>
                            <td data-l={t('supportPage.reason')}>{g.reason}</td>
                            <td data-l={t('col.expires')}>
                              {g.active ? when(g.expires) : <Pill tone="mut">{t('supportPage.ended')}</Pill>}
                            </td>
                            <td>
                              {g.active ? (
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    void call(admin.endSupport, undefined, { id: g.id }).then(q.reload, (e: unknown) => toast(msg(e)))
                                  }
                                >
                                  {t('supportPage.end')}
                                </Button>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </StateView>
      )}
    </Page>
  );
}

// ---------- S10-13 privacy rules, S10-14 who can look ----------
export function PrivacyRulesPage(): ReactNode {
  return (
    <Page
      k="privacy.rules"
      title={t('admin.privacy')}
      sub={t('privacy.sub')}
      actions={
        <Link to="/admin/who-can-look" className="btn">
          {t('who.title')}
        </Link>
      }
    >
      {() => <PrivacyBody />}
    </Page>
  );
}
export function WhoCanLookPage(): ReactNode {
  const q = useData(() => call(admin.whoCanLook), 'who');
  return (
    <Page k="privacy.rules" title={t('who.title')} sub={t('who.sub')}>
      {() => (
        <Card>
          <StateView q={q} denied={Denied}>
            {(d) => (
              <div className="scroll-x">
                <table className="tbl stackable">
                  <thead>
                    <tr>
                      <th>{t('col.name')}</th>
                      <th>{t('who.areas')}</th>
                      <th>{t('who.collections')}</th>
                      <th>{t('who.living')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.people.map((p) => (
                      <tr key={p.id}>
                        <td data-l={t('col.name')}>
                          {p.name}
                          <div className="mut sm">{p.roleLabel}</div>
                        </td>
                        <td data-l={t('who.areas')}>
                          {p.areas.map((a) => `${label(`area.${a.area}`)} (${a.count})`).join(', ') || t('who.nothing')}
                        </td>
                        <td data-l={t('who.collections')}>{p.collections.join(', ') || t('who.allCollections')}</td>
                        <td data-l={t('who.living')}>
                          <Pill tone={p.seesLiving ? 'warn' : 'ok'}>{p.seesLiving ? t('common.yes') : t('common.no')}</Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </StateView>
        </Card>
      )}
    </Page>
  );
}

// ---------- S10-17 credits by role ----------
export function CreditsPage(): ReactNode {
  const q = useData(() => call(credits.summary), 'credits');
  const toast = useToast();
  const [lim, setLim] = useState<Record<string, string>>({});
  const set = async (subject: string): Promise<void> => {
    try {
      await call(credits.setLimit, { subject, monthly: Math.max(0, Math.round(Number(lim[subject] ?? 0))) });
      toast(t('credits.saved'));
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <div className="stack-lg">
      <PageHead title={t('credits.title')} sub={t('credits.sub')} />
      <StateView q={q} denied={Denied}>
        {(d) => (
          <>
            <div className="grid3">
              <Card flat>
                <h3>{t('credits.balance')}</h3>
                <p style={bigNumber}>{d.balance}</p>
              </Card>
              <Card flat>
                <h3>{t('credits.reserved')}</h3>
                <p style={bigNumber}>{d.reserved}</p>
              </Card>
              <Card flat>
                <h3>{t('credits.available')}</h3>
                <p style={bigNumber}>{d.available}</p>
              </Card>
              <Card flat>
                <h3>{t('credits.month')}</h3>
                <p style={bigNumber}>{d.spentThisMonth}</p>
                <p className="mut sm">{d.myLimit > 0 ? t('credits.myLimit', { n: d.myLimit }) : t('credits.noLimit')}</p>
              </Card>
            </div>
            <Banner tone="info">{t('credits.noBuy')}</Banner>
            <Card>
              <h2>{t('credits.limits')}</h2>
              <div className="scroll-x">
                <table className="tbl stackable">
                  <thead>
                    <tr>
                      <th>{t('col.who')}</th>
                      <th>{t('credits.monthly')}</th>
                      <th>{t('credits.spent')}</th>
                      {d.canChange ? <th /> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {d.limits.map((l) => (
                      <tr key={l.subject}>
                        <td data-l={t('col.who')}>
                          {l.label} <span className="mut sm">({l.kind === 'role' ? t('credits.role') : t('credits.person')})</span>
                        </td>
                        <td data-l={t('credits.monthly')}>
                          {d.canChange ? (
                            <input
                              className="inp"
                              type="number"
                              min={0}
                              aria-label={t('credits.limitFor', { who: l.label })}
                              style={{ width: 110, minHeight: 32 }}
                              value={lim[l.subject] ?? String(l.monthly)}
                              onChange={(e) => setLim((x) => ({ ...x, [l.subject]: e.target.value }))}
                            />
                          ) : (
                            l.monthly || t('credits.noLimit')
                          )}
                        </td>
                        <td data-l={t('credits.spent')}>{l.spent}</td>
                        {d.canChange ? (
                          <td>
                            <Button size="sm" onClick={() => void set(l.subject)}>
                              {t('common.save')}
                            </Button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint">{t('credits.zero')}</p>
            </Card>
            <Card>
              <h2>{t('credits.prices')}</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {d.prices.map((p) => (
                  <li key={p.kind}>
                    {p.label}: {t('credits.n', { n: p.credits })} {p.per}
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <h2>{t('credits.history')}</h2>
              {d.ledger.length === 0 ? (
                <p className="mut">{t('credits.noHistory')}</p>
              ) : (
                <div className="scroll-x">
                  <table className="tbl stackable">
                    <thead>
                      <tr>
                        <th>{t('col.when')}</th>
                        <th>{t('col.what')}</th>
                        <th>{t('credits.amount')}</th>
                        <th>{t('col.who')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.ledger.map((r) => (
                        <tr key={r.id}>
                          <td data-l={t('col.when')}>{when(r.at)}</td>
                          <td data-l={t('col.what')}>{t(`ledger.${r.kind}`)}</td>
                          <td data-l={t('credits.amount')}>{r.credits}</td>
                          <td data-l={t('col.who')}>{r.who}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </StateView>
    </div>
  );
}
