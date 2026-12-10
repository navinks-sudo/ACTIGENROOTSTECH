import { useState, type ReactNode } from 'react';
import { Chip, cx, type IconName } from '../../../ui/index.ts';
import { cssVars } from '../../../ui/cssVars.ts';
import { clock } from '../peaks.ts';
import type { TranscriptBlock } from '../types.ts';
import { marked } from './parts.tsx';
import styles from '../Sample.module.css';

const TAG_ICON: Record<'person' | 'place' | 'song' | 'sound', IconName> = { person: 'user', place: 'pin', song: 'sound', sound: 'wave' };

export function TranscriptView({ b }: { b: TranscriptBlock }): ReactNode {
  const [at, setAt] = useState<number | null>(null);
  const total = Math.max(60, ...b.lines.map((l) => l.at + (l.len ?? 20)));
  const hit = (text: string): boolean => (b.find ? text.toLowerCase().includes(b.find.toLowerCase()) : false);
  return (
    <div className={styles.stack}>
      {b.chapters?.length ? (
        <p className={styles.chips} aria-label="Chapters">
          {b.chapters.map((c) => (
            <Chip
              key={c.at}
              tone="teal"
              icon="clock"
              selected={at !== null && at >= c.at && at < (b.chapters?.find((n) => n.at > c.at)?.at ?? Infinity)}
              onClick={() => setAt(b.lines.find((l) => l.at >= c.at)?.at ?? null)}
            >
              {clock(c.at)} {c.title}
            </Chip>
          ))}
        </p>
      ) : null}
      {b.lanes ? (
        <div className={styles.lanes} role="img" aria-label={`Who speaks when, for ${b.speakers.join(' and ')}`}>
          {b.speakers.map((name, s) => (
            <div key={name} className={styles.lane}>
              <span className={styles.laneName}>{name}</span>
              <span className={styles.laneTrack}>
                {b.lines
                  .filter((l) => l.speaker === s)
                  .map((l) => (
                    <i
                      key={l.at}
                      className={styles.laneBit}
                      data-speaker={s % 2}
                      style={cssVars({ '--at': `${(l.at / total) * 100}%`, '--len': `${(Math.max(4, l.len ?? 10) / total) * 100}%` })}
                    />
                  ))}
                {at !== null ? <i className={styles.playhead} style={cssVars({ '--at': `${(at / total) * 100}%` })} /> : null}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      <ol className={styles.transcript} aria-label={b.heading ?? 'Written down'}>
        {b.lines.map((l) => (
          <li key={l.at} data-on={at === l.at} data-hit={hit(l.text)}>
            <button type="button" className={styles.lineBtn} aria-pressed={at === l.at} onClick={() => setAt(at === l.at ? null : l.at)}>
              <span className={styles.time}>{clock(l.at)}</span>
              <span className={styles.who}>{b.speakers[l.speaker] ?? 'Voice'}</span>
              <span className={cx(styles.said, l.unsure && styles.unsureText)}>{marked(l.text, b.find)}</span>
            </button>
          </li>
        ))}
      </ol>
      {b.tags?.length ? (
        <p className={styles.chips} aria-label="Heard in the recording">
          {b.tags.map((t) => (
            <Chip key={`${t.at}-${t.label}`} tone="neutral" icon={TAG_ICON[t.type]}>
              {clock(t.at)} {t.label}
            </Chip>
          ))}
        </p>
      ) : null}
    </div>
  );
}
