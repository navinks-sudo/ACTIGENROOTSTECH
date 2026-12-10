import { useState, type SubmitEvent, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { unsureCount } from '../../../../shared/recordText.ts';
import { contentUrl } from '../../api.ts';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { cx } from '../../ui/cx.ts';
import { SampleStrip } from '../roots/kit.tsx';
import { SampleResult } from '../samples/index.ts';
import { Compare, type Mark } from './Compare.tsx';
import { FOUND, type Example, type PageRow, type TabId, type Variant } from './model.ts';
import { POSTCARD, RESTORE, RESTORE_ACTIONS, RESTORE_CREDITS, readRequest, type RestoreAction } from './sample.ts';
import s from './Record.module.css';

const PINS: readonly Mark[] = [
  { id: 'to', top: 38, left: 56, width: 20, height: 6, tone: 'pin', label: 'Miss M. O’Toole' },
  { id: 'pm', top: 28, left: 72, width: 22, height: 22, tone: 'pin', label: 'Oct 29, 1918' },
  { id: 'adr', top: 70, left: 62, width: 22, height: 8, tone: 'pin', label: 'St. Louis, Missouri' },
  { id: 'from', top: 4, left: 5, width: 25, height: 11, tone: 'pin', label: 'Ed · U.S. Army' },
];
const INK: readonly Mark[] = POSTCARD.ink.map((b, i) => ({
  id: `ink${i}`,
  top: b.y,
  left: b.x,
  width: b.w,
  height: b.h,
  tone: 'ink',
  label: b.kind,
}));

export interface FoundProps {
  file: FileOut;
  variant: Variant;
  tab: TabId;
  example: Example | null;
  pages: readonly PageRow[];
}

/** Facts, How it was read, Restore, Explain and the other tabs that need a reading engine. For the sample postcard they show the demonstration's prepared example under a Sample tag; for any other sample file, the matching prepared example; for a person's own file, a plain Not connected note and the real alternative. */
export function FoundPanel({ file, variant, tab, example, pages }: FoundProps): ReactNode {
  const found = FOUND[variant][tab];
  if (!found) return null;
  const own = <RealCounts file={file} pages={pages} />;
  if (example === 'postcard' && variant === 'paper') {
    if (tab === 'facts') return <PostcardFacts file={file} />;
    if (tab === 'how')
      return (
        <div className={s.stack}>
          <PostcardHow />
          {own}
        </div>
      );
    if (tab === 'restore') return <PostcardRestore file={file} />;
    if (tab === 'explain') return <PostcardExplain file={file} />;
  }
  if (example !== null) return <SampleResult no={found.sampleNo} />;
  return (
    <div className={s.stack}>
      <NotConnected title="Not connected: no reading engine is switched on">
        {found.what} Nothing is shown here, because nothing has read this file. {found.instead}
      </NotConnected>
      <p className={s.small}>
        <Link to={`/app/tools/${found.tool}`}>See what “{found.toolName}” needs</Link>
      </p>
      {tab === 'how' ? own : null}
    </div>
  );
}

/** The counts that really are about this file: they come from the words saved for it. */
function RealCounts({ file, pages }: { file: FileOut; pages: readonly PageRow[] }): ReactNode {
  const marked = pages.reduce((n, p) => n + unsureCount(p.text), 0);
  const rows: [string, string][] = [
    ['Pages with words typed', `${pages.length} of ${Math.max(file.pages, 1)}`],
    ['Pages checked by a second person', `${pages.filter((p) => p.state === 'checked').length} of ${pages.length}`],
    ['Words marked as unsure', String(marked)],
    ['Original kept unchanged', 'Yes'],
  ];
  return (
    <section className={s.panel} aria-label="Counts from this file">
      <h3>
        Your work on this file <Chip tone="ok">Real counts</Chip>
      </h3>
      <dl className={s.facts}>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function PostcardFacts({ file }: { file: FileOut }): ReactNode {
  return (
    <div className={s.stack}>
      <SampleStrip>These facts are a prepared example for the sample postcard. They are not a reading of your file.</SampleStrip>
      <div className={s.stack}>
        <dl className={s.facts}>
          {POSTCARD.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <Compare before={contentUrl(file.id)} after={null} alt="The sample postcard with the facts marked" marks={PINS} />
      </div>
      <section className={s.panel}>
        <h3>Summary</h3>
        <p>{POSTCARD.summary}</p>
      </section>
    </div>
  );
}

function PostcardHow(): ReactNode {
  const rows: [string, string, string][] = [
    ['wand', 'Stains and fading reduced', 'Done'],
    ['users', 'Read by two readers', `${POSTCARD.agree}% agree`],
    ['user', 'Checked by you', '2 words'],
    ['shield', 'Original kept unchanged', 'Yes'],
  ];
  return (
    <div className={s.stack}>
      <SampleStrip>This is how the sample postcard was read, as a prepared example. It does not describe your file.</SampleStrip>
      <dl className={s.facts}>
        {rows.map(([, k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PostcardRestore({ file }: { file: FileOut }): ReactNode {
  const [pageId, setPageId] = useState('pc');
  const [applied, setApplied] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [ask, setAsk] = useState('');
  const page = RESTORE.find((r) => r.id === pageId) ?? RESTORE[0];
  if (!page) return null;
  const run = (a: RestoreAction | 'mf' | 'tear'): void => {
    if (a === 'undo') {
      setApplied(false);
      setLog(['Back to the original. Nothing was changed.']);
      return;
    }
    if (a === 'word') {
      setLog([
        'Words on the original are not changed here.',
        'To fix a word, double-click it in Words. Your fix is saved next to the original.',
      ]);
      return;
    }
    const r = RESTORE.find((x) => x.id === a);
    if (!r) return;
    setPageId(r.id);
    setApplied(true);
    setLog([...r.steps, 'Reading check: words before and after: 0 changed', 'Original kept: Yes', r.note]);
  };
  const submit = (e: SubmitEvent): void => {
    e.preventDefault();
    const a = readRequest(ask);
    if (a === null) setLog(['That is not something this example can do. Try one of the buttons below.']);
    else run(a);
    setAsk('');
  };
  return (
    <div className={s.stack}>
      <SampleStrip>
        These cleaned pages are prepared examples from public-domain items. Nothing was cleaned from your file. For your own picture, use
        the AI lab below.
      </SampleStrip>
      <section className={s.panel}>
        <p className={s.label}>Choose a page</p>
        <div className={s.pagePick} role="group" aria-label="Choose a page">
          {RESTORE.map((r) => (
            <button
              key={r.id}
              type="button"
              className={cx(s.pagePickBtn, r.id === pageId && s.on)}
              aria-pressed={r.id === pageId}
              onClick={() => {
                setPageId(r.id);
                setApplied(false);
                setLog([]);
              }}
            >
              <img src={r.before} alt="" loading="lazy" />
              <span>{r.short}</span>
            </button>
          ))}
        </div>
      </section>
      <div className={s.stack}>
        <Compare
          key={`${page.id}-${String(applied)}`}
          before={applied && page.single ? page.after : page.before}
          after={applied && !page.single ? page.after : null}
          alt={`${page.name}, a prepared example`}
          beforeLabel="Before"
          afterLabel="After"
        />
        <div className={s.stack}>
          <form onSubmit={submit} className={s.ask}>
            <label htmlFor="rec-ask">Type what to fix</label>
            <div className={s.row}>
              <input id="rec-ask" value={ask} placeholder="Say or type what to fix…" onChange={(e) => setAsk(e.target.value)} />
              <Button size="sm" icon="send" type="submit">
                Do it
              </Button>
            </div>
            <span className={s.small}>Speaking a request needs a speech engine that is not connected, so type it here.</span>
          </form>
          <div className={s.row} role="group" aria-label="Quick requests">
            {RESTORE_ACTIONS.map((a) => (
              <Chip key={a.id} onClick={() => run(a.id)}>
                {a.label}
              </Chip>
            ))}
          </div>
          {log.length > 0 ? (
            <ol className={s.log} aria-live="polite" aria-label="What was done">
              {log.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ol>
          ) : (
            <p className={s.hint}>{page.note}</p>
          )}
        </div>
      </div>
      <p className={s.small}>
        {RESTORE_CREDITS} The original file is{' '}
        <a href={contentUrl(file.id)} target="_blank" rel="noreferrer">
          kept unchanged
        </a>
        .
      </p>
    </div>
  );
}

function PostcardExplain({ file }: { file: FileOut }): ReactNode {
  const [ink, setInk] = useState(false);
  const [film, setFilm] = useState(false);
  return (
    <div className={s.stack}>
      <SampleStrip>These explanations are a prepared example for the sample postcard. They are not a reading of your file.</SampleStrip>
      <section className={s.panel}>
        <p className={s.label}>Old words and phrases</p>
        <dl className={s.words}>
          {POSTCARD.words.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className={s.row}>
          <Button variant="ghost" size="sm" icon="eye" aria-pressed={ink} onClick={() => setInk(!ink)}>
            Show printed vs handwritten
          </Button>
          <Button variant="ghost" size="sm" icon="play" onClick={() => setFilm(true)}>
            Make a letter film
          </Button>
        </div>
        {film ? (
          <p role="status" className={s.hint}>
            {POSTCARD.film}. This is a prepared example: no film was made.
          </p>
        ) : null}
      </section>
      {ink ? (
        <Compare before={contentUrl(file.id)} after={null} alt="The sample postcard with printed and handwritten parts boxed" marks={INK} />
      ) : null}
      <div className={s.cards}>
        {POSTCARD.cards.map((c) => (
          <article key={c.title} className={s.panel}>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
