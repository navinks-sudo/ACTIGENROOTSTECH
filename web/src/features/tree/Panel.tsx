import { useEffect, useRef, useState, type ReactNode } from 'react';
import { people, SEXES, type PersonOut, type Sex } from '../../../../shared/contract/people.ts';
import { tree, type Relation, type TreeCard } from '../../../../shared/contract/tree.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { FaceCut } from '../photos/FaceCut.tsx';
import { EditDialog } from '../person/Dialogs.tsx';
import { initials, years } from './exportTree.ts';
import { parentSlots, spousesOf, type Graph } from './layout.ts';
import s from './Tree.module.css';

export const SEX_WORD: Record<Sex, string> = { female: 'Female', male: 'Male', unknown: 'Not recorded' };
const REL_WORD: Record<Relation, string> = {
  father: 'father',
  mother: 'mother',
  parent: 'parent',
  spouse: 'spouse or partner',
  child: 'child',
  sibling: 'brother or sister',
};

/** The round picture: the face chosen for them, or their initials, with a small shape for the recorded sex. */
export function Avatar({ p, card }: { p: PersonOut; card: TreeCard | undefined }): ReactNode {
  return (
    <span className={s.avatar} aria-hidden="true">
      {card?.picture && !p.masked ? (
        <FaceCut fileId={card.picture.fileId} box={card.picture} name={p.name} size={44} fill />
      ) : p.masked ? (
        '?'
      ) : (
        initials(p.name)
      )}
      <span className={s.sex}>
        <SexMark sex={p.sex} />
      </span>
    </span>
  );
}
export function SexMark({ sex }: { sex: Sex }): ReactNode {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      {sex === 'male' ? (
        <rect x="2" y="2" width="8" height="8" rx="1" />
      ) : sex === 'female' ? (
        <circle cx="6" cy="6" r="4.2" />
      ) : (
        <path d="M6 1.2L10.8 6 6 10.8 1.2 6Z" />
      )}
    </svg>
  );
}

export interface PanelProps {
  id: string;
  g: Graph;
  card: TreeCard | undefined;
  canEdit: boolean;
  isFocus: boolean;
  narrow: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
  onAdd: (relation: Relation) => void;
  onChanged: () => void;
}

