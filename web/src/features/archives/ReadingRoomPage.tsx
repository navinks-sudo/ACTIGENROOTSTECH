import { useEffect, useState, type ReactNode } from 'react';
import { archive } from '../../../../shared/contract/archive.ts';
import { Reveal } from '../../motion/Reveal.tsx';
import { Card } from '../../ui/Card.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { ToggleButton } from '../../ui/Button.tsx';
import { Loaded, Page } from './components/Page.tsx';
import { call, useData, useLevel } from './data.ts';
import styles from './ReadingRoomPage.module.css';

const PAGE = 100;

/** The published catalogue, as a visitor sees it: only accepted, dated, old-enough records. Staff can preview it while it is switched off. */
export function ReadingRoomPage(): ReactNode {
  const level = useLevel();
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
          <ToggleButton pressed={preview} onPressedChange={setPreview} icon="eye">
            Preview as the public sees it
          </ToggleButton>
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
                {d.items.length === 0 ? (
                  <p className={styles.hint}>Nothing matches. Try fewer words.</p>
                ) : (
                  <ul className={styles.list} aria-label="Open records">
                    {d.items.map((r, i) => (
                      <Reveal as="li" key={r.id} delay={Math.min(i, 12) * 30} className={styles.row}>
                        <span className={styles.ref}>{r.reference}</span>
                        <span className={styles.title}>{r.title}</span>
                        <span className={styles.meta}>{r.date || 'No date'}</span>
                        <span className={styles.meta}>{r.extent}</span>
                      </Reveal>
                    ))}
                  </ul>
                )}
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
