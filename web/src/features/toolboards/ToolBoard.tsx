import { useMemo, useState, type ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../shared/contract/features.ts';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { call, contentUrl } from '../../api.ts';
import { dayText } from '../../format.ts';
import { Link, navigate } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Chip, type ChipTone } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { TOOL_BOARDS } from './boards.ts';
import { Faces, Places, Research, TreeHints } from './extras.tsx';
import styles from './ToolBoard.module.css';

const TONE: Record<FeatureCard['tag'], ChipTone> = { Ready: 'ok', Preview: 'amber', Later: 'neutral' };
const FILE_ICON: Record<FileOut['kind'], IconName> = { paper: 'file', text: 'file', photo: 'image', tape: 'mic', film: 'video' };
const KIND_WORD: Record<FileOut['kind'], string> = { paper: 'Paper', text: 'Text', photo: 'Photo', tape: 'Recording', film: 'Film' };

const TOOL_COLUMNS: readonly Column<FeatureCard>[] = [
  {
    id: 'name',
    header: 'Tool',
    cell: (f) => (
      <span className={styles.name}>
        <span className={styles.no}>{f.no}</span>
        <b>{f.name}</b>
        {f.ai ? <Chip tone="teal">AI</Chip> : null}
      </span>
    ),
    sortValue: (f) => f.name,
    sortWords: ['A to Z', 'Z to A'],
  },
  { id: 'what', header: 'What it does', cell: (f) => f.subtitle, phoneHidden: true },
  { id: 'works', header: 'What works today', cell: (f) => f.statusNote, phoneHidden: true },
  { id: 'state', header: 'State', cell: (f) => <Chip tone={TONE[f.tag]}>{f.tag}</Chip>, sortValue: (f) => f.tag },
];

/** A screen made of tools (shoebox sorting, album pages, faces, the tree, places, research, stories). It lists the tools with their honest state, says plainly when the engine behind them is not connected, and shows the person's real files or records where those are the subject. */
export function ToolBoard({ board, fileId }: { board: string; fileId?: string }): ReactNode {
  const spec = TOOL_BOARDS[board];
  const me = useMe();
  const q = useData(async () => {
    const list = await call(features.list, {});
    const kinds = spec?.kinds ?? [];
    const lists = await Promise.all(kinds.map((kind) => call(library.files, { limit: 200, offset: 0, kind })));
    return { features: list.features, files: lists.flatMap((l) => l.files).sort((a, b) => b.created.localeCompare(a.created)) };
  }, board);
  const [text, setText] = useState('');
  const tools = useMemo(() => (q.data?.features ?? []).filter((f) => spec?.tools.includes(f.no) && f.level !== 'Hidden'), [q.data, spec]);
  const files = useMemo(() => {
    const word = text.trim().toLowerCase();
    return (q.data?.files ?? []).filter((f) => !word || f.name.toLowerCase().includes(word));
  }, [q.data, text]);
  if (!spec) return null;
  const needsEngine = !me.engine.connected && tools.some((f) => f.ai);

  const fileColumns: readonly Column<FileOut>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (f) => (
        <span className={styles.name}>
          <Icon name={FILE_ICON[f.kind]} size={18} />
          <b>{f.name}</b>
        </span>
      ),
      sortValue: (f) => f.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'kind', header: 'Format found', cell: (f) => KIND_WORD[f.kind], sortValue: (f) => f.kind, phoneHidden: true },
    {
      id: 'added',
      header: 'Added',
      cell: (f) => dayText(f.created),
      sortValue: (f) => f.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
  ];

  return (
    <div className={styles.stack}>
      <PageHeader
        title={spec.title}
        sub={spec.sub}
        actions={
          <Link to="/app/add" className="btn btn--primary">
            <Icon name="plus" size={16} /> Add anything
          </Link>
        }
      />
      {fileId ? (
        <p className={styles.note}>
          You came from one file. <Link to={`/app/files/${fileId}`}>Go back to it</Link>.
        </p>
      ) : null}
      {needsEngine ? (
        <NotConnected title="Reading and finding by AI: not connected">
          No reading engine is switched on, so nothing on this screen is made for you yet and nothing is charged. Each tool opens its own
          page, which says what works today.
        </NotConnected>
      ) : null}
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <>
          <section aria-labelledby="tools-title">
            <h2 id="tools-title" className={styles.h2}>
              Tools on this screen
            </h2>
            <Collection<FeatureCard>
              id={`${board}-tools`}
              label="Tools on this screen"
              items={tools}
              loading={q.status === 'loading' && !q.data}
              defaultView="table"
              mirrorUrl={!spec.kinds && !spec.extra}
              getKey={(f) => String(f.no)}
              getLabel={(f) => f.name}
              columns={TOOL_COLUMNS}
              onOpen={(f) => navigate(f.route)}
              empty={<p>Your role does not open any tool on this screen.</p>}
              renderCard={(f) => (
                <CollectionCard
                  title={f.name}
                  icon="wand"
                  badge={<Chip tone={TONE[f.tag]}>{f.tag}</Chip>}
                  facts={[f.subtitle, f.statusNote]}
                />
              )}
              renderThumb={(f) => <CollectionThumb caption={f.name} icon="wand" badge={<Chip tone={TONE[f.tag]}>{f.tag}</Chip>} />}
            />
          </section>
          {spec.kinds ? (
            <section aria-labelledby="files-title">
              <h2 id="files-title" className={styles.h2}>
                {spec.filesTitle ?? 'Your files'}
              </h2>
              <Collection<FileOut>
                id={board}
                label={spec.filesTitle ?? 'Your files'}
                items={files}
                loading={q.status === 'loading' && !q.data}
                defaultView="table"
                getKey={(f) => f.id}
                getLabel={(f) => f.name}
                columns={fileColumns}
                onOpen={(f) => navigate(`/app/files/${f.id}`)}
                empty={
                  <div className={styles.none}>
                    <p>{text ? 'Nothing matches. Clear the search to see everything.' : 'No files of this kind yet. Add the first one.'}</p>
                    {text ? null : (
                      <Link to="/app/add" className="btn btn--primary">
                        Add anything
                      </Link>
                    )}
                  </div>
                }
                toolbar={<SearchBox label="Search these files" placeholder="Search by name" value={text} onChange={setText} />}
                renderCard={(f) => (
                  <CollectionCard
                    title={f.name}
                    icon={FILE_ICON[f.kind]}
                    picture={f.mime.startsWith('image/') ? contentUrl(f.id) : null}
                    facts={[KIND_WORD[f.kind], dayText(f.created)]}
                  />
                )}
                renderThumb={(f) => (
                  <CollectionThumb
                    caption={f.name}
                    icon={FILE_ICON[f.kind]}
                    picture={f.mime.startsWith('image/') ? contentUrl(f.id) : null}
                  />
                )}
              />
            </section>
          ) : null}
          {spec.extra === 'faces' ? <Faces /> : null}
          {spec.extra === 'treehints' ? <TreeHints /> : null}
          {spec.extra === 'places' ? <Places /> : null}
          {spec.extra === 'research' ? <Research /> : null}
        </>
      )}
    </div>
  );
}
