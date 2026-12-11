import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { clock } from '../../../../shared/audioText.ts';
import type { Chapter, Mark, Segment } from '../../../../shared/contract/audio.ts';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import { bars } from './model.ts';
import s from './Audio.module.css';

export interface Range {
  fromMs: number;
  toMs: number;
}
interface Props {
  peaks: readonly number[] | null;
  durationMs: number;
  atMs: number;
  onSeek: (ms: number) => void;
  list: readonly Segment[];
  names: Map<string, string>;
  chapters: readonly Chapter[];
  marks: readonly Mark[];
  selection: Range | null;
  onSelect: (r: Range | null) => void;
  /** The stretch playing now, by id. */
  current: number | null;
}
const pct = (ms: number, total: number): string => `${Math.max(0, Math.min(100, (ms / Math.max(1, total)) * 100))}%`;

/**
 * The recording as one strip: chapters on top, the real shape of the sound, then one lane per speaker with each stretch of words.
 * Click to jump; drag to choose a stretch of time. With the keyboard: arrows move 5 seconds (with Shift 30), [ and ] set the start and end.
 */
export function Timeline({
  peaks,
  durationMs,
  atMs,
  onSeek,
  list,
  names,
  chapters,
  marks,
  selection,
  onSelect,
  current,
}: Props): ReactNode {
  const total = Math.max(1, durationMs);
  const wave = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ start: number; x: number } | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const msAt = (clientX: number): number => {
    const r = wave.current?.getBoundingClientRect();
    if (!r || r.width === 0) return 0;
    return Math.round(Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * total);
  };
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ start: msAt(e.clientX), x: e.clientX });
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    setHover(msAt(e.clientX));
    if (drag && Math.abs(e.clientX - drag.x) > 4) {
      const now = msAt(e.clientX);
      onSelect({ fromMs: Math.min(drag.start, now), toMs: Math.max(drag.start, now) });
    }
  };
  const up = (e: PointerEvent<HTMLDivElement>): void => {
    if (drag && Math.abs(e.clientX - drag.x) <= 4) onSeek(drag.start);
    setDrag(null);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = e.shiftKey ? 30_000 : 5_000;
    const to = (ms: number): void => {
      e.preventDefault();
      onSeek(Math.max(0, Math.min(total, ms)));
    };
    if (e.key === 'ArrowRight') to(atMs + step);
    else if (e.key === 'ArrowLeft') to(atMs - step);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(total);
    else if (e.key === '[') onSelect({ fromMs: Math.round(atMs), toMs: Math.max(Math.round(atMs) + 1000, selection?.toMs ?? 0) });
    else if (e.key === ']' && selection) onSelect({ fromMs: Math.min(selection.fromMs, Math.round(atMs) - 1), toMs: Math.round(atMs) });
    else if (e.key === 'Escape') onSelect(null);
  };
  const lanes = [...new Set(list.map((x) => x.speaker))].sort((a, b) =>
    (a ?? 'S999').localeCompare(b ?? 'S999', undefined, { numeric: true }),
  );
  const shape = peaks ? bars(peaks, 160) : [];
  const played = atMs / total;
  return (
    <div className={s.timeline}>
      {chapters.length ? (
        <div className={s.chapterBand} aria-label="Chapters">
          {chapters.map((c, i) => (
            <button
              key={`${c.fromMs}-${i}`}
              type="button"
              className={cx(s.chapterBlock, atMs >= c.fromMs && atMs < c.toMs && s.chapterOn)}
              style={cssVars({ '--l': pct(c.fromMs, total), '--w': pct(c.toMs - c.fromMs, total) })}
              onClick={() => onSeek(c.fromMs)}
              title={`${c.title}, from ${clock(c.fromMs)}`}
            >
              <span>{c.title}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div
        ref={wave}
        className={cx(s.wave, peaks === null && s.waveLoading)}
        role="slider"
        data-drawn={peaks !== null && peaks.length > 0 ? '' : undefined}
        tabIndex={0}
        aria-label="Where you are in the recording"
        aria-valuemin={0}
        aria-valuemax={Math.round(total / 1000)}
        aria-valuenow={Math.round(atMs / 1000)}
        aria-valuetext={`${clock(atMs)} of ${clock(total)}`}
        aria-keyshortcuts="ArrowLeft ArrowRight Home End [ ]"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={() => setHover(null)}
        onKeyDown={key}
      >
        <div className={s.bars} aria-hidden="true">
          {peaks === null
            ? Array.from({ length: 48 }, (_x, i) => <i key={i} className={s.ghostBar} style={cssVars({ '--d': `${i * 18}ms` })} />)
            : shape.map((v, i) => (
                <i
                  key={i}
                  className={cx(s.bar, i / shape.length < played && s.barPlayed)}
                  style={cssVars({ '--v': Math.max(0.05, v), '--d': `${Math.min(i, 80) * 6}ms` })}
                />
              ))}
        </div>
        {selection ? (
          <span
            className={s.selection}
            style={cssVars({ '--l': pct(selection.fromMs, total), '--w': pct(selection.toMs - selection.fromMs, total) })}
            aria-hidden="true"
          />
        ) : null}
        {marks.map((m) => (
          <span
            key={m.id}
            className={cx(s.pin, s[`pin_${m.kind}`])}
            style={cssVars({ '--l': pct(m.fromMs, total) })}
            title={`${m.value} at ${clock(m.fromMs)}`}
          >
            <Icon name={m.kind === 'person' ? 'user' : m.kind === 'place' ? 'pin' : 'cal'} size={11} />
          </span>
        ))}
        <span className={s.playhead} style={cssVars({ '--p': played })} aria-hidden="true" />
        {hover !== null ? (
          <span className={s.hoverTime} style={cssVars({ '--l': pct(hover, total) })} aria-hidden="true">
            {clock(hover)}
          </span>
        ) : null}
      </div>
      {lanes.length ? (
        <div className={s.lanes}>
          {lanes.map((lane, n) => (
            <div key={lane ?? 'none'} className={s.lane}>
              <span className={cx(s.laneName, s[`who${n % 4}`])}>{lane ? (names.get(lane) ?? lane) : 'No speaker'}</span>
              <div className={s.laneTrack}>
                {list
                  .filter((x) => x.speaker === lane)
                  .map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      tabIndex={-1}
                      className={cx(s.block, s[`who${n % 4}`], current === x.id && s.blockOn)}
                      style={cssVars({ '--l': pct(x.fromMs, total), '--w': pct(x.toMs - x.fromMs, total) })}
                      onClick={() => onSeek(x.fromMs)}
                      title={`${clock(x.fromMs)}: ${x.text}`}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
