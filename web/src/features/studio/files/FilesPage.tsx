import { useMemo, useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';
import { navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import type { IconName } from '../../../ui/Icon.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { SearchBox } from '../../../ui/SearchBox.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { AddFiles } from '../kit/AddFiles.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import { kindWords } from '../projects/derive.ts';
import styles from './files.module.css';
import { FileTools } from './ToolCatalog.tsx';
import { toolsFor } from './toolsFor.ts';

type File = Out<typeof library.files>['files'][number];
type Kind = File['kind'];
const KINDS: [Kind, string][] = [
  ['paper', 'Papers'],
  ['photo', 'Photos'],
  ['tape', 'Recordings'],
  ['film', 'Films'],
  ['text', 'Typed text'],
];
const ICON: Record<Kind, IconName> = { paper: 'file', photo: 'image', tape: 'mic', film: 'video', text: 'file' };
const picture = (f: File): string | null => (f.mime.startsWith('image/') ? `/api/files/${f.id}/content?inline=1` : null);

/** Every file of the organisation, across its projects: find one, open it, or start a tool on it. */
export function FilesPage(): ReactNode {
  useCrumb('Files');
  const me = useMe();
  const { level } = useStudio();
  const archive = me.accountType === 'archives';
  const group = archive ? 'collection' : 'project';
  // shortcut: loads the newest 200 files and filters them here; add server paging when a space holds more
  const files = useResource(() => call(library.files, { limit: 200, offset: 0 }), 'studio-files-all');
  const cols = useResource(() => call(library.collections, {}), 'studio-files-projects');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [project, setProject] = useState(() => new URLSearchParams(window.location.search).get('project') ?? '');
  const names = useMemo(() => new Map((cols.data?.collections ?? []).map((c) => [c.id, c.name])), [cols.data]);
  const mayAdd = level(1) !== 'Hidden' && level(1) !== 'View only';
  const columns: Column<File>[] = [
    {
      id: 'name',
      header: 'File',
      sortValue: (f) => f.name,
      cell: (f) => (
        <span className={styles.nameCell}>
          {picture(f) ? <img src={picture(f) ?? ''} alt="" loading="lazy" className={styles.mini} /> : null}
          <b>{f.name}</b>
        </span>
      ),
    },
    { id: 'kind', header: 'Kind', sortValue: (f) => f.kind, cell: (f) => kindWords([f.kind]) },
    {
      id: 'project',
      header: archive ? 'Collection' : 'Project',
      sortValue: (f) => names.get(f.collectionId ?? '') ?? '',
      cell: (f) => names.get(f.collectionId ?? '') ?? <span className={kit.mutInline}>Not in a {group}</span>,
    },
    { id: 'pages', header: 'Pages', align: 'end', sortValue: (f) => f.pages, cell: (f) => f.pages },
    {
      id: 'added',
      header: 'Added',
      sortValue: (f) => f.created,
      sortWords: ['oldest first', 'newest first'],
      cell: (f) => f.created.slice(0, 10),
    },
    { id: 'do', header: 'Open with', cell: (f) => <Tools f={f} /> },
  ];
  return (
    <div className={kit.page}>
      <PageHeader
        title="Files"
        sub={`Every file in ${me.spaceName}, across all ${archive ? 'collections' : 'projects'}. Open one to read, repair or check it.`}
        actions={mayAdd ? <AddFiles into={project} onAdded={() => files.reload()} /> : null}
      />
      <Panel
        title="All files"
        aside={files.data ? <Chip>{`${files.data.total} ${files.data.total === 1 ? 'file' : 'files'}`}</Chip> : null}
      >
        <div className={styles.filters}>
          <SearchBox label="Find a file by name" value={q} onChange={setQ} />
          <label className={styles.filter}>
            <span>Kind</span>
            <select className={kit.select} value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">All kinds</option>
              {KINDS.map(([k, w]) => (
                <option key={k} value={k}>
                  {w}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.filter}>
            <span>{archive ? 'Collection' : 'Project'}</span>
            <select className={kit.select} value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">All {archive ? 'collections' : 'projects'}</option>
              {(cols.data?.collections ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Status q={files} rows={4}>
          {(d) => {
            const needle = q.trim().toLowerCase();
            const shown = d.files.filter(
              (f) =>
                (!needle || f.name.toLowerCase().includes(needle)) &&
                (!kind || f.kind === kind) &&
                (!project || f.collectionId === project),
            );
            if (d.files.length === 0)
              return (
                <p className={kit.empty}>
                  No files yet. Files you add show here, ready to read, repair and check.{' '}
                  {mayAdd ? 'Use Add files at the top of the page.' : 'Someone who may add files has not added any yet.'}
                </p>
              );
            return (
              <>
                <Collection
                  id="studio-files"
                  label="Files"
                  items={shown}
                  getKey={(f) => f.id}
                  getLabel={(f) => f.name}
                  columns={columns}
                  defaultView="thumbs"
                  hrefOf={(f) => toolsFor(f)[0]?.to ?? `/studio/files/${f.id}/read`}
                  empty={
                    <p className={kit.empty}>
                      No file matches.{' '}
                      <button
                        type="button"
                        className={styles.clear}
                        onClick={() => {
                          setQ('');
                          setKind('');
                          setProject('');
                        }}
                      >
                        Show every file
                      </button>
                    </p>
                  }
                  renderCard={(f) => (
                    <CollectionCard
                      icon={ICON[f.kind]}
                      picture={picture(f)}
                      title={f.name}
                      facts={[kindWords([f.kind]), names.get(f.collectionId ?? '') ?? `Not in a ${group}`]}
                      actions={<Tools f={f} few />}
                    />
                  )}
                  renderThumb={(f) => <CollectionThumb icon={ICON[f.kind]} picture={picture(f)} caption={f.name} />}
                />
                {d.total > d.files.length ? (
                  <p className={kit.mutInline}>
                    Showing the newest {d.files.length} of {d.total}. Use the search at the top of the page to find an older file.
                  </p>
                ) : null}
              </>
            );
          }}
        </Status>
      </Panel>
    </div>
  );
}

/** The buttons that open a file in a tool. `few` keeps a card to the two most likely. */
function Tools({ f, few = false }: { f: File; few?: boolean }): ReactNode {
  const list = toolsFor(f);
  return (
    <span className={kit.rowActions}>
      {(few ? list.slice(0, 1) : list.slice(0, 2)).map((t, i) => (
        <Button key={t.to} size="sm" variant={i === 0 ? 'primary' : 'ghost'} onClick={() => navigate(t.to)}>
          {t.label}
        </Button>
      ))}
      <FileTools file={f} size="sm" />
    </span>
  );
}
