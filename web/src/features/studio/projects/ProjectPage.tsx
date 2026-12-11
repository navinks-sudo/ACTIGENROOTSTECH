import { useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { studio } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Link, navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, Dialog, type Column } from '../../../ui/index.ts';
import { Button } from '../../../ui/Button.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { EnginesPanel } from '../../engines/EnginesPanel.tsx';
import { ExportsPanel } from '../exports/ExportsPanel.tsx';
import { MembersPanel } from './MembersPanel.tsx';
import { RunsPanel } from './RunsPanel.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { TagsPanel } from './TagsPanel.tsx';
import { PROJECTS, useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { AddFiles } from '../kit/AddFiles.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import type { StudioParams } from '../routes.ts';
import { kindWords } from './derive.ts';

type File = Out<typeof library.files>['files'][number];
const TABS = ['overview', 'settings', 'tags', 'config', 'members', 'exports'];
const picture = (f: File): string | null => (f.mime.startsWith('image/') ? `/api/files/${f.id}/content?inline=1` : null);

/** S5-02: one project. Its files and how far they are checked, and the settings for how its pages are read (engines). */
export function ProjectPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const overview = useResource(() => call(studio.overview), `studio-project-${id}`);
  const files = useResource(() => call(library.files, { collection: id, limit: 100, offset: 0 }), `studio-project-files-${id}`);
  const me = useMe();
  const { level } = useStudio();
  // the address says which tab is open, so Back and Forward and a link to a tab all work
  const tab = TABS.includes(params.tab ?? '') ? (params.tab ?? 'overview') : 'overview';
  const [dirty, setDirty] = useState(false);
  const [leaveTo, setLeaveTo] = useState('');
  const go = (next: string): void => navigate(next === 'overview' ? `/studio/projects/${id}` : `/studio/projects/${id}/${next}`, true);
  // a tab change away from settings with changes not saved asks first
  const pick = (next: string): void => (dirty && next !== 'settings' ? setLeaveTo(next) : go(next));
  const project = overview.data?.projects.find((p) => p.id === id);
  useCrumb(project?.name ?? 'Project', [PROJECTS]);
  const mayCompare = me.platform['engines.compare.choose'] !== undefined && me.platform['engines.compare.choose'] !== 'Hidden';
  const shown = tab === 'config' && !mayCompare ? 'overview' : tab;
  const mayAdd = level(1) !== 'Hidden' && level(1) !== 'View only';
  return (
    <div className={kit.page}>
      <Status q={overview} rows={4}>
        {(o) => {
          const p = o.projects.find((x) => x.id === id);
          if (!p)
            return (
              <div role="alert">
                <h1 tabIndex={-1}>This project is not here.</h1>
                <Link className={kit.link} to="/studio/projects">
                  Back to the projects
                </Link>
              </div>
            );
          const percent = p.pages === 0 ? 0 : Math.round((Math.min(p.checkedPages, p.pages) / p.pages) * 100);
          const columns: Column<File>[] = [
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
              id: 'added',
              header: 'Added',
              sortValue: (f) => f.created,
              sortWords: ['oldest first', 'newest first'],
              cell: (f) => f.created.slice(0, 10),
            },
          ];
          return (
            <>
              <PageHeader
                title={p.name}
                sub={`${p.files} ${p.files === 1 ? 'file' : 'files'}, ${p.pages} ${p.pages === 1 ? 'page' : 'pages'}`}
                actions={
                  <>
                    {mayAdd ? (
                      <AddFiles
                        into={id}
                        onAdded={() => {
                          files.reload();
                          overview.reload();
                        }}
                      />
                    ) : null}
                    <div className={kit.tabsScroll}>
                      <Tabs
                        label="Project"
                        idBase="project"
                        value={shown}
                        onChange={pick}
                        items={[
                          { id: 'overview', label: 'Overview' },
                          { id: 'settings', label: 'Settings' },
                          { id: 'tags', label: 'Tags' },
                          ...(mayCompare ? [{ id: 'config', label: 'Reading engines' }] : []),
                          { id: 'members', label: 'Members' },
                          ...(level(151) !== 'Hidden' || level(144) !== 'Hidden' ? [{ id: 'exports', label: 'Exports' }] : []),
                        ]}
                      />
                    </div>
                  </>
                }
              />
              {shown === 'settings' ? (
                <SettingsPanel projectId={id} onDirty={setDirty} />
              ) : shown === 'tags' ? (
                <TagsPanel projectId={id} onSettings={() => pick('settings')} />
              ) : shown === 'members' ? (
                <MembersPanel projectId={id} projectName={p.name} people={o.people} />
              ) : shown === 'exports' ? (
                <ExportsPanel id={id} name={p.name} />
              ) : shown === 'config' ? (
                <Panel title="Reading engines" aside={<Chip>Which engine reads the pages</Chip>}>
                  <EnginesPanel collectionId={id} pages={p.pages} compareHref={`/studio/projects/${id}/compare`} />
                </Panel>
              ) : (
                <>
                  <Panel title="Files">
                    <ProgressBar value={percent} label={`${p.checkedPages} of ${p.pages} pages checked`} showValue />
                    <Status q={files} rows={3}>
                      {(f) =>
                        f.files.length === 0 ? (
                          <p className={kit.empty}>
                            No files in this project yet. Use Add files at the top of the page; each file then opens to read, repair and
                            check.
                          </p>
                        ) : (
                          <Collection
                            id="studio-project-files"
                            label={`Files in ${p.name}`}
                            items={f.files}
                            getKey={(x) => x.id}
                            getLabel={(x) => x.name}
                            columns={columns}
                            defaultView="table"
                            onOpen={(x) => navigate(`/studio/files/${x.id}/read`)}
                            renderCard={(x) => (
                              <CollectionCard
                                icon="file"
                                picture={picture(x)}
                                title={x.name}
                                facts={[kindWords([x.kind]), `${x.pages} ${x.pages === 1 ? 'page' : 'pages'}`]}
                              />
                            )}
                            renderThumb={(x) => <CollectionThumb icon="file" picture={picture(x)} caption={x.name} />}
                          />
                        )
                      }
                    </Status>
                  </Panel>
                  <RunsPanel projectId={id} />
                </>
              )}
            </>
          );
        }}
      </Status>
      <Dialog
        open={leaveTo !== ''}
        onClose={() => setLeaveTo('')}
        title="Leave without saving?"
        buttons={
          <>
            <Button variant="ghost" onClick={() => setLeaveTo('')}>
              Keep editing
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                const next = leaveTo;
                setLeaveTo('');
                setDirty(false);
                go(next);
              }}
            >
              Discard changes
            </Button>
          </>
        }
      >
        <p>Your changes to the settings are not saved yet. If you leave now they are lost.</p>
      </Dialog>
    </div>
  );
}
