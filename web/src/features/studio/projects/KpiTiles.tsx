import type { ReactNode } from 'react';
import type { StudioOverview } from '../../../../../shared/contract/studio.ts';
import { CountUp } from '../../../motion/CountUp.tsx';
import { ProgressRing } from '../../../motion/ProgressRing.tsx';
import { Sparkline } from '../../../motion/Sparkline.tsx';
import { SpotlightCard } from '../../../motion/SpotlightCard.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import { cx } from '../../../ui/cx.ts';
import styles from './projects.module.css';

const percent = (n: number): string => `${Math.round(n)}%`;

/** Four numbers across the top. Each counts up, and each has the picture that suits it: a trend line, a small belt, a ring. */
export function KpiTiles({ totals, trend }: Pick<StudioOverview, 'totals' | 'trend'>): ReactNode {
  const pagesChecked = totals.pages === 0 ? 0 : Math.round((Math.min(totals.checkedPages, totals.pages) / totals.pages) * 100);
  const running = totals.running + totals.queued;
  return (
    <ul className={styles.kpis} aria-label="Numbers for all projects">
      <li>
        <SpotlightCard className={styles.kpi}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiValue}>
              <CountUp value={totals.files} />
            </span>
            <span className={styles.kpiLabel}>files in all projects</span>
            <span className={styles.kpiArt}>
              <Sparkline values={trend.files} label="Files in the workspace, last 8 days" width={84} height={30} />
            </span>
          </div>
        </SpotlightCard>
      </li>
      <li>
        <SpotlightCard className={styles.kpi}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiValue}>
              <CountUp value={totals.waiting} />
            </span>
            <span className={styles.kpiLabel}>waiting for a checker</span>
            <span className={styles.kpiArt}>
              <Sparkline values={trend.waiting} label="Checks asked for each day, last 8 days" tone="amber" width={84} height={30} />
            </span>
          </div>
        </SpotlightCard>
      </li>
      <li>
        <SpotlightCard className={styles.kpi}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiValue}>
              <CountUp value={running} />
            </span>
            <span className={styles.kpiLabel}>batches running now</span>
            <span className={cx(styles.kpiArt, styles.miniBelt)} data-running={running > 0} aria-hidden="true">
              {[0, 1, 2, 3].map((k) => (
                <i key={k} style={cssVars({ '--k': k })} />
              ))}
            </span>
          </div>
        </SpotlightCard>
      </li>
      <li>
        <SpotlightCard className={styles.kpi}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiValue}>
              <CountUp value={pagesChecked} format={percent} />
            </span>
            <span className={styles.kpiLabel}>of pages checked</span>
            <span className={styles.kpiArt}>
              <ProgressRing value={pagesChecked} label="Pages checked" size={42} thickness={5}>
                {' '}
              </ProgressRing>
            </span>
          </div>
        </SpotlightCard>
      </li>
    </ul>
  );
}
