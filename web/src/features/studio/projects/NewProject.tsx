import { useState, type SyntheticEvent, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, projects, type ProjectSettings } from '../../../../../shared/contract/projects.ts';
import { studio2 } from '../../../../../shared/contract/studio2.ts';
import { ApiError, call } from '../../../api.ts';
import { useMe } from '../../../session.tsx';
import { SUCCESS_HOLD } from '../../../lib/motion.ts';
import { Button, useAsyncState } from '../../../ui/Button.tsx';
import { useResource } from '../hooks.ts';
import { settingsProblem } from './SettingsForm.tsx';
import { SettingsEditor } from './SettingsEditor.tsx';
import styles from './projects.module.css';

/** The "New project" form: a name, and for an Admin the project's settings if they want to give them now. The server decides whether this person may. */
export function NewProject({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }): ReactNode {
  const me = useMe();
  const maySettings = me.platform['approvals.configure'] === 'Full';
  const [name, setName] = useState('');
  const [withSettings, setWithSettings] = useState(false);
  const [settings, setSettings] = useState<ProjectSettings>(DEFAULT_SETTINGS);
  const [state, run] = useAsyncState();
  const [problem, setProblem] = useState('');
  const flows = useResource(
    () => (withSettings ? call(studio2.workflows) : Promise.resolve({ workflows: [], may: { edit: false } })),
    `new-project-workflows-${String(withSettings)}`,
  );
  const submit = (e: SyntheticEvent): void => {
    e.preventDefault();
    if (state === 'loading' || state === 'success') return;
    const why = !name.trim() ? 'Give the project a name.' : withSettings ? settingsProblem(settings) : '';
    setProblem(why);
    if (why) return;
    void run(() =>
      call(projects.create, { name: name.trim(), ...(withSettings ? { settings } : {}) }).catch((err: unknown) => {
        setProblem(err instanceof ApiError ? err.message : 'The project could not be made. Try again.');
        throw err;
      }),
    ).then((ok) => {
      // the check mark shows for a moment before the list comes back
      if (ok) window.setTimeout(onDone, SUCCESS_HOLD);
    });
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
        aria-invalid={problem === 'Give the project a name.' ? true : undefined}
      />
      <Button type="submit" state={state}>
        Create project
      </Button>
      <Button variant="quiet" onClick={onCancel}>
        Cancel
      </Button>
      {maySettings ? (
        <label className={styles.pick}>
          <input type="checkbox" checked={withSettings} onChange={(e) => setWithSettings(e.target.checked)} />
          <span>Give its settings now (languages, kinds of record, tags and rules). They can be changed later.</span>
        </label>
      ) : null}
      {withSettings ? (
        <div className={styles.newSettings}>
          <h2 className={styles.newSettingsTitle}>Settings for the new project</h2>
          <SettingsEditor value={settings} onChange={setSettings} workflows={flows.data?.workflows ?? []} idBase="new-project" />
        </div>
      ) : null}
      {problem ? (
        <p id="new-project-problem" role="alert" className={styles.problem}>
          {problem}
        </p>
      ) : null}
    </form>
  );
}
