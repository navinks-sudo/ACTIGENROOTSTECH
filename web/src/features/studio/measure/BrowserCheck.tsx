// S5-30: a real quality check of a picture file, measured in the browser, with a basic fix saved as a new copy. The original is never changed.
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../../shared/contract/library.ts';
import { ApiError, upload } from '../../../api.ts';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { loadImage, measureImage, restore, type Strength } from '../../../quality/browser.ts';
import { PARTS, type Quality } from '../../../quality/quality.ts';
import kit from '../kit/kit.module.css';
import styles from './measure.module.css';

/** Feature 1 (Add anything): the restored copy is a new file, so the server checks the same permission as any upload. */
const ADD = 1;
const STRENGTHS: readonly Strength[] = ['light', 'normal', 'strong'];
const say = (e: unknown): string => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Try again.');

export function BrowserCheck({ file, src, mayKeep }: { file: FileOut; src: string; mayKeep: boolean }): ReactNode {
  const [q, setQ] = useState<Quality | null>(null);
  const [strength, setStrength] = useState<Strength>('normal');
  const [after, setAfter] = useState<{ url: string; blob: Blob; q: Quality } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState<FileOut | null>(null);
  useEffect(() => {
    let live = true;
    loadImage(src)
      .then((img) => live && setQ(measureImage(img)))
      .catch((e: unknown) => live && setProblem(say(e)));
    return () => {
      live = false;
    };
  }, [src]);
  useEffect(() => () => (after ? URL.revokeObjectURL(after.url) : undefined), [after]);
  const fix = async (): Promise<void> => {
    if (!q) return;
    setBusy(true);
    setProblem('');
    setSaved(null);
    try {
      const blob = await restore(await loadImage(src), q, strength);
      const url = URL.createObjectURL(blob);
      setAfter({ url, blob, q: measureImage(await loadImage(url)) });
    } catch (e) {
      setProblem(say(e));
    }
    setBusy(false);
  };
  const keep = async (): Promise<void> => {
    if (!after) return;
    setBusy(true);
    setProblem('');
    try {
      const name = `${file.name.replace(/\.[^.]+$/, '')} (restored).jpg`;
      const living = file.living === 'opened' ? 'yes' : file.living;
      setSaved(
        await upload(
          ADD,
          new File([after.blob], name, { type: 'image/jpeg' }),
          { living, collection: file.collectionId ?? undefined },
          () => undefined,
        ),
      );
    } catch (e) {
      setProblem(say(e));
    }
    setBusy(false);
  };
  return (
    <section className={styles.card} aria-label="Measured in your browser">
      <h2>Measured in your browser</h2>
      <p className={styles.mut}>
        Worked out from the pixels on this computer: light, contrast, sharpness, how straight it is and any plain border. This is a basic
        browser fix, not the AI restoring engine.
      </p>
      {!q ? (
        problem ? (
          <p className={kit.problemText} role="alert">
            {problem}
          </p>
        ) : (
          <p className={styles.mut}>Measuring…</p>
        )
      ) : (
        <>
          <div className={styles.big}>
            <div>
              <b>{after ? `${q.score} to ${after.q.score}` : q.score}</b>
              <span>quality score out of 100</span>
            </div>
            <div>
              <b>{q.tilt}°</b>
              <span>tilt</span>
            </div>
          </div>
          <dl className={styles.kv}>
            {PARTS.map(([k, label]) => (
              <Fragment key={k}>
                <dt>{label}</dt>
                <dd>{after ? `${q.scores[k]} to ${after.q.scores[k]}` : q.scores[k]}</dd>
              </Fragment>
            ))}
          </dl>
          <div className={styles.seg} role="group" aria-label="How strong">
            {STRENGTHS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={strength === k}
                className={strength === k ? styles.segOn : styles.segBtn}
                onClick={() => {
                  setStrength(k);
                  setAfter(null);
                  setSaved(null);
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <p className={styles.mut}>Restore straightens it, cuts off a plain border and evens out the tones.</p>
          <div className={styles.picBar}>
            <Button size="sm" variant="ghost" icon="wand" state={busy && !after ? 'loading' : 'idle'} onClick={() => void fix()}>
              Restore
            </Button>
            {after ? (
              <Button
                size="sm"
                icon="check"
                state={busy ? 'loading' : saved ? 'success' : 'idle'}
                disabled={!mayKeep || Boolean(saved)}
                title={mayKeep ? undefined : 'Your role cannot add files here.'}
                onClick={() => void keep()}
              >
                Save as a new copy
              </Button>
            ) : null}
          </div>
          {after ? <img className={styles.solo} src={after.url} alt={`${file.name}, after the basic browser fix`} /> : null}
          {saved ? (
            <p className={styles.said} role="status">
              Saved as {saved.name}. The original is unchanged.
            </p>
          ) : null}
          {problem ? (
            <p className={kit.problemText} role="alert">
              {problem}
            </p>
          ) : null}
          <Chip tone="ok" icon="shield">
            Original never changed
          </Chip>
        </>
      )}
    </section>
  );
}
