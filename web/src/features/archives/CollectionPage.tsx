import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { archive, CATALOGUE_FEATURE, type RecordFields } from '../../../../shared/contract/archive.ts';
import { features } from '../../../../shared/contract/features.ts';
import { ItemWall, type WallTile } from '../../motion/ItemWall.tsx';
import { Button } from '../../ui/Button.tsx';
import { BulkPanel } from './components/BulkPanel.tsx';
import { CataloguePanel } from './components/CataloguePanel.tsx';
import { Loaded, Page } from './components/Page.tsx';
import { catalogueCsv, saveText } from './csv.ts';
import { call, contentUrl, msg, useData, useLevel, useMe } from './data.ts';
import styles from './CollectionPage.module.css';

const WALL_SIZE = 96;
const REFRESH_MS = 30_000;

/** S5-26. A collection as a wall of its items; the chosen item's catalogue record beside it; and the running totals of the catalogue. */
export function CollectionPage({ id }: { id: string }): ReactNode {
  const me = useMe();
  const level = useLevel();
  const wall = useData(() => call(archive.wall, { collection: id, limit: WALL_SIZE, offset: 0 }), `wall-${id}`);
  const abilities = useData(() => call(features.detail, {}, { n: CATALOGUE_FEATURE }), 'catalogue-abilities');
  const [picked, setPicked] = useState<string | null>(null);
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
  const tiles: WallTile[] = items.map((x) => ({
    id: x.id,
    label: x.title ?? x.name,
    src: contentUrl(x.id),
    caption: x.reference ?? 'No record yet',
    ...(x.state === 'accepted' ? {} : { mark: x.state === 'draft' ? ('draft' as const) : ('none' as const) }),
  }));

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
              <ItemWall
                tiles={tiles}
                label={`Items in ${w.collection.name}`}
                selectedId={current}
                onSelect={(x) => {
                  setPicked(x);
                  setProblem(null);
                }}
              />
              {w.total > items.length ? (
                <p className={styles.more}>
                  Showing the first {items.length.toLocaleString('en')} of {w.total.toLocaleString('en')}. Search to find the others.
                </p>
              ) : null}
            </div>
            <div className={styles.side}>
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
                <p className={styles.empty}>{w.total ? 'Choose an item to see its record.' : 'This collection has no items yet.'}</p>
              )}
              <BulkPanel
                queued={w.counts.queued}
                done={w.counts.accepted}
                needChecking={w.counts.draft}
                asked={asked}
                engineConnected={me.engine.connected}
                result={bulkResult}
              />
            </div>
          </div>
        </Page>
      )}
    </Loaded>
  );
}
