import { useState, type ReactNode } from 'react';
import { plan, type PlanSummary } from '../../../../shared/contract/plan.ts';
import { PLAN_ROWS, SAMPLE_TIER, sampleTotal, TIERS, type Tier } from '../../../../shared/samplePlan.ts';
import { call } from '../../api.ts';
import { ProgressBar } from '../../motion/ProgressBar.tsx';
import { Link, navigate } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { Modal } from '../../shell/Modal.tsx';
import { hasMenu } from '../../shell/access.ts';
import { ErrorState, msg, Skeleton, useData, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import { money } from './rows.ts';
import styles from './Plan.module.css';

const nf = new Intl.NumberFormat('en');
const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'plans', label: 'Plans' },
  { id: 'users', label: 'Users & access' },
  { id: 'invoices', label: 'Invoices' },
];
const WHY =
  'Billing is not connected. There is no payment service behind this screen, so a plan cannot be changed, paid for or cancelled here.';

/** Plan & billing (individual spaces). The plan, the trial and the prices are a SAMPLE. Managing the plan is Not connected. Nothing is charged, and nothing here changes who may do what. */
export function PlanPage(): ReactNode {
  const me = useMe();
  const q = useData(() => call(plan.summary, {}), `plan-${me.id}`);
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <Skeleton rows={6} />;
  return <PlanView s={q.data} reload={q.reload} />;
}

