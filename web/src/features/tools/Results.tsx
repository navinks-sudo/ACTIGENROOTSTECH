// What has been saved on this feature: only drawn when there is something saved, so a fresh page is exactly the board's drawing.
import type { ReactNode } from 'react';
import type { Result } from '../../../../shared/contract/features.ts';
import { t } from '../../messages.ts';
import { useMe } from '../../session.tsx';
import { when } from '../../ui.tsx';
import { Chip, Collection, CollectionCard, CollectionThumb, type ChipTone, type Column } from '../../ui/index.ts';
import styles from './Tool.module.css';

const TONE: Readonly<Record<Result['state'], ChipTone>> = { accepted: 'ok', rejected: 'red', draft: 'amber' };
const ICON = 'file';
/** The words of a result: its text, or each field on its own line. */
const textOf = (r: Result): string =>
  typeof r.body.text === 'string'
    ? r.body.text
    : Object.entries(r.body)
        .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
        .join('\n');

export function ResultsCard({ results, feature }: { results: readonly Result[]; feature: number }): ReactNode {
  const me = useMe();
  const by = (r: Result): string => (r.source === 'engine' ? t('result.ai') : r.createdBy === me.id ? t('result.you') : t('result.person'));
  const state = (r: Result): ReactNode => <Chip tone={TONE[r.state]}>{t(`result.${r.state}`)}</Chip>;
  const columns: readonly Column<Result>[] = [
    { id: 'state', header: 'State', cell: state, sortValue: (r) => r.state },
    { id: 'text', header: 'Result', cell: (r) => <span className={styles.clamp}>{textOf(r)}</span> },
    { id: 'by', header: 'Made by', cell: by, sortValue: by, phoneHidden: true },
    { id: 'when', header: 'Saved', cell: (r) => when(r.created), sortValue: (r) => r.created, phoneHidden: true },
  ];
  return (
    <section className={styles.card} aria-label={t('task.results')}>
      <h2 className={styles.h5}>{t('task.results')}</h2>
      <Collection<Result>
        id={`tool-${feature}-results`}
        label={t('task.results')}
        items={results}
        mirrorUrl={false}
        defaultView="table"
        getKey={(r) => r.id}
        getLabel={(r) => textOf(r).slice(0, 60)}
        columns={columns}
        renderCard={(r) => <CollectionCard title={textOf(r).slice(0, 80)} icon={ICON} badge={state(r)} facts={[by(r), when(r.created)]} />}
        renderThumb={(r) => <CollectionThumb caption={textOf(r).slice(0, 60)} icon={ICON} badge={state(r)} />}
      />
    </section>
  );
}
