import type { KeyboardEvent, ReactNode } from 'react';
import type { StudioProject } from '../../../../../shared/contract/studio.ts';
import { Meter } from '../../../motion/Meter.tsx';
import { Link, navigate } from '../../../router.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import { checkedPercent, initialsOf, kindWords, stepsFor } from './derive.ts';
import styles from './projects.module.css';

/** The projects as a table. Hovering a row lights its steps one after another; the bar of each row fills in turn. A row opens its project. */
export function ProjectTable({ projects }: { projects: readonly StudioProject[] }): ReactNode {
  const open = (id: string): void => navigate(`/studio/projects/${id}`);
  const key = (e: KeyboardEvent, id: string): void => {
    if (e.key === 'Enter' && e.target === e.currentTarget) open(id);
  };
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>Projects in this workspace</caption>
        <thead>
          <tr>
            <th scope="col">Project</th>
            <th scope="col">Typical steps</th>
            <th scope="col" className={styles.num}>
              Files
            </th>
            <th scope="col">Pages checked</th>
            <th scope="col">Needs attention</th>
            <th scope="col">Lead</th>
            <th scope="col">
              <span className={styles.srOnly}>Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {projects.map((p, r) => (
            <tr key={p.id} className={styles.row} onClick={() => open(p.id)} onKeyDown={(e) => key(e, p.id)} data-icon-scope="">
              <td>
                <Link to={`/studio/projects/${p.id}`} className={styles.projectLink}>
                  {p.name}
                </Link>
                <span className={styles.sub}>{kindWords(p.kinds)}</span>
              </td>
              <td className={styles.flow}>
                {stepsFor(p.kinds).map((s, k) => (
                  <span key={s} style={cssVars({ '--k': k })}>
                    {s}
                    {k < stepsFor(p.kinds).length - 1 ? ',' : ''}{' '}
                  </span>
                ))}
              </td>
              <td className={styles.num}>{p.files.toLocaleString('en')}</td>
              <td>
                <Meter value={checkedPercent(p)} label={`${p.name}: pages checked`} delay={r * 90 + 350} />
              </td>
              <td>
                {p.draftPages > 0 ? (
                  <Chip tone="amber" icon="flag">{`${p.draftPages} to check`}</Chip>
                ) : (
                  <Chip tone="ok" icon="check">
                    Nothing waiting
                  </Chip>
                )}
              </td>
              <td>
                {p.lead ? (
                  <span className={styles.avatar} title={p.lead}>
                    <span aria-hidden="true">{initialsOf(p.lead)}</span>
                    <span className={styles.srOnly}>{p.lead}</span>
                  </span>
                ) : (
                  <span className={styles.mut}>None yet</span>
                )}
              </td>
              <td className={styles.go} aria-hidden="true">
                <Icon name="chev" size={18} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
