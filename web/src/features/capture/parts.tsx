import type { ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Denied } from '../roots/kit.tsx';
import type { RootsPage } from '../roots/pages.ts';
import type { Camera } from './useCamera.ts';
import type { Saved } from './save.ts';
import s from './Capture.module.css';

/** What a role sees when the tool behind a capture screen is switched off for it. The tool's own page says what is needed and how to ask. */
export function Closed({ title, tool }: { title: string; tool: number }): ReactNode {
  const page: RootsPage = { id: `tool-${tool}`, path: '/app/phone-capture', title, icon: 'upload', tools: [tool] };
  return (
    <div className={s.page}>
      <PageHeader title={title} />
      <Denied page={page} />
    </div>
  );
}

/** The camera picture with a dashed guide frame. Before the camera is on it says so and offers to turn it on; if it cannot be used it says why. */
export function Viewfinder({ camera, label, children }: { camera: Camera; label: string; children?: ReactNode }): ReactNode {
  const live = camera.state === 'live';
  return (
    <div className={s.finder} data-state={camera.state}>
      <video ref={camera.video} className={s.video} muted playsInline aria-label={label} hidden={!live} />
      {live ? null : (
        <div className={s.poster}>
          <Icon name="image" size={30} strokeWidth={1.5} />
          {camera.state === 'asking' ? (
            <p role="status">Waiting for you to allow the camera…</p>
          ) : camera.state === 'unavailable' ? (
            <p role="alert">{camera.why}</p>
          ) : (
            <>
              <p>The camera is off. Turn it on to see the page here before you take the photo.</p>
              <Button variant="ghost" size="sm" icon="play" onClick={() => void camera.start()}>
                Turn on the camera
              </Button>
            </>
          )}
        </div>
      )}
      <span className={s.guide} aria-hidden="true" />
      {children}
    </div>
  );
}

/** The loudness of the last moments, as bars that move while a story is recorded. */
export function LiveBars({ levels, active }: { levels: readonly number[]; active: boolean }): ReactNode {
  return (
    <div className={cx(s.bars, active && s.barsOn)} role="img" aria-label={active ? 'Your voice, as it is recorded' : 'No recording yet'}>
      {levels.map((v, i) => (
        <span key={i} style={cssVars({ '--h': Math.max(0.06, v) })} />
      ))}
    </div>
  );
}

/** What stands on screen after a save: where it went, how to open it, and what to do next. */
export function SavedCard({
  saved,
  where,
  openLabel,
  openTo,
  again,
  onAgain,
  children,
}: {
  saved: Saved;
  where: string;
  openLabel: string;
  openTo: string;
  again: string;
  onAgain: () => void;
  children?: ReactNode;
}): ReactNode {
  return (
    <section className={s.done} aria-labelledby="saved-title">
      <Chip tone="ok" icon="check">
        Saved
      </Chip>
      <h2 id="saved-title">{saved.file.name}</h2>
      <p role="status">
        {saved.canOpen
          ? `It is in ${where}. Your original is kept exactly as it was taken.`
          : `It is saved, and it stays private. It may show someone who is alive, so only the Owner sees it until they say it is safe to show. It is in ${where} for them.`}
      </p>
      {saved.noteProblem ? <p role="alert">The note was not saved with it: {saved.noteProblem}</p> : null}
      {children}
      <div className={s.row}>
        {saved.canOpen ? (
          <Link to={openTo} className="btn btn--primary">
            {openLabel}
          </Link>
        ) : null}
        <Button variant="ghost" icon="refresh" onClick={onAgain}>
          {again}
        </Button>
      </div>
    </section>
  );
}
