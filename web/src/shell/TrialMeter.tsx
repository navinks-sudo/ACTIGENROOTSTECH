import type { ReactNode } from 'react';
import { plan } from '../../../shared/contract/plan.ts';
import { call } from '../api.ts';
import { ProgressBar } from '../motion/ProgressBar.tsx';
import { Link } from '../router.tsx';
import { useMe } from '../session.tsx';
import { useData } from '../ui.tsx';
import { Chip } from '../ui/Chip.tsx';
import { hasMenu } from './access.ts';
import styles from './TrialMeter.module.css';

const nf = new Intl.NumberFormat('en');

/** The card at the foot of the sidebar. In a sample space the trial and the pages are prepared examples and say Sample. In a real space it shows only what the app really counts, and the trial is Not connected. */
export function TrialMeter(): ReactNode {
  const me = useMe();
  const q = useData(() => call(plan.summary, {}), `trial-${me.id}`);
  const s = q.data;
  if (!s) return null;
  const pages = s.usage.find((u) => u.key === 'pages');
  return (
    <div className={styles.dock}>
      <section className={styles.card} aria-label="Plan">
        <div className={styles.head}>
          <strong>{s.sample ? `Trial \u00b7 ${s.trialDaysLeft ?? 0} days left` : 'Trial: not connected'}</strong>
          {s.sample ? <Chip tone="amber">Sample</Chip> : null}
        </div>
        {pages && pages.of ? (
          <ProgressBar
            value={(pages.used / pages.of) * 100}
            label={`${nf.format(pages.used)} of ${nf.format(pages.of)} pages this month`}
          />
        ) : pages ? (
          <p className={styles.line}>{nf.format(pages.used)} pages added this month</p>
        ) : null}
        {s.sample ? null : <p className={styles.line}>Billing is not connected, so there is no trial to count.</p>}
        {hasMenu(me, '/app/plan') ? (
          <Link to="/app/plan" className={styles.link}>
            Manage plan
          </Link>
        ) : null}
      </section>
    </div>
  );
}