/** What you see about the chosen person without leaving the tree: who they are, their family, where they are mentioned, and what you can do. */
export function Panel(p: PanelProps): ReactNode {
  const q = useData(() => call(people.get, {}, { id: p.id }), p.id);
  const person = p.g.people.get(p.id);
  const [editing, setEditing] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus({ preventScroll: true }), [p.id]);
  if (!person) return null;
  const parents = parentSlots(p.g, p.id).filter((x): x is string => x !== null);
  const spouses = spousesOf(p.g, p.id);
  const kids = p.g.children.get(p.id) ?? [];
  const sibs = [...new Set(parents.flatMap((x) => p.g.children.get(x) ?? []))].filter((x) => x !== p.id);
  const group = (title: string, ids: readonly string[]): ReactNode =>
    ids.length ? (
      <div className={s.part}>
        <h3>{title}</h3>
        <ul>
          {ids.map((id) => {
            const r = p.g.people.get(id);
            return r ? (
              <li key={id}>
                <button type="button" onClick={() => p.onSelect(id)}>
                  <span>{r.name}</span>
                  <small>{years(r)}</small>
                </button>
              </li>
            ) : null;
          })}
        </ul>
      </div>
    ) : null;
  const d = q.data;
  const sources = d
    ? [...new Map([...d.files, ...d.linkSources.flatMap((x) => (x.file ? [x.file] : []))].map((f) => [f.id, f])).values()]
    : [];
  const missing: Relation[] = [];
  const [father, mother] = parentSlots(p.g, p.id);
  if (!father) missing.push('father');
  if (!mother) missing.push('mother');
  const body = (
    <>
      {p.narrow ? <span className={s.grab} aria-hidden="true" /> : null}
      <div className={s.head}>
        <Avatar p={person} card={p.card} />
        <div>
          <h2 ref={head} tabIndex={-1} id="tree-panel-title">
            {person.name}
          </h2>
          <p>
            {person.masked ? 'Living: details are private for your role' : years(person) || 'No dates yet'}
            {!person.masked && p.card?.place ? ` · ${p.card.place}` : ''}
          </p>
          {!person.masked ? <p>Sex: {SEX_WORD[person.sex]}</p> : null}
        </div>
        <button type="button" className={s.close} aria-label="Close the panel" onClick={p.onClose}>
          <Icon name="x" size={20} />
        </button>
      </div>
      <div className={s.acts}>
        <Link to={`/app/people/${p.id}`} className="btn btn--primary btn--sm">
          View person page
        </Link>
        {!p.isFocus ? (
          <Button size="sm" variant="ghost" icon="tree" onClick={() => p.onFocus(p.id)}>
            Make focus
          </Button>
        ) : null}
        {p.canEdit && !person.masked ? (
          <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditing(true)}>
            Edit
          </Button>
        ) : null}
      </div>
      {p.card && p.card.hints > 0 ? (
        <p className={s.hint}>
          <Icon name="flag" size={14} />{' '}
          {p.card.hints === 1 ? 'A suggestion waiting for you' : `${p.card.hints} suggestions waiting for you`} may be this person.{' '}
          <Link to="/app/tree/add">Look at the suggestions</Link>
        </p>
      ) : null}
      {p.canEdit && !person.masked ? (
        <div className={s.part}>
          <h3>Add a relative</h3>
          <div className={s.adds}>
            {[...missing, ...(['spouse', 'child', 'sibling'] satisfies Relation[])].map((r) => (
              <Button
                key={r}
                size="sm"
                variant="ghost"
                icon="plus"
                disabled={r === 'sibling' && parents.length === 0}
                onClick={() => p.onAdd(r)}
              >
                {`Add ${r === 'spouse' ? 'spouse' : REL_WORD[r].replace('brother or sister', 'sibling')}`}
              </Button>
            ))}
          </div>
          {parents.length === 0 ? <p className={s.hint}>Add a parent first to add a brother or sister.</p> : null}
        </div>
      ) : null}
      {group(parents.length === 1 ? 'Parent' : 'Parents', parents)}
      {group(spouses.length === 1 ? 'Spouse or partner' : 'Spouses and partners', spouses)}
      {group(kids.length === 1 ? 'Child' : 'Children', kids)}
      {group(sibs.length === 1 ? 'Brother or sister' : 'Brothers and sisters', sibs)}
      {!person.masked ? (
        <div className={s.part}>
          <h3>Sources</h3>
          {q.status === 'loading' && !d ? (
            <p className={s.muted}>Looking…</p>
          ) : sources.length ? (
            <ul>
              {sources.map((f) => (
                <li key={f.id}>
                  <Link to={`/app/files/${f.id}`}>
                    <span>{f.name}</span>
                    <Icon name="file" size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.muted}>No records are linked to them yet.</p>
          )}
        </div>
      ) : null}
      {d && d.photos.length ? (
        <div className={s.part}>
          <h3>Photos</h3>
          <ul>
            {d.photos.map((f) => (
              <li key={f.id}>
                <Link to={`/app/files/${f.id}`}>
                  <span>{f.name}</span>
                  <Icon name="image" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {!person.masked && d ? (
        <div className={s.part}>
          <h3>See them</h3>
          <ul>
            <li>
              <Link to={`/app/people/${p.id}/places`}>
                <span>On a map of their places</span>
                <Icon name="pin" size={16} />
              </Link>
            </li>
            <li>
              <Link to="/app/history">
                <span>On the family timeline</span>
                <Icon name="clock" size={16} />
              </Link>
            </li>
          </ul>
        </div>
      ) : null}
      {editing ? (
        <EditDialog
          person={person}
          onClose={() => setEditing(false)}
          onSaved={() => {
            q.reload();
            p.onChanged();
          }}
        />
      ) : null}
    </>
  );
  return p.narrow ? (
    <section className={s.sheet} aria-labelledby="tree-panel-title" role="dialog" aria-modal="false">
      {body}
    </section>
  ) : (
    <section className={s.panel} aria-labelledby="tree-panel-title">
      {body}
    </section>
  );
}

/** Adding a father, mother, spouse, child or brother or sister: someone new, or someone already in the tree. One call does the person and the links. */
export function AddRelative({
  g,
  of,
  relation,
  onClose,
  onDone,
}: {
  g: Graph;
  of: string;
  relation: Relation;
  onClose: () => void;
  onDone: (id: string) => void;
}): ReactNode {
  const anchor = g.people.get(of);
  const toast = useToast();
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [died, setDied] = useState('');
  const [deceased, setDeceased] = useState(false);
  const [sex, setSex] = useState<Sex>(relation === 'father' ? 'male' : relation === 'mother' ? 'female' : 'unknown');
  const [existing, setExisting] = useState('');
  const spouses = spousesOf(g, of);
  const [other, setOther] = useState(relation === 'child' && spouses.length === 1 ? (spouses[0] ?? '') : '');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [failed, setFailed] = useState<string | null>(null);
  if (!anchor) return null;
  const who = REL_WORD[relation];
  const choices = [...g.people.values()].filter((x) => x.id !== of && !x.masked).sort((a, b) => a.name.localeCompare(b.name));
  const ready = mode === 'new' ? name.trim().length > 0 : existing !== '';
  const save = async (): Promise<void> => {
    if (!ready) return;
    setFailed(null);
    setState('loading');
    try {
      const r = await call(
        tree.addRelative,
        {
          relation,
          ...(mode === 'existing'
            ? { existingId: existing }
            : {
                person: {
                  name: name.trim(),
                  born: born.trim(),
                  died: died.trim(),
                  deceased: deceased || died.trim() !== '',
                  minor: false,
                  notes: '',
                  sex,
                },
              }),
          ...(relation === 'child' && other ? { otherParentId: other } : {}),
        },
        { id: of },
      );
      toast(`${r.person.name} added as ${anchor.name}'s ${who}.`);
      onDone(r.person.id);
      onClose();
    } catch (e) {
      setFailed(msg(e));
      setState('idle');
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Add ${anchor.name}'s ${who}`}
      note="Someone who may be alive stays private to the people the Owner has chosen."
      buttons={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button state={state} disabled={!ready} onClick={() => void save()}>
            Add
          </Button>
        </>
      }
    >
      <form
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset className={s.pair}>
          <legend className={s.hint}>Who is it?</legend>
          <label className={s.tick}>
            <input type="radio" name="who" checked={mode === 'new'} onChange={() => setMode('new')} />
            Someone new
          </label>
          <label className={s.tick}>
            <input
              type="radio"
              name="who"
              checked={mode === 'existing'}
              onChange={() => setMode('existing')}
              disabled={choices.length === 0}
            />
            Already in the tree
          </label>
        </fieldset>
        {mode === 'new' ? (
          <>
            <label>
              Name
              <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
            </label>
            <div className={s.pair}>
              <label>
                Born
                <input value={born} maxLength={40} onChange={(e) => setBorn(e.target.value)} placeholder="For example 1890" />
              </label>
              <label>
                Died
                <input value={died} maxLength={40} onChange={(e) => setDied(e.target.value)} />
              </label>
            </div>
            <label>
              Sex
              <select value={sex} onChange={(e) => setSex(SEXES.find((x) => x === e.target.value) ?? 'unknown')}>
                {SEXES.map((x) => (
                  <option key={x} value={x}>
                    {SEX_WORD[x]}
                  </option>
                ))}
              </select>
            </label>
            <label className={s.tick}>
              <input type="checkbox" checked={deceased} onChange={(e) => setDeceased(e.target.checked)} />
              This person has died
            </label>
          </>
        ) : (
          <label>
            Person
            <select value={existing} onChange={(e) => setExisting(e.target.value)} required>
              <option value="">Choose a person</option>
              {choices.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                  {x.born ? ` (born ${x.born})` : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        {relation === 'child' && spouses.length ? (
          <label>
            Other parent
            <select value={other} onChange={(e) => setOther(e.target.value)}>
              <option value="">Not known</option>
              {spouses.map((x) => (
                <option key={x} value={x}>
                  {g.people.get(x)?.name ?? ''}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {relation === 'sibling' ? (
          <p className={s.hint}>They are linked to the same {parentSlots(g, of).filter(Boolean).length === 1 ? 'parent' : 'parents'}.</p>
        ) : null}
        {failed ? (
          <p className={s.error} role="alert">
            {failed}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
