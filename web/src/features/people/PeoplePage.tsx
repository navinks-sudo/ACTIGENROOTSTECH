import { useMemo, useState, type ReactNode } from 'react';
import { people, type PersonOut } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { t } from '../../messages.ts';
import { navigate } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { parseView } from '../../ui/collection.ts';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import styles from '../files/Files.module.css';
import { TreeView } from '../tree/TreeView.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { Glance } from '../family/Glance.tsx';
import { Button } from '../../ui/Button.tsx';

/** The years of a life in words: a person who may be alive shows no dates (the server has already hidden them). */
const life = (p: PersonOut): string => (p.masked ? t('person.living') : [p.born, p.died].filter(Boolean).join(' \u2013 '));
const flag = (p: PersonOut): ReactNode =>
  p.masked ? <Chip tone="amber">{t('person.hidden')}</Chip> : p.sample ? <Chip>{t('common.sample')}</Chip> : null;

const COLUMNS: readonly Column<PersonOut>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (p) => (
      <span className={styles.name}>
        <Icon name="user" size={18} />
        <b>{p.name}</b>
      </span>
    ),
    sortValue: (p) => p.name,
    sortWords: ['A to Z', 'Z to A'],
  },
  {
    id: 'born',
    header: 'Born',
    cell: (p) => (p.masked ? '' : p.born),
    sortValue: (p) => (p.masked ? '' : p.born),
    sortWords: ['earliest first', 'latest first'],
  },
  { id: 'died', header: 'Died', cell: (p) => (p.masked ? '' : p.died), sortValue: (p) => (p.masked ? '' : p.died), phoneHidden: true },
  { id: 'notes', header: 'Notes', cell: (p) => flag(p), phoneHidden: true },
];

/** The family tree screen's list of people, as a grid, thumbnails or a table. Opening a person goes to their page. */
export function PeoplePage(): ReactNode {
  const q = useData(() => call(people.list, { limit: 200, offset: 0 }), 'people-page');
  const [text, setText] = useState('');
  // The tree opens first, as on the big family-history sites; ?view=list opens the list, and so does the list's own ?view=grid|thumbs|table
  // (the list writes its look into the address), so a reload or a shared link keeps the list.
  const [view, setView] = useState(() => {
    const v = new URLSearchParams(location.search).get('view');
    return v === 'list' || parseView(v) ? 'list' : 'tree';
  });
  const shown = useMemo(() => {
    const word = text.trim().toLowerCase();
    return (q.data?.people ?? []).filter((p) => !word || p.name.toLowerCase().includes(word));
  }, [q.data, text]);
  return (
    <div>
      <PageHeader
        title="Family tree"
        sub={q.data ? `${q.data.total} ${q.data.total === 1 ? 'person' : 'people'}` : undefined}
        actions={
          <Button icon="plus" onClick={() => navigate('/app/tree/add')}>
            Add to your tree
          </Button>
        }
      />
      <Tabs
        items={[
          { id: 'tree', label: 'Tree diagram', icon: 'tree' },
          { id: 'list', label: 'List of people', icon: 'list' },
          { id: 'glance', label: 'At a glance', icon: 'bars' },
        ]}
        value={view}
        onChange={setView}
        label="Family tree views"
        idBase="people-view"
      />
      {view === 'glance' ? (
        <div role="tabpanel" aria-labelledby="people-view-tab-glance">
          <Glance />
        </div>
      ) : view === 'tree' ? (
        <div role="tabpanel" aria-labelledby="people-view-tab-tree">
          <TreeView onList={() => setView('list')} />
          <NotConnected title="Voice to tree: not connected">
            Talking or typing about your family and getting suggested branches needs the reading engine, which is not switched on. Add
            people from the tree or on their own page for now.
          </NotConnected>
        </div>
      ) : q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Collection<PersonOut>
          id="people"
          label="People"
          items={shown}
          loading={q.status === 'loading' && !q.data}
          getKey={(p) => p.id}
          getLabel={(p) => p.name}
          columns={COLUMNS}
          hrefOf={(p) => `/app/people/${p.id}`}
          empty={<p>{text ? 'Nobody matches. Clear the search to see everyone.' : t('person.none')}</p>}
          toolbar={<SearchBox label="Search people" placeholder="Search by name" value={text} onChange={setText} />}
          renderCard={(p) => <CollectionCard title={p.name} icon="user" facts={[life(p)].filter(Boolean)} badge={flag(p)} />}
          renderThumb={(p) => <CollectionThumb caption={p.name} icon="user" badge={flag(p)} />}
        />
      )}
    </div>
  );
}
