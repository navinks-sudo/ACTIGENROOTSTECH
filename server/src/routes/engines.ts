import { z } from 'zod';
import { engines, EngineSettings, type CompareOut, type EngineKey, type EngineOut } from '../../../shared/contract/engines.ts';
import { audit } from '../audit.ts';
import { platformLevel } from '../authz.ts';
import type { App } from '../context.ts';
import { now } from '../db.ts';
import { HttpError } from '../http.ts';
import type { Routes } from '../router.ts';
import { fileVisible } from './features.ts';

/**
 * The engines a person can pick. The names, the one-line descriptions and where each one runs are fixed text; the prices are proposed
 * defaults (Standard follows the price of a printed page, the others are for the owner to confirm).
 */
const CATALOGUE: {
  key: EngineKey;
  name: string;
  good: string;
  runs: 'in_country' | 'outside';
  credits: (base: number) => number;
  sampleSeconds: number;
}[] = [
  {
    key: 'standard',
    name: 'Standard',
    good: 'Printed and typed pages, and neat handwriting.',
    runs: 'in_country',
    credits: (b) => b,
    sampleSeconds: 6,
  },
  {
    key: 'handwriting',
    name: 'Handwriting',
    good: 'Joined-up and older handwriting.',
    runs: 'in_country',
    credits: (b) => b * 2,
    sampleSeconds: 14,
  },
  {
    key: 'careful',
    name: 'Careful',
    good: 'Faded, stained or crowded pages that need a second opinion.',
    runs: 'outside',
    credits: (b) => b * 3,
    sampleSeconds: 25,
  },
];
const FIELDS: Record<string, string[]> = {
  Name: ['Mary Walsh', 'Marie Walsh', 'Mary Welsh'],
  Date: ['12 March 1947', '17 March 1947', '12 March 1941'],
  Place: ['Galway', 'Gallway', 'Galway City'],
};
const TRIAL_PAGES = 20;
const KEY = (id: string): string => `engines.${id}`;
const CHOICES = (id: string): string => `engines.choices.${id}`;

interface Choice {
  engine: string;
  version: string;
  value: string;
  by: string;
  at: string;
}

function guardSpace(app: App, spaceId: string | null): { sample: boolean } {
  const sp = spaceId
    ? app.db.one<{ account_type: string; sample: number }>('SELECT account_type,sample FROM spaces WHERE id=?', spaceId)
    : undefined;
  // a personal space never gets this, and the address does not even exist for it
  if (!sp || sp.account_type === 'individual') throw new HttpError(404, 'That page is not here.', 'not_found');
  return { sample: sp.sample === 1 };
}
function collectionIn(app: App, spaceId: string, id: string): string {
  const c = app.db.one<{ name: string }>('SELECT name FROM collections WHERE id=? AND space_id=?', id, spaceId);
  if (!c) throw new HttpError(404, 'That project is not here.', 'not_found');
  return c.name;
}
const read = <T>(app: App, spaceId: string, k: string, parse: (v: unknown) => T, empty: T): T => {
  const v = app.db.one<{ value: string }>('SELECT value FROM space_settings WHERE space_id=? AND key=?', spaceId, k)?.value;
  if (!v) return empty;
  try {
    return parse(JSON.parse(v));
  } catch {
    return empty;
  }
};
const write = (app: App, spaceId: string, k: string, v: unknown): void => {
  app.db.run(
    'INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value',
    spaceId,
    k,
    JSON.stringify(v),
  );
};
const settingsOf = (app: App, spaceId: string, id: string): EngineSettings =>
  read(app, spaceId, KEY(id), (v) => EngineSettings.parse(v), { compare: false, extra: [], skipAgreed: false, winner: null });
const choicesOf = (app: App, spaceId: string, id: string): Record<string, Choice> =>
  read(
    app,
    spaceId,
    CHOICES(id),
    (v) =>
      z
        .record(z.string(), z.object({ engine: z.string(), version: z.string(), value: z.string(), by: z.string(), at: z.string() }))
        .parse(v),
    {},
  );

