import { useMemo, useState, type ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../../shared/contract/features.ts';
import { call } from '../../../api.ts';
import { navigate } from '../../../router.tsx';
import { Meter } from '../../../motion/Meter.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import { CLAIM_GROUPS, SAMPLE_CLAIMS, type ClaimGroup, type Rule } from './data.ts';
import { Legend, TAG_TONE } from './Legend.tsx';
import styles from './catalogue.module.css';

interface Row {
  card: FeatureCard;
  group: ClaimGroup;
}
type Show = 'All' | ClaimGroup;
const GROUPS: readonly (readonly [ClaimGroup, readonly number[]])[] = [
  ['Documents', CLAIM_GROUPS.Documents],
  ['Photos', CLAIM_GROUPS.Photos],
  ['Films', CLAIM_GROUPS.Films],
  ['Tapes', CLAIM_GROUPS.Tapes],
];
const SHOWS: readonly Show[] = ['All', 'Documents', 'Photos', 'Films', 'Tapes'];
const RULE_TONE: Record<Rule, 'ok' | 'amber' | 'red'> = { 'Auto-accept': 'ok', Review: 'amber', 'Always a person': 'red' };
const tone = (c: number): 'ok' | 'amber' | 'red' => (c >= 0.85 ? 'ok' : c >= 0.5 ? 'amber' : 'red');

/** S5-34: what each AI feature claims, where it came from, how sure it is and who decides. Claims exist only when an engine has run; until then the list shows the features and says so. */
export function ClaimsPage(): ReactNode {
  useCrumb('Claims');
  const me = useMe();
  const { level, ready } = useStudio();
  const q = useResource(() => call(features.list, {}), `claims-${me.id}`);
  const [show, setShow] = useState<Show>('All');
  const rows = useMemo<Row[]>(() => {
    const byNo = new Map((q.data?.features ?? []).map((f) => [f.no, f] as const));
    return GROUPS.flatMap(([group, nos]) =>
      nos.flatMap((n) => {
        const card = byNo.get(n);
        return card && card.level !== 'Hidden' ? [{ card, group }] : [];
      }),
    );
  }, [q.data]);
  if (ready && level(156) === 'Hidden') return <Closed who="people who see the Studio reports" />;
  const shown = show === 'All' ? rows : rows.filter((r) => r.group === show);
  const sample = me.sample;
  const canRules = me.platform['roles.manage'] !== undefined && me.platform['roles.manage'] !== 'Hidden';
  const need = rows.filter((r) => SAMPLE_CLAIMS[r.card.no]?.rule === 'Always a person').length;
  const review = rows.filter((r) => SAMPLE_CLAIMS[r.card.no]?.rule === 'Review').length;
  const columns: Column<Row>[] = [
    { id: 'no', header: 'No.', sortValue: (r) => r.card.no, cell: (r) => <span className={styles.no}>{r.card.no}</span> },
    {
      id: 'feature',
      header: 'Feature',
      sortValue: (r) => r.card.name,
      cell: (r) => (
        <span className={styles.name}>
          <b>{r.card.name}</b>
          <small>{r.group}</small>
        </span>
      ),
    },
    {
      id: 'claim',
      header: 'What it claims',
      cell: (r) =>
        sample ? (SAMPLE_CLAIMS[r.card.no]?.claim ?? 'Nothing yet') : <span className={kit.mutInline}>Nothing claimed yet</span>,
    },
    {
      id: 'from',
      header: 'Where it came from',
      phoneHidden: true,
      cell: (r) => (sample ? (SAMPLE_CLAIMS[r.card.no]?.from ?? '') : <span className={kit.mutInline}>none</span>),
    },
    {
      id: 'conf',
      header: 'Confidence',
      sortValue: (r) => SAMPLE_CLAIMS[r.card.no]?.conf ?? 0,
      cell: (r) => {
        const c = SAMPLE_CLAIMS[r.card.no];
        return sample && c ? (
          <Meter value={c.conf * 100} label={`Confidence of ${r.card.name}, sample`} tone={tone(c.conf)} />
        ) : (
          <span className={kit.mutInline}>not measured</span>
        );
      },
    },
    {
      id: 'rule',
      header: 'Rule',
      phoneHidden: true,
      cell: (r) => {
        const c = SAMPLE_CLAIMS[r.card.no];
        return sample && c ? <Chip tone={RULE_TONE[c.rule]}>{c.rule}</Chip> : <Chip>A person decides</Chip>;
      },
    },
    { id: 'state', header: 'State', sortValue: (r) => r.card.tag, cell: (r) => <Chip tone={TAG_TONE[r.card.tag]}>{r.card.tag}</Chip> },
  ];
  return (
    <div className={kit.page}>
      <Status q={q} rows={8}>
        {() => (
          <>
            <PageHeader
              title="Understanding: what the AI claims, by feature"
              sub="Every claim names the place it came from, a confidence, and a rule: auto-accept, review, or always a person."
              actions={
                <>
                  {sample ? <Chip tone="amber">All numbers are samples</Chip> : null}
                  {canRules ? (
                    <Button variant="ghost" size="sm" icon="cog" onClick={() => navigate('/studio/rules')}>
                      Edit the rules
                    </Button>
                  ) : null}
                </>
              }
            />
            <div className={styles.filters} role="group" aria-label="Show features for">
              {SHOWS.map((g) => (
                <Chip key={g} selected={show === g} onClick={() => setShow(g)} tone={show === g ? 'teal' : 'neutral'}>
                  {g === 'All' ? `All ${rows.length}` : `${g} ${rows.filter((r) => r.group === g).length}`}
                </Chip>
              ))}
              <span className={styles.grow} />
              {sample ? (
                <>
                  <Chip tone="red">{need} need a person</Chip>
                  <Chip tone="amber">{review} to review</Chip>
                </>
              ) : null}
            </div>
            <Panel title="Claims by feature">
              {!sample ? (
                <NotConnected
                  what="Claims"
                  why="No reading engine is switched on, so no feature has claimed anything yet. The list shows each feature and where it stands. Every claim will be a draft that a person accepts."
                />
              ) : null}
              <Collection
                id="studio-claims"
                label="Claims by feature"
                items={shown}
                getKey={(r) => String(r.card.no)}
                getLabel={(r) => r.card.name}
                columns={columns}
                defaultView="table"
                onOpen={(r) => navigate(`/studio/tools/${r.card.no}`)}
                empty={<p className={kit.empty}>No feature of this kind is open to your role.</p>}
                renderCard={(r) => (
                  <CollectionCard
                    icon="sparkle"
                    badge={<Chip tone={TAG_TONE[r.card.tag]}>{r.card.tag}</Chip>}
                    title={r.card.name}
                    facts={[`Feature ${r.card.no}`, r.group, sample ? (SAMPLE_CLAIMS[r.card.no]?.claim ?? '') : 'nothing claimed yet']}
                  />
                )}
                renderThumb={(r) => (
                  <CollectionThumb
                    icon="sparkle"
                    badge={<Chip tone={TAG_TONE[r.card.tag]}>{r.card.tag}</Chip>}
                    caption={`${r.card.no} ${r.card.name}`}
                  />
                )}
              />
              <p className={kit.mutInline}>
                A claim with low confidence is never auto-accepted. A claim a person rejects is kept, with who rejected it and why.
              </p>
            </Panel>
            <Legend />
          </>
        )}
      </Status>
    </div>
  );
}
