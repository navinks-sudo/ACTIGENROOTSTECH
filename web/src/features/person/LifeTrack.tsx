import { useState, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Reveal } from '../../motion/Reveal.tsx';
import { Link } from '../../router.tsx';
import { msg } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { lifeItems } from './model.ts';
import type { Part } from './types.ts';
import s from './Person.module.css';

/** Where an event came from, as a small link to the file, or a plain word when someone typed it in. */
export function Source({ source }: { source: { id: string; name: string } | null }): ReactNode {
  return source ? (
    <Link to={`/app/files/${source.id}`} className={s.chipLink} title={source.name}>
      <Icon name="file" size={14} />
      <span>{source.name}</span>
    </Link>
  ) : (
    <span className={s.typed}>No source yet</span>
  );
}

/** The dated events of a life, in order, each with the file it came from. The line draws itself and each event arrives after the one before. */
export function LifeTrack({ data, can, reload }: Part): ReactNode {
  const { detail, files } = data;
  const items = lifeItems(detail.events, detail.files, files);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState('');
  const [title, setTitle] = useState('');
  const [place, setPlace] = useState('');
  const [source, setSource] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [failed, setFailed] = useState<string | null>(null);
  const ok = /^\d{1,4}$/.test(year) && title.trim().length > 0;
  const add = async (): Promise<void> => {
    setFailed(null);
    setState('loading');
    try {
      await call(
        people.addEvent,
        { year: Number(year), title: title.trim(), place: place.trim(), fileId: source || null },
        { id: detail.person.id },
      );
      setYear('');
      setTitle('');
      setPlace('');
      setSource('');
      setState('success');
      reload();
      window.setTimeout(() => setState('idle'), 1200);
    } catch (e) {
      setFailed(msg(e));
      setState('idle');
    }
  };
  return (
    <>
      {items.length === 0 ? (
        <p className={s.muted}>No events yet. Add one and it appears here, in date order.</p>
      ) : (
        <ol className={s.life} aria-label="Life events in date order">
          {items.map((e, i) => (
            <Reveal key={e.id} as="li" className={s.event} delay={Math.min(i, 8) * 60}>
              <span className={s.year}>{e.year}</span>
              <span className={s.dot} aria-hidden="true" />
              <span className={s.what}>
                <b>{e.title}</b>
                {e.place ? <span>{e.place}</span> : null}
              </span>
              <span className={s.src}>
                <Source source={e.source} />
              </span>
            </Reveal>
          ))}
        </ol>
      )}
      {can.events ? (
        open ? (
          <form
            className={s.addEvent}
            aria-label="Add an event"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (ok) void add();
            }}
          >
            <label className={s.field}>
              Year
              <input inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value)} required />
            </label>
            <label className={s.field}>
              What happened
              <input maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label className={s.field}>
              Place (optional)
              <input maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} />
            </label>
            {files ? (
              <label className={s.field}>
                Where it came from (optional)
                <select value={source} onChange={(e) => setSource(e.target.value)}>
                  <option value="">No source yet</option>
                  {[...files]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <span />
            )}
            <Button type="submit" icon="plus" state={state} disabled={!ok}>
              Add event
            </Button>
            {failed ? (
              <p className={s.error} role="alert">
                {failed}
              </p>
            ) : null}
          </form>
        ) : (
          <div>
            <Button variant="ghost" size="sm" icon="plus" onClick={() => setOpen(true)}>
              Add an event
            </Button>
          </div>
        )
      ) : null}
    </>
  );
}
