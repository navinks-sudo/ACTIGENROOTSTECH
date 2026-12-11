import type { ReactNode } from 'react';
import type { StudioProject } from '../../../../../shared/contract/studio.ts';
import { Meter } from '../../../motion/Meter.tsx';
import { Link, navigate } from '../../../router.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { cssVars } from '../../../ui/cssVars.ts';
import { When } from '../../../ui/When.tsx';
import { relativeTime } from '../../../time.ts';
import { useNow } from '../../../useNow.ts';
import { checkedPercent, initialsOf, kindWords, stepsFor } from './derive.ts';
import styles from './projects.module.css';

const cover = (p: StudioProject): string | null => (p.cover ? `/api/files/${p.cover}/content?inline=1` : null);
const attention = (p: StudioProject): ReactNode =>
  p.draftPages > 0 ? (
    <Chip tone="amber" icon="flag">{`${p.draftPages} to check`}</Chip>
  ) : (
    <Chip tone="ok" icon="check">
      Nothing waiting
    </Chip>
  );

/**
 * The projects in the three views. Table is the first one shown (the home-v2 design): hovering a row lights its steps one after
 * another and the bar of each row fills in turn. Grid shows a card for each project; Thumbnails is the picture-first wall.
 */
export function ProjectTable({ projects }: { projects: readonly StudioProject[] }): ReactNode {
  const now = useNow();
  const columns: Column<StudioProject>[] = [
    {
      id: 'name',
      header: 'Project',
      sortValue: (p) => p.name,
      cell: (p) => (
        <>
          <Link to={`/studio/projects/${p.id}`} className={styles.projectLink}>
            {p.name}
          </Link>
          <span className={styles.sub}>{kindWords(p.kinds)}</span>
        </>
      ),
    },
    {
      id: 'steps',
      header: 'Typical steps',
      phoneHidden: true,
      cell: (p) => (
        <span className={styles.flow}>
          {stepsFor(p.kinds).map((s, k, all) => (
            <span key={s} style={cssVars({ '--k': k })}>
              {s}
              {k < all.length - 1 ? ',' : ''}{' '}
            </span>
          ))}
        </span>
      ),
    },
    {
      id: 'files',
      header: 'Files',
      align: 'end',
      sortValue: (p) => p.files,
      sortWords: ['fewest first', 'most first'],
      cell: (p) => p.files.toLocaleString('en'),
    },
    {
      id: 'checked',
      header: 'Pages checked',
      sortValue: checkedPercent,
      sortWords: ['least first', 'most first'],
      cell: (p) => <Meter value={checkedPercent(p)} label={`${p.name}: pages checked`} delay={projects.indexOf(p) * 90 + 350} />,
    },
    {
      id: 'attention',
      header: 'Needs attention',
      sortValue: (p) => p.draftPages,
      sortWords: ['least first', 'most first'],
      cell: attention,
    },
    {
      id: 'last',
      header: 'Last activity',
      sortValue: (p) => p.lastActivity ?? '',
      sortWords: ['oldest first', 'newest first'],
      cell: (p) =>
        p.lastActivity ? (
          <When at={p.lastActivity} className={styles.lastWhen} focusable />
        ) : (
          <span className={styles.mut}>Nothing yet</span>
        ),
    },
    {
      id: 'lead',
      header: 'Lead',
      phoneHidden: true,
      sortValue: (p) => p.lead,
      cell: (p) =>
        p.lead ? (
          <span className={styles.avatar} title={p.lead}>
            <span aria-hidden="true">{initialsOf(p.lead)}</span>
            <span className={styles.srOnly}>{p.lead}</span>
          </span>
        ) : (
          <span className={styles.mut}>None yet</span>
        ),
    },
  ];
  return (
    <div className={styles.listBox}>
      <Collection
        id="studio-projects"
        label="Projects in this workspace"
        items={projects}
        getKey={(p) => p.id}
        getLabel={(p) => p.name}
        columns={columns}
        defaultView="table"
        onOpen={(p) => navigate(`/studio/projects/${p.id}`)}
        renderCard={(p) => (
          <CollectionCard
            icon="folder"
            picture={cover(p)}
            badge={attention(p)}
            title={p.name}
            facts={[
              `${p.files.toLocaleString('en')} ${p.files === 1 ? 'file' : 'files'}`,
              `${checkedPercent(p)}% checked`,
              kindWords(p.kinds),
              ...(p.lastActivity ? [`Last activity ${relativeTime(p.lastActivity, now)}`] : []),
            ]}
          />
        )}
        renderThumb={(p) => (
          <CollectionThumb icon="folder" picture={cover(p)} badge={p.draftPages > 0 ? attention(p) : null} caption={p.name} />
        )}
      />
    </div>
  );
}
