import type { ReactNode } from 'react';
import { BarChart } from '../../motion/BarChart.tsx';
import { CountUp } from '../../motion/CountUp.tsx';
import { ProgressBar } from '../../motion/ProgressBar.tsx';
import { ProgressRing } from '../../motion/ProgressRing.tsx';
import { Sparkline } from '../../motion/Sparkline.tsx';
import { TrendChart } from '../../motion/TrendChart.tsx';
import { Demo, Section } from './Demo.tsx';
import styles from './DevKit.module.css';
import { MONTHS, TYPES } from './sampleData.ts';

export function ChartsSection(): ReactNode {
  return (
    <Section id="charts" title="Numbers and charts">
      <Demo title="Count up" note="Sample numbers. Screen readers get the final number at once.">
        <div className={styles.row}>
          <b className={styles.big}>
            <CountUp value={1284} />
          </b>
          <b className={styles.big}>
            <CountUp value={96.4} format={(n) => `${n.toFixed(1)}%`} />
          </b>
        </div>
      </Demo>
      <Demo title="Sparkline" note="Hover for the value at a point. Default, flat, single point, empty.">
        <div className={styles.row}>
          <Sparkline values={MONTHS.map((m) => m.value)} label="Files added per month (sample)" />
          <Sparkline values={[5, 5, 5, 5]} label="Flat (sample)" tone="amber" />
          <Sparkline values={[7]} label="One value (sample)" tone="blue" />
          <Sparkline values={[]} label="Nothing yet" />
        </div>
      </Demo>
      <Demo title="Trend chart" note="Hover, or Tab into it and use the arrow keys. A table for screen readers sits behind it.">
        <div className={styles.wide}>
          <TrendChart data={MONTHS} title="Files added per month (sample)" />
        </div>
        <div className={styles.wide}>
          <TrendChart data={[]} title="Empty chart" />
        </div>
      </Demo>
      <Demo title="Bar chart" note="Hover or Tab to a bar for its number.">
        <div className={styles.wide}>
          <BarChart data={TYPES} title="What is in the library (sample)" unit=" items" />
        </div>
        <div className={styles.wide}>
          <BarChart data={[]} title="Empty chart" />
        </div>
      </Demo>
      <Demo title="Progress bar and ring" note="Known amount, unknown amount, finished, and a problem.">
        <div className={styles.stack}>
          <ProgressBar label="Reading (sample)" value={64} showValue />
          <ProgressBar label="Working, amount not known" />
          <ProgressBar label="Finished" value={100} tone="ok" showValue />
          <ProgressBar label="Stopped" value={30} tone="red" showValue />
        </div>
        <div className={styles.row}>
          <ProgressRing value={64} label="Reading (sample)" />
          <ProgressRing value={100} label="Finished" tone="ok" />
          <ProgressRing value={0} label="Not started" tone="amber" />
        </div>
      </Demo>
    </Section>
  );
}
