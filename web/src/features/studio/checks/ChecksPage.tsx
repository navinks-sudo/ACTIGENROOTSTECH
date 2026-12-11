import type { ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';
import { EnginesPanel } from '../../engines/EnginesPanel.tsx';
import { navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { PROJECTS, useCrumb, useOpenFile } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import { featureWord } from '../kit/featureWord.ts';
import kit from '../kit/kit.module.css';
import { ago } from '../projects/derive.ts';
import type { StudioParams } from '../routes.ts';
import styles from './checks.module.css';

/** The rules that run on every page: checked twice, unsure words, languages, old scripts, registers to tables, and the rest. */
const CHECKS = [59, 57, 38, 39, 40, 41, 42, 48, 49, 55, 50];

/** S5-33: what is checked on one page. The rule list comes from the feature catalogue; what each rule found on this page is not shown until a reading engine runs it. */
export function ChecksPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const file = useResource(() => call(library.file, {}, { id }), `checks-file-${id}`);
  const list = useResource(() => call(features.list, {}), 'studio-checks-features');
  const me = useMe();
  useOpenFile(file.data?.file ?? null);
  useCrumb('Checks', file.data ? [PROJECTS, { label: file.data.file.name, to: `/studio/files/${file.data.file.id}/read` }] : [PROJECTS]);
  const mayCompare = me.platform['engines.compare.choose'] !== undefined && me.platform['engines.compare.choose'] !== 'Hidden';
  const rows = (list.data?.features ?? []).filter((f) => CHECKS.includes(f.no)).sort((a, b) => CHECKS.indexOf(a.no) - CHECKS.indexOf(b.no));
  const columns: Column<FeatureCard>[] = [
    { id: 'no', header: 'No.', align: 'end', phoneHidden: true, sortValue: (f) => f.no, cell: (f) => f.no },
    { id: 'name', header: 'Check', sortValue: (f) => f.name, cell: (f) => <b>{f.name}</b> },
    {
      id: 'state',
      header: 'State',
      sortValue: (f) => featureWord(f, me.engine.connected),
      cell: (f) => (
        <span className={styles.nowrap}>
          <StatusWord word={featureWord(f, me.engine.connected)} />
        </span>
      ),
    },
    { id: 'rule', header: 'What it does', phoneHidden: true, cell: (f) => f.subtitle },
  ];
  return (
    <div className={kit.page}>
      <Status q={file} rows={6}>
        {(d) => {
          const typed = d.pages.length;
          const waiting = d.pages.filter((p) => p.state === 'draft').length;
          const checked = typed - waiting;
          const last = d.pages.filter((p) => p.state === 'checked').sort((a, b) => b.at.localeCompare(a.at))[0];
          const shows = d.file.mime.startsWith('image/');
          return (
            <>
              <PageHeader
                title="Reading checks on this page"
                sub="The rules that can run on every page, and whether a checker must look."
              />
              <div className={styles.split}>
                <Panel title={`${d.file.name}, page view`}>
                  <div className={styles.view}>
                    {shows ? (
                      <img src={`/api/files/${d.file.id}/content?inline=1`} alt={`The first page of ${d.file.name}`} />
                    ) : (
                      <p>This file has no picture to show here.</p>
                    )}
                  </div>
                  <Button variant="ghost" icon="file" onClick={() => navigate(`/studio/files/${d.file.id}/read`)}>
                    Open the page
                  </Button>
                  <p className={kit.cap}>Boxes that show where each check found something appear when a reading engine runs the checks.</p>
                  <dl className={styles.facts}>
                    <div>
                      <dt>Pages with typed text</dt>
                      <dd>{typed}</dd>
                    </div>
                    <div>
                      <dt>Checked by a person</dt>
                      <dd>{checked}</dd>
                    </div>
                    <div>
                      <dt>Waiting for a checker</dt>
                      <dd>{waiting}</dd>
                    </div>
                    <div>
                      <dt>Last checked by</dt>
                      <dd>{last ? `${last.by}, ${ago(last.at, Date.now())}` : 'No one yet'}</dd>
                    </div>
                  </dl>
                </Panel>
                <Panel title="Checks">
                  <Status q={list} rows={5}>
                    {() => (
                      <Collection
                        id="studio-checks"
                        label="Reading checks"
                        items={rows}
                        getKey={(f) => String(f.no)}
                        getLabel={(f) => f.name}
                        columns={columns}
                        defaultView="table"
                        onOpen={(f) => navigate(`/studio/tools/${f.no}`)}
                        empty={<p>No reading checks are open to your role.</p>}
                        renderCard={(f) => (
                          <CollectionCard
                            icon="flag"
                            picture={null}
                            badge={<StatusWord word={featureWord(f, me.engine.connected)} />}
                            title={f.name}
                            facts={[f.subtitle]}
                          />
                        )}
                        renderThumb={(f) => <CollectionThumb icon="flag" picture={null} caption={f.name} />}
                      />
                    )}
                  </Status>
                </Panel>
              </div>
              {mayCompare && d.file.collectionId ? (
                <Panel title="Checked twice: choose the engines">
                  <p>
                    Two readers must agree before a word is trusted. Choose the extra engines for this page&apos;s project here, or open the
                    side-by-side view.
                  </p>
                  <EnginesPanel
                    collectionId={d.file.collectionId}
                    pages={Math.max(d.file.pages, 1)}
                    compareHref={`/studio/projects/${d.file.collectionId}/compare`}
                  />
                </Panel>
              ) : null}
            </>
          );
        }}
      </Status>
    </div>
  );
}
