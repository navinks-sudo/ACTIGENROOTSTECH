import { useEffect, useState, type ReactNode } from 'react';
import { LANGUAGE_NAMES, projects, type ProjectSettings, type SettingsOut } from '../../../../../shared/contract/projects.ts';
import { ruleWords } from '../../../../../shared/projectRules.ts';
import { ApiError, call } from '../../../api.ts';
import { Button } from '../../../ui/Button.tsx';
import { cx } from '../../../ui/cx.ts';
import { Chip } from '../../../ui/Chip.tsx';
import { useResource } from '../hooks.ts';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import { settingsProblem } from './SettingsForm.tsx';
import { SettingsEditor } from './SettingsEditor.tsx';
import styles from './projects.module.css';

/** The Settings tab: what this project expects. Saved as a new numbered version; a save from an old version is refused, never overwritten. */
export function SettingsPanel({ projectId, onDirty }: { projectId: string; onDirty?: (changed: boolean) => void }): ReactNode {
  const q = useResource(() => call(projects.settings, {}, { id: projectId }), `project-settings-${projectId}`);
  return (
    <Status q={q} rows={6}>
      {(d) => <Editor key={`${d.version}-${String(d.may.edit)}`} data={d} projectId={projectId} reload={q.reload} onDirty={onDirty} />}
    </Status>
  );
}

function Editor({
  data,
  projectId,
  reload,
  onDirty,
}: {
  data: SettingsOut;
  projectId: string;
  reload: () => void;
  onDirty?: ((changed: boolean) => void) | undefined;
}): ReactNode {
  const [draft, setDraft] = useState<ProjectSettings>(data.settings);
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const [conflict, setConflict] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const changed = JSON.stringify(draft) !== JSON.stringify(data.settings);
  // leaving the page or closing the tab with changes not saved asks first
  useEffect(() => {
    onDirty?.(changed);
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent): void => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed, onDirty]);
  useEffect(() => () => onDirty?.(false), [onDirty]);
  const workflows =
    data.workflows.length || !data.settings.workflow_id
      ? data.workflows
      : [{ id: data.settings.workflow_id, name: data.workflowName ?? 'A workflow that was removed' }];

  const save = async (): Promise<void> => {
    const why = settingsProblem(draft);
    if (why) return setProblem(why);
    setBusy('loading');
    setProblem('');
    try {
      await call(projects.saveSettings, { base_version: data.version, settings: draft }, { id: projectId });
      setBusy('success');
      window.setTimeout(reload, 600);
    } catch (e) {
      setBusy('idle');
      if (e instanceof ApiError && e.code === 'conflict') setConflict(true);
      setProblem(e instanceof ApiError ? e.message : 'The settings could not be saved. Try again.');
    }
  };

  return (
    <>
      <Panel
        title="Settings"
        aside={<Chip tone={data.version ? 'teal' : 'neutral'}>{data.version ? `Version ${data.version}` : 'Not saved yet'}</Chip>}
      >
        {data.version && data.by ? (
          <p className={kit.mutInline}>
            Saved by {data.by} on {data.at?.slice(0, 10)}. Values and runs keep the version they were made with.
          </p>
        ) : null}
        {data.may.edit ? null : (
          <p className={kit.mutInline} role="note">
            You can read these settings but not change them. {data.may.reason}
          </p>
        )}
        <SettingsEditor value={draft} onChange={setDraft} readOnly={!data.may.edit} workflows={workflows} idBase={`set-${projectId}`} />
        {problem ? (
          <div className={styles.problemBox} role="alert">
            <p>{problem}</p>
            {conflict ? (
              <Button variant="ghost" size="sm" icon="refresh" onClick={reload}>
                Reload the settings
              </Button>
            ) : null}
          </div>
        ) : null}
        {data.may.edit ? (
          <div className={cx(styles.saveRow, styles.stickySave)}>
            <span className={kit.mutInline} role="status">
              {changed ? 'Unsaved changes' : 'No changes'}
            </span>
            <Button state={busy} disabled={!changed} onClick={() => void save()}>
              Save settings
            </Button>
            {changed ? (
              <Button variant="quiet" onClick={() => setDraft(data.settings)}>
                Discard
              </Button>
            ) : null}
          </div>
        ) : null}
      </Panel>
      {data.version ? (
        <Panel title="Earlier versions">
          {showHistory ? (
            <History projectId={projectId} />
          ) : (
            <Button variant="ghost" size="sm" icon="history" onClick={() => setShowHistory(true)}>
              Show earlier versions
            </Button>
          )}
        </Panel>
      ) : null}
    </>
  );
}

function History({ projectId }: { projectId: string }): ReactNode {
  const q = useResource(() => call(projects.history, {}, { id: projectId }), `project-history-${projectId}`);
  return (
    <Status q={q} rows={3}>
      {(h) => (
        <ol className={styles.history}>
          {h.versions.map((v) => (
            <li key={v.version}>
              <details>
                <summary>
                  <b>Version {v.version}</b> saved by {v.by} on {v.at.slice(0, 10)}
                </summary>
                <SettingsSummary s={v.settings} />
              </details>
            </li>
          ))}
        </ol>
      )}
    </Status>
  );
}

function SettingsSummary({ s }: { s: ProjectSettings }): ReactNode {
  const none = 'none';
  return (
    <dl className={styles.summary}>
      <dt>Languages</dt>
      <dd>{s.languages.map((l) => LANGUAGE_NAMES[l]).join(', ') || none}</dd>
      <dt>Translate into</dt>
      <dd>{s.target_language ? LANGUAGE_NAMES[s.target_language] : 'Do not translate'}</dd>
      <dt>Kinds of record</dt>
      <dd>{s.doc_types.join(', ') || none}</dd>
      <dt>Tags</dt>
      <dd>{s.tags.map((t) => `${t.name} (${t.type}${t.required ? ', must be filled in' : ''})`).join('; ') || none}</dd>
      <dt>Rules</dt>
      <dd>{s.rules.map(ruleWords).join('; ') || none}</dd>
      <dt>Start by itself</dt>
      <dd>{s.auto_start ? 'On' : 'Off'}</dd>
    </dl>
  );
}
