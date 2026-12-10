import { useState, type ReactNode } from 'react';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Button } from '../../ui/Button.tsx';
import type { IconName } from '../../ui/Icon.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import styles from './DevKit.module.css';

interface Item {
  id: string;
  name: string;
  kind: 'Letter' | 'Photo' | 'Tape' | 'Film';
  year: number | null;
  size: number;
  check: boolean;
}
const KINDS = ['Letter', 'Photo', 'Tape', 'Film'] as const;
const ICONS: Record<Item['kind'], IconName> = { Letter: 'file', Photo: 'image', Tape: 'mic', Film: 'video' };
const NAMES = [
  'Harbour picnic',
  'Letter to Aunt Nell',
  'Kitchen table tape',
  'Wedding day',
  'Garden gate',
  'Ship ticket',
  'Summer on the pier',
  'Christmas song',
  'School trip',
  'Old cart',
  'Recipe card',
  'The front room',
  'Birthday reel',
  'Postcard from the coast',
];
/** Made-up items: no real people, no real pictures. A soft gradient stands in for a picture. */
const ITEMS: readonly Item[] = NAMES.map((name, i) => ({
  id: `k${i}`,
  name,
  kind: KINDS[i % 4] ?? 'Photo',
  year: i === 5 ? null : 1900 + ((i * 17) % 90),
  size: 120 + ((i * 331) % 2400),
  check: i % 5 === 2,
}));
const picture = (i: number): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${(i * 47) % 360} 38% 62%)"/><stop offset="1" stop-color="hsl(${(i * 47 + 60) % 360} 42% 36%)"/></linearGradient></defs><rect width="160" height="100" fill="url(#g)"/></svg>`)}`;
const pic = (it: Item): string | null => (it.kind === 'Photo' || it.kind === 'Film' ? picture(Number(it.id.slice(1))) : null);

const COLUMNS: readonly Column<Item>[] = [
  { id: 'name', header: 'Name', cell: (it) => <b>{it.name}</b>, sortValue: (it) => it.name, sortWords: ['A to Z', 'Z to A'] },
  { id: 'kind', header: 'Kind', cell: (it) => it.kind, sortValue: (it) => it.kind, sortWords: ['A to Z', 'Z to A'], phoneHidden: true },
  {
    id: 'year',
    header: 'Year',
    cell: (it) => it.year ?? 'No date',
    sortValue: (it) => it.year,
    sortWords: ['oldest first', 'newest first'],
  },
  {
    id: 'size',
    header: 'Size',
    cell: (it) => `${it.size} KB`,
    sortValue: (it) => it.size,
    sortWords: ['smallest first', 'largest first'],
    align: 'end',
    phoneHidden: true,
  },
];

export function CollectionSection(): ReactNode {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [opened, setOpened] = useState('');
  const [empty, setEmpty] = useState(false);
  const [loading, setLoading] = useState(false);
  return (
    <section id="views" className={styles.section} aria-labelledby="views-h">
      <h2 id="views-h" className={styles.h2}>
        Grid, thumbnails and table
      </h2>
      <div className={styles.demo} style={cssVars({ '--collection-top': '0px' })}>
        <p className={styles.note}>
          One list, three ways to look at it, the same order and selection in each. Sort in the table headers or in the Sort list. The
          choice is remembered for this screen and put in the address (?view=). Move the pointer over a tile, tab through it, press Enter to
          open.
        </p>
        <div className={styles.row}>
          <Button variant="ghost" size="sm" onClick={() => setEmpty((v) => !v)}>
            {empty ? 'Show items' : 'Show the empty state'}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
            {loading ? 'Stop loading' : 'Show the loading state'}
          </Button>
          <span role="status">{opened}</span>
        </div>
        <Collection<Item>
          id="devkit"
          label="Made-up files"
          items={empty ? [] : ITEMS}
          getKey={(it) => it.id}
          getLabel={(it) => it.name}
          columns={COLUMNS}
          loading={loading}
          selection={{ selected, onChange: setSelected }}
          onOpen={(it) => setOpened(`Opened ${it.name}`)}
          empty={<p>No files match. This is the empty state.</p>}
          toolbar={<Chip icon="filter">All kinds</Chip>}
          renderCard={(it) => (
            <CollectionCard
              title={it.name}
              picture={pic(it)}
              icon={ICONS[it.kind]}
              facts={[it.kind, it.year ? String(it.year) : 'No date', `${it.size} KB`]}
              badge={it.check ? <Chip tone="amber">Check</Chip> : null}
              actions={
                <Button size="sm" variant="ghost" onClick={() => setOpened(`Share ${it.name}`)}>
                  Share
                </Button>
              }
            />
          )}
          renderThumb={(it) => (
            <CollectionThumb
              caption={it.name}
              picture={pic(it)}
              icon={ICONS[it.kind]}
              badge={it.check ? <Chip tone="amber">Check</Chip> : null}
            />
          )}
        />
      </div>
    </section>
  );
}
