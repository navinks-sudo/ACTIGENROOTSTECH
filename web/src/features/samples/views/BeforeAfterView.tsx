import type { ReactNode } from 'react';
import { BeforeAfterWipe } from '../../../motion/index.ts';
import { PICS } from '../pictures.ts';
import type { BeforeAfterBlock } from '../types.ts';
import styles from '../Sample.module.css';

/** The wipe from the shared motion parts. When the "after" is a tone, the same picture is shown on both sides and the stylesheet filters the second one. */
export function BeforeAfterView({ b }: { b: BeforeAfterBlock }): ReactNode {
  const real = typeof b.after === 'string';
  const afterId = typeof b.after === 'string' ? b.after : b.before;
  const tone = typeof b.after === 'string' ? undefined : b.after.tone;
  return (
    <div className={styles.two}>
      <div className={styles.stack}>
        <div className={styles.wipe} data-tone={tone}>
          <BeforeAfterWipe
            before={PICS[b.before].src}
            after={PICS[afterId].src}
            alt={PICS[b.before].alt}
            beforeLabel={b.beforeLabel ?? 'Before'}
            afterLabel={b.afterLabel ?? 'After'}
          />
        </div>
        <p className={styles.small}>
          {real
            ? 'Drag the handle, or use the arrow keys. Both pictures were prepared earlier.'
            : 'Drag the handle, or use the arrow keys. The right side uses a screen effect to show the idea. A real copy is made from your own file.'}
        </p>
      </div>
      <div className={styles.stack}>
        {b.changes?.length ? (
          <>
            <p className={styles.title}>What changed</p>
            <ul className={styles.plain}>
              {b.changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </>
        ) : null}
        {b.kept?.length ? (
          <>
            <p className={styles.title}>What was left alone</p>
            <ul className={styles.plain}>
              {b.kept.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </>
        ) : null}
        {b.note ? <p className={styles.small}>{b.note}</p> : null}
      </div>
    </div>
  );
}
