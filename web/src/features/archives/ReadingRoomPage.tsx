import { useEffect, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { archive, type PublicRow } from '../../../../shared/contract/archive.ts';
import { Link, navigate } from '../../router.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Card } from '../../ui/Card.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Button, ToggleButton } from '../../ui/Button.tsx';
import { Loaded, Page } from './components/Page.tsx';
import { call, contentUrl, useData, useLevel, useMe } from './data.ts';
import styles from './ReadingRoomPage.module.css';

const PAGE = 100;
type Row = z.output<typeof PublicRow>;
const COLUMNS: readonly Column<Row>[] = [
  { id: 'reference', header: 'Reference', cell: (r) => r.reference, sortValue: (r) => r.reference, sortWords: ['A to Z', 'Z to A'] },
  { id: 'title', header: 'Title', cell: (r) => <b>{r.title}</b>, sortValue: (r) => r.title, sortWords: ['A to Z', 'Z to A'] },
  { id: 'date', header: 'Date', cell: (r) => r.date || 'No date', sortValue: (r) => r.date, sortWords: ['oldest first', 'newest first'] },
  { id: 'extent', header: 'Extent', cell: (r) => r.extent, phoneHidden: true },
];

/** The published catalogue, as a visitor sees it: only accepted, dated, old-enough records. Staff can preview it while it is switched off. */
export function ReadingRoomPage(): ReactNode {
  const level = useLevel();
  const me = useMe();
  const staff = (level(159) ?? 'Hidden') !== 'Hidden';
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [preview, setPreview] = useState(false);
  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const t = window.setTimeout(() => setQ(typed.trim()), 250);
    return () => window.clearTimeout(t);
  }, [typed]);
  const data = useData(
    () => call(archive.published, { limit: PAGE, offset: 0, preview: preview ? '1' : '0', ...(q ? { q } : {}) }),
    `published-${q}-${preview}`,
  );
  return (
    <Page
      title="Reading room"
      sub="The open catalogue: records that have been checked and are old enough to be public."
      actions={
        staff ? (
          <>
            {me.nav.some((n) => n.to === '/admin/requests') ? (
              <Button variant="ghost" icon="flag" onClick={() => navigate('/admin/requests')}>
                Access requests
              </Button>
            ) : null}
            <ToggleButton pressed={preview} onPressedChange={setPreview} icon="eye">
              Preview as the public sees it
            </ToggleButton>
          </>
        ) : null
      }
    >
      <Loaded q={data} feature={156}>
        {(d) => (
          <>
            {!d.open && !d.previewing ? (
              <Card as="section" className={styles.closed}>
                <Icon name="lock" size={22} />
                <div>
                  <h2 className={styles.h2}>The catalogue is not open yet</h2>
                  <p className={styles.hint}>
                    {staff
                      ? 'An Admin opens it under Access rules. Until then you can preview what it would show.'
                      : 'The archive has not opened its public catalogue. Please come back later.'}
                  </p>
                </div>
              </Card>
            ) : (
              <>
                <label className={styles.search}>
                  <Icon name="search" size={18} />
                  <span className={styles.vh}>Search the catalogue</span>
                  <input
                    type="search"
                    value={typed}
                    maxLength={100}
                    placeholder="Search by title, date or reference"
                    onChange={(e) => setTyped(e.target.value)}
                  />
                </label>
                <p className={styles.count} role="status">
                  {d.total.toLocaleString('en')} {d.total === 1 ? 'record' : 'records'}
                  {q ? ` match "${q}"` : ' are open'}
                  {d.previewing && !d.open ? '. This is a preview: the public sees nothing yet.' : ''}
                  {d.previewing && d.withheld ? ` ${d.withheld.toLocaleString('en')} items are held back.` : ''}
                </p>
                <Collection<Row>
                  id="archive-reading-room"
                  label="Open records"
                  items={d.items}
                  getKey={(r) => r.id}
                  getLabel={(r) => r.title}
                  columns={COLUMNS}
                  renderCard={(r) => (
                    <CollectionCard
                      picture={contentUrl(r.id)}
                      title={r.title}
                      facts={[r.reference, r.date || 'No date', r.extent].filter(Boolean)}
                    />
                  )}
                  renderThumb={(r) => <CollectionThumb picture={contentUrl(r.id)} caption={`${r.reference}, ${r.title}`} />}
                  empty={
                    q ? (
                      <p>Nothing matches. Try fewer words.</p>
                    ) : (
                      <p>
                        No records are open yet. A record opens here once it is checked and old enough to be public.
                        {staff ? (
                          <>
                            {' '}
                            <Link to="/studio/collections">Go to Collections</Link>
                          </>
                        ) : null}
                      </p>
                    )
                  }
                />
                {d.total > d.items.length ? (
                  <p className={styles.hint}>
                    Showing the first {d.items.length} of {d.total.toLocaleString('en')}. Search to narrow it down.
                  </p>
                ) : null}
              </>
            )}
          </>
        )}
      </Loaded>
    </Page>
  );
}
