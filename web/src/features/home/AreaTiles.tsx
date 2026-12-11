import type { ReactNode } from 'react';
import type { z } from 'zod';
import type { home } from '../../../../shared/contract/home.ts';
import { CountUp } from '../../motion/CountUp.tsx';
import { EqWave } from '../../motion/EqWave.tsx';
import { FrameScrub } from '../../motion/FrameScrub.tsx';
import { usePointerSpot } from '../../motion/hooks.ts';
import { MarkLine } from '../../motion/MarkLine.tsx';
import { usePointerFraction } from '../../motion/usePointerFraction.ts';
import { t } from '../../messages.ts';
import { Link } from '../../router.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { Icon, type IconProps } from '../../ui/Icon.tsx';
import { describeTimeline, nearestMark, timelineMarks } from './logic.ts';
import { ThumbFan } from './ThumbFan.tsx';
import { TreeSketch } from './TreeSketch.tsx';
import enter from '../../motion/enter.module.css';
import styles from './AreaTiles.module.css';

export type Summary = z.infer<typeof home.summary.out>;

const COUNT = {
  files: ['home.nFiles', 'home.nFilesOne'],
  photos: ['home.nPhotos', 'home.nPhotosOne'],
  films: ['home.nFilms', 'home.nFilmsOne'],
  tapes: ['home.nTapes', 'home.nTapesOne'],
  people: ['home.nPeople', 'home.nPeopleOne'],
} as const;
const count =
  (what: keyof typeof COUNT) =>
  (value: number): string => {
    const n = Math.round(value);
    return t(COUNT[what][n === 1 ? 1 : 0], { n });
  };

interface TileProps {
  to: string;
  icon: IconProps['name'];
  name: string;
  /** The count in words ("12 files") as a number that runs up. Left out, `text` is shown instead. */
  amount?: { value: number; word: keyof typeof COUNT };
  text?: string;
  /** The bare number a phone shows. */
  short: number;
  sub: string;
  /** Place in the order the blocks arrive. */
  index: number;
  /** How finely the pointer's place across the card is followed (0: not at all). */
  steps?: number;
  /** On a phone the card shows only its heading and number (the canvas does this for the tree and the timelines). */
  bare?: boolean;
  children?: (at: number | null) => ReactNode;
}

/** One area of the family's things: a card that lifts and carries a soft light, whose whole surface opens the area. What shows inside reacts to the pointer. */
function Tile({ to, icon, name, amount, text, short, sub, index, steps = 0, bare = false, children }: TileProps): ReactNode {
  const ref = usePointerSpot<HTMLElement>();
  const at = usePointerFraction(ref, steps);
  return (
    <article
      ref={ref}
      className={cx(enter.in, styles.tile)}
      style={cssVars({ '--i': index })}
      data-icon-scope=""
      data-phone={bare ? 'bare' : undefined}
    >
      <span className={styles.light} aria-hidden="true" />
      <header className={styles.head}>
        <span className={styles.ico}>
          <Icon name={icon} size={20} motion="tilt" />
        </span>
        <h3 className={styles.name}>
          <Link to={to} className={styles.cover}>
            {name}
          </Link>
        </h3>
        <span className={styles.meta}>
          {amount?.value === 0 ? (
            // an empty area says what to do next, not "0 files"
            <span className={styles.first}>
              Add the first one <span aria-hidden="true">→</span>
            </span>
          ) : amount ? (
            <CountUp value={amount.value} format={count(amount.word)} />
          ) : (
            text
          )}
        </span>
        <span className={styles.num} aria-hidden="true">
          {short}
        </span>
      </header>
      <p className={styles.sub}>{sub}</p>
      <div className={styles.body}>{children?.(at)}</div>
    </article>
  );
}

/** The six areas, each shown only when this person's role may see it (the server leaves the others out). */
export function AreaTiles({ d }: { d: Summary }): ReactNode {
  const { documents, photos, videos, audio, tree, timelines } = d;
  const marks = timelines ? timelineMarks(timelines) : [];
  return (
    <>
      {documents ? (
        <Tile
          to="/app/library"
          icon="file"
          name={t('nav.documents')}
          amount={{ value: documents.count, word: 'files' }}
          short={documents.count}
          sub={t('home.documentsSub')}
          index={3}
        >
          {() => <ThumbFan list={documents.thumbs} />}
        </Tile>
      ) : null}
      {photos ? (
        <Tile
          to="/app/photos"
          icon="image"
          name={t('home.photos')}
          amount={{ value: photos.count, word: 'photos' }}
          short={photos.count}
          sub={t('home.photosSub')}
          index={4}
        >
          {() => <ThumbFan list={photos.thumbs} />}
        </Tile>
      ) : null}
      {videos ? (
        <Tile
          to="/app/videos"
          icon="video"
          name={t('nav.videos')}
          amount={{ value: videos.count, word: 'films' }}
          short={videos.count}
          sub={t('home.videosSub')}
          index={5}
          steps={100}
        >
          {(at) => <FrameScrub frames={videos.thumbs.map((x) => `/api/files/${x.id}/content`)} at={at === null ? null : at / 99} />}
        </Tile>
      ) : null}
      {audio ? (
        <Tile
          to="/app/audio"
          icon="mic"
          name={t('nav.audio')}
          amount={{ value: audio.count, word: 'tapes' }}
          short={audio.count}
          sub={t('home.audioSub')}
          index={6}
        >
          {() => <EqWave peaks={audio.wave} label="The loudness of your newest tape" />}
        </Tile>
      ) : null}
      {tree ? (
        <Tile
          to="/app/tree"
          icon="tree"
          name={t('nav.tree')}
          amount={{ value: tree.count, word: 'people' }}
          short={tree.count}
          sub={t('home.treeSub')}
          index={7}
          bare
        >
          {() => (
            <>
              {tree.last ? <p className={styles.last}>{t('home.lastAdded', { name: tree.last })}</p> : null}
              <TreeSketch />
            </>
          )}
        </Tile>
      ) : null}
      {timelines ? (
        <Tile
          to="/app/history"
          icon="clock"
          name={t('nav.timelines')}
          text={
            timelines.from !== null && timelines.to !== null ? t('home.range', { from: timelines.from, to: timelines.to }) : t('home.nNone')
          }
          short={timelines.count}
          sub={t('home.timelinesSub')}
          index={8}
          steps={100}
          bare
        >
          {(at) => (
            <MarkLine
              marks={marks}
              active={
                at === null
                  ? null
                  : nearestMark(
                      marks.map((m) => m.pct),
                      at,
                    )
              }
              label={describeTimeline(timelines)}
            />
          )}
        </Tile>
      ) : null}
    </>
  );
}
