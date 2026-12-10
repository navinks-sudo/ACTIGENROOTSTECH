import type { ReactNode } from 'react';
import type { z } from 'zod';
import { credits } from '../../../../../shared/contract/credits.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { CountUp } from '../../../motion/CountUp.tsx';
import { ProgressBar } from '../../../motion/ProgressBar.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Link } from '../../../router.tsx';
import { Loaded } from '../components/Page.tsx';
import { call, tableView, useData, useMe } from '../data.ts';
import styles from './admin.module.css';
import mine from './UsagePanels.module.css';

type Summary = z.output<typeof credits.summary.out>;
type Role = Summary['limits'][number];
interface Invoice {
  id: string;
  date: string;
  amount: string;
}
const PLAN: Record<string, string> = { archives: 'Archives', enterprise: 'Enterprise', individual: 'Individual' };

/** Bytes in the words a person uses. */
export const size = (n: number): string =>
  n >= 1024 ** 3
    ? `${(n / 1024 ** 3).toFixed(1)} GB`
    : n >= 1024 ** 2
      ? `${(n / 1024 ** 2).toFixed(1)} MB`
      : `${Math.max(0, Math.round(n / 1024))} KB`;
const percent = (part: number, whole: number): number => (whole > 0 ? Math.min(100, (part / whole) * 100) : 0);

/** S5-17: credits left, storage, plan, credits used this month, invoices. Everything is read from the server; buying and invoices are not connected. */
export function UsageBody(): ReactNode {
  const q = useData(() => call(credits.summary), 'usage-credits');
  const quota = useData(
    () =>
      call(library.files, { limit: 1, offset: 0 }).then(
        (r) => r.quota,
        () => null,
      ),
    'usage-quota',
  );
  const me = useMe();
  return (
    <Loaded q={q}>
      {(d) => (
        <div className={styles.stack}>
          <ul className={mine.cards} aria-label="Usage">
            <li>
              <Card as="div" className={styles.card}>
                <span className={styles.hint}>Credits left</span>
                <b className={styles.big}>
                  <CountUp value={d.available} />
                </b>
                <ProgressBar
                  label={`${d.available.toLocaleString('en')} of ${d.balance.toLocaleString('en')} free`}
                  value={percent(d.available, d.balance)}
                />
                <span className={styles.hint}>
                  {d.reserved > 0 ? `${d.reserved.toLocaleString('en')} set aside for work in progress. ` : ''}
                  Nothing is charged while no engine is connected.
                </span>
              </Card>
            </li>
            <li>
              <Card as="div" className={styles.card}>
                <span className={styles.hint}>Storage</span>
                {quota.data ? (
                  <>
                    <b className={styles.big}>{size(quota.data.usedBytes)}</b>
                    <ProgressBar
                      label={`${size(quota.data.usedBytes)} of ${size(quota.data.limitBytes)} used`}
                      value={percent(quota.data.usedBytes, quota.data.limitBytes)}
                    />
                    <span className={styles.hint}>
                      {quota.data.usedFiles.toLocaleString('en')} of {quota.data.limitFiles.toLocaleString('en')} files
                    </span>
                  </>
                ) : (
                  <span className={styles.hint}>{quota.status === 'loading' ? 'Loading.' : 'Your role cannot see storage.'}</span>
                )}
              </Card>
            </li>
            <li>
              <Card as="div" className={styles.card}>
                <span className={styles.hint}>Plan</span>
                <b className={styles.big}>{PLAN[me.accountType ?? ''] ?? 'Your plan'}</b>
                <Chip tone="neutral" icon="alert">
                  Not connected
                </Chip>
                <span className={styles.hint}>Prices are not set and payments are not connected, so nothing is charged.</span>
              </Card>
            </li>
          </ul>
          <Card as="section" className={styles.card}>
            <h2 className={styles.h2}>Credits used this month, by role</h2>
            <RoleBars limits={d.limits.filter((l) => l.kind === 'role')} />
            <p className={styles.hint}>
              Limits for each role or person, prices and the full history are on <Link to="/admin/credits-by-role">Credits by role</Link>.
            </p>
          </Card>
          <Invoices />
        </div>
      )}
    </Loaded>
  );
}

function RoleBars({ limits }: { limits: readonly Role[] }): ReactNode {
  const top = Math.max(1, ...limits.map((l) => l.spent));
  const total = limits.reduce((n, l) => n + l.spent, 0);
  if (total === 0) return <p className={styles.empty}>No credits have been used this month.</p>;
  return (
    <ul className={mine.bars} aria-label="Credits used this month, by role">
      {limits.map((l) => (
        <li key={l.subject}>
          <ProgressBar label={`${l.label}: ${l.spent.toLocaleString('en')}`} value={percent(l.spent, top)} />
        </li>
      ))}
    </ul>
  );
}

/** Invoices need a payment service, which is not connected: the list is empty and says why. */
function Invoices(): ReactNode {
  const none: readonly Invoice[] = [];
  const columns: readonly Column<Invoice>[] = [
    { id: 'id', header: 'Invoice', cell: (i) => i.id },
    { id: 'date', header: 'Date', cell: (i) => i.date },
    { id: 'amount', header: 'Amount', cell: (i) => i.amount, align: 'end' },
  ];
  return (
    <Card as="section" className={styles.card}>
      <h2 className={styles.h2}>Invoices</h2>
      <Collection<Invoice>
        id="archive-invoices"
        label="Invoices"
        items={none}
        getKey={(i) => i.id}
        getLabel={(i) => i.id}
        columns={columns}
        defaultView={tableView()}
        mirrorUrl={false}
        renderCard={(i) => <CollectionCard icon="file" title={i.id} facts={[i.date, i.amount]} />}
        renderThumb={(i) => <CollectionThumb icon="file" caption={i.id} />}
        empty={
          <p className={styles.note}>
            <Icon name="alert" size={18} />
            <span>Not connected. Billing is not set up, so no invoices are made and none are sent by e-mail.</span>
          </p>
        }
      />
    </Card>
  );
}

/** The "Add credits" button of the canvas. Buying is not built, so it is switched off and says why. */
export function AddCredits(): ReactNode {
  return (
    <span className={mine.add}>
      <Button icon="plus" disabled aria-describedby="add-credits-why">
        Add credits
      </Button>
      <span id="add-credits-why" className={styles.hint}>
        Not connected: buying credits is not built.
      </span>
    </span>
  );
}
