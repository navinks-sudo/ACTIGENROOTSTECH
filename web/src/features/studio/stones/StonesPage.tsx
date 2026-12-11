import { useState, type ReactNode } from 'react';
import { library } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';
import { Meter } from '../../../motion/Meter.tsx';
import { Link, navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { Tabs } from '../../../ui/Tabs.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import { STONE_WORD, loadStones, type Stone, type StoneState } from './useStones.ts';
import kit from '../kit/kit.module.css';
import styles from './stones.module.css';

type Show = 'all' | StoneState;
const SHOWS: readonly { id: Show; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'needs-check', label: 'Needs check' },
  { id: 'checked', label: 'Checked' },
  { id: 'not-read', label: 'Not read' },
];
const TABS = [
  { id: 'stones', label: 'Stones' },
  { id: 'map', label: 'Map' },
  { id: 'config', label: 'Configuration' },
  { id: 'exports', label: 'Exports' },
] as const;
const TONE = { 'not-read': 'neutral', 'needs-check': 'amber', checked: 'ok' } as const;
const quote = (s: string): string => `"${s.replace(/"/g, '""')}"`;

/** S5-18: one cemetery project. Every photograph is a stone tile with what a person typed from it. Reading the carving itself and the map need engines that are not connected. */
export function StonesPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const { level, ready } = useStudio();
  // A cemetery is a project (a collection) whose photos are stones, so an old cemetery address carries the project's id.
  const q = useResource(async () => {
    const name = (await call(library.collections, {})).collections.find((c) => c.id === id)?.name;
    return name === undefined ? null : { name, ...(await loadStones(id)) };
  }, `stones-${id}`);
  if (ready && level(3) === 'Hidden') return <Closed who="people who may work on headstones" />;
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(d) =>
          d ? (
            <Stones id={id} name={d.name} stones={d.stones} total={d.total} />
          ) : (
            <div className={kit.problem} role="alert">
              <h1 tabIndex={-1}>This cemetery is not here.</h1>
              <p>The link may be old, or the project may have been removed or renamed.</p>
              <Link className={kit.link} to="/studio/projects">
                Go to the projects
              </Link>
            </div>
          )
        }
      </Status>
    </div>
  );
}

