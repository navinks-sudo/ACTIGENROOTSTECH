import type { ReactNode } from 'react';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { greeting } from './logic.ts';
import enter from '../../motion/enter.module.css';
import styles from './Home.module.css';

/** The heading of Home. The words follow the clock; a line draws under them. On a phone the greeting sits small above the name. */
export function Greeting({ name, line, sample }: { name: string; line: string; sample: boolean }): ReactNode {
  return (
    <header className={cx(enter.in, styles.hello)} style={cssVars({ '--i': 0 })}>
      <h1 id="page-title" tabIndex={-1} className={styles.h1}>
        <span className={styles.hi}>{greeting(new Date().getHours())}</span>
        <span className={styles.comma}>, </span>
        <span className={styles.name}>{name}</span>
      </h1>
      <p className={styles.line}>
        <span>{line}</span>
        {sample ? <span className={styles.tag}>Sample</span> : null}
      </p>
    </header>
  );
}
