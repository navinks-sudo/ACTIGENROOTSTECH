import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin, type RolesOut } from '../../../../../shared/contract/admin.ts';
import { LEVELS, type Level } from '../../../../../shared/schema.ts';
import { Reveal } from '../../../motion/Reveal.tsx';
import { navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { cx } from '../../../ui/cx.ts';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, useData, useMe, useToast } from '../data.ts';
import { LevelPill, NavPreview, RoleChip } from './parts.tsx';
import styles from './admin.module.css';

const asLevel = (v: string): Level => LEVELS.find((l) => l === v) ?? 'Hidden';

/** S10-01: which kinds of record each role can open, change, share or take out. Changes are staged, listed, then saved together. */
export function RolesPage(): ReactNode {
  const q = useData(() => call(admin.roles, {}), 'roles');
  return (
    <Page
      title="Roles and permissions"
      sub="Roles decide what each person can open, change, share or take out. The server checks every request against these rules."
      actions={
        <Button icon="plus" onClick={() => navigate('/admin/roles/new')}>
          New custom role
        </Button>
      }
    >
      <Loaded q={q}>{(d) => <Matrix d={d} reload={q.reload} />}</Loaded>
    </Page>
  );
}

function Matrix({ d, reload }: { d: z.output<typeof RolesOut>; reload: () => void }): ReactNode {
  const me = useMe();
  const toast = useToast();
  const can = me.platform['roles.manage'] === 'Full';
  const cols = d.roles.filter((r) => !r.custom);
  const [role, setRole] = useState(cols.find((r) => r.key === 'Operator')?.key ?? cols[0]?.key ?? '');
  const [staged, setStaged] = useState<Record<string, Level>>({});
  const [peek, setPeek] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const roleLabel = cols.find((r) => r.key === role)?.label ?? role;
  const changes = Object.entries(staged).map(([k, level]) => {
    const [r, c] = k.split('|');
    const cls = d.classes.find((x) => x.key === c);
    return {
      k,
      text: `${cols.find((x) => x.key === r)?.label ?? r}: ${cls?.label ?? c}, ${cls?.cells[r ?? '']?.level ?? 'Hidden'} to ${level}`,
    };
  });
  const save = async (): Promise<void> => {
    setState('loading');
    setProblem(null);
    try {
      for (const [k, level] of Object.entries(staged)) {
        const [r, c] = k.split('|');
        await call(admin.setCell, { role: r ?? '', classKey: c ?? '', level });
      }
      setState('success');
      toast('Roles saved. They apply at each person’s next request.');
      setStaged({});
      reload();
      window.setTimeout(() => setState('idle'), 1400);
    } catch (e) {
      setProblem(msg(e));
      setState('idle');
      reload();
    }
  };
  return (
    <div className={styles.split}>
      <Reveal as="div" className={styles.stack}>
        <Card as="section" className={styles.card}>
          <div className={styles.tools}>
            <h2 className={styles.h2} style={{ margin: 0 }}>
              Permissions for
            </h2>
            <RoleChip name={roleLabel} />
          </div>
          <div className={styles.scroll} role="region" aria-label="Table, scrolls sideways" tabIndex={0}>
            <table className={cx(styles.tbl, styles.matrix)}>
              <caption
                className="sr-only"
                style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}
              >
                What each role can do, by kind of record
              </caption>
              <thead>
                <tr>
                  <th scope="col">What the role can do</th>
                  {cols.map((r) => (
                    <th key={r.key} scope="col" className={styles.col} data-on={r.key === role}>
                      {r.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.classes.map((c) => (
                  <tr key={c.key}>
                    <th scope="row" style={{ fontWeight: 500, textAlign: 'left' }}>
                      {c.label}
                    </th>
                    {cols.map((r) => {
                      const key = `${r.key}|${c.key}`;
                      const cell = c.cells[r.key];
                      const cur = staged[key] ?? cell?.level ?? 'Hidden';
                      const fixed = c.locked || r.key === 'Admin';
                      const editing = can && r.key === role && !fixed;
                      return (
                        <td key={r.key} className={styles.col} data-on={r.key === role}>
                          {editing ? (
                            <select
                              className={styles.pillSelect}
                              aria-label={`${r.label}: ${c.label}`}
                              value={cur}
                              onChange={(e) => setStaged((s) => ({ ...s, [key]: asLevel(e.target.value) }))}
                            >
                              {LEVELS.map((l) => (
                                <option key={l} value={l}>
                                  {l}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <LevelPill level={cur} locked={fixed} />
                          )}
                          {cell?.changed || staged[key] ? <Chip tone="amber">changed</Chip> : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.hint}>
            A padlock means locked on purpose: Admin cannot be changed, so nobody is locked out, and some records are always private.
            {can ? '' : ' You can look at these rules. An Admin changes them.'}
          </p>
        </Card>

        <Card as="section" className={styles.card}>
          <h2 className={styles.h2}>Before you save</h2>
          {changes.length ? (
            <div className={styles.note} role="status">
              <Icon name="alert" size={18} />
              <ul className={styles.list}>
                {changes.map((c) => (
                  <li key={c.k}>{c.text}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className={styles.empty}>Nothing has changed yet.</p>
          )}
          {problem ? (
            <p className={styles.problem} role="alert">
              {problem}
            </p>
          ) : null}
          <div className={styles.actions}>
            <Button icon="eye" variant="ghost" onClick={() => setPeek(!peek)}>
              {peek ? 'Hide' : 'Preview as'} {roleLabel}
            </Button>
            <Button state={state} disabled={!changes.length || !can} onClick={() => void save()}>
              Save roles
            </Button>
            <Button variant="quiet" disabled={!changes.length} onClick={() => setStaged({})}>
              Discard
            </Button>
            <Button variant="quiet" icon="list" onClick={() => navigate('/admin/navigation')}>
              Menu of every role
            </Button>
          </div>
          {peek ? <NavPreview role={role} /> : null}
          <p className={styles.hint} style={{ marginTop: 10 }}>
            Saved rules apply at each person’s next request. The gateway and the database both check them.
          </p>
        </Card>
      </Reveal>

      <Reveal as="div" className={styles.stack} delay={90}>
        <Card as="section" className={styles.card}>
          <h2 className={styles.h2}>Roles</h2>
          <ul className={styles.list}>
            {cols.map((r) => (
              <li key={r.key}>
                <button type="button" className={styles.pick} aria-pressed={r.key === role} onClick={() => setRole(r.key)}>
                  <RoleChip name={r.label} />
                  <span className={styles.hint}>{r.users === 1 ? '1 person' : `${r.users} people`}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.hint}>Guests and platform support are fixed roles. Their rules cannot be edited here.</p>
        </Card>
        {d.custom.length ? (
          <Card as="section" className={styles.card}>
            <h2 className={styles.h2}>Custom roles</h2>
            <ul className={styles.list}>
              {d.custom.map((c) => (
                <li key={c.id} className={styles.tools} style={{ justifyContent: 'space-between' }}>
                  <span>
                    {c.name} <span className={styles.hint}>(starts from {c.base})</span>
                  </span>
                  <Button
                    size="sm"
                    variant="quiet"
                    icon="trash"
                    disabled={!can || c.users > 0}
                    onClick={() => void call(admin.removeCustom, {}, { id: c.id }).then(reload, (e: unknown) => toast(msg(e)))}
                  >
                    {c.users > 0 ? 'In use' : 'Remove'}
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        <Card as="section" className={styles.card}>
          <h2 className={styles.h2}>What each role is for</h2>
          <ul className={styles.list}>
            {d.presets.map((p) => (
              <li key={p.key}>
                <b>{p.label}</b>
                <p className={styles.hint}>{p.summary}</p>
              </li>
            ))}
          </ul>
        </Card>
      </Reveal>
    </div>
  );
}