/** Reading engines: which are there, who may compare them, and the comparison itself. No engine is connected in this build, so a real workspace gets an honest "not connected" and no output; only a labelled sample workspace shows made-up outputs, each marked as sample. */
export function enginesRoutes(r: Routes): void {
  const basePrice = (app: App): number =>
    app.db.one<{ credits: number }>("SELECT credits FROM credit_prices WHERE kind='paper'")?.credits ?? 1;
  r.add(engines.list, { guard: { platform: 'engines.compare.choose', action: 'view' } }, async (c) => {
    const { sample } = guardSpace(c.app, c.spaceId);
    const configure = platformLevel(c.app, c.actor, 'engines.compare.configure').level === 'Full';
    const connected = c.app.engine.connected;
    const list: EngineOut[] = CATALOGUE.map((e) => ({
      key: e.key,
      name: e.name,
      good: e.good,
      runs: e.runs,
      credits: e.credits(basePrice(c.app)),
      status: connected ? 'connected' : 'not_connected',
      secondsPerPage: sample ? e.sampleSeconds : null,
      // the technical name goes to a workspace Admin only, and only when there is an engine to name
      technical: configure && connected ? { name: c.app.engine.name, version: 'not reported' } : null,
    }));
    return { engines: list, sample, connected, may: { configure, choose: true, technical: configure } };
  });

  r.add(engines.settings, { guard: { platform: 'engines.compare.choose', action: 'view' } }, async (c) => {
    guardSpace(c.app, c.spaceId);
    const id = c.params.id ?? '';
    collectionIn(c.app, c.spaceId ?? '', id);
    return settingsOf(c.app, c.spaceId ?? '', id);
  });

  r.add(engines.saveSettings, { guard: { platform: 'engines.compare.configure', action: 'admin' } }, async (c, i) => {
    guardSpace(c.app, c.spaceId);
    const id = c.params.id ?? '';
    const space = c.spaceId ?? '';
    collectionIn(c.app, space, id);
    const next: EngineSettings = {
      compare: i.compare,
      extra: [...new Set(i.extra)].filter((k) => k !== 'standard').slice(0, 3),
      skipAgreed: i.skipAgreed,
      winner: i.winner && (i.winner === 'standard' || i.extra.includes(i.winner)) ? i.winner : null,
    };
    // "Compare engines" cannot be switched on while no engine is connected, except in a labelled sample workspace
    if (next.compare && !c.app.engine.connected && !guardSpace(c.app, space).sample)
      throw new HttpError(409, 'No reading engine is connected, so there is nothing to compare yet.', 'not_connected');
    write(c.app, space, KEY(id), next);
    audit(c.app.db, {
      space,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'engines.settings',
      target: `project ${id}`,
      detail: next,
      rid: c.rid,
    });
    return next;
  });

  r.add(engines.trial, { guard: { platform: 'engines.compare.configure', action: 'admin' } }, async (c) => {
    const { sample } = guardSpace(c.app, c.spaceId);
    const id = c.params.id ?? '';
    collectionIn(c.app, c.spaceId ?? '', id);
    if (!c.app.engine.connected && !sample) return { started: false, message: 'No reading engine is connected, so nothing was started.' };
    return {
      started: true,
      message: sample
        ? `Sample only: the first ${TRIAL_PAGES} pages are shown with made-up readings.`
        : `Reading the first ${TRIAL_PAGES} pages with each engine.`,
    };
  });

  function compare(app: App, a: Parameters<typeof platformLevel>[1], spaceId: string, id: string, sample: boolean): CompareOut {
    const s = settingsOf(app, spaceId, id);
    const used: EngineKey[] = ['standard', ...s.extra];
    const done = choicesOf(app, spaceId, id);
    const empty = (reason: string): CompareOut => ({
      sample: false,
      ready: false,
      reason,
      engines: used,
      pages: [],
      summary: { fields: 0, agreed: 0, disagree: 0, chosen: 0 },
    });
    if (!s.compare) return empty('Compare engines is off for this project.');
    if (!app.engine.connected && !sample) return empty('No reading engine is connected, so there is nothing to compare.');
    if (!sample) return empty('The trial has not run yet.');
    const files = app.db
      .all<{ id: string; name: string; pages: number; living: string; collection_id: string | null }>(
        "SELECT id,name,pages,living,collection_id FROM files WHERE space_id=? AND collection_id=? AND status='active' ORDER BY created",
        spaceId,
        id,
      )
      .filter((f) => fileVisible(app, a, f));
    const pages: CompareOut['pages'] = [];
    for (const f of files)
      for (let p = 1; p <= Math.max(1, f.pages) && pages.length < TRIAL_PAGES; p++) {
        const n = pages.length;
        pages.push({
          key: `${f.id}:${p}`,
          fileName: f.name,
          page: p,
          fields: Object.entries(FIELDS).map(([field, variants], fi) => {
            const outputs: Record<string, string> = {};
            used.forEach((e, ei) => {
              const alt = ei > 0 && (n + fi + ei) % 4 === 0;
              outputs[e] = variants[alt ? 1 + ((n + ei) % (variants.length - 1)) : 0] ?? '';
            });
            const agreed = new Set(Object.values(outputs)).size === 1;
            return { field, outputs, agreed, needsCheck: !agreed || !s.skipAgreed, chosen: done[`${f.id}:${p}:${field}`] ?? null };
          }),
        });
      }
    const all = pages.flatMap((p) => p.fields);
    return {
      sample: true,
      ready: true,
      reason: '',
      engines: used,
      pages,
      summary: {
        fields: all.length,
        agreed: all.filter((x) => x.agreed).length,
        disagree: all.filter((x) => !x.agreed).length,
        chosen: all.filter((x) => x.chosen).length,
      },
    };
  }

  r.add(engines.compare, { guard: { platform: 'engines.compare.choose', action: 'view' } }, async (c) => {
    const { sample } = guardSpace(c.app, c.spaceId);
    const id = c.params.id ?? '';
    collectionIn(c.app, c.spaceId ?? '', id);
    return compare(c.app, c.actor, c.spaceId ?? '', id, sample);
  });

  r.add(engines.choose, { guard: { platform: 'engines.compare.choose', action: 'correct' } }, async (c, i) => {
    const { sample } = guardSpace(c.app, c.spaceId);
    const id = c.params.id ?? '';
    const space = c.spaceId ?? '';
    collectionIn(c.app, space, id);
    const out = compare(c.app, c.actor, space, id, sample);
    const page = out.pages.find((p) => p.key === i.page);
    const field = page?.fields.find((f) => f.field === i.field);
    if (!page || !field) throw new HttpError(404, 'That field is not in the comparison.', 'not_found');
    // an answer is only ever one an engine gave, or the person's own edit: never a silent mix
    if (i.engine !== 'edited' && field.outputs[i.engine] !== i.value)
      throw new HttpError(400, 'That is not what this engine read.', 'invalid');
    const at = now();
    const choice: Choice = {
      engine: i.engine,
      version: i.engine === 'edited' ? '' : sample ? 'sample' : c.app.engine.name,
      value: i.value,
      by: c.user.name,
      at,
    };
    const all = choicesOf(c.app, space, id);
    all[`${i.page}:${i.field}`] = choice;
    write(c.app, space, CHOICES(id), all);
    audit(c.app.db, {
      space,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'engines.choose',
      target: `project ${id}, ${page.fileName} page ${page.page}, ${i.field}`,
      detail: { engine: choice.engine, version: choice.version, sample },
      rid: c.rid,
    });
    return compare(c.app, c.actor, space, id, sample);
  });
}
