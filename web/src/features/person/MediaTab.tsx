import type { ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { contentUrl } from '../../api.ts';
import { Link, navigate } from '../../router.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import type { IconName } from '../../ui/Icon.tsx';
import { KIND_WORD, firstName, linkedFiles } from './model.ts';
import type { Part } from './types.ts';
import s from './Person.module.css';

const ICON: Record<FileOut['kind'], IconName> = { paper: 'file', text: 'file', photo: 'image', tape: 'mic', film: 'video' };
const pic = (f: FileOut): string | null => (f.mime.startsWith('image/') ? contentUrl(f.id) : null);
const flag = (f: FileOut): ReactNode => (f.sample ? <Chip>Sample</Chip> : null);

/** The photos this person is named in (a box drawn round their face), then every file that mentions them. */
export function MediaTab({ data }: Pick<Part, 'data'>): ReactNode {
  return (
    <>
      <InPhotos data={data} />
      <Linked data={data} />
    </>
  );
}

/** Photos where someone drew a box around this person's face and named them. Nothing is found by a machine. */
function InPhotos({ data }: Pick<Part, 'data'>): ReactNode {
  const { photos, person } = data.detail;
  const name = firstName(person.name);
  return (
    <section className={s.card} aria-labelledby="person-in-photos">
      <h2 id="person-in-photos">In photos</h2>
      {photos.length === 0 ? (
        <p className={s.muted}>
          {name} is not named on any photo yet. Open a photo, draw a box around their face and choose them. Only people who agreed can be
          named.
        </p>
      ) : (
        <ul className={s.names}>
          {photos.map((f) => (
            <li key={f.id}>
              <Link to={`/app/files/${f.id}`}>{f.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Every file that an event of this person points at, as a grid, thumbnails or a table. A file is linked by giving an event a source. */
function Linked({ data }: Pick<Part, 'data'>): ReactNode {
  const { detail, files } = data;
  const name = firstName(detail.person.name);
  const mine = linkedFiles(detail.files, files);
  const columns: readonly Column<FileOut>[] = [
    { id: 'name', header: 'Name', cell: (f) => <b>{f.name}</b>, sortValue: (f) => f.name, sortWords: ['A to Z', 'Z to A'] },
    { id: 'kind', header: 'Kind', cell: (f) => KIND_WORD[f.kind], sortValue: (f) => f.kind, phoneHidden: true },
    {
      id: 'added',
      header: 'Added',
      cell: (f) => f.created.slice(0, 10),
      sortValue: (f) => f.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
    { id: 'note', header: 'Note', cell: flag, phoneHidden: true },
  ];
  if (detail.files.length === 0)
    return (
      <section className={s.card}>
        <h2>No media yet</h2>
        <p className={s.muted}>
          No file is linked to {name} yet. On the Overview tab, add an event and choose a file as where it came from, and it appears here.
        </p>
      </section>
    );
  if (files === null)
    return (
      <section className={s.card}>
        <h2>Files that mention {name}</h2>
        <p className={s.muted}>Your kind of access cannot open the Library, so only the names are shown.</p>
        <ul className={s.names}>
          {detail.files.map((f) => (
            <li key={f.id}>{f.name}</li>
          ))}
        </ul>
      </section>
    );
  return (
    <section className={s.card} aria-label={`Media that mentions ${name}`}>
      <div className={s.cardHead}>
        <h2>Media</h2>
        <Link to="/app/files" className={s.chipLink}>
          <span>Open the Library</span>
        </Link>
      </div>
      <Collection<FileOut>
        id="person-media"
        label={`Files that mention ${name}`}
        items={mine}
        getKey={(f) => f.id}
        getLabel={(f) => f.name}
        columns={columns}
        defaultView="thumbs"
        onOpen={(f) => navigate(`/app/files/${f.id}`)}
        empty={<p>Nothing to show.</p>}
        renderCard={(f) => (
          <CollectionCard picture={pic(f)} icon={ICON[f.kind]} title={f.name} facts={[KIND_WORD[f.kind]]} badge={flag(f)} />
        )}
        renderThumb={(f) => <CollectionThumb picture={pic(f)} icon={ICON[f.kind]} caption={f.name} badge={flag(f)} />}
      />
    </section>
  );
}
