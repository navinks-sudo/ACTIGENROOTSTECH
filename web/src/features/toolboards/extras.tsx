import { useMemo, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { people, type Item, type PersonOut } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { dayText } from '../../format.ts';
import { navigate } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { ErrorState, msg, useData } from '../../ui.tsx';
import { Button, ToggleButton } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { FaceRules, ForgetFace } from '../photos/FaceRules.tsx';
import styles from './ToolBoard.module.css';

const nameOf = (p: PersonOut): string => (p.masked ? 'Private (may be alive)' : p.name);

/** Who has agreed to face finding. Only an Admin can change it; everyone else sees it. The finder itself is not connected, so nothing is matched. */
export function Faces(): ReactNode {
  const q = useData(() => call(people.list, { limit: 200, offset: 0 }), 'faces-people');
  const may = useLevel()(136) === 'Full';
  const [failed, setFailed] = useState<string | null>(null);
  const set = async (p: PersonOut, allowed: boolean): Promise<void> => {
    setFailed(null);
    try {
      await call(people.face, { allowed }, { id: p.id });
      q.reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };
  const allow = (p: PersonOut): ReactNode =>
    p.masked ? (
      <Chip tone="amber">Hidden</Chip>
    ) : (
      <ToggleButton
        size="sm"
        pressed={p.facePermission}
        disabled={!may}
        icon={p.facePermission ? 'check' : 'x'}
        onPressedChange={(v) => void set(p, v)}
      >
        {p.facePermission ? 'Face finding allowed' : 'Face finding off'}
      </ToggleButton>
    );
  const columns: readonly Column<PersonOut>[] = [
    {
      id: 'name',
      header: 'Person',
      cell: (p) => (
        <span className={styles.name}>
          <Icon name="user" size={18} />
          <b>{nameOf(p)}</b>
        </span>
      ),
      sortValue: (p) => nameOf(p),
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'allow',
      header: 'Face finding',
      cell: allow,
      sortValue: (p) => (p.facePermission ? 0 : 1),
      sortWords: ['allowed first', 'off first'],
    },
    { id: 'forget', header: 'On request', cell: (p) => <ForgetFace person={p} onDone={q.reload} />, phoneHidden: true },
  ];
  return (
    <section aria-labelledby="faces-title" className={styles.stack}>
      <FaceRules />
      <div className={styles.panel}>
        <h2 id="faces-title">Face finder works only for people who agreed</h2>
        <p>
          People who are alive must say yes themselves. For people who have died, you confirm you are allowed. It can be switched off for
          anyone at any time. {may ? '' : 'Only an Admin can change this.'}
        </p>
      </div>
      <NotConnected title="Finding the same face: not connected">
        The face finder is not switched on, so no face is looked at or matched. The permissions below are saved now and will be kept when it
        is.
      </NotConnected>
      {failed ? (
        <p className={styles.error} role="alert">
          {failed}
        </p>
      ) : null}
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Collection<PersonOut>
          id="faces-permission"
          label="Face permission"
          items={q.data?.people ?? []}
          loading={q.status === 'loading' && !q.data}
          defaultView="table"
          getKey={(p) => p.id}
          getLabel={nameOf}
          columns={columns}
          onOpen={(p) => navigate(`/app/people/${p.id}`)}
          empty={<p>No people yet. Add a person in the family tree first.</p>}
          renderCard={(p) => (
            <CollectionCard
              title={nameOf(p)}
              icon="user"
              facts={[p.facePermission ? 'Face finding allowed' : 'Face finding off']}
              actions={allow(p)}
            />
          )}
          renderThumb={(p) => (
            <CollectionThumb caption={nameOf(p)} icon="user" badge={p.facePermission ? <Chip tone="ok">Allowed</Chip> : null} />
          )}
        />
      )}
    </section>
  );
}

