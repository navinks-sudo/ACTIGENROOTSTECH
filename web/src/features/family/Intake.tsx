// "Add to your tree": a reading result, typing, a list or spoken words become suggestions, and the person accepts, corrects or leaves out each
// one before anything is saved. The same screen serves families (simple view) and the Studio (studio: the source of every suggestion, match
// scores and reasons, accept all, and the rules that made them).
import { useState, type ReactNode } from 'react';
import { family, RecordIn, type Job, type Seen } from '../../../../shared/contract/family.ts';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import s from '../person/Person.module.css';
import { clip, parseList, startChoices, stillToDo, toConfirm, type Choices, type ParsedList } from './model.ts';
import f from './Family.module.css';

type Way = 'record' | 'typed' | 'list' | 'speech';
const WAYS: readonly { id: Way; label: string }[] = [
  { id: 'record', label: 'From a reading result' },
  { id: 'typed', label: 'Type them in' },
  { id: 'list', label: 'From a list' },
  { id: 'speech', label: 'Say it' },
];

/** Where a suggestion came from, in words: the box on the page, or the moment in the recording. */
function SeenLine({ seen, studio }: { seen: Seen | null; studio: boolean }): ReactNode {
  if (!seen) return <p className={f.seen}>Typed in</p>;
  const where =
    seen.fromMs !== null
      ? `Said ${clip(seen.fromMs, seen.toMs)}`
      : `From ${seen.fileName || 'the record'}${seen.page ? `, page ${seen.page}` : ''}${studio && seen.box ? `, box ${seen.box.join(', ')}` : ''}`;
  return (
    <p className={f.seen}>
      {seen.fileId ? <Link to={`/app/files/${seen.fileId}`}>{where}</Link> : where}
      {seen.quote ? `: "${seen.quote}"` : ''}
    </p>
  );
}