function Stones({ id, name, stones, total }: { id: string; name: string; stones: Stone[]; total: number }): ReactNode {
  useCrumb(name);
  const { level } = useStudio();
  const [tab, setTab] = useState<string>('stones');
  const [show, setShow] = useState<Show>('all');
  const count = (s: StoneState): number => stones.filter((x) => x.state === s).length;
  const shown = show === 'all' ? stones : stones.filter((x) => x.state === show);
  const checked = count('checked');
  const csv = (): void => {
    const rows = [
      'file,state,words_typed',
      ...stones.filter((s) => s.state === 'checked').map((s) => [quote(s.file.name), s.state, quote(s.text)].join(',')),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    a.download = `${name.replace(/[^\w-]+/g, '_')}-stones.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const open = (s: Stone): void => navigate(`/studio/stones/${s.file.id}/transcription`);
  const picture = (s: Stone): string => `/api/files/${s.file.id}/content?inline=1`;
  const columns: Column<Stone>[] = [
    { id: 'file', header: 'Stone', sortValue: (s) => s.file.name, cell: (s) => <b>{s.file.name}</b> },
    { id: 'state', header: 'Words', sortValue: (s) => s.state, cell: (s) => <Chip tone={TONE[s.state]}>{STONE_WORD[s.state]}</Chip> },
    {
      id: 'text',
      header: 'Typed from the stone',
      phoneHidden: true,
      cell: (s) => <span className={styles.line}>{s.text.split('\n')[0] || 'Nothing typed yet'}</span>,
    },
    { id: 'conf', header: 'Confidence', phoneHidden: true, cell: () => <span className={kit.mutInline}>not measured</span> },
  ];
  return (
    <>
      <PageHeader
        title={name}
        sub={`Cemetery project. ${total} ${total === 1 ? 'stone' : 'stones'} photographed${stones.length < total ? `, the first ${stones.length} are shown` : ''}.`}
        actions={
          <>
            <Button variant="ghost" icon="upload" onClick={() => navigate('/studio/intake')}>
              Add photos
            </Button>
            <Button
              icon="download"
              disabled={checked === 0}
              title={checked === 0 ? 'Mark a stone checked first.' : 'Download a table of the checked stones'}
              onClick={csv}
            >
              Export
            </Button>
          </>
        }
      />
      <Tabs items={TABS} value={tab} onChange={setTab} label="Cemetery project" idBase="stones" />
      <div className={styles.cols} role="tabpanel" aria-labelledby={`stones-tab-${tab}`}>
        <div className={styles.main}>
          {tab === 'stones' ? (
            <>
              <div className={styles.filters} role="group" aria-label="Show stones">
                {SHOWS.map((s) => (
                  <Chip key={s.id} selected={show === s.id} onClick={() => setShow(s.id)}>
                    {s.label}
                    {s.id === 'all' ? ` (${stones.length})` : ` (${count(s.id)})`}
                  </Chip>
                ))}
              </div>
              <Collection
                id="studio-stones"
                label="Stones"
                items={shown}
                getKey={(s) => s.file.id}
                getLabel={(s) => s.file.name}
                columns={columns}
                defaultView="grid"
                onOpen={open}
                empty="No stone matches this filter."
                renderCard={(s) => (
                  <CollectionCard
                    picture={picture(s)}
                    badge={<Chip tone={TONE[s.state]}>{STONE_WORD[s.state]}</Chip>}
                    title={s.file.name}
                    facts={[s.text.split('\n')[0] || 'Nothing typed yet']}
                  />
                )}
                renderThumb={(s) => (
                  <CollectionThumb
                    picture={picture(s)}
                    badge={<Chip tone={TONE[s.state]}>{STONE_WORD[s.state]}</Chip>}
                    caption={s.file.name}
                  />
                )}
              />
            </>
          ) : tab === 'map' ? (
            <NotConnected what="Map" why="Pins come from the place saved inside each photograph, and nothing reads that yet." />
          ) : tab === 'config' ? (
            <Panel title="Configuration">
              <p className={kit.mutInline}>How stones are read and cleaned is set in the headstone tool.</p>
              {level(3) !== 'Hidden' ? (
                <Button variant="ghost" onClick={() => navigate('/studio/tools/3')}>
                  Open headstone settings
                </Button>
              ) : null}
            </Panel>
          ) : (
            <ExportCard checked={checked} onCsv={csv} />
          )}
        </div>
        <aside className={styles.side} aria-label="Project summary">
          <Panel title="Cemetery">
            <dl className={styles.kv}>
              <dt>Name</dt>
              <dd>{name}</dd>
              <dt>Stones checked</dt>
              <dd>
                {checked} of {stones.length}
              </dd>
            </dl>
            <Meter value={stones.length ? Math.round((checked / stones.length) * 100) : 0} label="Stones checked by a person" />
          </Panel>
          {tab !== 'exports' ? <ExportCard checked={checked} onCsv={csv} /> : null}
          <p className={kit.mutInline}>
            Project id <span className={styles.mono}>{id.slice(0, 8)}</span>
          </p>
        </aside>
      </div>
    </>
  );
}

function ExportCard({ checked, onCsv }: { checked: number; onCsv: () => void }): ReactNode {
  return (
    <Panel title="Export">
      <ul className={styles.opts}>
        <li>CSV, one row per checked stone</li>
        <li className={kit.mutInline}>JSON with letter confidence: not connected</li>
        <li className={kit.mutInline}>Family tree file: made from the People page</li>
      </ul>
      <Button icon="download" disabled={checked === 0} onClick={onCsv}>
        {`Export ${checked} checked ${checked === 1 ? 'stone' : 'stones'}`}
      </Button>
    </Panel>
  );
}
