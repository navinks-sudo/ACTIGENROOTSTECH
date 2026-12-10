import { useState, type ReactNode } from 'react';
import { people, type PersonOut } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PICTURES } from '../roots/pictures.ts';
import { ConfidenceChip, DiaryButton, PictureFrame, Workbench } from '../roots/kit.tsx';
import k from '../roots/Roots.module.css';
import { SOURCES, WHOLE } from './sample.ts';
import p from './Profiles.module.css';

const ICON = { image: 'image', dna: 'fingerprint', tape: 'sound' } as const;

function SourceView({ id }: { id: string }): ReactNode {
  const s = SOURCES.find((x) => x.id === id) ?? SOURCES[0];
  if (!s) return null;
  if (s.picture) return <PictureFrame picture={PICTURES[s.picture]} />;
  if (s.kind === 'dna')
    return (
      <div className={p.dnazoom}>
        <svg viewBox="0 0 400 120" role="img" aria-label="Chromosome 12 with two matching pieces: J.O. 36 cM, P.W. 32 cM, 28 cM the same">
          <rect className={p.bar} x={10} y={20} width={380} height={16} rx={8} />
          <rect x={10 + (380 * 40) / 175} y={20} width={(380 * 36) / 175} height={16} rx={3} fill="#1F8A5B" />
          <rect className={p.bar} x={10} y={64} width={380} height={16} rx={8} />
          <rect x={10 + (380 * 48) / 175} y={64} width={(380 * 32) / 175} height={16} rx={3} fill="#6BBF8E" />
          <rect className={p.same} x={10 + (380 * 48) / 175} y={14} width={(380 * 28) / 175} height={72} rx={4} />
          <text x={10} y={54} className={p.zoomText}>
            J.O. · 36 cM
          </text>
          <text x={10} y={98} className={p.zoomText}>
            P.W. · 32 cM
          </text>
          <text x={10 + (380 * 48) / 175} y={112} className={p.zoomText}>
            same piece, 28 cM
          </text>
        </svg>
      </div>
    );
  return (
    <div className={p.tape}>
      <Icon name="sound" size={40} />
      <b>{s.title}</b>
      <span>{s.where}</span>
    </div>
  );
}

const nameOf = (x: PersonOut): string => (x.masked ? 'Private (may be alive)' : x.name);

/** A real person from the space, with only what the space knows. A person who may be alive is not opened. */
function YourPerson(): ReactNode {
  const q = useData(() => call(people.list, { limit: 200, offset: 0 }), 'profiles-people');
  const [id, setId] = useState<string | null>(null);
  const one = useData(async () => (id ? await call(people.get, undefined, { id }) : null), id ?? 'none');
  const columns: readonly Column<PersonOut>[] = [
    {
      id: 'n',
      header: 'Person',
      cell: (x) => (
        <span className={k.row}>
          <Icon name="user" size={18} />
          <b>{nameOf(x)}</b>
        </span>
      ),
      sortValue: nameOf,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'b', header: 'Born', cell: (x) => (x.masked ? '' : x.born), sortValue: (x) => (x.masked ? '' : x.born), phoneHidden: true },
    { id: 'd', header: 'Died', cell: (x) => (x.masked ? '' : x.died), phoneHidden: true },
  ];
  const d = one.data;
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  return (
    <section className={k.panel} aria-labelledby="mine-people">
      <div className={k.between}>
        <h2 id="mine-people">Your own people</h2>
        <Chip tone="ok">Yours</Chip>
      </div>
      <p>
        Choose someone in your family tree to see what your own records say about them. This part is real: it is only what you or your
        family wrote down.
      </p>
      <Collection<PersonOut>
        id="profiles-people"
        label="Your people"
        items={(q.data?.people ?? []).filter((x) => !x.masked)}
        loading={q.status === 'loading' && !q.data}
        defaultView="table"
        mirrorUrl={false}
        getKey={(x) => x.id}
        getLabel={nameOf}
        columns={columns}
        onOpen={(x) => setId(x.id)}
        empty={<p>No people yet. Add someone in the family tree first.</p>}
        renderCard={(x) => <CollectionCard title={nameOf(x)} icon="user" facts={[[x.born, x.died].filter(Boolean).join(' – ')]} />}
        renderThumb={(x) => <CollectionThumb caption={nameOf(x)} icon="user" />}
      />
      {d ? (
        <div className={k.stack}>
          <h3>
            <Link to={`/app/people/${d.person.id}`}>{d.person.name}</Link>
          </h3>
          <p>
            Born {d.person.born || 'not known'} · Died {d.person.died || (d.person.deceased ? 'not known' : 'not recorded')}
          </p>
          {d.events.length ? (
            <ul className={k.list} aria-label="Events from your records">
              {d.events.map((e) => (
                <li key={e.id} className={k.rowItem}>
                  <b>
                    {e.year} · {e.title}
                  </b>
                  {e.place ? <span className={k.small}>{e.place}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className={k.small}>No events written down yet. Nothing is guessed.</p>
          )}
          <p className={k.small}>
            {d.files.length} {d.files.length === 1 ? 'file is' : 'files are'} linked to this person. Writing a life story from them needs a
            writing engine, which is not connected.
          </p>
        </div>
      ) : null}
    </section>
  );
}

export function WholeTab({ canDiary }: { canDiary: boolean }): ReactNode {
  const [src, setSrc] = useState('wedding');
  const s = SOURCES.find((x) => x.id === src) ?? SOURCES[0];
  const chip = (id: string, label: string): ReactNode => (
    <Chip
      key={`${id}-${label}`}
      icon={ICON[SOURCES.find((x) => x.id === id)?.kind ?? 'image']}
      onClick={() => setSrc(id)}
      selected={src === id}
    >
      {label}
    </Chip>
  );
  return (
    <div className={k.stack}>
      <Workbench
        foundLabel="What ACTIGEN found"
        original={
          <>
            <b>{s?.title}</b>
            <div className={k.small}>{s?.where}</div>
            <SourceView id={src} />
            <div className={p.srcs} role="group" aria-label="Choose a source">
              {SOURCES.map((x) => chip(x.id, x.title.split(',')[0] ?? x.title))}
            </div>
          </>
        }
        found={
          <>
            <h3>{WHOLE.who}</h3>
            <p className={k.small}>{WHOLE.line}</p>
            <p className={p.bio}>
              {WHOLE.bio.map(([text, id, label], i) => (
                <span key={i}>
                  {text}
                  {id ? chip(id, label) : null}
                </span>
              ))}
            </p>
            <p className={k.hint}>AI draft written only from the sources shown. Edit before you share it.</p>
            <h3 className={p.gap}>Facts and how sure we are</h3>
            <dl className={p.facts}>
              {WHOLE.facts.map(([field, value, level, srcs]) => (
                <div key={field} className={k.rowItem}>
                  <dt className={k.small}>{field}</dt>
                  <dd>
                    <b>{value}</b> <ConfidenceChip level={level} />
                    <span className={p.srcs}>{srcs.map(([id, label]) => chip(id, label))}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <h3 className={p.gap}>Gaps and the next record to find</h3>
            <ul className={k.list}>
              {WHOLE.next.map(([title, text, action]) => (
                <li key={title} className={k.rowItem}>
                  <b>{title}</b>
                  <span className={k.small}>{text}</span>
                  {canDiary ? <DiaryButton title={action} why={text} label={action} /> : null}
                </li>
              ))}
            </ul>
          </>
        }
      />
      <YourPerson />
    </div>
  );
}
