import { plan } from '../../../shared/contract/plan.ts';
import { PLAN_ROWS, SAMPLE_TIER } from '../../../shared/samplePlan.ts';
import { audit } from '../audit.ts';
import { decidePlatform, platformLevel } from '../authz.ts';
import type { App } from '../context.ts';
import { now } from '../db.ts';
import { HttpError } from '../http.ts';
import { limitFor } from '../limits.ts';
import type { Routes } from '../router.ts';

const MB = 1024 * 1024;
/** The numbers a sample space shows (the Family plan in the demo portal). Made up, and the screen says Sample. */
interface UsageRow {
  key: string;
  label: string;
  used: number;
  of: number | null;
  unit: string;
}
const SAMPLE_USAGE: UsageRow[] = [
  { key: 'pages', label: 'Pages read', used: 1240, of: 2000, unit: 'pages' },
  { key: 'sound', label: 'Sound', used: 6.5, of: 10, unit: 'hours' },
  { key: 'film', label: 'Film', used: 0.6, of: 2, unit: 'hours' },
  { key: 'storage', label: 'Storage', used: 18, of: 50, unit: 'GB' },
  { key: 'questions', label: 'Questions asked', used: 214, of: 500, unit: 'questions' },
];

const isSample = (app: App, space: string): boolean =>
  !!app.db.one<{ sample: number }>('SELECT sample FROM spaces WHERE id=?', space)?.sample;

/** What a real space really counts: pages added this month, files and storage. No trial, no plan: billing is not connected. */
function realUsage(app: App, space: string): UsageRow[] {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const pages = app.db.one<{ n: number }>(
    "SELECT COALESCE(SUM(pages),0) AS n FROM files WHERE space_id=? AND status='active' AND created>=?",
    space,
    start.toISOString(),
  )?.n;
  const u = app.db.one<{ used_bytes: number; used_files: number }>('SELECT used_bytes,used_files FROM space_usage WHERE space_id=?', space);
  return [
    { key: 'pages', label: 'Pages added this month', used: pages ?? 0, of: null, unit: 'pages' },
    {
      key: 'files',
      label: 'Files',
      used: u?.used_files ?? 0,
      of: limitFor(app, space, 'limit.space_files', app.cfg.spaceFiles),
      unit: 'files',
    },
    {
      key: 'storage',
      label: 'Storage',
      used: Math.round((u?.used_bytes ?? 0) / MB),
      of: Math.round(limitFor(app, space, 'limit.space_bytes', app.cfg.spaceQuotaBytes) / MB),
      unit: 'MB',
    },
  ];
}

export function planRoutes(r: Routes): void {
  // Anyone fully signed in may see the plan chip and the meter; a real space's own numbers only go to people with billing rights.
  r.add(plan.summary, { guard: { self: true } }, async (c) => {
    const { app } = c;
    if (!c.spaceId) throw new HttpError(404, 'Not found.', 'not_found');
    const sample = isSample(app, c.spaceId);
    const billing = platformLevel(app, c.actor, 'billing.manage').level !== 'Hidden';
    return {
      sample,
      planTier: SAMPLE_TIER,
      addons: sample
        ? app.db
            .all<{ feature_no: number }>('SELECT feature_no FROM sample_addons WHERE space_id=? ORDER BY feature_no', c.spaceId)
            .map((x) => x.feature_no)
        : [],
      canTurnOn: decidePlatform(app, c.actor, 'billing.manage', 'admin').outcome === 'allow',
      trialDaysLeft: sample ? 12 : null,
      usage: sample ? SAMPLE_USAGE : billing ? realUsage(app, c.spaceId) : [],
    };
  });

  r.add(plan.turnOn, { guard: { platform: 'billing.manage', action: 'admin' } }, async (c, i) => {
    const { app } = c;
    if (!isSample(app, c.spaceId))
      throw new HttpError(409, 'Billing is not connected, so nothing can be turned on or charged here.', 'not_connected');
    const row = PLAN_ROWS[i.featureNo - 1];
    if (!row || row.tier <= SAMPLE_TIER) throw new HttpError(400, 'That feature is already part of the plan.', 'in_plan');
    const added = app.db.run(
      'INSERT OR IGNORE INTO sample_addons(space_id,feature_no,by,at) VALUES(?,?,?,?)',
      c.spaceId,
      i.featureNo,
      c.user.id,
      now(),
    );
    if (added > 0)
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'plan.addon.on',
        target: `feature ${i.featureNo}`,
        detail: { sample: true, charged: 0 },
        rid: c.rid,
      });
    return { ok: true as const };
  });

  r.add(plan.turnOff, { guard: { platform: 'billing.manage', action: 'admin' } }, async (c) => {
    const { app } = c;
    const no = Number(c.params.n);
    if (!Number.isInteger(no)) throw new HttpError(404, 'Not found.', 'not_found');
    if (app.db.run('DELETE FROM sample_addons WHERE space_id=? AND feature_no=?', c.spaceId, no) > 0)
      audit(app.db, {
        space: c.spaceId,
        actor: c.user.id,
        role: c.actor.baseRole,
        action: 'plan.addon.off',
        target: `feature ${no}`,
        detail: { sample: true },
        rid: c.rid,
      });
    return { ok: true as const };
  });
}
