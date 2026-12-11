import type { ReactNode } from 'react';
import { Link } from '../../../router.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import { pageGroups } from './derive.ts';
import styles from './projects.module.css';

/**
 * Where every page of every run stands now, as one band read left to right in the order a page moves: waiting, being worked on,
 * needs a person, ready, approved, exported, and stopped at the end. Each part is as wide as its share of the pages.
 */
export function PageFlow({ states }: { states: Readonly<Record<string, number>> }): ReactNode {
  const groups = pageGroups(states);
  const total = groups.reduce((n, g) => n + g.n, 0);
  if (total === 0)
    return <p className={styles.mut}>No pages have been run yet. When a run starts, each page shows here in the step it has reached.</p>;
  const said = groups
    .filter((g) => g.n > 0)
    .map((g) => `${g.label}: ${g.n.toLocaleString('en')}`)
    .join(', ');
  return (
    <div className={styles.flowBox}>
      <div className={styles.flowBand} role="img" aria-label={`${total.toLocaleString('en')} pages. ${said}.`}>
        {groups.map((g) =>
          g.n > 0 ? <span key={g.id} data-group={g.id} style={cssVars({ '--share': g.n / total })} title={`${g.label}: ${g.n}`} /> : null,
        )}
      </div>
      <ul className={styles.flowKey}>
        {groups.map((g) => (
          <li key={g.id} data-group={g.id} data-empty={g.n === 0}>
            <i aria-hidden="true" />
            <b>{g.n.toLocaleString('en')}</b>
            {g.id === 'person' && g.n > 0 ? <Link to="/studio/review">{g.label}</Link> : <span>{g.label}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
