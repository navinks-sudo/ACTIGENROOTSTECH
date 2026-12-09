// Software bill of materials and licence check from package-lock.json and the installed packages. No outside call.
// Run: npm run sbom      Writes ..\evidence\sbom.json (CycloneDX 1.5 style) and ..\evidence\licences.txt
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';

const root = resolve(import.meta.dirname, '..');
const evidence = resolve(root, '..', 'evidence');
const Lock = z.object({
  packages: z.record(
    z.string(),
    z.object({
      version: z.string().optional(),
      dev: z.boolean().optional(),
      hasInstallScript: z.boolean().optional(),
      integrity: z.string().optional(),
      license: z.string().optional(),
    }),
  ),
});
const Pkg = z.object({
  license: z.union([z.string(), z.object({ type: z.string() })]).optional(),
  licenses: z.array(z.object({ type: z.string() })).optional(),
});
const lock = Lock.parse(JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')));

// Licences that are fine to ship in a closed product. Anything else is listed for a person to decide.
const OK = /^(MIT|ISC|BSD-[23]-Clause|Apache-2\.0|0BSD|BlueOak-1\.0\.0|CC0-1\.0|Python-2\.0|CC-BY-4\.0|Unlicense|MPL-2\.0|OFL-1\.1)$/;

const rows: { name: string; version: string; licence: string; dev: boolean; installScript: boolean; integrity: string }[] = [];
for (const [path, p] of Object.entries(lock.packages)) {
  if (!path.startsWith('node_modules/')) continue;
  const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  let licence = p.license ?? '';
  const file = join(root, path, 'package.json');
  if (!licence && existsSync(file)) {
    const j = Pkg.safeParse(JSON.parse(readFileSync(file, 'utf8')));
    if (j.success)
      licence =
        typeof j.data.license === 'string'
          ? j.data.license
          : (j.data.license?.type ?? j.data.licenses?.map((l) => l.type).join(' OR ') ?? '');
  }
  rows.push({
    name,
    version: p.version ?? '?',
    licence: licence || 'UNKNOWN',
    dev: p.dev === true,
    installScript: p.hasInstallScript === true,
    integrity: p.integrity ?? '',
  });
}
rows.sort((a, b) => a.name.localeCompare(b.name));

const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  version: 1,
  metadata: { timestamp: new Date().toISOString(), component: { type: 'application', name: 'actigen-app', version: '0.1.0' } },
  components: rows.map((r) => ({
    type: 'library',
    name: r.name,
    version: r.version,
    scope: r.dev ? 'optional' : 'required',
    licenses: [{ license: { name: r.licence } }],
    hashes: r.integrity ? [{ alg: r.integrity.split('-')[0] ?? 'sha512', content: r.integrity.split('-').slice(1).join('-') }] : [],
    properties: [{ name: 'hasInstallScript', value: String(r.installScript) }],
  })),
};
writeFileSync(join(evidence, 'sbom.json'), JSON.stringify(sbom, null, 2));

const by = new Map<string, number>();
for (const r of rows) by.set(r.licence, (by.get(r.licence) ?? 0) + 1);
const odd = rows.filter((r) => !r.licence.split(/ OR | AND |[()]/).some((x) => OK.test(x.trim())));
const scripts = rows.filter((r) => r.installScript);
const prod = rows.filter((r) => !r.dev);
const text = [
  `Packages: ${rows.length} (${prod.length} that ship with the app, ${rows.length - prod.length} for building and testing only)`,
  `Licences: ${[...by]
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')}`,
  '',
  `Packages whose licence needs a person to look: ${odd.length}`,
  ...odd.map((r) => `  ${r.name}@${r.version}  ${r.licence}${r.dev ? '  (build only)' : ''}`),
  '',
  `Packages that run an install script: ${scripts.length}`,
  ...scripts.map((r) => `  ${r.name}@${r.version}${r.dev ? '  (build only)' : ''}`),
  '',
  'The packages that ship with the app:',
  ...prod.map((r) => `  ${r.name}@${r.version}  ${r.licence}`),
  '',
].join('\n');
writeFileSync(join(evidence, 'licences.txt'), text);
console.log(text.split('\n').slice(0, 12).join('\n'));