function PlanView({ s, reload }: { s: PlanSummary; reload: () => void }): ReactNode {
  const me = useMe();
  const [tab, setTab] = useState('overview');
  const [yearly, setYearly] = useState(false);
  const [manage, setManage] = useState(false);
  const toast = useToast();
  const tier = TIERS[s.planTier] ?? TIERS[SAMPLE_TIER];
  const addons = PLAN_ROWS.filter((r) => s.addons.includes(r.no));
  const total = sampleTotal(s.planTier, new Set(s.addons));
  const remove = (no: number, name: string): void => {
    call(plan.turnOff, {}, { n: no }).then(
      () => {
        toast(`${name} is off.`);
        reload();
      },
      (e: unknown) => toast(msg(e)),
    );
  };
  return (
    <div>
      <PageHeader
        title="Plan & billing"
        sub={s.sample ? 'A sample plan with sample prices. Nothing is charged.' : 'Billing is not connected for this space.'}
        actions={<Button onClick={() => setManage(true)}>Manage plan</Button>}
      />
      {s.sample ? null : <NotConnected>{WHY} The Plans tab shows what the sample plans would include.</NotConnected>}
      <div className={styles.tabs}>
        <Tabs items={TABS} value={tab} onChange={setTab} label="Plan & billing" idBase="plan" />
      </div>
      <div role="tabpanel" aria-labelledby={`plan-tab-${tab}`} className={styles.panel}>
        {tab === 'overview' ? (
          <>
            <Card className={styles.block}>
              <div className={styles.row}>
                <h2 className={styles.h2}>{s.sample ? `${tier?.name} plan` : 'No plan yet'}</h2>
                <Chip tone="amber">Sample prices</Chip>
                {s.sample ? <Chip tone="teal">{`Trial \u00b7 ${s.trialDaysLeft ?? 0} days left`}</Chip> : <Chip>Trial: not connected</Chip>}
              </div>
              <p className={styles.muted}>{s.sample ? tier?.for : 'This space has no plan, because billing is not connected.'}</p>
              {s.sample ? (
                <p className={styles.big}>
                  {total === null ? 'By agreement' : `${money(total)} /mo`}
                  <span className={styles.muted}> sample, with add-ons</span>
                </p>
              ) : null}
              <div className={styles.row}>
                <Button variant="ghost" onClick={() => setManage(true)}>
                  Manage plan
                </Button>
                {hasMenu(me, '/app/credits') ? (
                  <Button variant="ghost" icon="sparkle" onClick={() => navigate('/app/credits')}>
                    Credits & plan
                  </Button>
                ) : null}
              </div>
            </Card>
            {s.sample ? (
              <Card className={styles.block}>
                <h2 className={styles.h2}>Add-ons</h2>
                {addons.length === 0 ? (
                  <p className={styles.muted}>
                    No add-ons. Turn one on from <Link to="/app/features">Features</Link>.
                  </p>
                ) : (
                  <ul className={styles.list}>
                    {addons.map((r) => (
                      <li key={r.no} className={styles.row}>
                        <span className={styles.grow}>{r.name}</span>
                        <span>{money(r.price)}/mo</span>
                        {s.canTurnOn ? (
                          <Button size="sm" variant="ghost" onClick={() => remove(r.no, r.name)}>
                            {`Remove ${r.name}`}
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ) : null}
            {s.usage.length > 0 ? (
              <Card className={styles.block}>
                <div className={styles.row}>
                  <h2 className={styles.h2}>This month</h2>
                  {s.sample ? <Chip tone="amber">Sample numbers</Chip> : null}
                </div>
                <div className={styles.meters}>
                  {s.usage.map((u) =>
                    u.of ? (
                      <ProgressBar
                        key={u.key}
                        value={(u.used / u.of) * 100}
                        label={`${u.label}: ${nf.format(u.used)} of ${nf.format(u.of)} ${u.unit}`}
                      />
                    ) : (
                      <p key={u.key} className={styles.muted}>{`${u.label}: ${nf.format(u.used)} ${u.unit}`}</p>
                    ),
                  )}
                </div>
                {s.sample ? null : (
                  <p className={styles.muted}>These are the real counts for this space. Sound, film and questions are not counted yet.</p>
                )}
              </Card>
            ) : null}
          </>
        ) : null}
        {tab === 'plans' ? (
          <>
            <div className={styles.row} role="group" aria-label="Billing period">
              <Chip selected={!yearly} onClick={() => setYearly(false)}>
                Monthly
              </Chip>
              <Chip selected={yearly} onClick={() => setYearly(true)}>
                Yearly, 2 months free
              </Chip>
              <Chip tone="amber">Sample prices</Chip>
            </div>
            <div className={styles.plans}>
              {TIERS.map((p, i) => (
                <PlanCard key={p.id} p={p} yearly={yearly} current={s.sample && i === s.planTier} onChoose={() => setManage(true)} />
              ))}
            </div>
          </>
        ) : null}
        {tab === 'users' ? (
          <Card className={styles.block}>
            <h2 className={styles.h2}>Users & access</h2>
            <p className={styles.muted}>
              Who can see and do what in this space is set by role, not by plan. A plan only decides which features are shown as on.
            </p>
            {hasMenu(me, '/app/settings') ? (
              <Button variant="ghost" onClick={() => navigate('/app/settings')}>
                Open Settings & privacy
              </Button>
            ) : null}
          </Card>
        ) : null}
        {tab === 'invoices' ? (
          <NotConnected>Billing is not connected, so there are no invoices and nothing has been charged.</NotConnected>
        ) : null}
      </div>
      {manage ? (
        <Modal title="Manage plan" onClose={() => setManage(false)}>
          <NotConnected>{WHY}</NotConnected>
          <div className={styles.dialogActions}>
            <Button onClick={() => setManage(false)}>Close</Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function PlanCard({ p, yearly, current, onChoose }: { p: Tier; yearly: boolean; current: boolean; onChoose: () => void }): ReactNode {
  const price = p.price === null ? 'By agreement' : `${money(yearly ? Math.round((p.price * 10) / 12) : p.price)}/mo`;
  return (
    <Card as="article" className={styles.plan}>
      <div className={styles.row}>
        <h3 className={styles.h2}>{p.name}</h3>
        {current ? <Chip tone="teal">Sample current plan</Chip> : null}
      </div>
      <p className={styles.muted}>{p.for}</p>
      <p className={styles.big}>{price}</p>
      <ul className={styles.bullets}>
        {p.limits.map(([n, what]) => (
          <li key={what}>
            <b>{n}</b> {what}
          </li>
        ))}
      </ul>
      <ul className={styles.bullets}>
        {p.highlights.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
      <Button variant={current ? 'quiet' : 'ghost'} disabled={current} onClick={onChoose}>
        {current ? 'Current plan' : `Choose ${p.name}`}
      </Button>
    </Card>
  );
}
