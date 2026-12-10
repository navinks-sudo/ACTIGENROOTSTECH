import { useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { contentUrl } from '../../api.ts';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PICTURES } from '../roots/pictures.ts';
import { ConfidenceChip, DiaryButton, PictureFrame, Thumbs, Workbench, useStaged } from '../roots/kit.tsx';
import k from '../roots/Roots.module.css';
import { YourPhotos, livingWord, mayUseFaces } from '../roots/YourPhotos.tsx';
import { PHOTOS } from './sample.ts';
import p from './Profiles.module.css';

const THUMBS = PHOTOS.map((x) => ({ id: x.id, label: x.title.replace(' (archive photo)', ''), src: PICTURES[x.id].src }));

export function PhotoTab({ canDiary }: { canDiary: boolean }): ReactNode {
  const [id, setId] = useState(PHOTOS[0]?.id ?? 'elder');
  const [play, setPlay] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [mine, setMine] = useState<FileOut | null>(null);
  const ex = PHOTOS.find((x) => x.id === id) ?? PHOTOS[0];
  const key = `${id}-${play}`;
  const boxes = useStaged(ex?.clues.length ?? 0, key);
  const rest = useStaged((ex?.facts.length ?? 0) + (ex?.inferences.length ?? 0), key, 450 + (ex?.clues.length ?? 0) * 220, 110);
  if (!ex) return null;
  return (
    <div className={k.stack}>
      <Workbench
        original={
          <>
            <div className={k.between}>
              <div>
                <b>{ex.title}</b>
                <div className={k.small}>{ex.where}</div>
              </div>
              <Button size="sm" variant="ghost" icon="refresh" onClick={() => setPlay((n) => n + 1)}>
                Read again
              </Button>
            </div>
            <PictureFrame picture={PICTURES[ex.id]} boxes={ex.clues} shown={boxes} active={active} onActive={setActive} scanKey={key} />
            <Thumbs items={THUMBS} value={id} onChange={setId} label="Choose an example photo" />
          </>
        }
        found={
          <>
            <h3>What we see</h3>
            <ol className={k.list} aria-label="Clues in the photo">
              {ex.clues.slice(0, boxes).map((c, i) => (
                <li
                  key={`${key}-${i}`}
                  className={`${k.rowItem} ${active === i + 1 ? k.hi : ''}`}
                  tabIndex={0}
                  onPointerEnter={() => setActive(i + 1)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(i + 1)}
                  onBlur={() => setActive(null)}
                >
                  <b>
                    {i + 1}. {c.seen}
                  </b>
                  <span className={k.small}>{c.means}</span>
                </li>
              ))}
            </ol>
            <h3 className={p.gap}>Profile</h3>
            <dl className={p.facts}>
              {ex.facts.slice(0, Math.max(0, rest)).map(([field, value, level, source]) => (
                <div key={`${key}-${field}`} className={k.rowItem}>
                  <dt className={k.small}>{field}</dt>
                  <dd>
                    <b>{value}</b> <ConfidenceChip level={level} /> <span className={k.small}>{source}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <h3 className={p.gap}>What it tells us</h3>
            <ul className={k.list}>
              {ex.inferences.slice(0, Math.max(0, rest - ex.facts.length)).map((x) => (
                <li key={`${key}-${x.title}`} className={k.rowItem}>
                  <span className={k.between}>
                    <b>{x.title}</b>
                    <ConfidenceChip level={x.level} />
                  </span>
                  <span className={k.small}>{x.text}</span>
                  <span className={k.row}>
                    {x.from.map((n) => (
                      <Chip key={n} icon="zoom" onClick={() => setActive(n)} selected={active === n}>{`Clue ${n}`}</Chip>
                    ))}
                    {x.next && canDiary ? <DiaryButton title={x.next} why={x.text} label={x.next} /> : null}
                  </span>
                </li>
              ))}
            </ul>
            <p className={k.hint}>
              <Icon name="shield" size={13} /> We never guess a name, or a person’s background, from a face. Names come from writing,
              records or the family.
            </p>
          </>
        }
      />
      <section className={k.panel} aria-labelledby="mine-photos">
        <div className={k.between}>
          <h2 id="mine-photos">Your own photos</h2>
          <Chip tone="ok">Yours</Chip>
        </div>
        <p>
          These are the photos in your space. Reading the clues in them needs a reading engine, which is not connected, so nothing is read
          from them yet.
        </p>
        <YourPhotos id="profiles" picked={mine?.id ?? null} onPick={setMine} />
        {mine ? (
          <div className={p.mine}>
            <img src={contentUrl(mine.id)} alt={mine.name} />
            <div>
              <h3>{mine.name}</h3>
              <p>
                <Chip tone={mayUseFaces(mine) ? 'ok' : 'amber'}>{livingWord(mine)}</Chip>
              </p>
              <NotConnected title="Reading clues in your photo: not connected">
                No reading engine is switched on, so nothing is found in this photo and nothing is charged.{' '}
                {mayUseFaces(mine) ? '' : 'It may show someone who is alive, so no face would be looked at until the family agrees. '}
                The example above shows what you will get.
              </NotConnected>
              <p className={p.gap}>
                <Link to={`/app/files/${mine.id}`}>Open this photo</Link>
              </p>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
