import { useState, type ReactNode } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { people } from '../../../../shared/contract/people.ts';
import type { Level } from '../../../../shared/schema.ts';
import { ApiError, call, contentUrl } from '../../api.ts';
import { CountUp } from '../../motion/CountUp.tsx';
import { Link, navigate } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { StateView, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Tabs, type TabItem } from '../../ui/Tabs.tsx';
import { FaceCut } from '../photos/FaceCut.tsx';
import { EditDialog, ShareDialog } from './Dialogs.tsx';
import { FactsTab } from './FactsTab.tsx';
import { HistoryTab } from './HistoryTab.tsx';
import { MediaTab } from './MediaTab.tsx';
import { firstName, lifespan, linkedFiles, placeStops, portraitOf, statCounts, type Link as Relation } from './model.ts';
import { Overview } from './Overview.tsx';
import { PlacesMap, PlacesTable } from './PlacesMap.tsx';
import { PrivatePerson } from './PrivatePerson.tsx';
import { RelativesTab } from './RelativesTab.tsx';
import type { Can, Part, PersonData } from './types.ts';
import { useNarrow } from './useNarrow.ts';
import s from './Person.module.css';

export type TabId = 'overview' | 'facts' | 'media' | 'relatives' | 'places' | 'history';
export const TAB_IDS: readonly TabId[] = ['overview', 'facts', 'media', 'relatives', 'places', 'history'];
const WIDE: readonly TabItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'facts', label: 'Facts and sources' },
  { id: 'media', label: 'Media' },
  { id: 'relatives', label: 'Relatives' },
  { id: 'places', label: 'Places' },
  { id: 'history', label: 'History' },
];
/** On a phone the last three share one tab, "More", so the row of tabs fits (S4-25). */
const NARROW: readonly TabItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'facts', label: 'Facts' },
  { id: 'media', label: 'Media' },
  { id: 'more', label: 'More' },
];
const MORE: readonly TabId[] = ['relatives', 'places', 'history'];
const ICON: Record<string, IconName> = { papers: 'file', photos: 'image', recordings: 'mic', films: 'video' };

/** Treats "you may not" as an empty answer, so a page can still show without that part. Anything else is a real problem and still shows. */
async function soft<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return null;
    throw e;
  }
}

async function load(id: string): Promise<PersonData> {
  const detail = await call(people.get, {}, { id });
  const [tree, list] = await Promise.all([soft(call(people.tree, {})), soft(call(library.files, { limit: 200, offset: 0 }))]);
  // A file this person is linked to may be past the first 200 in the Library: fetch those one by one (at most 30).
  const listed = list?.files ?? null;
  let files: FileOut[] | null = listed;
  if (listed) {
    const have = new Set(listed.map((f) => f.id));
    const extra = await Promise.all(
      detail.files
        .filter((f) => !have.has(f.id))
        .slice(0, 30)
        .map((f) => soft(call(library.file, {}, { id: f.id }))),
    );
    files = [...listed, ...extra.flatMap((x) => (x ? [x.file] : []))];
  }
  const near = [detail.person, ...detail.parents, ...detail.partners, ...detail.children];
  const world: { people: PersonData['world']['people']; links: Relation[] } = tree
    ? { people: tree.people, links: tree.links }
    : { people: near.filter((p, i) => near.findIndex((q) => q.id === p.id) === i), links: detail.links };
  return { detail, world, files };
}

const mayChange = (l: string | undefined): boolean => l === 'Full' || l === 'Limited';

/** One person (S4-08, S4-22 and S4-25 on a phone): who they are, their life, their places, their family and the files that mention them. For a person the Owner has hidden, the Private page (S4-24). */
export function PersonPage({ id, tab }: { id: string; tab: TabId }): ReactNode {
  const q = useData(() => load(id), id);
  // Asked here, so what the role may do is known by the time the person arrives and no button pops in late.
  const level = useLevel();
  return (
    <StateView q={q} denied={() => <PersonNotAllowed />}>
      {(data) =>
        data.detail.person.masked ? (
          <PrivatePerson data={data} />
        ) : (
          <Person key={id} data={data} tab={tab} reload={q.reload} level={level} />
        )
      }
    </StateView>
  );
}

function PersonNotAllowed(): ReactNode {
  return (
    <section className={s.card}>
      <h1 id="page-title" tabIndex={-1}>
        You cannot open people
      </h1>
      <p className={s.muted}>Your kind of access does not include the people pages. The Owner can change that.</p>
      <div>
        <Link to="/app/space/who-can-look" className="btn btn--ghost">
          See what your access includes
        </Link>
      </div>
    </section>
  );
}

