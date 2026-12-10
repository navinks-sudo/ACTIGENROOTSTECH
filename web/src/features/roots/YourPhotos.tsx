import { useMemo, useState, type ReactNode } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { call, contentUrl } from '../../api.ts';
import { dayText } from '../../format.ts';
import { ErrorState, useData } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { Link } from '../../router.tsx';
import k from './Roots.module.css';

/** The living-people rule for pictures: a photo that may show someone who is alive is not used until the family says it is all right. */
export const mayUseFaces = (f: FileOut): boolean => f.living === 'no' || f.living === 'opened';
export const livingWord = (f: FileOut): string =>
  mayUseFaces(f) ? 'Marked as people who have died' : f.living === 'yes' ? 'Shows someone who is alive' : 'May show someone who is alive';

/** The person's own photos, in the three views. Choosing one calls `onPick`. What happens next is the page's business. */
export function YourPhotos({ id, onPick, picked }: { id: string; onPick: (f: FileOut) => void; picked: string | null }): ReactNode {
  const q = useData(() => call(library.files, { limit: 200, offset: 0, kind: 'photo' }), `roots-photos-${id}`);
  const [text, setText] = useState('');
  const files = useMemo(() => {
    const w = text.trim().toLowerCase();
    return (q.data?.files ?? []).filter((f) => !w || f.name.toLowerCase().includes(w));
  }, [q.data, text]);
  const columns: readonly Column<FileOut>[] = [
    {
      id: 'name',
      header: 'Photo',
      cell: (f) => (
        <span className={k.row}>
          <Icon name="image" size={18} />
          <b>{f.name}</b>
          {f.id === picked ? <Chip tone="teal">Chosen</Chip> : null}
        </span>
      ),
      sortValue: (f) => f.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'living',
      header: 'People in it',
      cell: (f) => <Chip tone={mayUseFaces(f) ? 'ok' : 'amber'}>{livingWord(f)}</Chip>,
      phoneHidden: true,
    },
    {
      id: 'added',
      header: 'Added',
      cell: (f) => dayText(f.created),
      sortValue: (f) => f.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
  ];
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  return (
    <Collection<FileOut>
      id={`roots-photos-${id}`}
      label="Your photos"
      items={files}
      loading={q.status === 'loading' && !q.data}
      defaultView="thumbs"
      mirrorUrl={false}
      getKey={(f) => f.id}
      getLabel={(f) => f.name}
      columns={columns}
      onOpen={onPick}
      toolbar={<SearchBox label="Search your photos" placeholder="Search by name" value={text} onChange={setText} />}
      empty={
        <p>
          {text ? 'No photo matches. Clear the search to see all.' : 'No photos in this space yet. '}
          {text ? null : <Link to="/app/add">Add the first one</Link>}
        </p>
      }
      renderCard={(f) => (
        <CollectionCard title={f.name} icon="image" picture={contentUrl(f.id)} facts={[livingWord(f), dayText(f.created)]} />
      )}
      renderThumb={(f) => (
        <CollectionThumb
          caption={f.name}
          icon="image"
          picture={contentUrl(f.id)}
          badge={mayUseFaces(f) ? null : <Chip tone="amber">Alive?</Chip>}
        />
      )}
    />
  );
}
