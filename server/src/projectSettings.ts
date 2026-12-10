import { DEFAULT_SETTINGS, ProjectSettings } from '../../shared/contract/projects.ts';
import { WorkflowStep } from '../../shared/contract/studio2.ts';
import { z } from 'zod';
import type { App } from './context.ts';
import { newId, now } from './db.ts';

export interface SettingsRow {
  version: number;
  settings: ProjectSettings;
  by: string | null;
  at: string | null;
}
/** The newest saved settings of a project, or the empty ones (version 0) when nobody has saved any. */
export function currentSettings(app: App, collectionId: string): SettingsRow {
  const row = app.db.one<{ version: number; body: string; by: string; at: string }>(
    'SELECT version,body,by,at FROM project_settings WHERE collection_id=? ORDER BY version DESC LIMIT 1',
    collectionId,
  );
  if (!row) return { version: 0, settings: DEFAULT_SETTINGS, by: null, at: null };
  const parsed = ProjectSettings.safeParse(JSON.parse(row.body));
  // a stored version always passed this check when it was saved; a broken one reads as empty rather than stopping the project
  return { version: row.version, settings: parsed.success ? parsed.data : DEFAULT_SETTINGS, by: row.by, at: row.at };
}

/** Steps that need an AI engine. While none is connected they are marked so, and nothing is made up for them. */
export const ENGINE_STEPS: ReadonlySet<string> = new Set(['restore', 'read', 'tags', 'faces']);

/**
 * A file just arrived in a project. When the project says "start by itself" and has a saved workflow, this records a queued run of that
 * workflow with the settings version in force. Called inside the upload's transaction, so the run exists only if the file does.
 */
export function autoStart(app: App, f: { id: string; space_id: string; collection_id: string | null; uploaded_by: string }): void {
  if (!f.collection_id) return;
  const { version, settings } = currentSettings(app, f.collection_id);
  if (!settings.auto_start || !settings.workflow_id) return;
  const wf = app.db.one<{ id: string; name: string; steps: string }>(
    'SELECT id,name,steps FROM workflows WHERE id=? AND space_id=?',
    settings.workflow_id,
    f.space_id,
  );
  if (!wf) return; // the workflow was removed since; there is nothing to start
  const steps = z.array(WorkflowStep).catch([]).parse(JSON.parse(wf.steps));
  app.db.run(
    'INSERT INTO runs(id,space_id,collection_id,workflow_id,workflow_name,settings_version,status,trigger,file_id,steps,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
    newId(),
    f.space_id,
    f.collection_id,
    wf.id,
    wf.name,
    version,
    'queued',
    'auto',
    f.id,
    JSON.stringify(
      steps.map((s) => ({
        id: s.id,
        kind: s.kind,
        state: ENGINE_STEPS.has(s.kind) && !app.engine.connected ? 'not_connected' : 'waiting',
      })),
    ),
    f.uploaded_by,
    now(),
  );
}
