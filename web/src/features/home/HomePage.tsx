import { useEffect, useState, type ReactNode } from 'react';
import { home as homeApi } from '../../../../shared/contract/home.ts';
import { call } from '../../api.ts';
import { t } from '../../messages.ts';
import { useMe } from '../../session.tsx';
import { StateView, useData } from '../../ui.tsx';
import { useEvery } from '../../useNow.ts';
import { AddAnything, type Added } from './AddAnything.tsx';
import { AreaTiles } from './AreaTiles.tsx';
import { Greeting } from './Greeting.tsx';
import { RecentStrip, type Landing } from './RecentStrip.tsx';
import { TimeRibbon } from './TimeRibbon.tsx';
import { WaitingCard } from './WaitingCard.tsx';
import styles from './Home.module.css';

/**
 * Home for a family or one person (S4-01 on a desktop, S4-16 on a phone). The person's own "now" at the top, their areas, and their
 * last two weeks as a ribbon of days. Every number, picture and time comes from the workspace; the page asks again every minute.
 */
export function HomePage(): ReactNode {
  const me = useMe();
  const key = `${me.id}-${me.spaceId ?? ''}`;
  const q = useData(() => call(homeApi.summary), `home-${key}`);
  const act = useData(() => call(homeApi.activity), `home-activity-${key}`);
  const [landing, setLanding] = useState<Landing | null>(null);
  const [updated, setUpdated] = useState(() => Date.now());
  const summary = q.data;
  useEffect(() => {
    if (summary) setUpdated(Date.now());
  }, [summary]);
  // A quiet refresh: a failed try keeps what is on screen (and its "Updated" time) instead of turning the page into an error.
  const { set: setSummary } = q;
  const { set: setAct } = act;
  useEvery(() => {
    call(homeApi.summary).then(setSummary, () => undefined);
    call(homeApi.activity).then(setAct, () => undefined);
  }, 60_000);
  const added = (a: Added): void => {
    const last = a.saved.at(-1);
    setLanding(last && a.from ? { id: last.id, from: a.from } : null);
    q.reload();
    act.reload();
  };
  const first = me.name.split(' ')[0] ?? me.name;
  return (
    <StateView q={q} rows={6}>
      {(d) => (
        <div className={styles.page}>
          <Greeting name={first} line={t('home.sub', { blurb: d.blurb || `${me.spaceName}.` })} sample={d.sample} updated={updated} />
          <div className={styles.grid}>
            <AddAnything onAdded={added} />
            <WaitingCard items={d.waiting} />
            <AreaTiles d={d} />
          </div>
          {act.data ? (
            <TimeRibbon events={act.data.events} onThisDay={act.data.onThisDay} />
          ) : act.status === 'error' ? (
            <p className={styles.quiet}>What happened lately could not load. It will try again in a minute.</p>
          ) : null}
          <RecentStrip items={d.recent} landing={landing} />
        </div>
      )}
    </StateView>
  );
}
