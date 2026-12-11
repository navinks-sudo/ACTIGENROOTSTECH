import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { faces, MAX_BOXES, MIN_SIDE, type FaceTag } from '../../../../shared/contract/faces.ts';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { people } from '../../../../shared/contract/people.ts';
import { call, contentUrl } from '../../api.ts';
import { useLevel, useMe } from '../../session.tsx';
import { msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { FaceCut } from '../photos/FaceCut.tsx';
import { dayText } from '../../format.ts';
import s from './FaceBoxes.module.css';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** Keeps a box inside the picture and at least the smallest size. */
function fit(b: Box): Box {
  const w = clamp(b.w, MIN_SIDE, 1);
  const h = clamp(b.h, MIN_SIDE, 1);
  return { x: clamp(b.x, 0, 1 - w), y: clamp(b.y, 0, 1 - h), w, h };
}
const place = (b: Box): ReturnType<typeof cssVars> =>
  cssVars({ '--x': `${b.x * 100}%`, '--y': `${b.y * 100}%`, '--w': `${b.w * 100}%`, '--h': `${b.h * 100}%` });

/** Names on a photo, drawn by hand: a box around a face and who it is. Shown to the roles that may see face boxes (feature 77). */
export function FaceBoxes({ file, studio = false }: { file: FileOut; studio?: boolean }): ReactNode {
  const level = useLevel();
  const me = useMe();
  const l = level(77);
  if (l === undefined || l === 'Hidden' || file.kind !== 'photo') return null;
  const cut = level(120);
  return (
    <Boxes
      file={file}
      studio={studio}
      canTag={l === 'Full' || l === 'Limited'}
      canAgree={me.baseRole === 'Admin' && level(136) === 'Full'}
      canPicture={cut === 'Full' || cut === 'Limited'}
    />
  );
}

function Boxes({
  file,
  studio,
  canTag,
  canAgree,
  canPicture,
}: {
  file: FileOut;
  studio: boolean;
  canTag: boolean;
  canAgree: boolean;
  canPicture: boolean;
}): ReactNode {
  const q = useData(() => call(faces.list, {}, { id: file.id }), file.id);
  const folk = useData(
    () => (canTag ? call(people.list, { limit: 200, offset: 0 }) : Promise.resolve({ people: [], total: 0 })),
    `faces-people-${String(canTag)}`,
  );
  const start = useRef<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Box | null>(null);
  const [who, setWho] = useState('');
  const [newName, setNewName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const tags = q.data?.tags ?? [];
  const full = tags.length >= MAX_BOXES;
  const allowed = (folk.data?.people ?? []).filter((p) => p.facePermission && !p.masked);

  const at = (e: PointerEvent<HTMLDivElement>): { x: number; y: number } => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) };
  };
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (!canTag || full || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = at(e);
    setDraft(null);
    setProblem('');
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const a = start.current;
    if (!a) return;
    const b = at(e);
    setDraft({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });
  };
  const up = (): void => {
    start.current = null;
    // A click with no drag leaves no box.
    setDraft((d) => (d && d.w >= MIN_SIDE && d.h >= MIN_SIDE ? fit(d) : null));
  };
  // The keyboard way: arrows move the new box, Shift and arrows change its size.
  const nudge = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d || !draft) return;
    e.preventDefault();
    const [dx = 0, dy = 0] = d;
    setDraft(fit(e.shiftKey ? { ...draft, w: draft.w + dx, h: draft.h + dy } : { ...draft, x: draft.x + dx, y: draft.y + dy }));
  };

  const cancel = (): void => {
    setDraft(null);
    setWho('');
    setNewName('');
    setAgreed(false);
    setProblem('');
  };
  const save = async (): Promise<void> => {
    if (!draft) return;
    setBusy(true);
    setProblem('');
    try {
      await call(faces.add, { ...draft, ...(who ? { personId: who } : { newName: newName.trim(), agreed }) }, { id: file.id });
      cancel();
      q.reload();
      folk.reload();
    } catch (e) {
      setProblem(msg(e));
    }
    setBusy(false);
  };
  const remove = async (id: string): Promise<void> => {
    setProblem('');
    try {
      await call(faces.remove, {}, { id });
      q.reload();
    } catch (e) {
      setProblem(msg(e));
    }
  };
  const [pictured, setPictured] = useState('');
  const setPicture = async (t: FaceTag): Promise<void> => {
    setProblem('');
    try {
      await call(faces.picture, { tagId: t.id }, { id: t.personId });
      setPictured(t.id);
    } catch (e) {
      setProblem(msg(e));
    }
  };

  if (q.data && !q.data.allowed)
    return (
      <section className={s.wrap} aria-labelledby={`faces-${file.id}`}>
        <h3 id={`faces-${file.id}`} className={s.title}>
          Names on this photo
        </h3>
        <p className={s.small}>
          Faces are switched off for this space, so no boxes are drawn or shown. An Admin can switch them on under Faces.
        </p>
      </section>
    );

  return (
    <section className={s.wrap} aria-labelledby={`faces-${file.id}`}>
      <h3 id={`faces-${file.id}`} className={s.title}>
        Names on this photo
      </h3>
      <NotConnected title="Finding faces by itself">
        Finding faces needs the AI engine, which is not connected. Faces are named only by hand, and only for people who agreed.
      </NotConnected>
      <div
        className={s.frame}
        data-draw={canTag && !full ? '' : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <img className={s.pic} src={contentUrl(file.id)} alt={file.name} draggable={false} />
        {tags.map((t, n) => (
          <span key={t.id} className={s.box} style={{ ...place(t), ...cssVars({ '--i': n }) }} aria-hidden="true">
            <span className={s.tagName}>
              {n + 1}. {t.name}
            </span>
          </span>
        ))}
        {draft ? (
          <div
            className={cx(s.box, s.draft)}
            style={place(draft)}
            tabIndex={0}
            role="img"
            aria-label="The new box. Arrow keys move it; Shift and an arrow key change its size."
            onKeyDown={nudge}
          />
        ) : null}
      </div>
      {canTag ? (
        <p className={s.hint}>
          {full
            ? `This photo has ${MAX_BOXES} names, the most it can hold. Remove one to add another.`
            : 'Drag a box around a face, then say who it is.'}
          {!full && !draft ? (
            <>
              {' '}
              <Button variant="quiet" size="sm" icon="plus" onClick={() => setDraft({ x: 0.35, y: 0.35, w: 0.3, h: 0.3 })}>
                Add a box with the keyboard
              </Button>
            </>
          ) : null}
        </p>
      ) : null}
      {draft ? (
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label className={s.field}>
            <span>Who is it?</span>
            <select value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">{canAgree ? 'Someone new (type the name below)' : 'Choose a person'}</option>
              {allowed.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <p className={s.small}>Only people who agreed to have their face named are listed.</p>
          {canAgree && !who ? (
            <>
              <label className={s.field}>
                <span>New name</span>
                <input value={newName} maxLength={120} onChange={(e) => setNewName(e.target.value)} autoComplete="off" />
              </label>
              <label className={s.check}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                <span>This person, or their family, agreed to have their face named</span>
              </label>
            </>
          ) : null}
          <div className={s.buttons}>
            <Button variant="quiet" type="button" onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" state={busy ? 'loading' : 'idle'} disabled={!who && !(canAgree && newName.trim() && agreed)}>
              Save the name
            </Button>
          </div>
        </form>
      ) : null}
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
      {q.status === 'error' ? (
        <p className={s.problem} role="alert">
          {q.error?.message ?? msg(null)}
        </p>
      ) : tags.length > 0 ? (
        <ol className={s.list} aria-label="Names on this photo">
          {tags.map((t) => (
            <li key={t.id} className={s.named}>
              <FaceCut fileId={file.id} box={t} name={t.name} size={40} />
              <span>
                <b>{t.name}</b>{' '}
                <span className={s.small}>
                  named by {t.by}
                  {studio
                    ? `, ${dayText(t.at)} · box ${Math.round(t.x * 100)}, ${Math.round(t.y * 100)}, ${Math.round(t.w * 100)} × ${Math.round(t.h * 100)} % · score: none (drawn by hand)`
                    : ''}
                </span>
              </span>
              {canPicture ? (
                <Button
                  variant="quiet"
                  size="sm"
                  icon={pictured === t.id ? 'check' : 'user'}
                  onClick={() => void setPicture(t)}
                  aria-label={`Use this face as the picture of ${t.name}`}
                >
                  {pictured === t.id ? 'Their picture now' : 'Use as their picture'}
                </Button>
              ) : null}
              {canTag ? (
                <Button
                  variant="quiet"
                  size="sm"
                  icon="trash"
                  onClick={() => void remove(t.id)}
                  aria-label={`Remove the box for ${t.name}`}
                >
                  Remove
                </Button>
              ) : null}
            </li>
          ))}
        </ol>
      ) : q.status === 'ready' ? (
        <p className={s.small}>No one is named on this photo yet.</p>
      ) : null}
      {studio ? <History fileId={file.id} stamp={tags.map((t) => t.id).join()} /> : null}
    </section>
  );
}

/** Studio: every name given and taken away on this photo, oldest first, with who and when. Made by hand; no engine and no scores. */
function History({ fileId, stamp }: { fileId: string; stamp: string }): ReactNode {
  const q = useData(() => call(faces.history, {}, { id: fileId }), `face-history-${fileId}-${stamp}`);
  const events = q.data?.events ?? [];
  if (!events.length) return null;
  return (
    <details className={s.history}>
      <summary>Name history ({events.length})</summary>
      <ol>
        {events.map((e, n) => (
          <li key={n} data-act={e.action}>
            <b>{e.action === 'named' ? 'Named' : 'Removed'}</b> {e.name}{' '}
            <span className={s.small}>
              by {e.by}, {dayText(e.at)}
            </span>
          </li>
        ))}
      </ol>
      <p className={s.small}>Made by: people, by hand. No face was found or matched by a machine.</p>
    </details>
  );
}
