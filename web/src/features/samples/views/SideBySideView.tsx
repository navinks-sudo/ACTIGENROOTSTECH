import type { ReactNode } from 'react';
import { Chip } from '../../../ui/index.ts';
import type { Side, SideBySideBlock } from '../types.ts';
import { Picture } from './parts.tsx';
import styles from '../Sample.module.css';

function SideView({ side, differs, label }: { side: Side; differs: readonly number[] | undefined; label?: string | undefined }): ReactNode {
  return (
    <div className={styles.side}>
      <p className={styles.title}>
        {side.title}
        {label ? (
          <>
            {' '}
            <Chip tone="amber">{label}</Chip>
          </>
        ) : null}
      </p>
      {side.picture ? <Picture id={side.picture} {...(side.tone ? { tone: side.tone } : {})} /> : null}
      {side.lines?.length ? (
        <ol className={styles.lines} aria-label={side.title}>
          {side.lines.map((l, i) => (
            <li key={i} data-differs={differs?.includes(i) ?? false}>
              {l}
              {differs?.includes(i) ? <span className={styles.small}> (differs)</span> : null}
            </li>
          ))}
        </ol>
      ) : null}
      {side.caption ? <p className={styles.small}>{side.caption}</p> : null}
    </div>
  );
}

export function SideBySideView({ b }: { b: SideBySideBlock }): ReactNode {
  return (
    <div className={styles.two}>
      <SideView side={b.left} differs={b.differs} />
      <SideView side={b.right} differs={b.differs} label={b.label} />
    </div>
  );
}