interface Gap {
  id: string;
  name: string;
  born: string;
}
/** The real shape of the tree: how many people and links, and who has no link yet. A link marked suggested is counted apart. */
export function TreeHints(): ReactNode {
  const q = useData(() => call(people.tree), 'tree-hints');
  const view = useMemo(() => {
    const t = q.data;
    if (!t) return null;
    const linked = new Set(t.links.flatMap((l) => [l.fromId, l.toId]));
    const gaps: Gap[] = t.people.filter((p) => !linked.has(p.id)).map((p) => ({ id: p.id, name: nameOf(p), born: p.masked ? '' : p.born }));
    return {
      people: t.people.length,
      links: t.links.filter((l) => l.state === 'confirmed').length,
      suggested: t.links.filter((l) => l.state === 'suggested').length,
      gaps,
    };
  }, [q.data]);
  const columns: readonly Column<Gap>[] = [
    {
      id: 'name',
      header: 'Person',
      cell: (g) => (
        <span className={styles.name}>
          <Icon name="user" size={18} />
          <b>{g.name}</b>
        </span>
      ),
      sortValue: (g) => g.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'born', header: 'Born', cell: (g) => g.born, sortValue: (g) => g.born, phoneHidden: true },
    { id: 'hint', header: 'Hint', cell: () => 'No parent, partner or child is linked yet' },
  ];
  return (
    <section aria-labelledby="hints-title" className={styles.stack}>
      <div className={styles.panel}>
        <h2 id="hints-title">The tree as it stands</h2>
        {q.status === 'error' && q.error ? (
          <ErrorState error={q.error} onRetry={q.reload} />
        ) : view ? (
          <dl className={styles.stats}>
            <div>
              <dt>People in this tree</dt>
              <dd>{view.people}</dd>
            </div>
            <div>
              <dt>Links confirmed</dt>
              <dd>{view.links}</dd>
            </div>
            <div>
              <dt>Links to check</dt>
              <dd>{view.suggested}</dd>
            </div>
            <div>
              <dt>People with no link yet</dt>
              <dd>{view.gaps.length}</dd>
            </div>
          </dl>
        ) : (
          <p>Loading</p>
        )}
        <p>Built from your records. People who may be alive show as Private unless they agreed.</p>
      </div>
      <NotConnected title="Smart hints from records: not connected">
        Suggesting who a record may mention needs the reading engine, which is not switched on. The list below is made only from the links
        you already have.
      </NotConnected>
      {view ? (
        <Collection<Gap>
          id="tree-gaps"
          label="People with no link yet"
          items={view.gaps}
          defaultView="table"
          getKey={(g) => g.id}
          getLabel={(g) => g.name}
          columns={columns}
          onOpen={(g) => navigate(`/app/people/${g.id}`)}
          empty={<p>Everyone in the tree has at least one link.</p>}
          renderCard={(g) => <CollectionCard title={g.name} icon="user" facts={[g.born, 'No link yet'].filter(Boolean)} />}
          renderThumb={(g) => <CollectionThumb caption={g.name} icon="user" />}
        />
      ) : null}
    </section>
  );
}

interface Place {
  place: string;
  events: number;
  from: number;
  to: number;
  who: string;
}
/** Every place named in a dated event, with how many events and which years. Opening a place searches for it. */
export function Places(): ReactNode {
  const q = useData(() => call(people.timeline), 'places-events');
  const places = useMemo<Place[]>(() => {
    const by = new Map<string, { years: number[]; who: Set<string> }>();
    for (const e of q.data?.events ?? []) {
      const key = e.place.trim();
      if (!key) continue;
      const row = by.get(key) ?? { years: [], who: new Set<string>() };
      row.years.push(e.year);
      row.who.add(e.personName);
      by.set(key, row);
    }
    return [...by].map(([place, r]) => ({
      place,
      events: r.years.length,
      from: Math.min(...r.years),
      to: Math.max(...r.years),
      who: [...r.who].slice(0, 3).join(', '),
    }));
  }, [q.data]);
  const without = (q.data?.events ?? []).filter((e) => !e.place.trim()).length;
  const columns: readonly Column<Place>[] = [
    {
      id: 'place',
      header: 'Place',
      cell: (p) => (
        <span className={styles.name}>
          <Icon name="pin" size={18} />
          <b>{p.place}</b>
        </span>
      ),
      sortValue: (p) => p.place,
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'events',
      header: 'Events',
      cell: (p) => p.events,
      sortValue: (p) => p.events,
      sortWords: ['fewest first', 'most first'],
      align: 'end',
    },
    {
      id: 'from',
      header: 'From',
      cell: (p) => p.from,
      sortValue: (p) => p.from,
      sortWords: ['earliest first', 'latest first'],
      phoneHidden: true,
    },
    { id: 'to', header: 'To', cell: (p) => p.to, sortValue: (p) => p.to, phoneHidden: true },
    { id: 'who', header: 'Who', cell: (p) => p.who, phoneHidden: true },
  ];
  return (
    <section aria-labelledby="places-title" className={styles.stack}>
      <div className={styles.panel}>
        <h2 id="places-title">Places in your records</h2>
        <p>
          {q.data
            ? `${places.length} ${places.length === 1 ? 'place' : 'places'} named in ${q.data.events.length - without} events.`
            : 'Loading'}
          {without > 0 ? ` ${without} ${without === 1 ? 'event has' : 'events have'} no place yet. Add one on the person's page.` : ''}
        </p>
      </div>
      <NotConnected title="Map and old place names: not connected">
        No map is drawn and old names are not matched to today's, because that needs a map and a reading engine. The list below is made from
        the places you typed.
      </NotConnected>
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Collection<Place>
          id="places"
          label="Places"
          items={places}
          loading={q.status === 'loading' && !q.data}
          defaultView="table"
          getKey={(p) => p.place}
          getLabel={(p) => p.place}
          columns={columns}
          onOpen={(p) => navigate(`/app/search?q=${encodeURIComponent(p.place)}`)}
          empty={<p>No place has been added to an event yet.</p>}
          renderCard={(p) => (
            <CollectionCard
              title={p.place}
              icon="pin"
              facts={[`${p.events} ${p.events === 1 ? 'event' : 'events'}`, `${p.from} to ${p.to}`, p.who]}
            />
          )}
          renderThumb={(p) => <CollectionThumb caption={`${p.place}, ${p.events}`} icon="pin" />}
        />
      )}
    </section>
  );
}

