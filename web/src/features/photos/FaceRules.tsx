import { useState, type ReactNode } from 'react';
import { faces } from '../../../../shared/contract/faces.ts';
import type { PersonOut } from '../../../../shared/contract/people.ts';
import { photos } from '../../../../shared/contract/photos.ts';
import { call } from '../../api.ts';
import { useLevel } from '../../session.tsx';
import { msg, useData, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import s from './Photos.module.css';

const PERMISSION = 136;
/** Faces (the server guards the faces switch with it); a role without it is not asked about the switch at all. */
const FACES = 77;

/** The space's faces switch and, per person, deleting everything about their face. Admin only; everyone else sees the state. */
export function FaceRules({ onChange }: { onChange?: () => void }): ReactNode {
  const level = useLevel();
  // undefined while the levels load: wait, so a role without faces never calls for them
  return (level(FACES) ?? 'Hidden') === 'Hidden' ? null : <FaceRule admin={level(PERMISSION) === 'Full'} onChange={onChange} />;
}

function FaceRule({ admin, onChange }: { admin: boolean; onChange?: (() => void) | undefined }): ReactNode {
  const rule = useData(() => call(photos.facesRule, {}), 'faces-rule');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  // while it loads, an empty box of the same height keeps the page below from jumping
  if (rule.status === 'loading') return <div className={s.ruleWait} aria-hidden="true" />;
  if (rule.status !== 'ready' || !rule.data) return null;
  const on = rule.data.allowed;
  const flip = async (): Promise<void> => {
    setBusy(true);
    setProblem('');
    try {
      await call(photos.setFacesRule, { allowed: !on });
      rule.reload();
      onChange?.();
    } catch (e) {
      setProblem(msg(e));
    }
    setBusy(false);
  };
  return (
    <section className={s.rule} data-on={on || undefined} aria-labelledby="faces-rule">
      <span className={s.ruleIcon}>
        <Icon name="face" size={22} />
      </span>
      <div>
        <h2 id="faces-rule" className={s.h3}>
          {on ? 'Faces are on for this space' : 'Faces are off for this space'}
        </h2>
        <p className={s.hint}>
          {on
            ? 'People can draw a box around a face and say who it is, for people who agreed. Nothing finds or matches a face by itself.'
            : 'No boxes are drawn or shown on any photo. The names already given are kept, out of sight, until faces are switched on again.'}
        </p>
        {problem ? (
          <p className={s.problem} role="alert">
            {problem}
          </p>
        ) : null}
      </div>
      {admin ? (
        <Button size="sm" variant={on ? 'quiet' : 'primary'} state={busy ? 'loading' : 'idle'} onClick={() => void flip()}>
          {on ? 'Switch faces off' : 'Switch faces on'}
        </Button>
      ) : null}
    </section>
  );
}

/** Deletes every box of one person and the picture cut from it, and switches their permission off (on request, or for the family). */
export function ForgetFace({ person, onDone }: { person: PersonOut; onDone: () => void }): ReactNode {
  const level = useLevel();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  if (level(PERMISSION) !== 'Full' || person.masked) return null;
  const go = async (): Promise<void> => {
    setBusy(true);
    setProblem('');
    try {
      const r = await call(faces.forget, {}, { id: person.id });
      toast(
        `Deleted ${r.deletedBoxes} ${r.deletedBoxes === 1 ? 'box' : 'boxes'}${r.deletedPicture ? ' and the picture' : ''} for ${person.name}.`,
      );
      setAsking(false);
      onDone();
    } catch (e) {
      setProblem(msg(e));
    }
    setBusy(false);
  };
  if (!asking)
    return (
      <span className={s.redText}>
        <Button size="sm" variant="quiet" icon="trash" onClick={() => setAsking(true)} aria-label={`Delete face data of ${person.name}`}>
          Delete face data
        </Button>
      </span>
    );
  return (
    <span className={s.ask} role="group" aria-label={`Delete the face data of ${person.name}?`}>
      <span>Every box naming {person.name} and their picture go for good, and face permission is switched off.</span>
      <Button size="sm" variant="danger" state={busy ? 'loading' : 'idle'} onClick={() => void go()}>
        Delete
      </Button>
      <Button size="sm" variant="quiet" onClick={() => setAsking(false)}>
        Keep
      </Button>
      {problem ? (
        <span className={s.problem} role="alert">
          {problem}
        </span>
      ) : null}
    </span>
  );
}
