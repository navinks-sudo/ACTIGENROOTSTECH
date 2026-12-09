import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { Db } from '../db.ts';

const Cell = z.object({ level: z.string(), detail: z.string(), src: z.string() });
const Matrix = z.object({
  roles: z.array(z.string()),
  role_map: z.array(z.array(z.string())),
  classes: z.record(
    z.string(),
    z.object({ label: z.string(), cells: z.record(z.string(), Cell), approver: z.string(), audited: z.string(), private: z.string() }),
  ),
  features: z.array(z.object({ n: z.number(), cells: z.record(z.string(), Cell) })),
});
const Feat = z.array(
  z.object({
    n: z.number(),
    name: z.string(),
    module: z.string(),
    home: z.string(),
    tag: z.enum(['Ready', 'Preview', 'Later']),
    arch: z.string(),
    cls: z.string(),
    route: z.string(),
    s11: z.string(),
    s12: z.string(),
    s13: z.string(),
  }),
);
const Block = z.looseObject({ t: z.string() });
const Frame = z.object({ frame: z.string(), title: z.string(), subtitle: z.string(), blocks: z.array(Block), wrong: z.array(z.string()) });
const Screens = z.record(z.string(), z.object({ s11: Frame, s12: Frame.optional(), s13: z.string().optional() }));
const Platform = z.array(
  z.object({
    key: z.string(),
    what: z.string(),
    cells: z.record(z.string(), z.object({ level: z.string(), detail: z.string() })),
    frames: z.string(),
  }),
);
const Rules = z.object({
  default: z.object({
    archetype: z.string(),
    component: z.string(),
    ai: z.boolean(),
    status: z.enum(['built', 'built_except_ai', 'not_built']),
    note: z.string(),
    endpoints: z.array(z.string()).optional(),
    tests: z.array(z.string()).optional(),
  }),
  rules: z.array(
    z.object({
      nos: z.array(z.number()).optional(),
      cls: z.array(z.string()).optional(),
      name: z.string().optional(),
      archetype: z.string(),
      component: z.string(),
      ai: z.boolean(),
      status: z.enum(['built', 'built_except_ai', 'not_built']),
      note: z.string(),
      endpoints: z.array(z.string()).optional(),
      tests: z.array(z.string()).optional(),
    }),
  ),
});
const Areas = z.object({
  modules: z.record(z.string(), z.string()),
  nameRules: z.array(z.object({ regex: z.string(), area: z.string() })),
  features: z.record(z.string(), z.string()),
});
const Settings = z.object({
  settings: z.array(z.object({ key: z.string(), value: z.string(), note: z.string() })),
  credit_prices: z.array(z.object({ kind: z.string(), credits: z.number(), per: z.string(), label: z.string() })),
});
const Actions = z.object({
  levels: z.array(z.object({ key: z.string(), rank: z.number() })),
  rows: z.array(z.object({ level: z.string(), action: z.string(), outcome: z.string() })),
});

const read = <S extends z.ZodType>(dir: string, file: string, s: S): z.infer<S> =>
  s.parse(JSON.parse(readFileSync(join(dir, file), 'utf8')));

export const ARCHETYPE_ENDPOINTS: Record<string, string[]> = {
  ai_task: [
    'GET /api/features/:n',
    'POST /api/features/:n/jobs',
    'GET /api/features/:n/jobs',
    'POST /api/features/:n/results',
    'GET /api/features/:n/results',
    'POST /api/results/:id/decision',
  ],
};

