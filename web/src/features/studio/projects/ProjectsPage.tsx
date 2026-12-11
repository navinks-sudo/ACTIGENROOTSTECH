import { useState, type ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { studio, type StudioBatch } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { Belt, type BeltItem } from '../../../motion/Belt.tsx';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { When } from '../../../ui/When.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { ToolLinks } from '../files/ToolCatalog.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { attentionFrom } from './derive.ts';
import { KpiTiles } from './KpiTiles.tsx';
import { NewProject } from './NewProject.tsx';
import { PageFlow } from './PageFlow.tsx';
import { ProjectTable } from './ProjectTable.tsx';
import { ActivityPanel, AttentionPanel } from './SidePanels.tsx';
import styles from './projects.module.css';

type Show = 'all' | 'mine' | 'archived';
const TABS = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Mine' },
  { id: 'archived', label: 'Archived' },
] as const;
const isShow = (v: string): v is Show => TABS.some((t) => t.id === v);
const BATCH_WORD: Record<StudioBatch['status'], string> = {
  not_connected: 'not started (no reading engine)',
  queued: 'waiting its turn',
  running: 'working',
  done: 'done',
  failed: 'did not finish',
};

/** S5-01. The Studio's first page: every project with its progress, what is running now, and what needs a person. */
export function ProjectsPage(): ReactNode {
  useCrumb('Projects');
  const me = useMe();
  const { level } = useStudio();
  const [show, setShow] = useState<Show>('all');
  const [making, setMaking] = useState(false);
  const overview = useResource(() => call(studio.overview, {}), 'studio-overview', 15_000);
  // Who is waiting to join is shown only to people who may invite; for everyone else the call is simply not made.
  const mayInvite = me.platform['members.invite'] !== undefined && me.platform['members.invite'] !== 'Hidden';
  const invites = useResource(() => (mayInvite ? call(admin.members, {}) : Promise.resolve(null)), 'studio-invites', 60_000);
  const waitingToJoin = invites.status === 'ready' && invites.data ? invites.data.invites.filter((i) => i.status === 'open').length : 0;
  const mayCreate = level(1) === 'Full' || level(1) === 'Limited';
  return (
    <Status q={overview} rows={8}>
      {(o) => {
        const mine = o.projects.filter((p) => p.lead === me.name);
        const list = show === 'mine' ? mine : show === 'all' ? o.projects : [];
        const belt: BeltItem[] = o.batches
          .filter((b) => b.status === 'running' || b.status === 'queued')
          .map((b) => ({
            id: b.id,
            label: `${b.featureName}: ${b.files} ${b.files === 1 ? 'file' : 'files'}`,
            detail: b.status === 'queued' ? 'Waiting its turn' : b.message || 'Working',
            tone: b.status === 'queued' ? 'amber' : 'teal',
          }));
        return (
          <div className={styles.page}>
            <PageHeader
              title="Projects"
              sub={`${o.projects.length} ${o.projects.length === 1 ? 'project' : 'projects'} in ${me.spaceName}${me.sample && !/sample/i.test(me.spaceName) ? ' (sample)' : ''}.`}
              actions={
                <>
                  <span className={styles.fresh} title="Checks again every 15 seconds">
                    <span className={styles.live} aria-hidden="true" />
                    <When at={overview.status === 'ready' ? overview.at : Date.now()} prefix="Updated" focusable />
                  </span>
                  <Tabs
                    items={TABS}
                    value={show}
                    onChange={(id) => isShow(id) && setShow(id)}
                    label="Which projects to show"
                    idBase="projects"
                  />
                  {mayCreate ? (
                    <Button icon="plus" iconMotion="spin" onClick={() => setMaking((v) => !v)}>
                      New project
                    </Button>
                  ) : null}
                </>
              }
            />
            {making ? (
              <NewProject
                onCancel={() => setMaking(false)}
                onDone={() => {
                  setMaking(false);
                  overview.reload();
                }}
              />
            ) : null}
            <KpiTiles totals={o.totals} trend={o.trend} />
            <ToolLinks title="Whole-project tools" nos={[151, 152, 153, 154, 155, 156, 144, 146, 96, 97, 108, 110, 133, 134, 142, 143]} />
            <Panel title="Where every page stands" aside={<span className={styles.mut}>The newest run of each page</span>}>
              <PageFlow states={o.pageStates} />
            </Panel>
            <Panel title="Batches" aside={<span className={styles.mut}>Each one is a run over some files</span>}>
              <Belt
                items={belt}
                label="Batches running now"
                empty="Nothing is running right now. A run you start shows up here while it works."
              />
              {o.batches.length > 0 ? (
                <ul className={styles.batchList} aria-label="Recent batches">
                  {o.batches.slice(0, 8).map((b) => (
                    <li key={b.id}>
                      <Link className={styles.batchLink} to={`/studio/batches/${b.id}`}>
                        {`Batch of ${b.featureName}`}
                      </Link>
                      <span className={styles.mut}>
                        {b.files} {b.files === 1 ? 'file' : 'files'}, {BATCH_WORD[b.status]}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {o.totals.notConnected > 0 ? (
                <NotConnected
                  what="Reading and restoring"
                  why={`${o.totals.notConnected} ${o.totals.notConnected === 1 ? 'run was' : 'runs were'} asked for, but no reading engine is switched on for this workspace yet, so nothing was started.`}
                />
              ) : null}
            </Panel>
            <div role="tabpanel" id="projects-panel" aria-labelledby={`projects-tab-${show}`}>
              {show === 'archived' ? (
                <Panel title="Archived projects">
                  <p className={styles.mut}>Projects cannot be archived yet, so there is nothing here.</p>
                </Panel>
              ) : list.length === 0 ? (
                <Panel title="Projects">
                  <p className={styles.empty}>
                    <Icon name="folder" size={22} />
                    {show === 'mine'
                      ? 'You have not added files to any project yet.'
                      : 'There are no projects yet. A project holds the files you work on together.'}
                  </p>
                </Panel>
              ) : (
                <ProjectTable projects={list} />
              )}
            </div>
            <div className={styles.two}>
              <AttentionPanel items={attentionFrom(o.projects, o.batches, waitingToJoin)} />
              <ActivityPanel />
            </div>
            <p className={styles.foot}>
              <Icon name="alert" size={14} />
              {me.sample ? 'This is a sample workspace: every name in it is made up. ' : ''}All numbers on this page are counted from the
              records in this workspace
              {o.unsorted > 0
                ? `, apart from ${o.unsorted} ${o.unsorted === 1 ? 'file' : 'files'} that ${o.unsorted === 1 ? 'is' : 'are'} not in a project yet`
                : ''}
              .
            </p>
          </div>
        );
      }}
    </Status>
  );
}