type Note = z.infer<typeof Item>;
const DIARY = 146;
/** The research diary: the person's own dated notes about what they checked and what to do next. They are saved in the space, and a note can be marked done. */
export function Research(): ReactNode {
  const q = useData(() => call(people.items, undefined, { n: DIARY }), 'research-diary');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const add = async (): Promise<void> => {
    setFailed(null);
    setBusy('loading');
    try {
      await call(people.addItem, { title: title.trim(), body: body.trim() }, { n: DIARY });
      setTitle('');
      setBody('');
      setBusy('success');
      q.reload();
      window.setTimeout(() => setBusy('idle'), 1200);
    } catch (e) {
      setFailed(msg(e));
      setBusy('idle');
    }
  };
  const mark = async (n: Note, state: 'open' | 'done'): Promise<void> => {
    setFailed(null);
    try {
      await call(people.setItem, { state }, { n: DIARY, id: n.id });
      q.reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };
  const act = (n: Note): ReactNode =>
    n.state === 'done' ? (
      <Button size="sm" variant="ghost" icon="undo" onClick={() => void mark(n, 'open')}>
        Reopen
      </Button>
    ) : (
      <Button size="sm" variant="ghost" icon="check" onClick={() => void mark(n, 'done')}>
        Mark done
      </Button>
    );
  const columns: readonly Column<Note>[] = [
    {
      id: 'note',
      header: 'Note',
      cell: (n) => (
        <span className={styles.name}>
          <Icon name="edit" size={18} />
          <span>
            <b>{n.title}</b>
            {n.body ? <span className={styles.note}> {n.body}</span> : null}
          </span>
        </span>
      ),
      sortValue: (n) => n.title,
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'when',
      header: 'Written',
      cell: (n) => dayText(n.created),
      sortValue: (n) => n.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
    { id: 'by', header: 'By', cell: (n) => n.owner, phoneHidden: true },
    {
      id: 'state',
      header: 'State',
      cell: (n) => <Chip tone={n.state === 'done' ? 'ok' : 'neutral'}>{n.state === 'done' ? 'Done' : 'Open'}</Chip>,
      sortValue: (n) => n.state,
    },
    { id: 'act', header: 'Actions', cell: act },
  ];
  return (
    <section aria-labelledby="diary-title" className={styles.stack}>
      <div className={styles.row}>
        <h2 id="diary-title" className={styles.h2}>
          Research diary
        </h2>
        <Button size="sm" icon="plus" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          Add a note
        </Button>
      </div>
      {open ? (
        <form
          className={styles.panel}
          aria-label="Add a note"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <div className={styles.form}>
            <label className={styles.field}>
              What did you check, or what is next
              <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className={styles.field}>
              More detail (optional)
              <textarea rows={3} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />
            </label>
          </div>
          <div className={styles.row}>
            <Button type="submit" state={busy} disabled={title.trim().length === 0}>
              Save the note
            </Button>
          </div>
        </form>
      ) : null}
      {failed ? (
        <p className={styles.error} role="alert">
          {failed}
        </p>
      ) : null}
      {q.status === 'error' && q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : (
        <Collection<Note>
          id="research-diary"
          label="Research diary"
          items={q.data?.items ?? []}
          loading={q.status === 'loading' && !q.data}
          defaultView="table"
          getKey={(n) => n.id}
          getLabel={(n) => n.title}
          columns={columns}
          empty={<p>No notes yet. Write what you checked today, and what to ask next.</p>}
          renderCard={(n) => (
            <CollectionCard
              title={n.title}
              icon="edit"
              badge={n.state === 'done' ? <Chip tone="ok">Done</Chip> : null}
              facts={[n.body, dayText(n.created)].filter(Boolean)}
              actions={act(n)}
            />
          )}
          renderThumb={(n) => (
            <CollectionThumb caption={n.title} icon="edit" badge={n.state === 'done' ? <Chip tone="ok">Done</Chip> : null} />
          )}
        />
      )}
    </section>
  );
}
