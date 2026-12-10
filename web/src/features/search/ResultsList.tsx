import { useMemo, useState, type ReactNode } from 'react';
import { contentUrl } from '../../api.ts';
import { navigate } from '../../router.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { KIND_PLURAL, KIND_WORD, type Hit, type HitKind } from './hits.ts';
import styles from './Search.module.css';

const COLUMNS: readonly Column<Hit>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (h) => (
      <span className={styles.name}>
        <Icon name={h.icon} size={18} />
        <b>{h.title}</b>
      </span>
    ),
    sortValue: (h) => h.title,
    sortWords: ['A to Z', 'Z to A'],
  },
  { id: 'kind', header: 'Kind', cell: (h) => KIND_WORD[h.kind], sortValue: (h) => h.kind, sortWords: ['A to Z', 'Z to A'] },
  { id: 'why', header: 'Why it matched', cell: (h) => <span className={styles.why}>{h.why}</span>, phoneHidden: true },
];
const KINDS: readonly HitKind[] = ['person', 'file', 'page', 'event'];

/** What a search found, as a table to begin with (Grid and Thumbnails one click away). Each row says what it is and why it matched; opening it goes to the thing itself. */
export function ResultsList({
  id,
  label,
  hits,
  loading,
  empty,
}: {
  id: string;
  label: string;
  hits: readonly Hit[];
  loading: boolean;
  empty: ReactNode;
}): ReactNode {
  const [kind, setKind] = useState<HitKind | null>(null);
  const shown = useMemo(() => (kind ? hits.filter((h) => h.kind === kind) : hits), [hits, kind]);
  const present = KINDS.filter((k) => hits.some((h) => h.kind === k));
  return (
    <Collection<Hit>
      id={id}
      label={label}
      items={shown}
      loading={loading}
      defaultView="table"
      getKey={(h) => h.key}
      getLabel={(h) => h.title}
      columns={COLUMNS}
      onOpen={(h) => navigate(h.to)}
      empty={empty}
      toolbar={
        present.length > 1 ? (
          <div className={styles.filters} role="group" aria-label="Show only">
            <Chip selected={kind === null} onClick={() => setKind(null)}>
              All ({hits.length})
            </Chip>
            {present.map((k) => (
              <Chip key={k} selected={kind === k} onClick={() => setKind(kind === k ? null : k)}>
                {KIND_PLURAL[k]} ({hits.filter((h) => h.kind === k).length})
              </Chip>
            ))}
          </div>
        ) : undefined
      }
      renderCard={(h) => (
        <CollectionCard
          title={h.title}
          icon={h.icon}
          picture={h.photoId ? contentUrl(h.photoId) : null}
          facts={[KIND_WORD[h.kind], h.why]}
        />
      )}
      renderThumb={(h) => <CollectionThumb caption={h.title} icon={h.icon} picture={h.photoId ? contentUrl(h.photoId) : null} />}
    />
  );
}
