import { useId, useState, type ReactNode } from 'react';
import { FilmScrub } from '../../../motion/index.ts';
import { Chip, Tabs } from '../../../ui/index.ts';
import { cssVars } from '../../../ui/cssVars.ts';
import { clock } from '../peaks.ts';
import { PICS } from '../pictures.ts';
import type { ScenesBlock } from '../types.ts';
import styles from '../Sample.module.css';

/** The pictures of a film in order, with lanes for what was found in it, subtitles and questions. All of it is prepared example content. */
export function ScenesView({ b }: { b: ScenesBlock }): ReactNode {
  const base = useId();
  const names = Object.keys(b.languages ?? {});
  const [lang, setLang] = useState(names[0] ?? '');
  const words = b.languages?.[lang];
  return (
    <div className={styles.stack}>
      <FilmScrub
        frames={b.frames.map((id) => PICS[id].src)}
        label={`Pictures along a sample film of ${clock(b.lengthSec)}. Move across to look through it.`}
        durationSec={b.lengthSec}
      />
      {b.steadied ? (
        <p className={styles.small}>Steadier, with less flicker. The sample shows the idea: it does not process these frames.</p>
      ) : null}
      {b.tracks?.map((t) => (
        <div key={t.name} className={styles.stack}>
          <p className={styles.title}>{t.name}</p>
          <div
            className={styles.trackBar}
            role="img"
            aria-label={`${t.name}: ${t.items.map((i) => `${i.label} at ${clock(i.at)}`).join(', ')}`}
          >
            {t.items.map((i) => (
              <i
                key={`${i.at}-${i.label}`}
                style={cssVars({ '--at': `${(i.at / b.lengthSec) * 100}%`, '--len': `${(i.len / b.lengthSec) * 100}%` })}
              />
            ))}
          </div>
          <p className={styles.chips}>
            {t.items.map((i) => (
              <Chip key={`${i.at}-${i.label}`} tone="neutral" icon="clock">
                {clock(i.at)} {i.label}
              </Chip>
            ))}
          </p>
        </div>
      ))}
      {b.subtitles?.length ? (
        <div className={styles.stack}>
          {names.length > 1 ? (
            <Tabs items={names.map((n) => ({ id: n, label: n }))} value={lang} onChange={setLang} label="Subtitle language" idBase={base} />
          ) : null}
          <ol className={styles.transcript} aria-label="Subtitles">
            {b.subtitles.map((s, i) => (
              <li key={s.at}>
                <span className={styles.lineBtn}>
                  <span className={styles.time}>{clock(s.at)}</span>
                  <span className={styles.said}>{words?.[i] ?? s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      {b.questions?.length ? (
        <ul className={styles.cards} aria-label="Questions asked of this film">
          {b.questions.map((q) => (
            <li key={q.q} className={styles.card}>
              <div className={styles.stack}>
                <p className={styles.title}>Q: {q.q}</p>
                <p>A: {q.a}</p>
                <span className={styles.chips}>
                  <Chip tone="neutral" icon="clock">
                    Jump to {clock(q.at)}
                  </Chip>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
