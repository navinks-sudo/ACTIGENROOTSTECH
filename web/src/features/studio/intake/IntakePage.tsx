import type { ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../../shared/contract/features.ts';
import { studio, type StudioBatch } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { Link, navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { StatTiles } from '../kit/StatTiles.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';
import { ago } from '../projects/derive.ts';

/** The ways things come in: microfilm reels, tapes and films, whole books, shoeboxes, hands-free capture, album pages, fronts and backs. */
const CAPTURE = [4, 5, 9, 10, 11, 12, 13];
interface Line {
  card: FeatureCard;
  last: StudioBatch | null;
}
const STATE: Record<FeatureCard['status'], { word: string; tone: ChipTone }> = {
  built: { word: 'Working', tone: 'ok' },
  built_except_ai: { word: 'Needs the reading engine', tone: 'amber' },
  not_built: { word: 'Preview', tone: 'amber' },
};
const BATCH: Record<StudioBatch['status'], string> = {
  not_connected: 'Not started: no reading engine',
  queued: 'Waiting its turn',
  running: 'Working',
  done: 'Done',
  failed: 'Did not finish',
};

/** S5-32: every way something arrives, with the latest batch of each. Rows and counts come from the records; what an engine would make from a batch is not shown until one is connected. */
export function IntakePage(): ReactNode {
  useCrumb('Intake');
  const list = useResource(() => call(features.list, {}), 'studio-intake-features');
  const overview = useResource(() => call(studio.overview, {}), 'studio-intake-overview', 20_000);
  const now = Date.now();
  const columns: Column<Line>[] = [
    { id: 'no', header: 'No.', align: 'end', phoneHidden: true, sortValue: (l) => l.card.no, cell: (l) => l.card.no },
    {
      id: 'name',
      header: 'Way in',
      sortValue: (l) => l.card.name,
      cell: (l) => (
        <span>
          <b>{l.card.name}</b>
          <br />
          <span className={kit.mutInline}>{l.card.subtitle}</span>
        </span>
      ),
    },
    {
      id: 'last',
      header: 'Latest batch',
      sortValue: (l) => l.last?.created ?? '',
      sortWords: ['oldest first', 'newest first'],
      cell: (l) =>
        l.last ? (
          <span>
            <Link className={kit.link} to={`/studio/batches/${l.last.id}`}>
              {l.last.files} {l.last.files === 1 ? 'file' : 'files'}, {ago(l.last.created, now)}
            </Link>
            <br />
            <span className={kit.mutInline}>{BATCH[l.last.status]}</span>
          </span>
        ) : (
          <span className={kit.mutInline}>No batch yet</span>
        ),
    },
    {
      id: 'state',
      header: 'State',
      sortValue: (l) => STATE[l.card.status].word,
      cell: (l) => <Chip tone={STATE[l.card.status].tone}>{STATE[l.card.status].word}</Chip>,
    },
    {
      id: 'open',
      header: 'Open',
      phoneHidden: true,
      cell: (l) => (
        <Link className={kit.link} to={`/studio/tools/${l.card.no}`}>
          Open
        </Link>
      ),
    },
  ];
  return (
    <div className={kit.page}>
      <Status q={list} rows={5}>
        {(f) => (
          <Status q={overview} rows={5}>
            {(o) => {
              const lines: Line[] = CAPTURE.flatMap((n) => {
                const card = f.features.find((c) => c.no === n);
                return card && card.level !== 'Hidden' ? [{ card, last: o.batches.find((b) => b.featureNo === n) ?? null }] : [];
              });
              const today = o.batches.filter((b) => Date.now() - Date.parse(b.created) < 86_400_000 && CAPTURE.includes(b.featureNo));
              return (
                <>
                  <PageHeader
                    title="Capture and intake"
                    sub="Everything that arrives by reel, tape, book, shoebox, album page or phone. Each way in shows its latest batch."
                    actions={
                      <Button icon="upload" iconMotion="nudge" onClick={() => navigate('/app/tools/1')}>
                        Add files
                      </Button>
                    }
                  />
                  <StatTiles
                    label="Numbers for intake"
                    items={[
                      { id: 'today', value: today.length, label: 'batches started today' },
                      { id: 'files', value: today.reduce((n, b) => n + b.files, 0), label: 'files in those batches' },
                      { id: 'wait', value: o.totals.waiting, label: 'items need a person' },
                      { id: 'stuck', value: o.totals.notConnected, label: 'not started (no reading engine)' },
                    ]}
                  />
                  <Panel title="Ways in">
                    <Collection
                      id="studio-intake"
                      label="Ways files come in"
                      items={lines}
                      getKey={(l) => String(l.card.no)}
                      getLabel={(l) => l.card.name}
                      columns={columns}
                      defaultView="table"
                      onOpen={(l) => navigate(`/studio/tools/${l.card.no}`)}
                      renderCard={(l) => (
                        <CollectionCard
                          icon="upload"
                          badge={<Chip tone={STATE[l.card.status].tone}>{STATE[l.card.status].word}</Chip>}
                          title={l.card.name}
                          facts={[l.last ? `${l.last.files} files, ${ago(l.last.created, now)}` : 'No batch yet']}
                        />
                      )}
                      renderThumb={(l) => <CollectionThumb icon="upload" caption={l.card.name} />}
                    />
                  </Panel>
                  <div className={layout.equal}>
                    <NotConnected
                      what="Splitting album pages"
                      why="Finding each photo on a page needs a reading engine, and none is switched on for this workspace yet."
                    />
                    <NotConnected
                      what="Hands-free capture"
                      why="Voice commands are not connected, so nothing is heard or logged. No audio is ever kept."
                    />
                  </div>
                </>
              );
            }}
          </Status>
        )}
      </Status>
    </div>
  );
}
