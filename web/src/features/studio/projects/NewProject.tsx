import { useState, type SyntheticEvent, type ReactNode } from 'react';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { Button } from '../../../ui/Button.tsx';
import styles from './projects.module.css';

/** The "New project" form. A project is a collection of files, so this makes one; the server decides whether this person may. */
export function NewProject({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }): ReactNode {
  const [name, setName] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const submit = (e: SyntheticEvent): void => {
    e.preventDefault();
    if (!name.trim()) return;
    setState('loading');
    setProblem('');
    call(library.addCollection, { name: name.trim() }).then(
      () => {
        setState('success');
        window.setTimeout(onDone, 500);
      },
      (err: unknown) => {
        setState('idle');
        setProblem(err instanceof ApiError ? err.message : 'The project could not be made. Try again.');
      },
    );
  };
  return (
    <form className={styles.newForm} onSubmit={submit}>
      <label htmlFor="new-project-name">Name of the new project</label>
      <input
        id="new-project-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={120}
        autoFocus
        aria-describedby={problem ? 'new-project-problem' : undefined}
      />
      <Button type="submit" state={state} disabled={!name.trim()}>
        Create project
      </Button>
      <Button variant="quiet" onClick={onCancel}>
        Cancel
      </Button>
      {problem ? (
        <p id="new-project-problem" role="alert" className={styles.problem}>
          {problem}
        </p>
      ) : null}
    </form>
  );
}