/** Loads the reference data (roles, levels, classes, 161 features, the 966 cells, platform keys, prices) into an empty database. Run again to refresh it. */
export function seedReference(db: Db, dir: string): { features: number; cells: number } {
  const m = read(dir, 'rbac_matrix.json', Matrix);
  const feats = read(dir, 'features.json', Feat);
  const screens = read(dir, 'screens.json', Screens);
  const platform = read(dir, 'platform_permissions.json', Platform);
  const rules = read(dir, 'archetypes.json', Rules);
  const areas = read(dir, 'areas.json', Areas);
  const st = read(dir, 'settings.json', Settings);
  const acts = read(dir, 'level_actions.json', Actions);
  const verbs = read(dir, 'role_verbs.json', z.record(z.string(), z.array(z.string())));
  let cells = 0;
  db.tx(() => {
    for (const t of ['feature_permissions', 'platform_permissions', 'class_defaults', 'level_actions', 'role_verbs', 'credit_prices'])
      db.run(`DELETE FROM ${t}`); // scan-ok: table names come from a fixed list in this file
    const names = new Map(m.role_map.map((r) => [r[0] ?? '', r]));
    m.roles.forEach((role, i) => {
      const row = names.get(role) ?? [];
      const kind = role === 'Support' ? 'support' : role === 'Guest' ? 'guest' : 'customer';
      db.run(
        'INSERT INTO roles(key,kind,rank,label_individual,label_studio) VALUES(?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET kind=excluded.kind, rank=excluded.rank, label_individual=excluded.label_individual, label_studio=excluded.label_studio',
        role,
        kind,
        i,
        (row[4] ?? role).replace(/ \(.*/, ''),
        (row[5] ?? role).replace(/ \(.*/, ''),
      );
    });
    for (const [role, vs] of Object.entries(verbs)) for (const v of vs) db.run('INSERT INTO role_verbs(role,verb) VALUES(?,?)', role, v);
    for (const l of acts.levels)
      db.run('INSERT INTO levels(key,rank) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET rank=excluded.rank', l.key, l.rank);
    for (const a of acts.rows) db.run('INSERT INTO level_actions(level,action,outcome) VALUES(?,?,?)', a.level, a.action, a.outcome);
    for (const [key, c] of Object.entries(m.classes)) {
      db.run(
        'INSERT INTO classes(key,label,approver,audited,private_rule,locked) VALUES(?,?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET label=excluded.label, approver=excluded.approver, audited=excluded.audited, private_rule=excluded.private_rule, locked=excluded.locked',
        key,
        c.label,
        c.approver,
        c.audited,
        c.private,
        ['biometric', 'dna', 'guard', 'original'].includes(key) ? 1 : 0,
      );
      for (const [role, cell] of Object.entries(c.cells))
        db.run('INSERT INTO class_defaults(class_key,role,level,detail) VALUES(?,?,?,?)', key, role, cell.level, cell.detail);
    }
    for (const f of feats) {
      const frame = screens[String(f.n)];
      if (!frame) throw new Error(`No screen data for feature ${f.n}`);
      const rule =
        rules.rules.find(
          (r) =>
            (!r.nos || r.nos.includes(f.n)) &&
            (!r.cls || r.cls.includes(f.cls)) &&
            (!r.name || new RegExp(r.name, 'i').test(f.name)) &&
            (r.nos || r.cls || r.name),
        ) ?? rules.default;
      const area =
        areas.features[String(f.n)] ??
        areas.nameRules.find((r) => new RegExp(r.regex, 'i').test(f.name))?.area ??
        areas.modules[f.module] ??
        'tools';
      const endpoints = rule.endpoints ?? ARCHETYPE_ENDPOINTS[rule.archetype] ?? [];
      const tests = rule.tests ?? ['server/test/features.test.ts', 'server/test/roles.test.ts'];
      db.run(
        'INSERT INTO features(no,name,module,area,home,tag,arch_status,class_key,route,s11,s12,s13,title,subtitle,archetype,component,ai,status,status_note,endpoints,tests,spec,studio) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(no) DO UPDATE SET name=excluded.name,module=excluded.module,area=excluded.area,home=excluded.home,tag=excluded.tag,arch_status=excluded.arch_status,class_key=excluded.class_key,route=excluded.route,s11=excluded.s11,s12=excluded.s12,s13=excluded.s13,title=excluded.title,subtitle=excluded.subtitle,archetype=excluded.archetype,component=excluded.component,ai=excluded.ai,status=excluded.status,status_note=excluded.status_note,endpoints=excluded.endpoints,tests=excluded.tests,spec=excluded.spec,studio=excluded.studio',
        f.n,
        f.name,
        f.module,
        area,
        f.home,
        f.tag,
        f.arch,
        f.cls,
        f.route,
        f.s11,
        f.s12,
        f.s13,
        frame.s11.title,
        frame.s11.subtitle,
        rule.archetype,
        rule.component,
        rule.ai ? 1 : 0,
        rule.status,
        rule.note,
        JSON.stringify(endpoints),
        JSON.stringify(tests),
        JSON.stringify({ blocks: frame.s11.blocks, wrong: frame.s11.wrong }),
        JSON.stringify(
          frame.s12 ? { frame: frame.s12.frame, title: frame.s12.title, subtitle: frame.s12.subtitle, blocks: frame.s12.blocks } : {},
        ),
      );
    }
    for (const f of m.features)
      for (const [role, cell] of Object.entries(f.cells)) {
        db.run(
          'INSERT INTO feature_permissions(feature_no,role,level,detail,src) VALUES(?,?,?,?,?)',
          f.n,
          role,
          cell.level,
          cell.detail,
          cell.src,
        );
        cells++;
      }
    for (const p of platform)
      for (const [role, c] of Object.entries(p.cells))
        db.run(
          'INSERT INTO platform_permissions(key,role,level,detail,what,frames) VALUES(?,?,?,?,?,?)',
          p.key,
          role,
          c.level,
          c.detail,
          p.what,
          p.frames,
        );
    for (const s of st.settings)
      db.run(
        'INSERT INTO settings(key,value,note) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, note=excluded.note',
        s.key,
        s.value,
        s.note,
      );
    for (const p of st.credit_prices)
      db.run('INSERT INTO credit_prices(kind,credits,per,label) VALUES(?,?,?,?)', p.kind, p.credits, p.per, p.label);
  });
  return { features: feats.length, cells };
}
