import type { ReactNode } from 'react';
import type { z } from 'zod';
import { admin } from '../../../../shared/contract/admin.ts';
import { CountUp } from '../../motion/CountUp.tsx';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Chip, type ChipTone } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import styles from './admin/admin.module.css';
import { Loaded, NotConnected, Page } from './components/Page.tsx';
import { call, tableView, useData, useSession, when } from './data.ts';
import mine from './OperatorPage.module.css';

type Overview = z.output<typeof admin.operator.out>;
type Account = Overview['accounts'][number];
const TYPE: Record<Account['accountType'], string> = { individual: 'Individual', enterprise: 'Enterprise', archives: 'Archives' };
const STATE: Record<Account['state'], ChipTone> = { Healthy: 'ok', 'Turned off': 'neutral', 'Over quota': 'amber' };

/** S5-29: the platform overview for ACTIGEN staff. Names, counts and states only; a customer's own pages need the pass its Admin opens. Anyone else is told it is staff only. */
export function OperatorPage(): ReactNode {
  const q = useData(() => call(admin.operator), 'operator');
  return (
    <Page
      title="Platform admin"
      sub="ACTIGEN staff only. Customers never see this. It shows names and counts, never a customer’s files or records."
      actions={<Chip tone="teal">ACTIGEN staff</Chip>}
    >
      <Loaded q={q}>{(d) => <Body d={d} />}</Loaded>
    </Page>
  );
}

function Body({ d }: { d: Overview }): ReactNode {
  const t = d.tiles;
  const done = t.finishedLastHour + t.failedLastHour;
  const tiles: { name: string; value: number; unit: string; note: string }[] = [
    { name: 'Queue', value: t.waiting, unit: t.waiting === 1 ? 'file' : 'files', note: 'waiting or being worked on' },
    {
      name: 'Reading',
      value: done === 0 ? 0 : Math.round((t.finishedLastHour / done) * 100),
      unit: done === 0 ? '' : '% finished well',
      note: done === 0 ? 'no work finished in the last hour' : `${done} finished in the last hour`,
    },
    { name: 'Credits used', value: t.creditsToday, unit: '', note: 'today, all accounts' },
    { name: 'Problems', value: t.failedLastDay, unit: '', note: 'failed in the last day' },
  ];
  return (
    <div className={styles.stack}>
      <ul className={mine.tiles} aria-label="Platform figures">
        {tiles.map((x) => (
          <li key={x.name}>
            <Card as="div" className={styles.card}>
              <span className={styles.hint}>{x.name}</span>
              <b className={styles.big}>
                <CountUp value={x.value} />
                {x.unit ? ` ${x.unit}` : ''}
              </b>
              <span className={styles.hint}>{x.note}</span>
            </Card>
          </li>
        ))}
      </ul>
      <div className={mine.split}>
        <Accounts rows={d.accounts} />
        <div className={styles.stack}>
          <Card as="section" className={styles.card}>
            <h2 className={styles.h2}>Prices</h2>
            <ul className={styles.list}>
              {d.prices.map((p) => (
                <li key={p.kind}>
                  {p.label}: {p.credits} {p.credits === 1 ? 'credit' : 'credits'} {p.per === 'each' ? 'each' : `per ${p.per}`}
                </li>
              ))}
            </ul>
            <NotConnected what="Plan prices">
              Plan prices are not set and payments are not connected, so nothing is charged. These are the credit prices the platform uses.
            </NotConnected>
          </Card>
          <Card as="section" className={styles.card}>
            <h2 className={styles.h2}>Switches</h2>
            <NotConnected what="Platform switches">
              Switches for new sign-ups or optional features are not built yet. Nothing here can be turned on or off.
            </NotConnected>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Accounts({ rows }: { rows: Account[] }): ReactNode {
  const passes = useData(
    () =>
      call(admin.supportSpaces).then(
        (r) => r.spaces,
        () => [],
      ),
    'operator-passes',
  );
  const { enterSpace } = useSession();
  const pass = (id: string): { until: string } | undefined => passes.data?.find((p) => p.id === id);
  const open = (a: Account): ReactNode => {
    const p = pass(a.id);
    return p ? (
      <Button size="sm" variant="ghost" aria-label={`Open ${a.name} with the pass`} onClick={() => void enterSpace(a.id)}>
        Open with the pass
      </Button>
    ) : (
      <span className={styles.hint}>Needs a pass from its Admin</span>
    );
  };
  const columns: readonly Column<Account>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (a) => (
        <span>
          <b>{a.name}</b>
          <span className={styles.sub}>
            {TYPE[a.accountType]}
            {a.sample ? ', sample account' : ''}
          </span>
        </span>
      ),
      sortValue: (a) => a.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'type', header: 'Type', cell: (a) => TYPE[a.accountType], sortValue: (a) => a.accountType, phoneHidden: true },
    {
      id: 'files',
      header: 'Files',
      cell: (a) => a.files.toLocaleString('en'),
      sortValue: (a) => a.files,
      sortWords: ['fewest first', 'most first'],
      align: 'end',
      phoneHidden: true,
    },
    { id: 'people', header: 'People', cell: (a) => String(a.people), sortValue: (a) => a.people, align: 'end', phoneHidden: true },
    { id: 'state', header: 'State', cell: (a) => <Chip tone={STATE[a.state]}>{a.state}</Chip>, sortValue: (a) => a.state },
    { id: 'open', header: 'Pass', cell: open },
  ];
  return (
    <Card as="section" className={styles.card}>
      <h2 className={styles.h2}>Accounts</h2>
      <Collection<Account>
        id="operator-accounts"
        label="Accounts"
        items={rows}
        getKey={(a) => a.id}
        getLabel={(a) => a.name}
        columns={columns}
        defaultView={tableView()}
        renderCard={(a) => (
          <CollectionCard icon="layers" title={a.name} facts={[TYPE[a.accountType], `${a.files} files`, a.state]} actions={open(a)} />
        )}
        renderThumb={(a) => <CollectionThumb icon="layers" caption={`${a.name}, ${TYPE[a.accountType]}`} />}
        empty={<p>There are no accounts.</p>}
      />
      <p className={styles.hint}>
        <Icon name="lock" size={14} /> A pass lasts only as long as its Admin allowed ({passes.data?.length ?? 0} open now
        {passes.data?.[0] ? `, the next ends ${when(passes.data[0].until)}` : ''}). <Link to="/app/home">See the spaces you may open</Link>.
      </p>
    </Card>
  );
}
