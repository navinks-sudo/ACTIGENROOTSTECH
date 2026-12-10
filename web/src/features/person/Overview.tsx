import type { ReactNode } from 'react';
import { contentUrl } from '../../api.ts';
import { Reveal } from '../../motion/Reveal.tsx';
import { TreeDraw } from '../../motion/TreeDraw.tsx';
import { Link, navigate } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Hear } from './Hear.tsx';
import { LifeTrack } from './LifeTrack.tsx';
import { disagreements, firstName, linkedFiles, placeStops, relativesOf, smallTree } from './model.ts';
import { PlacesMap } from './PlacesMap.tsx';
import type { Part } from './types.ts';
import s from './Person.module.css';

const base = (id: string): string => `/app/people/${id}`;

/** The first tab: the life track and the check on the dates, with who and what surrounds this person on the right. */
export function Overview(p: Part): ReactNode {
  const { data, can } = p;
  const { person, events } = data.detail;
  const name = firstName(person.name);
  const files = linkedFiles(data.detail.files, data.files);
  const pictures = files.filter((f) => f.mime.startsWith('image/')).slice(0, 6);
  const stops = placeStops(events);
  const odd = disagreements(person, events);
  const tree = smallTree(person.id, data.world.people, data.world.links);
  const near = relativesOf(person.id, data.world.people, data.world.links).length;
  return (
    <div className={s.cols}>
      <div className={s.col}>
        {odd.length ? (
          <section className={`${s.card} ${s.amber}`} aria-labelledby="odd-title">
            <h2 id="odd-title">The dates do not agree</h2>
            {odd.map((d) => (
              <p key={d.what} className={s.muted}>
                {d.text}
              </p>
            ))}
            <div>
              <Button size="sm" variant="ghost" onClick={() => navigate(`${base(person.id)}/facts`)}>
                Look at the facts and sources
              </Button>
            </div>
          </section>
        ) : null}
        <Reveal as="section" className={s.card}>
          <div className={s.cardHead}>
            <h2 id="life-title">Life</h2>
            {events.length ? (
              <Chip>
                {events.length} {events.length === 1 ? 'event' : 'events'}
              </Chip>
            ) : null}
          </div>
          <LifeTrack {...p} />
        </Reveal>
      </div>
      <div className={s.col}>
        <Reveal as="section" className={s.card}>
          <div className={s.cardHead}>
            <h2>Appears in</h2>
            <Link to={`${base(person.id)}/media`} className={s.chipLink}>
              <span>All media ({data.detail.files.length})</span>
            </Link>
          </div>
          {pictures.length ? (
            <ul className={s.thumbs} aria-label="Pictures that mention this person">
              {pictures.map((f) => (
                <li key={f.id}>
                  <Link to={`/app/files/${f.id}`} className={s.thumb} title={f.name}>
                    <img src={contentUrl(f.id)} alt={f.name} loading="lazy" decoding="async" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : data.detail.files.length ? (
            <ul className={s.names}>
              {data.detail.files.slice(0, 6).map((f) => (
                <li key={f.id}>
                  <Link to={`/app/files/${f.id}`}>{f.name}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.muted}>No file mentions {name} yet. Give an event a source and it shows here.</p>
          )}
        </Reveal>
        <Reveal as="section" className={s.card}>
          <div className={s.cardHead}>
            <h2>Places</h2>
            <Link to={`${base(person.id)}/places`} className={s.chipLink}>
              <span>All places</span>
            </Link>
          </div>
          <PlacesMap stops={stops} />
        </Reveal>
        <Reveal as="section" className={s.card}>
          <div className={s.cardHead}>
            <h2>Family</h2>
            <Link to="/app/tree" className={s.chipLink}>
              <span>Open the full tree</span>
            </Link>
          </div>
          {near === 0 ? (
            <p className={s.muted}>
              {name} is not linked to anyone yet. {can.links ? <Link to={`${base(person.id)}/relatives`}>Link a relative</Link> : null}
            </p>
          ) : (
            <div className={s.tree}>
              <TreeDraw
                nodes={tree.nodes}
                links={tree.links}
                label={`Small family tree around ${person.name}`}
                current={person.id}
                onSelect={(id) => navigate(base(id))}
              />
              {tree.more ? <p className={s.muted}>{tree.more} more are in the full tree.</p> : null}
            </div>
          )}
        </Reveal>
        <Hear data={data} />
      </div>
    </div>
  );
}