/** The whole screen: pick a way in, then "Here is what I understood", then what was saved. */
export function Intake({ studio }: { studio: boolean }): ReactNode {
  const jobs = useData(() => call(family.jobs, {}), 'family-jobs');
  const [job, setJob] = useState<Job | null>(null);
  const [way, setWay] = useState<Way>('record');
  const open = async (id: string): Promise<void> => setJob((await call(family.job, {}, { id })).job);
  const done = (j: Job): void => {
    setJob(j);
    jobs.reload();
  };
  return (
    <div className={f.stack}>
      {job ? (
        <Understood
          key={`${job.id}-${job.status}-${job.persons.map((p) => p.name).join('|')}`}
          job={job}
          studio={studio}
          onJob={done}
          onClose={() => setJob(null)}
        />
      ) : (
        <section className={s.card} aria-labelledby="family-way">
          <h2 id="family-way">How do you want to add people?</h2>
          <Tabs
            items={WAYS}
            value={way}
            onChange={(v) => setWay(WAYS.find((w) => w.id === v)?.id ?? 'record')}
            label="Ways to add people"
            idBase="family-way"
          />
          <div role="tabpanel" aria-labelledby={`family-way-tab-${way}`}>
            {way === 'record' ? <FromRecord onJob={done} /> : null}
            {way === 'typed' ? <Typed onJob={done} /> : null}
            {way === 'list' ? <FromList onJob={done} /> : null}
            {way === 'speech' ? <Spoken onJob={done} /> : null}
          </div>
        </section>
      )}
      <section className={s.card} aria-labelledby="family-past">
        <h2 id="family-past">Earlier suggestions</h2>
        {jobs.status === 'error' ? (
          <p className={s.error}>{jobs.error?.message}</p>
        ) : !jobs.data?.jobs.length ? (
          <p className={s.muted}>Nothing yet. Suggestions you have not decided stay here until you do.</p>
        ) : (
          <ul className={f.list}>
            {jobs.data.jobs.map((j) => (
              <li key={j.id} className={f.item}>
                <span>
                  <b>{j.title}</b>
                  <br />
                  <span className={f.seen}>
                    {j.created.slice(0, 10)} by {j.by}. {j.suggestions} {j.suggestions === 1 ? 'suggestion' : 'suggestions'}.
                  </span>
                </span>
                <Chip tone={j.status === 'awaiting_confirm' ? 'amber' : j.status === 'done' ? 'ok' : 'neutral'}>
                  {j.status === 'awaiting_confirm' ? 'Waiting for you' : j.status === 'done' ? 'Decided' : j.status}
                </Chip>
                <Button size="sm" variant="ghost" onClick={() => void open(j.id)}>
                  Open
                </Button>
                <Button
                  size="sm"
                  variant="quiet"
                  icon="trash"
                  aria-label={`Remove the suggestions "${j.title}"`}
                  onClick={() => void call(family.remove, {}, { id: j.id }).then(jobs.reload, jobs.reload)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function useSend(onJob: (j: Job) => void): {
  busy: boolean;
  problem: string | null;
  send: (p: () => Promise<{ job: Job }>) => Promise<void>;
} {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const send = async (p: () => Promise<{ job: Job }>): Promise<void> => {
    setBusy(true);
    setProblem(null);
    try {
      onJob((await p()).job);
    } catch (e) {
      setProblem(msg(e));
    }
    setBusy(false);
  };
  return { busy, problem, send };
}
const Problem = ({ text }: { text: string | null }): ReactNode =>
  text ? (
    <p className={s.error} role="alert">
      {text}
    </p>
  ) : null;

/** A reading result saved from "Read a document" (Module 1's record file). The file it belongs to must be in this space. */
function FromRecord({ onJob }: { onJob: (j: Job) => void }): ReactNode {
  const { busy, problem, send } = useSend(onJob);
  const [bad, setBad] = useState<string | null>(null);
  const read = async (file: File | undefined): Promise<void> => {
    setBad(null);
    if (!file) return;
    if (file.size > 300_000) return setBad('That file is too big to be one reading result.');
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      return setBad('That file is not a reading result: it could not be read as one.');
    }
    // A whole result item (with "output") or the record itself are both accepted.
    const obj = typeof raw === 'object' && raw !== null && 'record' in raw ? raw.record : raw;
    const r = RecordIn.safeParse(obj);
    if (!r.success)
      return setBad('That file is not a reading result in the expected shape (a document type, its fields, and the file it came from).');
    await send(() => call(family.add, { from: 'record', record: r.data }));
  };
  return (
    <div className={s.formGrid}>
      <p className={s.muted}>
        Choose the reading result of a record (a .json file). The people, places, dates and links it states are shown to you as suggestions.
        Nothing is added until you say yes.
      </p>
      <label className={s.field}>
        Reading result
        <input type="file" accept=".json,application/json" disabled={busy} onChange={(e) => void read(e.target.files?.[0])} />
      </label>
      <Problem text={bad ?? problem} />
    </div>
  );
}

interface Row {
  ref: string;
  name: string;
  born: string;
  died: string;
}
/** People typed in one by one, and how they are linked. */
function Typed({ onJob }: { onJob: (j: Job) => void }): ReactNode {
  const { busy, problem, send } = useSend(onJob);
  const [rows, setRows] = useState<Row[]>([{ ref: 'a1', name: '', born: '', died: '' }]);
  const [links, setLinks] = useState<{ from: string; to: string; kind: 'parent' | 'partner' }[]>([]);
  const [next, setNext] = useState(2);
  const [draft, setDraft] = useState<{ from: string; to: string; kind: 'parent' | 'partner' }>({ from: '', to: '', kind: 'parent' });
  const named = rows.filter((r) => r.name.trim());
  const nameOf = (ref: string): string => rows.find((r) => r.ref === ref)?.name || 'someone';
  const edit = (ref: string, k: 'name' | 'born' | 'died', v: string): void =>
    setRows((rs) => rs.map((r) => (r.ref === ref ? { ...r, [k]: v } : r)));
  return (
    <form
      className={s.formGrid}
      onSubmit={(e) => {
        e.preventDefault();
        const keep = new Set(named.map((r) => r.ref));
        void send(() =>
          call(family.add, {
            from: 'typed',
            persons: named.map((r) => ({ ref: r.ref, name: r.name.trim(), born: r.born.trim(), died: r.died.trim() })),
            relationships: links.filter((l) => keep.has(l.from) && keep.has(l.to)),
          }),
        );
      }}
    >
      {rows.map((r, n) => (
        <fieldset key={r.ref} className={f.row}>
          <legend>Person {n + 1}</legend>
          <label className={s.field}>
            Name
            <input value={r.name} maxLength={120} onChange={(e) => edit(r.ref, 'name', e.target.value)} />
          </label>
          <label className={s.field}>
            Born
            <input value={r.born} maxLength={40} onChange={(e) => edit(r.ref, 'born', e.target.value)} />
          </label>
          <label className={s.field}>
            Died
            <input value={r.died} maxLength={40} onChange={(e) => edit(r.ref, 'died', e.target.value)} />
          </label>
        </fieldset>
      ))}
      <div>
        <Button
          variant="ghost"
          icon="plus"
          onClick={() => {
            setRows((rs) => [...rs, { ref: `a${next}`, name: '', born: '', died: '' }]);
            setNext((x) => x + 1);
          }}
        >
          Add another person
        </Button>
      </div>
      {named.length >= 2 ? (
        <fieldset className={f.row}>
          <legend>Link two of them</legend>
          <label className={s.field}>
            Who
            <select value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })}>
              <option value="">Choose</option>
              {named.map((r) => (
                <option key={r.ref} value={r.ref}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className={s.field}>
            is the
            <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value === 'partner' ? 'partner' : 'parent' })}>
              <option value="parent">parent of</option>
              <option value="partner">partner of</option>
            </select>
          </label>
          <label className={s.field}>
            Whom
            <select value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })}>
              <option value="">Choose</option>
              {named.map((r) => (
                <option key={r.ref} value={r.ref}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="ghost"
            icon="link"
            disabled={!draft.from || !draft.to || draft.from === draft.to}
            onClick={() => {
              setLinks((ls) => [...ls, draft]);
              setDraft({ from: '', to: '', kind: 'parent' });
            }}
          >
            Add this link
          </Button>
        </fieldset>
      ) : null}
      {links.length ? (
        <ul className={f.list}>
          {links.map((l, n) => (
            <li key={`${l.from}-${l.to}-${n}`} className={f.item}>
              {nameOf(l.from)} is the {l.kind} of {nameOf(l.to)}
              <Button size="sm" variant="quiet" onClick={() => setLinks((ls) => ls.filter((_x, i) => i !== n))}>
                Take away
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div>
        <Button type="submit" icon="check" state={busy ? 'loading' : 'idle'} disabled={!named.length}>
          Show me what will be added
        </Button>
      </div>
      <Problem text={problem} />
    </form>
  );
}

/** A list of people (CSV from a spreadsheet): name, born, died, father, mother, partner. */
function FromList({ onJob }: { onJob: (j: Job) => void }): ReactNode {
  const { busy, problem, send } = useSend(onJob);
  const [list, setList] = useState<ParsedList | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  return (
    <div className={s.formGrid}>
      <p className={s.muted}>
        Save a spreadsheet as CSV with a first row naming the columns: <b>name</b>, and any of born, died, father, mother, partner. Father,
        mother and partner are names of other rows in the same list.
      </p>
      <label className={s.field}>
        List (CSV)
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            const file = e.target.files?.[0];
            setBad(null);
            setList(null);
            if (!file) return;
            if (file.size > 500_000) return setBad('That list is too big. Split it into smaller lists.');
            void file.text().then((t) => setList(parseList(t)));
          }}
        />
      </label>
      <Problem text={bad} />
      {list ? (
        <>
          <p>
            {list.persons.length} {list.persons.length === 1 ? 'person' : 'people'} and {list.relationships.length}{' '}
            {list.relationships.length === 1 ? 'link' : 'links'} found.
          </p>
          {list.problems.length ? (
            <ul className={f.list}>
              {list.problems.map((p) => (
                <li key={p} className={f.item}>
                  {p}
                </li>
              ))}
            </ul>
          ) : null}
          <div>
            <Button
              icon="check"
              state={busy ? 'loading' : 'idle'}
              disabled={!list.persons.length}
              onClick={() => void send(() => call(family.add, { from: 'typed', persons: list.persons, relationships: list.relationships }))}
            >
              Show me what will be added
            </Button>
          </div>
        </>
      ) : null}
      <Problem text={problem} />
    </div>
  );
}

/** Words as they would be said. Recording needs a speech engine, which is not connected; typing the same words works now. */
function Spoken({ onJob }: { onJob: (j: Job) => void }): ReactNode {
  const { busy, problem, send } = useSend(onJob);
  const everyone = useData(() => call(people.list, { limit: 200, offset: 0 }), 'family-speaker-people');
  const [words, setWords] = useState('');
  const [speaker, setSpeaker] = useState('');
  return (
    <div className={s.formGrid}>
      <NotConnected title="Recording your voice: not connected">
        Turning a recording into words needs a speech engine, and none is connected yet. Type the words as you would say them instead: for
        example &quot;My mother was Ann Devlin. Her husband was John Devlin.&quot;
      </NotConnected>
      <label className={s.field}>
        What would you say?
        <textarea className={f.words} value={words} maxLength={2000} onChange={(e) => setWords(e.target.value)} />
      </label>
      <label className={s.field}>
        Who is speaking? (so &quot;my mother&quot; means the right person)
        <select value={speaker} onChange={(e) => setSpeaker(e.target.value)}>
          <option value="">Not in the tree yet, or I will say later</option>
          {(everyone.data?.people ?? [])
            .filter((p) => !p.masked)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.born ? ` (born ${p.born})` : ''}
              </option>
            ))}
        </select>
      </label>
      <p className={s.muted}>
        The words are read by simple written rules: sentences like &quot;My father was...&quot;, &quot;Her husband was...&quot; or
        &quot;Mary&apos;s mother was...&quot;. Anything else is shown back to you, not guessed.
      </p>
      <div>
        <Button
          icon="check"
          state={busy ? 'loading' : 'idle'}
          disabled={!words.trim()}
          onClick={() =>
            void send(() =>
              call(family.add, {
                from: 'speech',
                segments: [{ from_ms: 0, to_ms: 0, text: words.trim() }],
                speakerPersonId: speaker || null,
              }),
            )
          }
        >
          Show me what you understood
        </Button>
      </div>
      <Problem text={problem} />
    </div>
  );
}

/** "Here is what I understood": a card for each person, link and event, to accept, correct or leave out. */
function Understood({
  job,
  studio,
  onJob,
  onClose,
}: {
  job: Job;
  studio: boolean;
  onJob: (j: Job) => void;
  onClose: () => void;
}): ReactNode {
  const [c, setC] = useState<Choices>(() => startChoices(job));
  const { busy, problem, send } = useSend(onJob);
  const everyone = useData(() => call(people.list, { limit: 200, offset: 0 }), `family-people-${job.id}`);
  const [words, setWords] = useState(job.segments?.map((x) => x.text).join('\n') ?? '');
  const open = job.status === 'awaiting_confirm';
  const todo = stillToDo(job, c);
  const nameOf = (ref: string): string => c.persons[ref]?.name || job.persons.find((p) => p.ref === ref)?.name || 'the speaker';
  const setP = (ref: string, patch: Partial<Choices['persons'][string]>): void =>
    setC((x) => {
      const was = x.persons[ref];
      return was ? { ...x, persons: { ...x.persons, [ref]: { ...was, ...patch } } } : x;
    });
  const acceptAll = (): void =>
    setC((x) => ({
      persons: Object.fromEntries(
        Object.entries(x.persons).map(([k, v]) => [
          k,
          v.choice === '' || v.choice === 'reject' ? { ...v, choice: v.personId ? 'same' : 'new' } : v,
        ]),
      ),
      links: Object.fromEntries(job.links.map((l) => [l.ref, true])),
      events: Object.fromEntries(job.events.map((e) => [e.ref, true])),
    }));
  return (
    <section className={s.card} aria-labelledby="family-understood">
      <div className={f.row}>
        <h2 id="family-understood">{open ? 'Here is what I understood' : 'What was decided'}</h2>
        <Chip tone="amber">Suggestions: nothing is saved until you say yes</Chip>
        {studio ? (
          <Chip>
            Made by {job.engine.name}, version {job.engine.version}
          </Chip>
        ) : null}
      </div>
      <p className={s.muted}>{job.title}</p>
      {job.added ? <Saved job={job} studio={studio} /> : null}
      {job.segments && open ? (
        <div className={s.formGrid}>
          <label className={s.field}>
            The words (fix anything that is wrong, then read them again)
            <textarea className={f.words} value={words} maxLength={2000} onChange={(e) => setWords(e.target.value)} />
          </label>
          <div>
            <Button
              variant="ghost"
              icon="refresh"
              disabled={!words.trim() || busy}
              onClick={() =>
                void send(() => call(family.transcript, { segments: [{ from_ms: 0, to_ms: 0, text: words.trim() }] }, { id: job.id }))
              }
            >
              Read the words again
            </Button>
          </div>
        </div>
      ) : null}
      {job.unclear.length ? (
        <div>
          <h3>Not understood</h3>
          <p className={s.muted}>These were not turned into suggestions. Add them yourself if they matter: nothing was guessed.</p>
          <ul className={f.list}>
            {job.unclear.map((u) => (
              <li key={u} className={f.item}>
                {u}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {job.persons.length ? <h3>People</h3> : null}
      <div className={f.cards}>
        {job.persons.map((p) => {
          const x = c.persons[p.ref];
          if (!x) return null;
          const idBase = `fam-${job.id}-${p.ref}`;
          return (
            <article key={p.ref} className={`${s.card} ${x.choice === '' ? s.amber : ''}`} aria-labelledby={`${idBase}-h`}>
              <h4 id={`${idBase}-h`}>
                {p.ref === 'me' ? 'The speaker' : p.name} <Chip>{p.part}</Chip>
              </h4>
              <SeenLine seen={p.seen} studio={studio} />
              {open ? (
                <fieldset className={s.formGrid}>
                  <legend>Is this someone already in your tree?</legend>
                  {p.matches.map((m) => (
                    <label key={m.personId} className={f.choice}>
                      <input
                        type="radio"
                        name={idBase}
                        checked={x.choice === 'same' && x.personId === m.personId}
                        onChange={() => setP(p.ref, { choice: 'same', personId: m.personId })}
                      />
                      <span>
                        Yes, {m.name}
                        {m.born ? ` (born ${m.born})` : ''}
                        {studio ? ` (score ${Math.round(m.score * 100)} of 100: ${m.reasons.join(', ')})` : `: ${m.reasons[0] ?? ''}`}
                      </span>
                    </label>
                  ))}
                  {p.ref === 'me' ? (
                    <label className={f.choice}>
                      <input
                        type="radio"
                        name={idBase}
                        checked={x.choice === 'same' && !p.matches.some((m) => m.personId === x.personId)}
                        onChange={() => setP(p.ref, { choice: 'same', personId: '' })}
                      />
                      <span>Yes, someone else in my tree</span>
                    </label>
                  ) : null}
                  {x.choice === 'same' && p.ref === 'me' && !p.matches.some((m) => m.personId === x.personId) ? (
                    <label className={s.field}>
                      Who is speaking
                      <select value={x.personId} onChange={(e) => setP(p.ref, { personId: e.target.value })}>
                        <option value="">Choose</option>
                        {(everyone.data?.people ?? [])
                          .filter((o) => !o.masked)
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  ) : null}
                  <label className={f.choice}>
                    <input type="radio" name={idBase} checked={x.choice === 'new'} onChange={() => setP(p.ref, { choice: 'new' })} />
                    <span>{p.matches.length ? 'No, someone new' : 'Add as someone new'}</span>
                  </label>
                  <label className={f.choice}>
                    <input type="radio" name={idBase} checked={x.choice === 'reject'} onChange={() => setP(p.ref, { choice: 'reject' })} />
                    <span>Leave out</span>
                  </label>
                  {x.choice === 'new' || x.choice === 'same' ? (
                    <div className={s.formGrid}>
                      {x.choice === 'new' ? (
                        <label className={s.field}>
                          Name
                          <input value={x.name} maxLength={120} onChange={(e) => setP(p.ref, { name: e.target.value })} />
                        </label>
                      ) : null}
                      <div className={s.two}>
                        <label className={s.field}>
                          Born
                          <input value={x.born} maxLength={40} onChange={(e) => setP(p.ref, { born: e.target.value })} />
                        </label>
                        <label className={s.field}>
                          Died
                          <input value={x.died} maxLength={40} onChange={(e) => setP(p.ref, { died: e.target.value })} />
                        </label>
                      </div>
                    </div>
                  ) : null}
                </fieldset>
              ) : (
                <p className={f.seen}>{[p.born && `Born ${p.born}`, p.died && `Died ${p.died}`].filter(Boolean).join('. ')}</p>
              )}
            </article>
          );
        })}
      </div>
      {job.links.length ? <h3>Links</h3> : null}
      <ul className={f.list}>
        {job.links.map((l) => (
          <li key={l.ref} className={f.item}>
            <label className={f.choice}>
              <input
                type="checkbox"
                disabled={!open}
                checked={c.links[l.ref] === true}
                onChange={(e) => setC((x) => ({ ...x, links: { ...x.links, [l.ref]: e.target.checked } }))}
              />
              <span>
                {nameOf(l.from)} is the {l.kind} of {nameOf(l.to)}
              </span>
            </label>
            {l.uncertain ? <Chip tone="amber">Said with &quot;maybe&quot;: kept as a suggestion, not a fact</Chip> : null}
            <SeenLine seen={l.seen} studio={studio} />
          </li>
        ))}
      </ul>
      {job.events.length ? <h3>Events</h3> : null}
      <ul className={f.list}>
        {job.events.map((e) => (
          <li key={e.ref} className={f.item}>
            <label className={f.choice}>
              <input
                type="checkbox"
                disabled={!open}
                checked={c.events[e.ref] === true}
                onChange={(ev) => setC((x) => ({ ...x, events: { ...x.events, [e.ref]: ev.target.checked } }))}
              />
              <span>
                {nameOf(e.person)}: {e.title} {e.date || e.year}
                {e.place ? `, ${e.place}` : ''}
              </span>
            </label>
            <SeenLine seen={e.seen} studio={studio} />
          </li>
        ))}
      </ul>
      {open ? (
        <>
          {todo.length ? (
            <ul className={f.list} aria-label="Still to answer">
              {todo.map((t) => (
                <li key={t} className={f.item}>
                  {t}
                </li>
              ))}
            </ul>
          ) : null}
          <div className={f.row}>
            {studio ? (
              <Button variant="ghost" icon="check" onClick={acceptAll}>
                Accept all
              </Button>
            ) : null}
            <Button
              icon="check"
              state={busy ? 'loading' : 'idle'}
              disabled={todo.length > 0}
              onClick={() => void send(() => call(family.confirm, toConfirm(job, c), { id: job.id }))}
            >
              Save what I accepted
            </Button>
            <Button variant="quiet" onClick={onClose}>
              Decide later
            </Button>
          </div>
        </>
      ) : (
        <div>
          <Button variant="ghost" onClick={onClose}>
            Add more
          </Button>
        </div>
      )}
      <Problem text={problem} />
    </section>
  );
}

function Saved({ job, studio }: { job: Job; studio: boolean }): ReactNode {
  const a = job.added;
  if (!a) return null;
  return (
    <div role="status">
      <p>
        <b>Saved:</b> {a.people} new {a.people === 1 ? 'person' : 'people'}, {a.links} {a.links === 1 ? 'link' : 'links'}
        {a.suggestedLinks ? `, ${a.suggestedLinks} kept as suggested links` : ''}, {a.events} {a.events === 1 ? 'event' : 'events'}.{' '}
        {a.disagreements
          ? `${a.disagreements} ${a.disagreements === 1 ? 'date disagrees' : 'dates disagree'} with what was already there: both are kept and shown on the person's evidence.`
          : ''}
      </p>
      {a.skipped.length ? (
        <ul className={f.list}>
          {a.skipped.map((x) => (
            <li key={x} className={f.item}>
              {x}
            </li>
          ))}
        </ul>
      ) : null}
      <p>
        <Link to={studio ? '/studio/people' : '/app/tree'}>{studio ? 'Open the people of this workspace' : 'Open the family tree'}</Link>
      </p>
    </div>
  );
}
