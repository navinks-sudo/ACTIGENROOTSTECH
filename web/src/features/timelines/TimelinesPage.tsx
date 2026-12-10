import { useMemo, useState, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { t } from '../../messages.ts';
import { navigate } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';

interface Event {
  id: string;
  personId: string;
  personName: string;
  year: number;
  title: string;
  place: string;
}

const COLUMNS: readonly Column<Event>[] = [
  { id: 'year', header: 'Year', cell: (e) => <b>{e.year}</b>, sortValue: (e) => e.year, sortWords: ['oldest first', 'newest first'] },
  { id: 'title', header: 'What happened', cell: (e) => e.title, sortValue: (e) => e.title, sortWords: ['A to Z', 'Z to A'] },
  {
    id: 'person',
    header: 'Who',
    cell: (e) => e.personName,
    sortValue: (e) => e.personName,
    sortWords: ['A to Z', 'Z to A'],
    phoneHidden: true,
  },
  { id: 'place', header: 'Where', cell: (e) => e.place, sortValue: (e) => e.place, sortWords: ['A to Z', 'Z to A'], phoneHidden: true },
];

/** Timelines: every dated event in the family, as a grid, thumbnails or a table. Opening one goes to the person it belongs to. */
export function TimelinesPage(): ReactNode {
  const q = useData(() => call(people.timeline), 'timelines-page');
  const [text, setText] = useState('');
  const shown = useMemo(() => {
    const word = text.trim().toLowerCase();
    const all = [...(q.data?.events ?? [])].sort((a, b) => a.year - b.year);
    return all.filter((e) => !word || `${e.title} ${e.personName} ${e.place} ${e.year}`.toLowerCase().includes(word));
  }, [q.data, text]);
  return (
    <div>
      <PageHeader
        title="Timelines"
        sub={q.data ? `${q.data.events.length} ${q.data.events.length === 1 ? 'event' : 'events'}, oldest first` : undefined}
      />
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Collection<Event>
          id="timelines"
          label="Events"
          items={shown}
          loading={q.status === 'loading' && !q.data}
          defaultView="table"
          getKey={(e) => e.id}
          getLabel={(e) => `${e.year} ${e.title}`}
          columns={COLUMNS}
          onOpen={(e) => navigate(`/app/people/${e.personId}`)}
          empty={<p>{text ? 'No events match. Clear the search to see them all.' : t('timeline.none')}</p>}
          toolbar={<SearchBox label="Search events" placeholder="Search events" value={text} onChange={setText} />}
          renderCard={(e) => (
            <CollectionCard title={e.title} icon="clock" facts={[String(e.year), e.personName, e.place].filter(Boolean)} />
          )}
          renderThumb={(e) => <CollectionThumb caption={`${e.year}  ${e.title}`} icon="clock" />}
        />
      )}
    </div>
  );
}
