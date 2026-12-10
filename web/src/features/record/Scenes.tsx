import type { ReactNode } from 'react';
import { splitLines } from '../../../../shared/recordText.ts';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { clock } from '../capture/media.ts';
import { lineAt, lineTime } from './leftovers.ts';
import type { PageRow } from './model.ts';
import s from './Record.module.css';

/** Key scenes of a film: the notes a person typed with a time at the start. They are real, they jump the film to that time and follow it as it plays. Finding scenes by itself, and camera shake, are not connected. */
export function Scenes({
  pages,
  time,
  onSeek,
}: {
  pages: readonly PageRow[];
  time: number | null;
  onSeek: (seconds: number) => void;
}): ReactNode {
  const scenes = pages
    .flatMap((p) =>
      splitLines(p.text).flatMap((l) => {
        const t = lineTime(l.text);
        return t ? [t] : [];
      }),
    )
    .sort((x, y) => x.at - y.at);
  const now =
    time === null
      ? -1
      : lineAt(
          scenes.map((x) => x.at),
          time,
        );
  return (
    <div className={s.stack}>
      {scenes.length === 0 ? (
        <p className={s.empty}>
          No key scenes yet. In the Notes tab, start a line with the time of a scene, like “0:45 The family at the gate”, and it appears
          here. Click one to play the film from there.
        </p>
      ) : (
        <ul className={s.scenes} aria-label="Key scenes, from your notes">
          {scenes.map((x, i) => (
            <li key={`${x.at}-${i}`}>
              <button type="button" className={s.scene} aria-current={now === i ? 'time' : undefined} onClick={() => onSeek(x.at)}>
                <span className={s.time}>{clock(x.at)}</span>
                <span>{x.rest || 'Scene'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <NotConnected title="Finding scenes and camera shake by itself: not connected">
        No film engine is switched on, so the film has not been watched: no scene changes were found and no camera shake was measured. The
        scenes above are only the ones you typed.
      </NotConnected>
    </div>
  );
}