function Person({
  data,
  tab,
  reload,
  level,
}: {
  data: PersonData;
  tab: TabId;
  reload: () => void;
  level: (n: number) => Level | undefined;
}): ReactNode {
  const narrow = useNarrow();
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { person } = data.detail;
  const name = firstName(person.name);
  const can: Can = {
    edit: mayChange(level(76)),
    events: mayChange(level(99)),
    links: mayChange(level(80)),
    spellings: mayChange(level(78)),
    share: mayChange(level(142)),
    open: level(135) === 'Full',
  };
  const files = linkedFiles(data.detail.files, data.files);
  const portrait = portraitOf(files);
  const stats = statCounts(files);
  const stops = placeStops(data.detail.events);
  const part: Part = { data, can, reload };
  const years = lifespan(person);
  const items = narrow ? NARROW : WIDE;
  const value = narrow && MORE.includes(tab) ? 'more' : tab;
  const go = (t: string): void => navigate(`/app/people/${person.id}${t === 'overview' ? '' : `/${t === 'more' ? 'relatives' : t}`}`);
  const panel = (t: TabId): ReactNode =>
    t === 'overview' ? (
      <Overview {...part} />
    ) : t === 'facts' ? (
      <FactsTab {...part} onEdit={() => setEditing(true)} />
    ) : t === 'media' ? (
      <MediaTab data={data} />
    ) : t === 'relatives' ? (
      <RelativesTab {...part} />
    ) : t === 'places' ? (
      <section className={s.card} aria-labelledby="places-title">
        <h2 id="places-title">Places</h2>
        <PlacesMap stops={stops} />
        <PlacesTable stops={stops} />
      </section>
    ) : (
      <HistoryTab id={person.id} />
    );
  return (
    <div className={s.page}>
      <nav className={s.crumb} aria-label="Where you are">
        <Link to="/app/tree">Family tree</Link>
        <span aria-hidden="true">/</span>
        <span>{person.name}</span>
      </nav>
      <section className={s.hero} aria-labelledby="page-title">
        <div className={s.portrait}>
          {data.detail.picture ? (
            <FaceCut fileId={data.detail.picture.fileId} box={data.detail.picture} name={person.name} fill />
          ) : portrait ? (
            <img src={contentUrl(portrait.id)} alt={`A photo that mentions ${person.name}: ${portrait.name}`} />
          ) : (
            <Icon name="user" size={40} />
          )}
        </div>
        <div className={s.who}>
          <p className={s.kicker}>{person.living ? 'Person · may be alive' : 'Person'}</p>
          <h1 id="page-title" tabIndex={-1} className={s.name}>
            {person.name}
          </h1>
          <div className={s.facts}>
            {years ? <Chip tone="teal">{years}</Chip> : null}
            {stops[0] ? <Chip icon="pin">{stops[0].place}</Chip> : null}
            {person.sample ? <Chip>Sample</Chip> : null}
            {person.minor ? <Chip tone="amber">Under 18</Chip> : null}
          </div>
          {data.detail.spellings.length ? <p className={s.also}>Also written: {data.detail.spellings.join(', ')}</p> : null}
        </div>
        <div className={s.actions}>
          {can.edit ? (
            <Button variant="ghost" icon="edit" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ) : null}
          {can.share ? (
            <Button variant="ghost" icon="share" onClick={() => setSharing(true)}>
              Share
            </Button>
          ) : null}
          {tab === 'overview' ? (
            <Button
              icon="play"
              onClick={() => {
                const el = document.getElementById('hear');
                el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
                el?.focus({ preventScroll: true });
              }}
            >
              {`Hear ${name}`}
            </Button>
          ) : null}
        </div>
      </section>
      {stats.every((x) => x.n === 0) ? (
        <p className={s.noStats}>
          No papers, photos or recordings yet. <Link to={`/app/people/${person.id}/media`}>Add one</Link>
        </p>
      ) : (
        <ul className={s.stats} aria-label="What mentions this person">
          {stats
            .filter((x) => x.n > 0)
            .map((x) => (
              <li key={x.id} style={{ display: 'contents' }}>
                <Link to={`/app/people/${person.id}/media`} className={s.stat}>
                  <span className={s.statIcon}>
                    <Icon name={ICON[x.id] ?? 'file'} size={18} />
                  </span>
                  <span className={s.statNum}>
                    <CountUp value={x.n} />
                  </span>
                  <span className={s.statWord}>{x.word}</span>
                </Link>
              </li>
            ))}
        </ul>
      )}
      <div className={s.tabsWrap}>
        <Tabs items={items} value={value} onChange={go} label={`About ${name}`} idBase="person" />
      </div>
      <div role="tabpanel" id={`person-panel-${value}`} aria-labelledby={`person-tab-${value}`} className={s.col}>
        {narrow && value === 'more' ? (
          <>
            {panel('relatives')}
            {panel('places')}
            {panel('history')}
          </>
        ) : (
          panel(tab)
        )}
      </div>
      {editing ? <EditDialog person={person} onClose={() => setEditing(false)} onSaved={reload} /> : null}
      {sharing ? <ShareDialog person={person} onClose={() => setSharing(false)} /> : null}
    </div>
  );
}
