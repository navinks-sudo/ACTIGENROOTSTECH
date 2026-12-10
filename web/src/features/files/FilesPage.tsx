import { useMemo, useState, type ReactNode } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { call, contentUrl } from '../../api.ts';
import { t } from '../../messages.ts';
import { useLevel } from '../../session.tsx';
import { Link, navigate } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { dateText, listAreas, sizeText, type AreaId } from './areas.ts';
import { BulkBar, Main, Preview, Split } from './Bulk.tsx';
import styles from './Files.module.css';

const ICON: Record<FileOut['kind'], IconName> = { paper: 'file', text: 'file', photo: 'image', tape: 'mic', film: 'video' };
const SHORT = { yes: 'Alive', unsure: 'Maybe alive' } as const;
/** The small label on a picture. A person who may be alive is flagged first (short on a tile, in words on a card), then the Sample label. */
const flag = (f: FileOut, short = false): ReactNode =>
  f.living === 'yes' || f.living === 'unsure' ? (
    <Chip tone="amber">{short ? SHORT[f.living] : t(`living.${f.living}`)}</Chip>
  ) : f.sample ? (
    <Chip>{t('common.sample')}</Chip>
  ) : null;
const picture = (f: FileOut): string | null => (f.mime.startsWith('image/') ? contentUrl(f.id) : null);

/** Documents, Photos, Videos and Audio: everything of one kind in the person's space, shown as a grid, thumbnails or a table. Opening one goes to its own page. */
export function FilesPage({ area }: { area: AreaId }): ReactNode {
  const a = listAreas[area];
  const q = useData(async () => {
    const [lists, albums] = await Promise.all([
      Promise.all(a.kinds.map((kind) => call(library.files, { limit: 200, offset: 0, kind }))),
      area === 'photos' ? call(library.collections, {}) : Promise.resolve({ collections: [] }),
    ]);
    const files = lists.flatMap((l) => l.files).sort((x, y) => y.created.localeCompare(x.created));
    return { files, total: lists.reduce((n, l) => n + l.total, 0), albums: albums.collections };
  }, area);
  const [text, setText] = useState('');
  const [album, setAlbum] = useState<string | null>(null);
  const level = useLevel();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [peek, setPeek] = useState<FileOut | null>(null);
  const shown = useMemo(() => {
    const word = text.trim().toLowerCase();
    return (q.data?.files ?? []).filter((f) => (!album || f.collectionId === album) && (!word || f.name.toLowerCase().includes(word)));
  }, [q.data, text, album]);

  // Only records still in this list count as chosen, so a list that changed never leaves a hidden choice behind.
  const chosen = useMemo(() => (q.data?.files ?? []).filter((f) => picked.has(f.id)), [q.data, picked]);
  const columns: readonly Column<FileOut>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (f) => (
        <span className={styles.name}>
          <Icon name={ICON[f.kind]} size={18} />
          <b>{f.name}</b>
        </span>
      ),
      sortValue: (f) => f.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    ...(a.kinds.length > 1
      ? [{ id: 'kind', header: 'Kind', cell: (f: FileOut) => t(`kind.${f.kind}`), sortValue: (f: FileOut) => f.kind, phoneHidden: true }]
      : []),
    {
      id: 'added',
      header: 'Added',
      cell: (f) => dateText(f.created),
      sortValue: (f) => f.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
    {
      id: 'size',
      header: 'Size',
      cell: (f) => sizeText(f.size),
      sortValue: (f) => f.size,
      sortWords: ['smallest first', 'largest first'],
      align: 'end',
      phoneHidden: true,
    },
    ...(area === 'documents'
      ? [
          {
            id: 'pages',
            header: 'Pages',
            cell: (f: FileOut) => (f.pages > 0 ? f.pages : ''),
            sortValue: (f: FileOut) => f.pages,
            align: 'end' as const,
            phoneHidden: true,
          },
        ]
      : []),
    { id: 'notes', header: 'Notes', cell: (f) => flag(f), phoneHidden: true },
  ];

  return (
    <div>
      <PageHeader
        title={a.title}
        sub={q.data ? `${q.data.total} ${q.data.total === 1 ? a.one : a.many} \u00b7 every one keeps its original` : undefined}
        actions={
          <Link to="/app/add" className="btn btn--primary">
            <Icon name="plus" size={16} /> {a.add}
          </Link>
        }
      />
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Split peek={peek !== null}>
          <Main>
            <Collection<FileOut>
              id={area}
              label={a.title}
              items={shown}
              loading={q.status === 'loading' && !q.data}
              defaultView={a.view}
              getKey={(f) => f.id}
              getLabel={(f) => f.name}
              columns={columns}
              onOpen={(f) => navigate(`/app/files/${f.id}`)}
              onPreview={setPeek}
              selection={{ selected: picked, onChange: setPicked }}
              empty={
                text || album ? (
                  <p>Nothing matches. Clear the search to see everything.</p>
                ) : (
                  <div className={styles.none}>
                    <p>{a.none}</p>
                    <Link to="/app/add" className="btn btn--primary">
                      {a.add}
                    </Link>
                  </div>
                )
              }
              toolbar={
                <>
                  <SearchBox label={`Search ${a.title.toLowerCase()}`} placeholder="Search by name" value={text} onChange={setText} />
                  {(q.data?.albums ?? []).length > 0 ? (
                    <div className={styles.albums} role="group" aria-label="Album">
                      <Chip selected={album === null} onClick={() => setAlbum(null)}>
                        All photos
                      </Chip>
                      {(q.data?.albums ?? []).map((c) => (
                        <Chip key={c.id} selected={album === c.id} onClick={() => setAlbum(album === c.id ? null : c.id)}>
                          {c.name} ({c.files})
                        </Chip>
                      ))}
                    </div>
                  ) : null}
                </>
              }
              renderCard={(f) => (
                <CollectionCard
                  title={f.name}
                  picture={picture(f)}
                  icon={ICON[f.kind]}
                  facts={[t(`kind.${f.kind}`), sizeText(f.size), dateText(f.created)]}
                  badge={flag(f)}
                />
              )}
              renderThumb={(f) => <CollectionThumb caption={f.name} picture={picture(f)} icon={ICON[f.kind]} badge={flag(f, true)} />}
            />
            {chosen.length > 0 ? <BulkBar chosen={chosen} level={level} onClear={() => setPicked(new Set())} /> : null}
          </Main>
          {peek ? <Preview key={peek.id} file={peek} onClose={() => setPeek(null)} /> : null}
        </Split>
      )}
    </div>
  );
}
