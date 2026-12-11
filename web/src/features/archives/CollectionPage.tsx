import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { archive, CATALOGUE_FEATURE, type RecordFields, type WallItem } from '../../../../shared/contract/archive.ts';
import { features } from '../../../../shared/contract/features.ts';
import { useRoute } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { EnginesPanel } from '../engines/index.ts';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { AddFiles } from '../studio/kit/AddFiles.tsx';
import { FileTools } from '../studio/files/ToolCatalog.tsx';
import { fileHome } from '../studio/files/toolsFor.ts';
import { navigate } from '../../router.tsx';
import { BulkPanel } from './components/BulkPanel.tsx';
import { CataloguePanel } from './components/CataloguePanel.tsx';
import { Loaded, Page } from './components/Page.tsx';
import { catalogueCsv, saveText } from './csv.ts';
import { call, contentUrl, msg, useData, useLevel, useMe, useToast } from './data.ts';
import styles from './CollectionPage.module.css';

const WALL_SIZE = 96;
const STATE_WORD: Record<WallItem['state'], string> = { none: 'No record', draft: 'Draft', accepted: 'Accepted' };
const field =
  (pick: (f: RecordFields) => string) =>
  (x: WallItem): string =>
    x.fields ? pick(x.fields) : '';
const COLUMNS: readonly Column<WallItem>[] = [
  {
    id: 'reference',
    header: 'Reference',
    cell: (x) => x.reference ?? '',
    sortValue: (x) => x.reference ?? '',
    sortWords: ['A to Z', 'Z to A'],
  },
  {
    id: 'title',
    header: 'Title',
    cell: (x) => <b>{x.title ?? x.name}</b>,
    sortValue: (x) => x.title ?? x.name,
    sortWords: ['A to Z', 'Z to A'],
  },
  { id: 'date', header: 'Date', cell: field((f) => f.date), sortValue: field((f) => f.date), sortWords: ['oldest first', 'newest first'] },
  { id: 'creator', header: 'Creator', cell: field((f) => f.creator), sortValue: field((f) => f.creator), phoneHidden: true },
  { id: 'extent', header: 'Extent', cell: field((f) => f.extent), sortValue: field((f) => f.extent), phoneHidden: true },
  { id: 'rights', header: 'Rights', cell: field((f) => f.rights), sortValue: field((f) => f.rights), phoneHidden: true },
  { id: 'state', header: 'Status', cell: (x) => STATE_WORD[x.state], sortValue: (x) => STATE_WORD[x.state] },
];
const REFRESH_MS = 30_000;

