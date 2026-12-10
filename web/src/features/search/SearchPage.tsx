import { useEffect, useMemo, useState, type SyntheticEvent, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { navigate, useRoute } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs, type TabItem } from '../../ui/Tabs.tsx';
import { toHits } from './hits.ts';
import { ResultsList } from './ResultsList.tsx';
import styles from './Search.module.css';

const MODES: readonly TabItem[] = [
  { id: 'words', label: 'Words', icon: 'search' },
  { id: 'face', label: 'Face', icon: 'face' },
  { id: 'voice', label: 'Voice', icon: 'mic' },
];

/** Search: type a name, a place or a word; every result says where it was found. Face and Voice are listed but say Not connected. */
export function SearchPage(): ReactNode {
  const { query } = useRoute();
  const asked = (query.get('q') ?? '').trim();
  const [mode, setMode] = useState('words');
  const [text, setText] = useState(asked);
  useEffect(() => setText(asked), [asked]);
  const ready = asked.length >= 2;
  const res = useData(async () => (ready ? call(people.search, { q: asked }) : null), asked);
  const hits = useMemo(() => (res.data ? toHits(res.data) : []), [res.data]);

  const submit = (e: SyntheticEvent): void => {
    e.preventDefault();
    const q = new URLSearchParams(query);
    q.set('q', text.trim());
    navigate(`/app/search?${q.toString()}`, true);
  };
  return (
    <div>
      <PageHeader
        title="Search"
        sub="Type a name, a place or a word. Each result says where it was found."
        actions={<Tabs items={MODES} value={mode} onChange={setMode} label="Search by" idBase="search-mode" />}
      />
      {mode === 'face' ? (
        <NotConnected title="Search by face: not connected">
          Face search is not switched on. When it is, it will run only for people who have agreed, and never for anyone who may be alive.
        </NotConnected>
      ) : mode === 'voice' ? (
        <NotConnected title="Search by voice: not connected">
          Finding where a known voice speaks needs the recording reader, which is not switched on. Typed words in your files can be searched
          now.
        </NotConnected>
      ) : (
        <div role="tabpanel" aria-labelledby="search-mode-tab-words">
          <form className={styles.form} onSubmit={submit} role="search">
            <label className={styles.big}>
              <Icon name="search" size={18} />
              <input
                type="search"
                aria-label="What are you looking for"
                placeholder="A name, a place or a word"
                value={text}
                maxLength={100}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <Button type="submit" icon="search" disabled={text.trim().length < 2}>
              Search
            </Button>
          </form>
          {!ready ? (
            <div className={styles.prompt}>
              <Icon name="search" size={30} strokeWidth={1.4} />
              <p>Type at least two letters, then press Search.</p>
            </div>
          ) : res.status === 'error' && res.error ? (
            <ErrorState error={res.error} onRetry={res.reload} />
          ) : (
            <>
              <p className={styles.found} role="status">
                {res.data ? `${hits.length} ${hits.length === 1 ? 'result' : 'results'} for “${asked}”` : 'Searching'}
              </p>
              <ResultsList
                id="search"
                label="Search results"
                hits={hits}
                loading={res.status === 'loading' && !res.data}
                empty={<p>Nothing found for {`“${asked}”`}. Try another spelling, or a shorter word.</p>}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
