import { useMemo, useState, type SyntheticEvent, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link, useRoute } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { joinHits, keywords, toHits } from './hits.ts';
import { ResultsList } from './ResultsList.tsx';
import styles from './Search.module.css';

/** Examples of what to type. They are plain words to look for, not answers. */
const EXAMPLES = ['wedding', 'letters from 1918', 'census', 'baptism'];

/** Ask about your family. Writing an answer needs the AI engine, which is not connected: the page says so, and shows what the words of the question match in your own files. */
export function AskPage(): ReactNode {
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const words = useMemo(() => keywords(asked), [asked]);
  const res = useData(async () => {
    if (words.length === 0) return null;
    const lists = await Promise.all(words.map((q) => call(people.search, { q })));
    return joinHits(lists.map(toHits));
  }, words.join('|'));
  const submit = (e: SyntheticEvent, question = text): void => {
    e.preventDefault();
    setAsked(question.trim());
  };
  // "Ask about these" in the Library sends the chosen records as ?in=. Only files and pages can be inside a record; people and events are left out.
  const { query } = useRoute();
  const only = useMemo(() => new Set((query.get('in') ?? '').split(',').filter((x) => /^[0-9a-f-]{36}$/.test(x))), [query]);
  const all = res.data ?? [];
  const hits = only.size ? all.filter((h) => (h.kind === 'file' || h.kind === 'page') && only.has(h.to.split('/').pop() ?? '')) : all;
  return (
    <div>
      <PageHeader title="Ask about your family" sub="Plain questions. Every result shows where it came from." />
      {only.size ? (
        <p className={styles.found}>
          Looking only in {only.size} chosen {only.size === 1 ? 'record' : 'records'} from your Library.{' '}
          <Link to="/app/ask">Look in everything</Link>
        </p>
      ) : null}
      <form className={styles.form} onSubmit={(e) => submit(e)}>
        <label className={styles.big}>
          <Icon name="search" size={18} />
          <input
            type="text"
            aria-label="Your question"
            placeholder="For example: Where did Mary live in 1900?"
            value={text}
            maxLength={100}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Button type="submit" icon="send" disabled={text.trim().length < 2}>
          Ask
        </Button>
      </form>
      <div className={styles.cols}>
        <div className={styles.main}>
          {asked ? (
            <>
              <NotConnected title="Answers written by AI: not connected">
                No answer is written, because no AI engine is switched on. Below is what the words of your question match in your own files.
                It matches letters, not meaning, so it can miss things.
              </NotConnected>
              {words.length === 0 ? (
                <p>Your question has only small words in it. Add a name, a place or a year.</p>
              ) : res.status === 'error' && res.error ? (
                <ErrorState error={res.error} onRetry={res.reload} />
              ) : (
                <>
                  <p className={styles.found} role="status">
                    {res.data ? `Found in your files, by the words ${words.map((w) => `“${w}”`).join(', ')}` : 'Looking'}
                  </p>
                  <ResultsList
                    id="ask"
                    label="Found in your files"
                    hits={hits}
                    loading={res.status === 'loading' && !res.data}
                    empty={<p>Nothing in your files matches those words. We cannot find it, so we do not guess.</p>}
                  />
                </>
              )}
            </>
          ) : (
            <div className={styles.prompt}>
              <Icon name="sparkle" size={30} strokeWidth={1.4} />
              <p>Type a question and press Ask. Nothing is written for you: you get the places in your files that match.</p>
            </div>
          )}
        </div>
        <aside className={styles.side} aria-label="Help">
          <section className={styles.panel}>
            <h2>Try asking</h2>
            <ul className={styles.examples}>
              {EXAMPLES.map((x) => (
                <li key={x}>
                  <button
                    type="button"
                    className={styles.example}
                    data-icon-scope=""
                    onClick={(e) => {
                      setText(x);
                      submit(e, x);
                    }}
                  >
                    <Icon name="chev" size={14} />
                    {x}
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className={styles.panel}>
            <h2>How this works</h2>
            <p>We search only your own files. We show where each result comes from. If we cannot find it, we say so.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
