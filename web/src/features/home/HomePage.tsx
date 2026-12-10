import { useState, type ReactNode } from 'react';
import { home as homeApi } from '../../../../shared/contract/home.ts';
import { call } from '../../api.ts';
import { t } from '../../messages.ts';
import { useMe } from '../../session.tsx';
import { StateView, useData } from '../../ui.tsx';
import { AddAnything, type Added } from './AddAnything.tsx';
import { AreaTiles } from './AreaTiles.tsx';
import { Greeting } from './Greeting.tsx';
import { RecentStrip, type Landing } from './RecentStrip.tsx';
import { WaitingCard } from './WaitingCard.tsx';
import styles from './Home.module.css';

/** Home for a family or one person (S4-01 on a desktop, S4-16 on a phone), in the new motion design the owner approved on 10 Dec. Every number and picture comes from the workspace. */
export function HomePage(): ReactNode {
  const me = useMe();
  const q = useData(() => call(homeApi.summary), `home-${me.id}-${me.spaceId ?? ''}`);
  const [landing, setLanding] = useState<Landing | null>(null);
  const added = (a: Added): void => {
    const last = a.saved.at(-1);
    setLanding(last && a.from ? { id: last.id, from: a.from } : null);
    q.reload();
  };
  const first = me.name.split(' ')[0] ?? me.name;
  return (
    <StateView q={q} rows={6}>
      {(d) => (
        <div className={styles.page}>
          <Greeting name={first} line={t('home.sub', { blurb: d.blurb || `${me.spaceName}.` })} sample={d.sample} />
          <div className={styles.grid}>
            <AddAnything onAdded={added} />
            <WaitingCard items={d.waiting} />
            <AreaTiles d={d} />
          </div>
          <RecentStrip items={d.recent} landing={landing} />
        </div>
      )}
    </StateView>
  );
}
