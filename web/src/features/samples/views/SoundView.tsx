import { useMemo, useState, type ReactNode } from 'react';
import { Chip } from '../../../ui/index.ts';
import { Waveform } from '../../../motion/index.ts';
import { clock, samplePeaks } from '../peaks.ts';
import type { SoundBlock } from '../types.ts';
import styles from '../Sample.module.css';

/** A wave you can move along. It is a drawing made for the sample: no sound plays and the screen says so. */
export function SoundView({ b }: { b: SoundBlock }): ReactNode {
  const [at, setAt] = useState(0);
  const clean = useMemo(() => samplePeaks(b.seed, 64, 'none'), [b.seed]);
  const faulty = useMemo(() => (b.cleaned ? samplePeaks(b.seed, 64, b.cleaned.fault) : []), [b.seed, b.cleaned]);
  if (b.cleaned) {
    return (
      <div className={styles.stack}>
        <div className={styles.two}>
          <div className={styles.stack}>
            <p className={styles.title}>Before</p>
            <Waveform peaks={faulty} label={`Sample wave before: ${b.cleaned.before}`} durationSec={b.lengthSec} />
            <p className={styles.small}>{b.cleaned.before}</p>
          </div>
          <div className={styles.stack}>
            <p className={styles.title}>After, on a copy</p>
            <Waveform peaks={clean} label={`Sample wave after: ${b.cleaned.after}`} durationSec={b.lengthSec} />
            <p className={styles.small}>{b.cleaned.after}</p>
          </div>
        </div>
        <p className={styles.small}>The waves are drawings made for this example. No sound plays. The original recording is always kept.</p>
      </div>
    );
  }
  return (
    <div className={styles.stack}>
      <Waveform peaks={clean} label="Sample wave. Move along it to a moment." progress={at} durationSec={b.lengthSec} onSeek={setAt} />
      <p className={styles.small}>
        At {clock(at * b.lengthSec)} of {clock(b.lengthSec)}. A drawing made for this example: no sound plays.
      </p>
      {b.marks?.length ? (
        <p className={styles.chips} aria-label="Moments">
          {b.marks.map((m) => (
            <Chip
              key={`${m.at}-${m.label}`}
              tone="teal"
              icon="clock"
              selected={Math.abs(at * b.lengthSec - m.at) < 1}
              onClick={() => setAt(m.at / b.lengthSec)}
            >
              {clock(m.at)} {m.label}
            </Chip>
          ))}
        </p>
      ) : null}
    </div>
  );
}
