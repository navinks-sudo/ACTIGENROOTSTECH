// Writes ..\FEATURES.md, the coverage ledger: one row for each of the 161 features, from the same database tables the app uses.
// Run: npm run ledger
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { loadConfig } from '../server/src/config.ts';
import { createApp } from '../server/src/create.ts';
import { seedReference } from '../server/src/seed/reference.ts';

const root = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'actigen-ledger-'));
const cfg = loadConfig(
  { ACTIGEN_ENV: 'test', ACTIGEN_DATA_KEY: Buffer.alloc(32, 7).toString('base64'), ACTIGEN_DATA_DIR: dir, ACTIGEN_PORT: '0' },
  root,
);
const app = createApp(cfg);
seedReference(app.db, join(root, 'seed'));

interface Row {
  no: number;
  name: string;
  module: string;
  s11: string;
  s12: string;
  s13: string;
  route: string;
  status: 'built' | 'built_except_ai' | 'not_built';
  status_note: string;
  endpoints: string;
  tests: string;
  component: string;
}
const rows = app.db.all<Row>(
  'SELECT no,name,module,s11,s12,s13,route,status,status_note,endpoints,tests,component FROM features ORDER BY no',
);
const cells = app.db.all<{ feature_no: number; role: string; level: string }>(
  "SELECT feature_no,role,level FROM feature_permissions WHERE level<>'Hidden' ORDER BY feature_no",
);
const roles = new Map<number, string[]>();
for (const c of cells) roles.set(c.feature_no, [...(roles.get(c.feature_no) ?? []), `${c.role} ${c.level}`]);

const label = { built: 'Built', built_except_ai: 'Built except AI', not_built: 'Not built yet' } as const;
const count = { built: 0, built_except_ai: 0, not_built: 0 };
const lines: string[] = [];
for (const r of rows) {
  count[r.status]++;
  const eps = z.array(z.string()).parse(JSON.parse(r.endpoints));
  const tests = z.array(z.string()).parse(JSON.parse(r.tests));
  const cell = (s: string): string => s.replace(/\|/g, '/').replace(/\s+/g, ' ');
  lines.push(
    `| ${r.no} | ${cell(r.name)} | ${cell(r.module)} | ${[r.s11, r.s12, r.s13].map((x) => x || '-').join(' / ')} | \`${r.route}\` | ${cell(eps.join('<br>'))} | ${cell((roles.get(r.no) ?? ['nobody']).join(', '))} | ${cell(tests.join('<br>'))} | ${label[r.status]} |`,
  );
}
if (rows.length !== 161) throw new Error(`Expected 161 features, found ${rows.length}`);

const head = `# ACTIGEN feature ledger

One row for each of the 161 features. It is made from the database the app uses (\`npm run ledger\`), so it cannot drift from the code.
The same table is on screen in the app: **All features**.

| Status | Count |
| --- | --- |
| Built | ${count.built} |
| Built except AI | ${count.built_except_ai} |
| Not built yet | ${count.not_built} |
| All features | ${rows.length} |

* **Built**: works on your own files, end to end, stored in the database, with tests.
* **Built except AI**: everything works except the part an AI engine would make. That part says "Not connected", charges nothing and offers a typed result that a second person must check.
* **Not built yet**: the screen exists and says so. Nothing fake is shown.
* Roles allowed come from the role matrix in the database. A role not listed cannot open the feature at all.
* Tests: the first-line checks for each feature are the generated role test (all 161 features by all 6 roles) and the route-guard test. Feature-specific tests are listed in the Tests column.

| No. | Feature | Module | Canvas frames (S11 / S12 / S13) | Route | Server endpoints | Roles allowed | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
`;
writeFileSync(resolve(root, '..', 'FEATURES.md'), `${head}${lines.join('\n')}\n`);
app.db.close();
rmSync(dir, { recursive: true, force: true });
console.log(
  `FEATURES.md written: ${rows.length} rows. Built ${count.built}, Built except AI ${count.built_except_ai}, Not built yet ${count.not_built}.`,
);
