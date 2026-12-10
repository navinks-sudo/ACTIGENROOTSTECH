import { type ReactNode } from 'react';
import { studio2 } from '../../../../shared/contract/studio2.ts';
import { call } from '../../api.ts';
import { BarChart } from '../../motion/BarChart.tsx';
import { useData } from '../../ui.tsx';
import styles from './Credits.module.css';

/** Credits used this month, split by the kind of work they paid for. The server adds up the ledger; the list under the chart holds the same numbers in words. */
export function SpentByKind(): ReactNode {
  const q = useData(() => call(studio2.creditsByKind), 'credits-by-kind');
  if (q.status !== 'ready' || !q.data) return null;
  const { month, total, kinds } = q.data;
  return (
    <section className={styles.panel} aria-labelledby="kind-title">
      <h2 id="kind-title">Spent this month, by kind</h2>
      {kinds.length === 0 ? (
        <p>Nothing has been spent in {month}. Credits are used only when a reading engine does work for you.</p>
      ) : (
        <>
          <BarChart
            data={kinds.map((k) => ({ label: k.label, value: k.credits }))}
            title={`Credits spent in ${month}, by kind`}
            unit=" credits"
          />
          <dl className={styles.prices}>
            {kinds.map((k) => (
              <div key={k.kind}>
                <dt>{k.label}</dt>
                <dd>
                  {k.credits} {k.credits === 1 ? 'credit' : 'credits'}
                </dd>
              </div>
            ))}
            <div>
              <dt>All kinds</dt>
              <dd>
                {total} {total === 1 ? 'credit' : 'credits'}
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
