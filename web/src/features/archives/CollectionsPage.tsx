import type { ReactNode } from 'react';
import { library } from '../../../../shared/contract/library.ts';
import { Reveal } from '../../motion/Reveal.tsx';
import { CardLink } from '../../ui/Card.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Loaded, Page } from './components/Page.tsx';
import { call, useData } from './data.ts';
import styles from './CollectionsPage.module.css';

/** The list of collections, each one a card that opens its wall. */
export function CollectionsPage(): ReactNode {
  const q = useData(() => call(library.collections, {}), 'collections');
  return (
    <Page title="Collections" sub="Each collection is a set of items with a catalogue record for each.">
      <Loaded q={q} feature={156}>
        {(d) =>
          d.collections.length === 0 ? (
            <p className={styles.empty}>There are no collections yet.</p>
          ) : (
            <ul className={styles.list}>
              {d.collections.map((c, i) => (
                <Reveal as="li" key={c.id} delay={i * 45}>
                  <CardLink to={`/studio/collections/${c.id}`} className={styles.card}>
                    <span className={styles.icon}>
                      <Icon name="layers" size={22} motion="tilt" />
                    </span>
                    <span className={styles.name}>{c.name}</span>
                    <span className={styles.count}>
                      {c.files.toLocaleString('en')} {c.files === 1 ? 'item' : 'items'}
                    </span>
                  </CardLink>
                </Reveal>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Page>
  );
}
