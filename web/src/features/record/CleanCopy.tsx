// Module 3, the simple view (families and individuals): one button to clean a page or photo, then only the cleaned picture, a plain label and
// "See original". No scores, steps or model names. The clean-up runs in this browser with safe code steps; the copy is kept beside the original.
import { useEffect, useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { restoration, RestoreOptions, type SimpleResult } from '../../../../shared/contract/restoration.ts';
import { ApiError, call, contentUrl } from '../../api.ts';
import { cleanPicture, keepCopy, plainOutcome } from '../../quality/clean.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import s from './Record.module.css';

const say = (e: unknown): string => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Try again.');

export interface CleanCopyProps {
  file: FileOut;
  page: number;
  photo: boolean;
  /** Feature 14 allows running here (the server checks it again). */
  canRun: boolean;
  /** The picture to compare with the original, or null to show the original alone. */
  onShow: (url: string | null, label: string) => void;
}

export function CleanCopy({ file, page, photo, canRun, onShow }: CleanCopyProps): ReactNode {
  const [shown, setShown] = useState<SimpleResult | null>(null);
  const [original, setOriginal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const [problem, setProblem] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    call(restoration.results, { view: 'simple', page }, { id: file.id }).then(
      (r) => live && setShown(r.shown),
      () => live && setShown(null),
    );
    return () => {
      live = false;
    };
  }, [file.id, page, version]);
  useEffect(() => onShow(shown?.image && !original ? shown.image : null, shown?.label ?? 'Cleaned'), [shown, original, onShow]);

  const clean = async (): Promise<void> => {
    setBusy(true);
    setSaid('');
    setProblem('');
    try {
      const profile = photo ? 'photo' : 'document';
      const options = RestoreOptions.parse({});
      const done = await cleanPicture(contentUrl(file.id), profile, options);
      await keepCopy(file.id, page, { ...done, profile, options });
      setSaid(plainOutcome(done.outcome));
      setOriginal(false);
      setVersion((v) => v + 1);
    } catch (e) {
      setProblem(say(e));
    }
    setBusy(false);
  };

  return (
    <section className={s.panel} aria-label="Clean up this picture">
      <p className={s.label}>
        {shown?.image ? (
          <Chip tone="teal" icon="wand">
            {shown.label}
          </Chip>
        ) : (
          <Chip icon="shield">Original</Chip>
        )}
      </p>
      <h3>{shown?.image ? 'A cleaned copy sits beside your original' : 'Clean up this picture'}</h3>
      <p className={s.hint}>
        {photo
          ? 'Straightens it, evens out the colour and the light. Tears and scratches are not mended here.'
          : 'Straightens the page, cuts off a dark scanner edge and evens out the light. Words are never changed or filled in.'}
      </p>
      <div className={s.row}>
        {canRun ? (
          <Button size="sm" icon="wand" iconMotion="tilt" state={busy ? 'loading' : 'idle'} onClick={() => void clean()}>
            {shown?.image ? 'Clean it again' : 'Clean up this picture'}
          </Button>
        ) : null}
        {shown?.image ? (
          <Button size="sm" variant="ghost" icon={original ? 'wand' : 'eye'} aria-pressed={original} onClick={() => setOriginal((o) => !o)}>
            {original ? 'See cleaned copy' : 'See original'}
          </Button>
        ) : null}
      </div>
      <div role="status" aria-live="polite">
        {busy ? <p className={s.hint}>Working on a copy in this browser. Your original is not touched.</p> : null}
        {said ? <p className={s.hint}>{said}</p> : null}
      </div>
      {problem ? (
        <p className={s.hint} role="alert">
          {problem}
        </p>
      ) : null}
      {!canRun && !shown?.image ? <p className={s.small}>Your role can look at pictures here but not clean them.</p> : null}
    </section>
  );
}
