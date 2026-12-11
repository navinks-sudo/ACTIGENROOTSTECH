import type { ReactNode } from 'react';
import { library } from '../../../../shared/contract/library.ts';
import { navigate } from '../../router.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { AddFiles } from '../studio/kit/AddFiles.tsx';
import { ToolLinks } from '../studio/files/ToolCatalog.tsx';
import { Loaded, Page } from './components/Page.tsx';
import { call, useData, useLevel } from './data.ts';
import styles from './CollectionsPage.module.css';

type Row = { id: string; name: string; files: number };
const count = (n: number): string => `${n.toLocaleString('en')} ${n === 1 ? 'item' : 'items'}`;
const COLUMNS: readonly Column<Row>[] = [
  { id: 'name', header: 'Collection', cell: (c) => <b>{c.name}</b>, sortValue: (c) => c.name, sortWords: ['A to Z', 'Z to A'] },
  {
    id: 'files',
    header: 'Items',
    cell: (c) => count(c.files),
    sortValue: (c) => c.files,
    sortWords: ['fewest first', 'most first'],
    align: 'end',
  },
];

/** The list of collections: Grid, Thumbnails or Table, each one opens its catalogue. */
export function CollectionsPage(): ReactNode {
  const q = useData(() => call(library.collections, {}), 'collections');
  const level = useLevel();
  const mayAdd = level(1) !== 'Hidden' && level(1) !== 'View only';
  return (
    <Page
      title="Collections"
      sub="Each collection is a set of items with a catalogue record for each. Open one to catalogue its items."
      actions={mayAdd ? <AddFiles onAdded={() => q.reload()} /> : null}
    >
      <Loaded q={q} feature={156}>
        {(d) => (
          <Collection<Row>
            id="archive-collections"
            label="Collections"
            items={d.collections}
            getKey={(c) => c.id}
            getLabel={(c) => c.name}
            columns={COLUMNS}
            onOpen={(c) => navigate(`/studio/collections/${c.id}`)}
            renderCard={(c) =>
              // an empty collection has no pictures to show, so it gets a short card, not a big empty picture well
              c.files === 0 ? (
                <div className={styles.compact}>
                  <Icon name="layers" size={20} />
                  <strong>{c.name}</strong>
                  <span>No items yet</span>
                </div>
              ) : (
                <CollectionCard icon="layers" title={c.name} facts={[count(c.files)]} />
              )
            }
            renderThumb={(c) => <CollectionThumb icon="layers" caption={`${c.name}, ${count(c.files)}`} />}
            empty={<p>There are no collections yet. Use Add files to bring in the first items.</p>}
          />
        )}
      </Loaded>
      <ToolLinks title="Whole-archive tools" nos={[151, 152, 153, 154, 155, 156, 144, 146, 96, 97, 108, 110, 133, 134, 142, 143]} />
    </Page>
  );
}
