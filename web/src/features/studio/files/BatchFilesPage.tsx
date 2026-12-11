import { useState, type ReactNode } from 'react';
import { studio, type StudioBatchFile } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { Link, navigate } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, Dialog, type Column } from '../../../ui/index.ts';
import { Tabs } from '../../../ui/Tabs.tsx';
import { PROJECTS, useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';
import type { StudioParams } from '../routes.ts';
import { kindWords } from '../projects/derive.ts';
import styles from './files.module.css';

type Filter = 'all' | 'review' | 'accepted';
const picture = (f: StudioBatchFile): string | null => (f.mime.startsWith('image/') ? `/api/files/${f.id}/content?inline=1` : null);
const state = (f: StudioBatchFile): { word: string; tone: 'amber' | 'ok' | 'neutral' } =>
  f.draftPages > 0
    ? { word: 'Needs review', tone: 'amber' }
    : f.pages > 0 && f.checkedPages >= f.pages
      ? { word: 'Accepted', tone: 'ok' }
      : { word: 'Not read yet', tone: 'neutral' };
const SETTINGS = ['Straighten the page', 'Remove stains', 'Contrast', 'Remove noise'] as const;

/** S5-07: the files of one batch as a wall of pictures. Pick some and see the window for applying the same settings to them. */
export function BatchFilesPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const q = useResource(() => call(studio.batch, {}, { id }), `studio-batch-${id}`);
  const [filter, setFilter] = useState<Filter>('all');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);
  useCrumb(
    'Files',
    q.data ? [PROJECTS, { label: `Batch of ${q.data.batch.featureName}`, to: `/studio/batches/${q.data.batch.id}` }] : [PROJECTS],
  );
  return (
    <div className={kit.page}>
      <Status q={q} rows={5}>
        {(d) => {
          const shown = d.files.filter(
            (f) => filter === 'all' || (filter === 'review' ? state(f).word === 'Needs review' : state(f).word === 'Accepted'),
          );
          const count = (w: string): number => d.files.filter((f) => state(f).word === w).length;
          const columns: Column<StudioBatchFile>[] = [
            {
              id: 'name',
              header: 'File',
              sortValue: (f) => f.name,
              cell: (f) => (
                <Link className={kit.link} to={`/studio/files/${f.id}/read`}>
                  {f.name}
                </Link>
              ),
            },
            { id: 'kind', header: 'Kind', sortValue: (f) => f.kind, cell: (f) => kindWords([f.kind]) },
            {
              id: 'pages',
              header: 'Pages',
              align: 'end',
              sortValue: (f) => f.pages,
              sortWords: ['fewest first', 'most first'],
              cell: (f) => f.pages,
            },
            {
              id: 'state',
              header: 'State',
              sortValue: (f) => state(f).word,
              cell: (f) => <Chip tone={state(f).tone}>{state(f).word}</Chip>,
            },
          ];
          return (
            <>
              <PageHeader
                title={`Files in ${d.batch.featureName}`}
                sub={`${d.files.length} ${d.files.length === 1 ? 'file' : 'files'}${d.hidden > 0 ? `, and ${d.hidden} you may not see` : ''}${d.project ? ` · ${d.project.name}` : ''}`}
                actions={
                  <>
                    <div className={kit.tabsScroll}>
                      <Tabs
                        label="Show"
                        idBase="batch-files"
                        value={filter}
                        onChange={(t) => (t === 'all' || t === 'review' || t === 'accepted') && setFilter(t)}
                        items={[
                          { id: 'all', label: `All (${d.files.length})` },
                          { id: 'review', label: `Needs review (${count('Needs review')})` },
                          { id: 'accepted', label: `Accepted (${count('Accepted')})` },
                        ]}
                      />
                    </div>
                    <Button variant="ghost" icon="list" onClick={() => navigate(`/studio/batches/${id}`)}>
                      See each step
                    </Button>
                    <Button icon="layers" disabled={picked.size === 0} onClick={() => setOpen(true)}>
                      Apply settings{picked.size > 0 ? ` (${picked.size})` : ''}
                    </Button>
                  </>
                }
              />
              <Panel title="Files">
                <Collection
                  id="studio-batch-files"
                  label={`Files in ${d.batch.featureName}`}
                  items={shown}
                  getKey={(f) => f.id}
                  getLabel={(f) => f.name}
                  columns={columns}
                  defaultView="thumbs"
                  selection={{ selected: picked, onChange: setPicked }}
                  onOpen={(f) => navigate(`/studio/files/${f.id}/read`)}
                  empty={<p>{filter === 'all' ? 'This batch has no files you may see.' : 'No file is in this state.'}</p>}
                  renderCard={(f) => (
                    <CollectionCard
                      icon="file"
                      picture={picture(f)}
                      badge={<Chip tone={state(f).tone}>{state(f).word}</Chip>}
                      title={f.name}
                      facts={[kindWords([f.kind]), `${f.pages} ${f.pages === 1 ? 'page' : 'pages'}`]}
                    />
                  )}
                  renderThumb={(f) => (
                    <CollectionThumb
                      icon="file"
                      picture={picture(f)}
                      badge={<Chip tone={state(f).tone}>{state(f).word}</Chip>}
                      caption={f.name}
                    />
                  )}
                />
              </Panel>
              <Dialog
                open={open}
                onClose={() => setOpen(false)}
                title={`Apply settings to ${picked.size} ${picked.size === 1 ? 'file' : 'files'}`}
                note="Nothing can be changed or re-run until a restoring engine is connected."
                buttons={
                  <>
                    <Button variant="ghost" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button disabled>Apply and re-run</Button>
                  </>
                }
              >
                <NotConnected
                  what="Restoring pages"
                  why="No restoring engine is switched on for this workspace yet, so these settings cannot be applied. Files that a person has already accepted would be left alone."
                />
                <ul className={styles.sliders} aria-label="Settings this window will copy (preview)">
                  {SETTINGS.map((s) => (
                    <li key={s} className={layout.field}>
                      <label>
                        <span>{s}</span>
                        <input type="range" min={0} max={100} defaultValue={50} disabled />
                      </label>
                    </li>
                  ))}
                </ul>
              </Dialog>
            </>
          );
        }}
      </Status>
    </div>
  );
}
