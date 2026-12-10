import type { ReactNode } from 'react';
import { cssVars } from '../../../ui/cssVars.ts';
import { PICS } from '../pictures.ts';
import type { FacesBlock, MarkState } from '../types.ts';
import { Picture } from './parts.tsx';
import styles from '../Sample.module.css';

const WORD: Record<MarkState, string> = {
  named: 'Agreed: name suggested',
  unnamed: 'No name yet',
  permission: 'Has not agreed: not matched',
  blurred: 'Blurred in the shared copy',
  clue: 'Clue',
  crop: 'Cut out as its own item',
};

/** A picture with boxes or pins over it. Each mark is also a line in the list, so nothing depends on seeing the picture. */
export function FacesView({ b }: { b: FacesBlock }): ReactNode {
  const r = b.range;
  return (
    <div className={styles.two}>
      <div className={styles.stack}>
        <div className={styles.marked} role="group" aria-label={`${PICS[b.picture].alt}, with marks. They are listed beside it.`}>
          <Picture id={b.picture} />
          {b.marks.map((m, i) => (
            <span
              key={`${m.label}-${i}`}
              className={m.w === undefined ? styles.pinMark : styles.boxMark}
              data-state={m.state}
              style={cssVars({ '--x': `${m.x}%`, '--y': `${m.y}%`, '--w': `${m.w ?? 0}%`, '--h': `${m.h ?? 0}%` })}
            >
              <b>{i + 1}</b>
            </span>
          ))}
        </div>
        {b.also?.length ? (
          <div className={styles.also}>
            <p className={styles.small}>May also appear in:</p>
            {b.also.map((id) => (
              <Picture key={id} id={id} className={styles.thumb} />
            ))}
          </div>
        ) : null}
      </div>
      <div className={styles.stack}>
        <ol className={styles.legend}>
          {b.marks.map((m, i) => (
            <li key={`${m.label}-${i}`} data-state={m.state}>
              <b className={styles.badge}>{i + 1}</b>
              <span className={styles.stack}>
                <span className={styles.title}>{m.label}</span>
                <span className={styles.small}>{m.detail ?? WORD[m.state]}</span>
              </span>
            </li>
          ))}
        </ol>
        {r ? (
          <div
            className={styles.range}
            role="img"
            aria-label={`Likely between ${r.from} and ${r.to}, on a scale from ${r.min} to ${r.max}`}
          >
            <span className={styles.rangeTrack}>
              <i
                style={cssVars({
                  '--from': `${((r.from - r.min) / (r.max - r.min)) * 100}%`,
                  '--to': `${((r.to - r.min) / (r.max - r.min)) * 100}%`,
                })}
              />
            </span>
            <span className={styles.rangeEnds}>
              <span>{r.min}</span>
              <b>
                Likely {r.from} to {r.to}
              </b>
              <span>{r.max}</span>
            </span>
          </div>
        ) : null}
        {b.note ? <p className={styles.small}>{b.note}</p> : null}
      </div>
    </div>
  );
}
