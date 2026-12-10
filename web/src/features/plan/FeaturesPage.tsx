import { useMemo, useState, type ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../shared/contract/features.ts';
import { plan, type PlanSummary } from '../../../../shared/contract/plan.ts';
import { CATEGORIES, MEDIA, PLAN_ROWS, SAMPLE_TIER, sampleTotal, type Media } from '../../../../shared/samplePlan.ts';
import { ApiError, call } from '../../api.ts';
import { Link, navigate } from '../../router.tsx';
import { Modal } from '../../shell/Modal.tsx';
import { useMe } from '../../session.tsx';
import { ErrorState, msg, Skeleton, useData, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { featureRows, money, tierName, type FeatureRow } from './rows.ts';
import styles from './Plan.module.css';

const CATEGORY_ICON: readonly IconName[] = ['upload', 'wand', 'sound', 'sparkle', 'link', 'search', 'play', 'share', 'lock', 'building'];
const iconOf = (r: FeatureRow): IconName => CATEGORY_ICON[r.plan.category] ?? 'grid';
type Show = 'all' | 'on' | 'off';

const status = (r: FeatureRow): ReactNode =>
  r.on ? <Chip tone={r.addon ? 'teal' : 'ok'}>{r.addon ? 'Add-on on' : 'Included'}</Chip> : <Chip>{`${money(r.plan.price)}/mo`}</Chip>;

/** All features (individual spaces): what each one does, which plan has it, and whether it is on. A SAMPLE plan: the prices are placeholders and nothing is charged. It decides nothing about who may open a tool; the role does. */
export function FeaturesPage(): ReactNode {
  const me = useMe();
  const q = useData(
    async () => ({ s: await call(plan.summary, {}), cards: (await call(features.list, {})).features }),
    `features-${me.id}`,
  );
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <Skeleton rows={6} />;
  return <FeaturesView s={q.data.s} cards={q.data.cards} reload={q.reload} />;
}

function FeaturesView({ s, cards, reload }: { s: PlanSummary; cards: readonly FeatureCard[]; reload: () => void }): ReactNode {
  const me = useMe();
  const rows = useMemo(() => featureRows(s, cards), [s, cards]);
  const [text, setText] = useState('');
  const [show, setShow] = useState<Show>('all');
  const [media, setMedia] = useState<Media | null>(null);
  const [cat, setCat] = useState<number | null>(null);
  const [asking, setAsking] = useState<FeatureRow | null>(null);
  const onCount = rows.filter((r) => r.on).length;
  const shown = useMemo(() => {
    const w = text.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (show === 'all' || (show === 'on') === r.on) &&
        (!media || r.plan.media.includes(media)) &&
        (cat === null || r.plan.category === cat) &&
        (!w || `${r.plan.name} ${r.plan.blurb}`.toLowerCase().includes(w)),
    );
  }, [rows, text, show, media, cat]);
  const total = sampleTotal(s.planTier, new Set(s.addons));
  const askable = me.platform['requests.create'] === 'Full';

  const action = (r: FeatureRow): ReactNode => <span className={styles.act}>{act(r)}</span>;
  const act = (r: FeatureRow): ReactNode => {
    if (!r.card || r.card.level === 'Hidden')
      return askable ? (
        <Button size="sm" variant="ghost" onClick={() => navigate(`/app/request-access/${r.plan.no}`)}>
          Ask for access
        </Button>
      ) : (
        <span className={styles.muted}>Not part of your role</span>
      );
    return r.on ? (
      <Button size="sm" variant="ghost" onClick={() => navigate(r.card?.route ?? `/app/tools/${r.plan.no}`)}>
        Open
      </Button>
    ) : (
      <Button size="sm" variant="ghost" onClick={() => setAsking(r)}>
        Turn on
      </Button>
    );
  };
  const columns: readonly Column<FeatureRow>[] = [
    {
      id: 'name',
      header: 'Feature',
      cell: (r) => (
        <span className={styles.name}>
          <Icon name={iconOf(r)} size={18} />
          <span>
            <b>{r.plan.name}</b>
            <span className={styles.blurb}>{r.plan.blurb}</span>
          </span>
        </span>
      ),
      sortValue: (r) => r.plan.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'cat', header: 'Group', cell: (r) => CATEGORIES[r.plan.category], sortValue: (r) => r.plan.category, phoneHidden: true },
    {
      id: 'media',
      header: 'Works with',
      cell: (r) =>
        MEDIA.filter((m) => r.plan.media.includes(m.key))
          .map((m) => m.label)
          .join(', '),
      phoneHidden: true,
    },
    { id: 'from', header: 'Included from', cell: (r) => tierName(r.plan.tier), sortValue: (r) => r.plan.tier, phoneHidden: true },
    { id: 'status', header: 'Status', cell: status, sortValue: (r) => (r.on ? 0 : r.plan.price) },
    { id: 'action', header: 'Action', cell: action },
  ];
  const count = (c: number): string =>
    `${rows.filter((r) => r.plan.category === c && r.on).length} of ${PLAN_ROWS.filter((r) => r.category === c).length}`;
  return (
    <div>
      <PageHeader
        title="Features"
        sub={`${onCount} of ${rows.length} on in ${me.spaceName} \u00b7 ${tierName(s.planTier)} plan (sample)`}
        actions={
          <Button variant="ghost" icon="card" onClick={() => navigate('/app/plan')}>
            Plans
          </Button>
        }
      />
      {s.sample ? null : (
        <NotConnected>
          Billing is not connected, so this space has no real plan and nothing can be turned on. The list shows what the sample{' '}
          {tierName(SAMPLE_TIER)} plan would include.
        </NotConnected>
      )}
      <Card className={styles.summary}>
        <span>
          <b>{onCount} features on</b> &middot; {tierName(s.planTier)} plan + add-ons &middot; <Chip tone="amber">Sample prices</Chip>
        </span>
        <span className={styles.total}>{total === null ? 'By agreement' : `${money(total)} /mo`}</span>
        <Button size="sm" variant="ghost" onClick={() => navigate('/app/plan')}>
          Review plan
        </Button>
      </Card>
      <div className={styles.filters}>
        <SearchBox label="Find a feature" placeholder="Find a feature" value={text} onChange={setText} />
        <div className={styles.chips} role="group" aria-label="Show">
          {(['all', 'on', 'off'] as const).map((k) => (
            <Chip key={k} selected={show === k} onClick={() => setShow(k)}>
              {k === 'all' ? 'All' : k === 'on' ? 'On' : 'Not on yet'}
            </Chip>
          ))}
        </div>
        <div className={styles.chips} role="group" aria-label="Works with">
          {MEDIA.map((m) => (
            <Chip key={m.key} selected={media === m.key} onClick={() => setMedia(media === m.key ? null : m.key)}>
              {m.label}
            </Chip>
          ))}
        </div>
        <div className={styles.chips} role="group" aria-label="Group">
          {CATEGORIES.map((c, i) => (
            <Chip key={c} selected={cat === i} onClick={() => setCat(cat === i ? null : i)}>
              {`${c} \u00b7 ${count(i)} on`}
            </Chip>
          ))}
        </div>
      </div>
      <Collection<FeatureRow>
        id="features"
        label="Features"
        items={shown}
        defaultView="table"
        getKey={(r) => String(r.plan.no)}
        getLabel={(r) => r.plan.name}
        columns={columns}
        empty={<p>No feature matches. Try a simpler word or clear a filter.</p>}
        renderCard={(r) => (
          <CollectionCard
            title={r.plan.name}
            icon={iconOf(r)}
            badge={status(r)}
            facts={[CATEGORIES[r.plan.category] ?? '', `From ${tierName(r.plan.tier)}`]}
            actions={action(r)}
          />
        )}
        renderThumb={(r) => <CollectionThumb caption={r.plan.name} icon={iconOf(r)} badge={status(r)} />}
      />
      <p className={styles.note}>
        Sample prices. Nothing is charged. Which features are on here is a display only: who may open a tool is still decided by each
        person&rsquo;s role. See also <Link to="/app/tools">All tools</Link>.
      </p>
      {asking ? <TurnOn row={asking} s={s} onClose={() => setAsking(null)} onDone={reload} /> : null}
    </div>
  );
}

function TurnOn({ row, s, onClose, onDone }: { row: FeatureRow; s: PlanSummary; onClose: () => void; onDone: () => void }): ReactNode {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = (): void => {
    setBusy(true);
    call(plan.turnOn, { featureNo: row.plan.no }).then(
      () => {
        toast(`${row.plan.name} is on (sample add-on, nothing charged).`);
        onDone();
        onClose();
      },
      (e: unknown) => {
        setBusy(false);
        setErr(e instanceof ApiError ? e.message : msg(e));
      },
    );
  };
  return (
    <Modal title={`Turn on ${row.plan.name}`} onClose={onClose}>
      {!s.sample ? (
        <NotConnected>Billing is not connected, so nothing is turned on or charged here.</NotConnected>
      ) : !s.canTurnOn ? (
        <p>Only the person who manages the plan can turn a feature on. Ask them, or look at the plan to see what it adds.</p>
      ) : (
        <>
          <p>
            {row.plan.blurb} Sample price: <b>{money(row.plan.price)}/mo</b>. Nothing is charged. This only records a sample add-on for this
            space.
          </p>
          {err ? <p role="alert">{err}</p> : null}
        </>
      )}
      <div className={styles.dialogActions}>
        <Button variant="ghost" onClick={onClose}>
          {s.sample && s.canTurnOn ? 'Cancel' : 'Close'}
        </Button>
        {s.sample && s.canTurnOn ? (
          <Button state={busy ? 'loading' : 'idle'} onClick={go}>
            Turn on
          </Button>
        ) : null}
      </div>
    </Modal>
  );
}
