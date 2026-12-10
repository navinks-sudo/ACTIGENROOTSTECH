import { useMemo, useState, type ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../shared/contract/features.ts';
import { call } from '../../api.ts';
import { navigate } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Chip, type ChipTone } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { AREA_ICON, GROUPS, groupOfKey, type GroupId } from './groups.ts';
import styles from './Tools.module.css';

const TONE: Record<FeatureCard['tag'], ChipTone> = { Ready: 'ok', Preview: 'amber', Later: 'neutral' };
const tag = (f: FeatureCard): ReactNode => <Chip tone={TONE[f.tag]}>{f.tag}</Chip>;
const icon = (f: FeatureCard): IconName => AREA_ICON[f.area] ?? 'grid';

const COLUMNS: readonly Column<FeatureCard>[] = [
  {
    id: 'no',
    header: 'No.',
    cell: (f) => <span className={styles.no}>{f.no}</span>,
    sortValue: (f) => f.no,
    align: 'end',
    phoneHidden: true,
  },
  {
    id: 'name',
    header: 'Tool',
    cell: (f) => (
      <span className={styles.name}>
        <Icon name={icon(f)} size={18} />
        <b>{f.name}</b>
      </span>
    ),
    sortValue: (f) => f.name,
    sortWords: ['A to Z', 'Z to A'],
  },
  { id: 'what', header: 'What it does', cell: (f) => f.subtitle, phoneHidden: true },
  { id: 'state', header: 'State', cell: tag, sortValue: (f) => f.tag },
];

/** All tools: every tool the person's role may open, with its state (Ready, Preview or Later) in words. Opening one goes to its page. */
export function ToolsPage(): ReactNode {
  const q = useData(() => call(features.list, {}), 'tools-page');
  const [text, setText] = useState('');
  const [group, setGroup] = useState<GroupId | null>(null);
  const visible = useMemo(() => (q.data?.features ?? []).filter((f) => f.level !== 'Hidden'), [q.data]);
  const shown = useMemo(() => {
    const word = text.trim().toLowerCase();
    return visible.filter(
      (f) => (!group || groupOfKey(f.classKey) === group) && (!word || `${f.name} ${f.subtitle}`.toLowerCase().includes(word)),
    );
  }, [visible, text, group]);
  return (
    <div>
      <PageHeader title="All tools" sub="Pick what you want done. Preview and Later tools are marked, so nothing surprises you." />
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Collection<FeatureCard>
          id="tools"
          label="Tools"
          items={shown}
          loading={q.status === 'loading' && !q.data}
          defaultView="grid"
          getKey={(f) => String(f.no)}
          getLabel={(f) => f.name}
          columns={COLUMNS}
          onOpen={(f) => navigate(f.route)}
          empty={<p>No tool matches. Try a simpler word.</p>}
          toolbar={
            <>
              <SearchBox label="Find a tool" placeholder="Find a tool" value={text} onChange={setText} />
              <div className={styles.chips} role="group" aria-label="Show only">
                <Chip selected={group === null} onClick={() => setGroup(null)}>
                  All ({visible.length})
                </Chip>
                {GROUPS.map((g) => (
                  <Chip key={g.id} selected={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}>
                    {g.label}
                  </Chip>
                ))}
              </div>
            </>
          }
          renderCard={(f) => <CollectionCard title={f.name} icon={icon(f)} badge={tag(f)} facts={[f.subtitle]} />}
          renderThumb={(f) => <CollectionThumb caption={f.name} icon={icon(f)} badge={tag(f)} />}
        />
      )}
      <p className={styles.note}>
        Ready = works on your files. Preview = part works, or the result is a sample. Later = planned, not built.
      </p>
    </div>
  );
}
