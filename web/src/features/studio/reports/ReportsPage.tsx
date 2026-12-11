import type { ReactNode } from 'react';
import { studio, type StudioOverview, type StudioPerson } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { BarChart } from '../../../motion/BarChart.tsx';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Sparkline } from '../../../motion/Sparkline.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { StatTiles } from '../kit/StatTiles.tsx';
import { Status } from '../kit/Status.tsx';
import { saveText, toCsv } from '../kit/download.ts';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';
import { checkedPercent, initialsOf } from '../projects/derive.ts';

const DAY = 86_400_000;
const percent = (n: number): string => `${Math.round(n)}%`;

/** Files added on each of the last seven days: the difference between one day's total and the day before. */
export function addedPerDay(trend: readonly number[], today: number): { label: string; value: number }[] {
  return trend.slice(1).map((n, i) => ({
    label: new Date(today - (trend.length - 2 - i) * DAY).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' }),
    value: Math.max(0, n - (trend[i] ?? 0)),
  }));
}

/** The CSV a person can save: one block for projects, one for people. */
export function reportCsv(o: Pick<StudioOverview, 'projects' | 'people'>): string {
  return toCsv([
    ['Project', 'Files', 'Pages', 'Pages checked', 'Pages waiting for a check'],
    ...o.projects.map((p) => [p.name, p.files, p.pages, p.checkedPages, p.draftPages]),
    [],
    ['Person', 'Role', 'Files added', 'Pages typed'],
    ...o.people.map((p) => [p.name, p.roleLabel, p.filesAdded, p.pagesTyped]),
  ]);
}

/** S5-14: what has been added, checked and is waiting, counted from the records of the workspace. Nothing is estimated. */
export function ReportsPage(): ReactNode {
  useCrumb('Reports');
  const q = useResource(() => call(studio.overview, {}), 'studio-reports', 30_000);
  const columns: Column<StudioPerson>[] = [
    {
      id: 'name',
      header: 'Person',
      sortValue: (p) => p.name,
      cell: (p) => (
        <span className={layout.who}>
          <span className={layout.avatar} aria-hidden="true">
            {initialsOf(p.name)}
          </span>
          <b>{p.name}</b>
        </span>
      ),
    },
    { id: 'role', header: 'Role', sortValue: (p) => p.roleLabel, cell: (p) => p.roleLabel },
    {
      id: 'files',
      header: 'Files added',
      align: 'end',
      sortValue: (p) => p.filesAdded,
      sortWords: ['fewest first', 'most first'],
      cell: (p) => p.filesAdded,
    },
    {
      id: 'typed',
      header: 'Pages typed',
      align: 'end',
      sortValue: (p) => p.pagesTyped,
      sortWords: ['fewest first', 'most first'],
      cell: (p) => p.pagesTyped,
    },
  ];
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(o) => {
          const t = o.totals;
          const checked = t.pages === 0 ? 0 : Math.round((Math.min(t.checkedPages, t.pages) / t.pages) * 100);
          const perDay = addedPerDay(o.trend.files.slice(-8), Math.floor(Date.now() / DAY) * DAY);
          return (
            <>
              <PageHeader
                title="Reports"
                sub="Last 7 days, all projects you may see. Every number is counted from the records."
                actions={
                  <Button variant="ghost" icon="download" onClick={() => saveText('actigen-report.csv', reportCsv(o))}>
                    Download CSV
                  </Button>
                }
              />
              <StatTiles
                label="Numbers for all projects"
                items={[
                  {
                    id: 'pages',
                    value: t.pages,
                    label: 'pages in all projects',
                    art: <Sparkline values={o.trend.files} label="Files in the workspace, last 8 days" width={84} height={28} />,
                  },
                  { id: 'checked', value: checked, label: 'of pages checked by a person', format: percent },
                  {
                    id: 'waiting',
                    value: t.waiting,
                    label: 'waiting for a checker',
                    art: (
                      <Sparkline
                        values={o.trend.waiting}
                        label="Checks asked for each day, last 8 days"
                        tone="amber"
                        width={84}
                        height={28}
                      />
                    ),
                  },
                  { id: 'stuck', value: t.notConnected, label: 'runs not started (no reading engine)' },
                ]}
              />
              <div className={layout.equal}>
                <Panel title="Files added each day">
                  <BarChart data={perDay} title="Files added each day, last 7 days" unit=" files" />
                </Panel>
                <Panel title="Pages checked, by project">
                  {o.projects.length === 0 ? (
                    <p className={kit.empty}>No projects yet.</p>
                  ) : (
                    <div className={layout.field}>
                      {o.projects.map((p) => (
                        <ProgressBar
                          key={p.id}
                          value={checkedPercent(p)}
                          label={`${p.name}: ${p.checkedPages} of ${p.pages} pages`}
                          showValue
                        />
                      ))}
                      <p className={kit.mutInline}>
                        Queue now: {t.waiting} to check, {t.queued + t.running} running or waiting to start, {t.notConnected} not started.
                      </p>
                    </div>
                  )}
                </Panel>
              </div>
              <Panel title="People">
                <Collection
                  id="studio-reports-people"
                  label="People and what they did"
                  items={o.people}
                  getKey={(p) => p.id}
                  getLabel={(p) => p.name}
                  columns={columns}
                  defaultView="table"
                  renderCard={(p) => (
                    <CollectionCard
                      icon="user"
                      title={p.name}
                      facts={[p.roleLabel, `${p.filesAdded} files added`, `${p.pagesTyped} pages typed`]}
                    />
                  )}
                  renderThumb={(p) => <CollectionThumb icon="user" caption={`${p.name}: ${p.filesAdded} files`} />}
                />
              </Panel>
              <p className={kit.mutInline}>
                Time per page and a quality score are not shown: they are not recorded until a reading engine is connected.
              </p>
            </>
          );
        }}
      </Status>
    </div>
  );
}
