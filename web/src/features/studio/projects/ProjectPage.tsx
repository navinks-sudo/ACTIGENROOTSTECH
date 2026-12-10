import { useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { studio } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { EnginesPanel } from '../../engines/EnginesPanel.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { Table, type Column } from '../kit/Table.tsx';
import kit from '../kit/kit.module.css';
import type { StudioParams } from '../routes.ts';
import { kindWords } from './derive.ts';

type File = Out<typeof library.files>['files'][number];

/** S5-02: one project. Its files and how far they are checked, and the settings for how its pages are read (engines). */
export function ProjectPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const overview = useResource(() => call(studio.overview), `studio-project-${id}`);
  const files = useResource(() => call(library.files, { collection: id, limit: 100, offset: 0 }), `studio-project-files-${id}`);
  const me = useMe();
  const [tab, setTab] = useState('overview');
  const project = overview.data?.projects.find((p) => p.id === id);
  useCrumb(project?.name ?? 'Project');
  const mayCompare = me.platform['engines.compare.choose'] !== undefined && me.platform['engines.compare.choose'] !== 'Hidden';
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
              head: 'File',
              cell: (f) => (
                <Link className={kit.link} to={`/studio/files/${f.id}/read`}>
                  {f.name}
                </Link>
              ),
            },
            { id: 'kind', head: 'Kind', cell: (f) => kindWords([f.kind]) },
            { id: 'pages', head: 'Pages', end: true, cell: (f) => f.pages },
            { id: 'added', head: 'Added', cell: (f) => f.created.slice(0, 10) },
          ];
          return (
            <>
              <PageHeader
                title={p.name}
                sub={`${p.files} ${p.files === 1 ? 'file' : 'files'}, ${p.pages} ${p.pages === 1 ? 'page' : 'pages'}`}
                actions={
                  <Tabs
                    label="Project"
                    idBase="project"
                    value={tab}
                    onChange={setTab}
                    items={[{ id: 'overview', label: 'Overview' }, ...(mayCompare ? [{ id: 'config', label: 'Configuration' }] : [])]}
                  />
                }
              />
              {tab === 'config' && mayCompare ? (
                <Panel title="Configuration" aside={<Chip>Settings for this project</Chip>}>
                  <EnginesPanel collectionId={id} pages={p.pages} compareHref={`/studio/projects/${id}/compare`} />
                </Panel>
              ) : (
                <Panel title="Files">
                  <ProgressBar value={percent} label={`${p.checkedPages} of ${p.pages} pages checked`} showValue />
                  <Status q={files} rows={3}>
                    {(f) =>
                      f.files.length === 0 ? (
                        <p className={kit.empty}>No files in this project yet.</p>
                      ) : (
                        <Table rows={f.files} rowKey={(x) => x.id} columns={columns} caption={`Files in ${p.name}`} />
                      )
                    }
                  </Status>
                </Panel>
              )}
            </>
          );
        }}
      </Status>
    </div>
  );
}
