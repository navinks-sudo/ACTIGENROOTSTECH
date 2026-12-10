import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin, type RolesOut } from '../../../../../shared/contract/admin.ts';
import { LEVELS, type Level } from '../../../../../shared/schema.ts';
import { Reveal } from '../../../motion/Reveal.tsx';
import { navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { cx } from '../../../ui/cx.ts';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, useData, useMe } from '../data.ts';
import { LevelPill, NavPreview } from './parts.tsx';
import styles from './admin.module.css';

const asLevel = (v: string): Level | null => LEVELS.find((l) => l === v) ?? null;

/** S10-03: make a role for one job. It starts from a built-in role and the server never lets it exceed the person who makes it. */
export function CustomRolePage(): ReactNode {
  const q = useData(() => call(admin.roles, {}), 'roles-new');
  return (
    <Page
      title="Custom role"
      sub="Make a role that fits one job. It starts from a built-in role and can only ever be narrower than the person who makes it."
    >
      <Loaded q={q}>{(d) => <Builder d={d} />}</Loaded>
    </Page>
  );
}

function Builder({ d }: { d: z.output<typeof RolesOut> }): ReactNode {
  const me = useMe();
  const can = me.platform['roles.manage'] === 'Full';
  const bases = d.roles.filter((r) => !r.custom);
  const [name, setName] = useState('');
  const [base, setBase] = useState(bases.find((r) => r.key === 'Viewer')?.key ?? bases[0]?.key ?? '');
  const [cells, setCells] = useState<Record<string, Level>>({});
  const [peek, setPeek] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const baseLabel = bases.find((r) => r.key === base)?.label ?? base;
  const pick = (key: string, v: string): void => {
    const level = asLevel(v);
    setCells((x) => Object.fromEntries([...Object.entries(x).filter(([k]) => k !== key), ...(level ? [[key, level] as const] : [])]));
  };
  const save = async (): Promise<void> => {
    setState('loading');
    setProblem(null);
    try {
      await call(admin.addCustom, { name: name.trim(), base, cells });
      setState('success');
      window.setTimeout(() => navigate('/admin/roles'), 700);
    } catch (e) {
      setProblem(msg(e));
      setState('idle');
    }
  };
  return (
    <div className={styles.split}>
      <Reveal as="div" className={styles.stack}>
        <Card as="section" className={styles.card}>
          <div className={styles.tools} style={{ alignItems: 'flex-end' }}>
            <div className={styles.field} style={{ flex: 1, minWidth: 200 }}>
              <label htmlFor="cr-name">Role name</label>
              <input id="cr-name" className={styles.input} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className={styles.field} style={{ flex: 1, minWidth: 200 }}>
              <label htmlFor="cr-base">Start from</label>
              <select id="cr-base" className={styles.input} value={base} onChange={(e) => setBase(e.target.value)}>
                {bases.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>
        <Card as="section" className={styles.card}>
          <div className={styles.scroll} role="region" aria-label="Table, scrolls sideways" tabIndex={0}>
            <table className={styles.tbl}>
              <thead>
                <tr>
                  <th scope="col">Kind of record</th>
                  <th scope="col">Level</th>
                  <th scope="col">Limit</th>
                </tr>
              </thead>
              <tbody>
                {d.classes.map((c) => {
                  const own = d.mine[c.key] ?? 'Hidden';
                  const start = c.cells[base]?.level ?? 'Hidden';
                  return (
                    <tr key={c.key}>
                      <th scope="row" style={{ fontWeight: 500, textAlign: 'left' }}>
                        {c.label}
                      </th>
                      <td>
                        {c.locked ? (
                          <LevelPill level="Hidden" locked />
                        ) : (
                          <select
                            className={styles.pillSelect}
                            aria-label={`Level for ${c.label}`}
                            value={cells[c.key] ?? ''}
                            onChange={(e) => pick(c.key, e.target.value)}
                          >
                            <option value="">
                              Same as {baseLabel} ({start})
                            </option>
                            {LEVELS.map((l) => (
                              <option key={l} value={l}>
                                {l}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className={styles.hint}>{c.locked ? 'Locked: always private' : `Your own level is ${own}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.hint}>Limits such as pages a day, and a written description of the role, are not available yet.</p>
        </Card>
      </Reveal>

      <Reveal as="div" className={styles.stack} delay={90}>
        <Card as="section" className={cx(styles.card, styles.teal)}>
          <h2 className={styles.h2}>
            <Icon name="shield" size={18} /> Guard rules
          </h2>
          <p className={styles.hint}>A custom role can never have more than the person who made it.</p>
          <p className={styles.hint}>Face, voice and genetic tools cannot be added to any custom role.</p>
          <p className={styles.hint}>Every change is written to the audit log with who made it.</p>
        </Card>
        <Card as="section" className={styles.card}>
          <h2 className={styles.h2}>What they would see</h2>
          <p className={styles.hint}>The menu starts as {baseLabel}’s. The finished role’s menu is shown on Roles once it is saved.</p>
          {peek ? <NavPreview role={base} /> : null}
          <div className={styles.actions}>
            <Button size="sm" variant="ghost" icon="eye" onClick={() => setPeek(!peek)}>
              {peek ? 'Hide the menu' : `Test as ${baseLabel}`}
            </Button>
          </div>
        </Card>
        <Card as="section" className={styles.card}>
          {problem ? (
            <p className={styles.problem} role="alert">
              {problem}
            </p>
          ) : null}
          <div className={styles.actions} style={{ marginTop: 0 }}>
            <Button state={state} disabled={!can || !name.trim()} onClick={() => void save()}>
              Save role
            </Button>
            <Button variant="quiet" onClick={() => navigate('/admin/roles')}>
              Cancel
            </Button>
          </div>
          {can ? null : <p className={styles.hint}>Only an Admin can make a role.</p>}
        </Card>
        <Card as="section" className={styles.card}>
          <h2 className={styles.h2}>Your custom roles</h2>
          {d.custom.length === 0 ? (
            <p className={styles.empty}>None yet.</p>
          ) : (
            <ul className={styles.list}>
              {d.custom.map((c) => (
                <li key={c.id} className={styles.tools} style={{ justifyContent: 'space-between' }}>
                  <b>{c.name}</b>
                  <span className={styles.hint}>{c.users === 1 ? '1 person' : `${c.users} people`}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
