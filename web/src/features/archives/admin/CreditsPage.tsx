import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { credits } from '../../../../../shared/contract/credits.ts';
import { CountUp } from '../../../motion/CountUp.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, tableView, useData, useToast, when } from '../data.ts';
import styles from './admin.module.css';

type Summary = z.output<typeof credits.summary.out>;
type Limit = Summary['limits'][number];
type Entry = Summary['ledger'][number];
const KIND: Record<Entry['kind'], string> = { grant: 'Given', hold: 'Set aside', settle: 'Used', release: 'Given back' };

/** S10-17: credits are used only when a connected engine does the work, so nothing is charged while none is. Limits are per role or per person. */
export function CreditsPage(): ReactNode {
  const q = useData(() => call(credits.summary), 'credits');
  return (
    <Page
      title="Credits and plan"
      sub="Credits are used only when a connected engine does the work. Nothing is charged while the engine is not connected."
    >
      <Loaded q={q}>{(d) => <Body d={d} reload={q.reload} />}</Loaded>
    </Page>
  );
}

function Body({ d, reload }: { d: Summary; reload: () => void }): ReactNode {
  const toast = useToast();
  const [lim, setLim] = useState<Record<string, string>>({});
  const set = async (l: Limit): Promise<void> => {
    try {
      await call(credits.setLimit, { subject: l.subject, monthly: Math.max(0, Math.round(Number(lim[l.subject] ?? l.monthly))) });
      toast('Saved. The change is written to the audit log.');
      reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const edit = (l: Limit): ReactNode =>
    d.canChange ? (
      <span className={styles.tools}>
        <input
          className={styles.input}
          type="number"
          min={0}
          aria-label={`Monthly limit for ${l.label}`}
          value={lim[l.subject] ?? String(l.monthly)}
          onChange={(e) => setLim((x) => ({ ...x, [l.subject]: e.target.value }))}
        />
        <Button size="sm" variant="ghost" aria-label={`Save the limit for ${l.label}`} onClick={() => void set(l)}>
          Save
        </Button>
      </span>
    ) : (
      <span>{l.monthly || 'No limit'}</span>
    );
  const limits: readonly Column<Limit>[] = [
    {
      id: 'who',
      header: 'Who',
      cell: (l) => (
        <span>
          <b>{l.label}</b> <span className={styles.sub}>{l.kind === 'role' ? 'role' : 'person'}</span>
        </span>
      ),
      sortValue: (l) => l.label,
    },
    { id: 'monthly', header: 'Monthly limit', cell: edit },
    { id: 'spent', header: 'Used', cell: (l) => String(l.spent), sortValue: (l) => l.spent, align: 'end' },
  ];
  const ledger: readonly Column<Entry>[] = [
    { id: 'at', header: 'When', cell: (e) => when(e.at), sortValue: (e) => e.at, sortWords: ['oldest first', 'newest first'] },
    { id: 'kind', header: 'What', cell: (e) => KIND[e.kind], sortValue: (e) => KIND[e.kind] },
    { id: 'credits', header: 'Credits', cell: (e) => String(e.credits), sortValue: (e) => e.credits, align: 'end' },
    { id: 'who', header: 'Who', cell: (e) => e.who, sortValue: (e) => e.who, phoneHidden: true },
  ];
  const stats: readonly { name: string; value: number; note?: string }[] = [
    { name: 'Balance', value: d.balance },
    { name: 'Set aside', value: d.reserved },
    { name: 'Available', value: d.available },
    { name: 'Used this month', value: d.spentThisMonth, note: d.myLimit > 0 ? `Your limit is ${d.myLimit}.` : 'No limit' },
  ];
  return (
    <div className={styles.stack}>
      <ul className={styles.stats} aria-label="Credits">
        {stats.map((s) => (
          <li key={s.name} className={styles.stat}>
            <span className={styles.hint}>{s.name}</span>
            <b className={styles.big}>
              <CountUp value={s.value} />
            </b>
            {s.note ? <span className={styles.hint}>{s.note}</span> : null}
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        <Icon name="alert" size={18} />
        <span>Buying credits is not built yet. Credits here are what your space was given.</span>
      </p>
      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>Monthly limits</h2>
        <Collection<Limit>
          id="archive-credit-limits"
          label="Monthly limits"
          items={d.limits}
          getKey={(l) => l.subject}
          getLabel={(l) => l.label}
          columns={limits}
          defaultView={tableView()}
          mirrorUrl={false}
          renderCard={(l) => (
            <CollectionCard
              icon="card"
              title={l.label}
              facts={[`Used ${l.spent}`, l.kind === 'role' ? 'Role' : 'Person']}
              actions={edit(l)}
            />
          )}
          renderThumb={(l) => <CollectionThumb icon="card" caption={`${l.label}: ${l.monthly || 'No limit'}`} />}
        />
        <p className={styles.hint}>A limit of 0 means no limit.</p>
      </Card>
      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>What things cost</h2>
        <ul className={styles.list}>
          {d.prices.map((p) => (
            <li key={p.kind}>
              {p.label}: {p.credits} {p.credits === 1 ? 'credit' : 'credits'} {p.per}
            </li>
          ))}
        </ul>
      </Card>
      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>History</h2>
        <Collection<Entry>
          id="archive-credit-history"
          label="Credit history"
          items={d.ledger}
          getKey={(e) => String(e.id)}
          getLabel={(e) => `${KIND[e.kind]} ${e.credits}`}
          columns={ledger}
          defaultView={tableView()}
          mirrorUrl={false}
          renderCard={(e) => <CollectionCard icon="history" title={`${KIND[e.kind]}: ${e.credits}`} facts={[e.who, when(e.at)]} />}
          renderThumb={(e) => <CollectionThumb icon="history" caption={`${KIND[e.kind]}, ${e.credits}`} />}
          empty={<p>No credits used yet.</p>}
        />
      </Card>
    </div>
  );
}