/** S5-26. A collection as a wall of its items; the chosen item's catalogue record beside it; and the running totals of the catalogue. */
export function CollectionPage({ id }: { id: string }): ReactNode {
  const me = useMe();
  const level = useLevel();
  const wall = useData(() => call(archive.wall, { collection: id, limit: WALL_SIZE, offset: 0 }), `wall-${id}`);
  const abilities = useData(() => call(features.detail, {}, { n: CATALOGUE_FEATURE }), 'catalogue-abilities');
  const route = useRoute();
  const toast = useToast();
  // The review queue links here with ?item=, so the person lands on the record they were asked to check.
  const [picked, setPicked] = useState<string | null>(() => route.query.get('item'));
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  const [bulkResult, setBulkResult] = useState<string | null>(null);
  const items = wall.data?.items ?? [];
  // Open on the first record that still needs checking, because that is the work waiting.
  const first = items.find((x) => x.state === 'draft') ?? items[0];
  const current = picked ?? first?.id ?? null;
  const item = useData(() => (current ? call(archive.item, {}, { id: current }) : Promise.resolve(null)), `item-${current ?? 'none'}`);
  const reloadAll = useCallback((): void => {
    wall.reload();
    item.reload();
  }, [wall, item]);
  // The totals can change while the page is open (another person accepts a record), so they are read again every half minute.
  const reloadWall = wall.reload;
  useEffect(() => {
    const t = window.setInterval(reloadWall, REFRESH_MS);
    return () => window.clearInterval(t);
  }, [reloadWall]);

  const can = abilities.data?.can;
  const save = async (fields: RecordFields): Promise<void> => {
    if (!current) return;
    setProblem(null);
    try {
      await call(archive.saveRecord, fields, { id: current });
      reloadAll();
    } catch (e) {
      setProblem(msg(e));
      throw e;
    }
  };
  const accept = async (): Promise<void> => {
    const rec = item.data?.record;
    if (!rec) return;
    setProblem(null);
    try {
      await call(features.decide, { decision: 'accept', note: '' }, { n: CATALOGUE_FEATURE, id: rec.resultId });
      reloadAll();
      // the next step: an accepted, dated, old-enough record opens to visitors in the Reading room
      toast('Record accepted. Once it is old enough to be public it shows in the Reading room.', {
        tone: 'ok',
        action: { label: 'Open the Reading room', onAction: () => navigate('/studio/reading-room') },
      });
    } catch (e) {
      setProblem(msg(e));
      throw e;
    }
  };
  const exportCsv = async (): Promise<void> => {
    try {
      const out = await call(archive.exportCatalogue, { collection: id });
      saveText(`${wall.data?.collection.name ?? 'Catalogue'} catalogue.csv`, catalogueCsv(out.rows));
    } catch (e) {
      setProblem(msg(e));
    }
  };
  const bulk = async (): Promise<void> => {
    setAsked(true);
    if (!me.engine.connected || !wall.data) return;
    try {
      const ids = items.filter((x) => x.state === 'none').map((x) => x.id);
      const out = await call(features.runJob, { fileIds: ids.slice(0, 50), options: {} }, { n: 152 });
      setBulkResult(out.job ? out.job.message || `Started on ${ids.slice(0, 50).length} items.` : 'Waiting for approval.');
    } catch (e) {
      setBulkResult(msg(e));
    }
  };

  return (
    <Loaded q={wall} feature={CATALOGUE_FEATURE} title="Collection">
      {(w) => (
        <Page
          title={`Collection: ${w.collection.name}`}
          sub={`${w.collection.reference ? `${w.collection.reference}. ` : ''}${w.total.toLocaleString('en')} ${w.total === 1 ? 'item' : 'items'} shown as a wall${me.sample ? ' (all sample)' : ''}`}
          crumbs={[{ label: 'Collections', to: '/studio/collections' }, { label: w.collection.name }]}
          actions={
            <>
              {level(1) !== 'Hidden' && level(1) !== 'View only' ? <AddFiles into={id} variant="ghost" onAdded={reloadAll} /> : null}
              {level(152) === 'Full' || level(152) === 'Limited' ? (
                <Button variant="ghost" icon="layers" onClick={() => void bulk()}>
                  Bulk process
                </Button>
              ) : null}
              {can?.export === 'allow' ? (
                <Button icon="download" onClick={() => void exportCsv()}>
                  Export catalogue
                </Button>
              ) : null}
            </>
          }
        >
          <div className={styles.layout}>
            <div>
              <Collection<WallItem>
                id="archive-collection"
                label={`Items in ${w.collection.name}`}
                items={items}
                getKey={(x) => x.id}
                getLabel={(x) => x.reference ?? x.title ?? x.name}
                defaultView="thumbs"
                columns={COLUMNS}
                onOpen={(x) => {
                  setPicked(x.id);
                  setProblem(null);
                }}
                renderCard={(x) => (
                  <CollectionCard
                    picture={contentUrl(x.id)}
                    title={x.title ?? x.name}
                    facts={[x.reference ?? 'No record yet', x.fields?.date ?? '', x.fields?.extent ?? ''].filter(Boolean)}
                    badge={x.id === current ? 'Showing' : STATE_WORD[x.state]}
                  />
                )}
                renderThumb={(x) => (
                  <CollectionThumb
                    picture={contentUrl(x.id)}
                    caption={x.reference ?? 'No record yet'}
                    {...(x.id === current ? { badge: 'Showing' } : x.state === 'accepted' ? {} : { badge: STATE_WORD[x.state] })}
                  />
                )}
              />
              {w.total > items.length ? (
                <p className={styles.more}>
                  Showing the first {items.length.toLocaleString('en')} of {w.total.toLocaleString('en')}. Search to find the others.
                </p>
              ) : null}
            </div>
            <div className={styles.side}>
              {item.data ? (
                <div className={styles.itemTools}>
                  <FileTools file={item.data.item} size="sm" />
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="file"
                    onClick={() => navigate(fileHome(item.data?.item ?? { id: '', kind: 'paper' }))}
                  >
                    Open the item
                  </Button>
                </div>
              ) : null}
              {item.data ? (
                <CataloguePanel
                  item={item.data.item}
                  record={item.data.record}
                  can={{
                    correct: can?.correct === 'allow' || can?.correct === 'limited',
                    approve: can?.approve === 'allow' || can?.approve === 'limited',
                  }}
                  meId={me.id}
                  stale={item.data.item.id !== current}
                  onSave={save}
                  onAccept={accept}
                  problem={problem}
                />
              ) : (
                <p className={styles.empty}>
                  {w.total
                    ? 'Choose an item to see its record.'
                    : 'This collection has no items yet. Use Add files at the top to bring some in.'}
                </p>
              )}
              <BulkPanel
                queued={w.counts.queued}
                done={w.counts.accepted}
                needChecking={w.counts.draft}
                asked={asked}
                engineConnected={me.engine.connected}
                result={bulkResult}
              />
              {level(152) === 'Full' || level(152) === 'Limited' ? (
                <EnginesPanel collectionId={id} pages={w.total} compareHref={`/studio/collections/${id}/compare`} />
              ) : null}
            </div>
          </div>
        </Page>
      )}
    </Loaded>
  );
}
