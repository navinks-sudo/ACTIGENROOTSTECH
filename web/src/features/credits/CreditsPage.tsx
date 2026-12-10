import { type ReactNode } from 'react';
import { credits } from '../../../../shared/contract/credits.ts';
import { RequestAccessCard } from '../../access.tsx';
import { call } from '../../api.ts';
import { agoText } from '../../format.ts';
import { StateView, useData } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import styles from './Credits.module.css';
import { SpentByKind } from './SpentByKind.tsx';

type Summary = ReturnType<typeof credits.summary.out.parse>;
type Entry = Summary['ledger'][number];
type Limit = Summary['limits'][number];

const WORD: Record<Entry['kind'], string> = { grant: 'Added', hold: 'Set aside', settle: 'Spent', release: 'Given back' };
/** The ledger's own reference (for example "open:61e" for the first grant) in plain words. */
const nameOf = (e: Entry): string => (e.ref.startsWith('open:') ? 'Starting credits' : e.ref || WORD[e.kind]);
const sign = (e: Entry): string => (e.kind === 'grant' || e.kind === 'release' ? `+${e.credits}` : `−${e.credits}`);

const ENTRY_COLUMNS: readonly Column<Entry>[] = [
  { id: 'what', header: 'What', cell: (e) => nameOf(e), sortValue: nameOf },
  {
    id: 'kind',
    header: 'Kind',
    cell: (e) => <Chip tone={e.kind === 'grant' ? 'ok' : 'neutral'}>{WORD[e.kind]}</Chip>,
    sortValue: (e) => e.kind,
    phoneHidden: true,
  },
  { id: 'who', header: 'Who', cell: (e) => e.who, phoneHidden: true },
  { id: 'when', header: 'When', cell: (e) => agoText(e.at), sortValue: (e) => e.at, sortWords: ['oldest first', 'newest first'] },
  { id: 'n', header: 'Credits', cell: sign, sortValue: (e) => e.credits, align: 'end' },
];
const LIMIT_COLUMNS: readonly Column<Limit>[] = [
  { id: 'who', header: 'Who', cell: (l) => <b>{l.label}</b>, sortValue: (l) => l.label, sortWords: ['A to Z', 'Z to A'] },
  { id: 'kind', header: 'Applies to', cell: (l) => (l.kind === 'role' ? 'Everyone with this role' : 'One person'), phoneHidden: true },
  { id: 'monthly', header: 'Each month', cell: (l) => (l.monthly > 0 ? l.monthly : 'No limit'), sortValue: (l) => l.monthly, align: 'end' },
  { id: 'spent', header: 'Used so far', cell: (l) => l.spent, sortValue: (l) => l.spent, align: 'end' },
];

/** Credits and plan: what is left, what a credit buys, and the recent entries. Buying more and changing plan are not connected, and the page says so. */
export function CreditsPage(): ReactNode {
  const q = useData(() => call(credits.summary), 'credits');
  return (
    <div className={styles.cols}>
      <div style={{ gridColumn: '1 / -1' }}>
        <PageHeader
          title="Credits & plan"
          sub="Credits pay for work that needs a reading engine. Adding files and looking at them is free."
        />
      </div>
      <StateView q={q} denied={(e) => <RequestAccessCard error={e} what="Credits & plan" />}>
        {(d) => {
          const limit = d.myLimit;
          const share = limit > 0 ? Math.min(1, d.spentThisMonth / limit) : 0;
          return (
            <>
              <div className={styles.main}>
                <section className={styles.panel} aria-labelledby="have-title">
                  <span id="have-title" className={styles.label}>
                    You have
                  </span>
                  <div className={styles.big}>
                    {d.available}
                    <small>{limit > 0 ? `credits left. Your limit is ${limit} a month.` : 'credits left'}</small>
                  </div>
                  {limit > 0 ? (
                    <div className={styles.bar} role="img" aria-label={`${d.spentThisMonth} of ${limit} credits used this month`}>
                      <span style={cssVars({ '--v': share })} />
                    </div>
                  ) : null}
                  <div className={styles.split}>
                    <span>{d.spentThisMonth} used this month</span>
                    <span>{d.reserved > 0 ? `${d.reserved} set aside for work in progress` : 'None set aside'}</span>
                  </div>
                </section>
                <section className={styles.panel} aria-labelledby="buys-title">
                  <h2 id="buys-title">What a credit buys</h2>
                  {d.prices.length === 0 ? (
                    <p>No prices are set yet.</p>
                  ) : (
                    <dl className={styles.prices}>
                      {d.prices.map((p) => (
                        <div key={p.kind}>
                          <dt>{p.label}</dt>
                          <dd>
                            {p.credits} {p.credits === 1 ? 'credit' : 'credits'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </section>
                <SpentByKind />
              </div>
              <div className={styles.side}>
                <NotConnected title="Buying credits and changing plan: not connected">
                  No payment service is switched on, so credits cannot be bought and a plan cannot be changed or cancelled here yet. Nothing
                  is charged.
                </NotConnected>
                <section aria-labelledby="recent-title">
                  <h2 id="recent-title" className={styles.h2}>
                    Recent
                  </h2>
                  <Collection<Entry>
                    id="credits-recent"
                    label="Recent credit entries"
                    items={d.ledger.slice(0, 20)}
                    defaultView="table"
                    getKey={(e) => String(e.id)}
                    getLabel={(e) => nameOf(e)}
                    columns={ENTRY_COLUMNS}
                    empty={<p>Nothing yet. Credits you add or spend show here.</p>}
                    renderCard={(e) => (
                      <CollectionCard
                        title={nameOf(e)}
                        icon="card"
                        badge={<Chip tone={e.kind === 'grant' ? 'ok' : 'neutral'}>{WORD[e.kind]}</Chip>}
                        facts={[sign(e), agoText(e.at), e.who].filter(Boolean)}
                      />
                    )}
                    renderThumb={(e) => <CollectionThumb caption={`${nameOf(e)} ${sign(e)}`} icon="card" />}
                  />
                </section>
                {d.canChange && d.limits.length > 0 ? (
                  <section aria-labelledby="limits-title">
                    <h2 id="limits-title" className={styles.h2}>
                      Monthly limits
                    </h2>
                    <Collection<Limit>
                      id="credits-limits"
                      label="Monthly limits"
                      mirrorUrl={false}
                      items={d.limits}
                      defaultView="table"
                      getKey={(l) => `${l.kind}:${l.subject}`}
                      getLabel={(l) => l.label}
                      columns={LIMIT_COLUMNS}
                      renderCard={(l) => (
                        <CollectionCard
                          title={l.label}
                          icon="user"
                          facts={[l.monthly > 0 ? `${l.monthly} a month` : 'No limit', `${l.spent} used`]}
                        />
                      )}
                      renderThumb={(l) => <CollectionThumb caption={l.label} icon="user" />}
                    />
                  </section>
                ) : null}
              </div>
            </>
          );
        }}
      </StateView>
    </div>
  );
}
