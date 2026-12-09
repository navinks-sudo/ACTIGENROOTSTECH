// Build step: reads the (read-only) design folder and writes plain data files into app/seed.
// The running app never reads the design folder; it reads the database that is seeded from app/seed.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { find, findAll, parse, textOf, type Node } from './htmltree.ts';

const screens = resolve(process.env.ACTIGEN_SCREENS ?? join(import.meta.dirname, '..', '..', '..', 'actigen-screens'));
const out = join(import.meta.dirname, '..', 'seed');
mkdirSync(out, { recursive: true });
if (!existsSync(join(screens, 'RBAC_MATRIX.json'))) throw new Error(`Design folder not found: ${screens}`);

copyFileSync(join(screens, 'RBAC_MATRIX.json'), join(out, 'rbac_matrix.json'));
const matrix = JSON.parse(readFileSync(join(screens, 'RBAC_MATRIX.json'), 'utf8')) as {
  features: { n: number; name: string; module: string; home: string; status: string; arch_status: string; cls: string }[];
};

// rbac.md section 3 (platform permission keys) and section 7 (route and frames per feature)
const rbac = readFileSync(join(screens, 'handoff', 'rbac.md'), 'utf8');
const rows = (from: string, to: string): string[][] => {
  const a = rbac.indexOf(from);
  const b = rbac.indexOf(to, a);
  return rbac
    .slice(a, b)
    .split('\n')
    .filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l))
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
};
const roleKeys = ['Admin', 'Operator', 'Checker', 'Viewer', 'Guest', 'Support'];
const LEVELS = ['Full', 'Limited', 'View only', 'Request approval', 'Hidden'];
const cell = (raw: string): { level: string; detail: string } => {
  const level = LEVELS.find((l) => raw === l || raw.startsWith(l + ' ')) ?? (raw === 'n/a' ? 'Hidden' : 'Hidden');
  const m = /\((.*)\)/.exec(raw);
  return { level, detail: m?.[1] ?? '' };
};
const platform = rows('| Permission key', '## 4.')
  .slice(1)
  .map((r) => ({
    key: (r[0] ?? '').replace(/`/g, ''),
    what: r[1] ?? '',
    cells: Object.fromEntries(roleKeys.map((k, i) => [k, cell(r[2 + i] ?? '')])),
    frames: r[8] ?? '',
  }));
writeFileSync(join(out, 'platform_permissions.json'), JSON.stringify(platform, null, 1));

// Which verbs a role holds when its level is Full (rbac.md section 5)
const verbs: Record<string, string[]> = {};
for (const r of rows('| Class | Features | Admin', '## 6.').slice(1)) {
  roleKeys.forEach((k, i) => {
    const m = /^Full: ([a-z, ]+)/.exec(r[2 + i] ?? '');
    if (m)
      verbs[k] = [
        ...new Set([
          ...(verbs[k] ?? []),
          ...(m[1] ?? '')
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
        ]),
      ];
  });
}
writeFileSync(join(out, 'role_verbs.json'), JSON.stringify(verbs, null, 1));

const featRows = rows('| No. | Feature | Module | Label', '## 8').slice(1);
const frame = (c: string | undefined): string => (!c || c === '-' ? '' : c);
const routeOf = new Map(
  featRows.map((r) => [
    Number(r[0]),
    { route: (r[5] ?? '').replace(/`/g, '').replace('#', ''), s11: frame(r[7]), s12: frame(r[8]), s13: frame(r[9]) },
  ]),
);

// Per feature: title, subtitle and the task card of the canvas, reduced to controls. Sample content is dropped on purpose.
type Block =
  | { t: 'choice'; options: string[]; def: number }
  | { t: 'chips'; options: string[]; on: number[] }
  | { t: 'toggle'; label: string; on: boolean }
  | { t: 'field'; label: string; select: boolean }
  | { t: 'slider'; label: string }
  | { t: 'fact'; label: string }
  | { t: 'table'; head: string[] }
  | { t: 'check'; label: string }
  | { t: 'compare'; before: string; after: string }
  | { t: 'drop'; title: string; hint: string }
  | { t: 'media' }
  | { t: 'button'; label: string; primary: boolean };
function blocksOf(card: Node): Block[] {
  const res: Block[] = [];
  let sawDrop = false;
  const visit = (n: Node): void => {
    const c = n.cls;
    if (c.includes('seg')) {
      const o = n.kids.map((k) => ({ t: textOf(k), on: k.cls.includes('on') }));
      res.push({
        t: 'choice',
        options: o.map((x) => x.t),
        def: Math.max(
          0,
          o.findIndex((x) => x.on),
        ),
      });
      return;
    }
    if (c.includes('tg')) {
      const sib = n.parent?.kids.find((k) => k !== n && k.cls.includes('sm'));
      res.push({ t: 'toggle', label: sib ? textOf(sib) : '', on: c.includes('on') });
      return;
    }
    if (c.includes('chipf')) return; // grouped by the parent below
    if (n.kids.some((k) => k.cls.includes('chipf')) && !c.includes('card')) {
      const ch = n.kids.filter((k) => k.cls.includes('chipf'));
      res.push({ t: 'chips', options: ch.map(textOf), on: ch.flatMap((k, i) => (k.cls.includes('on') ? [i] : [])) });
      for (const k of n.kids) if (!k.cls.includes('chipf')) visit(k);
      return;
    }
    if (c.includes('fld')) {
      const label = find(n, (x) => x.tag === 'label');
      res.push({ t: 'field', label: label ? textOf(label) : '', select: !!find(n, (x) => x.tag === 'svg') || true });
      return;
    }
    if (c.includes('sl') && !c.includes('slider-x')) {
      res.push({ t: 'slider', label: textOf(n) });
      return;
    }
    if (c.includes('kv')) {
      res.push({ t: 'fact', label: textOf(n.kids[0] ?? n) });
      return;
    }
    if (c.includes('tbl')) {
      const head = findAll(n, (x) => x.tag === 'th').map(textOf);
      res.push({ t: 'table', head: head.length ? head : textOf(n).split(' ').slice(0, 4) });
      return;
    }
    if (c.includes('chk')) {
      res.push({ t: 'check', label: textOf(n) });
      return;
    }
    if (c.includes('cmp')) {
      const l = findAll(n, (x) => x.cls.includes('lab')).map(textOf);
      res.push({ t: 'compare', before: l[0] ?? 'Original', after: l[1] ?? 'Result' });
      return;
    }
    if (c.includes('btn')) {
      res.push({ t: 'button', label: textOf(n), primary: c.includes('p') });
      return;
    }
    if (
      c.includes('ban') ||
      c.includes('rsn') ||
      c.includes('pbar') ||
      c.includes('ai') ||
      c.includes('badge') ||
      c.includes('num') ||
      c.includes('stat')
    )
      return;
    if (n.tag === 'img' || c.includes('ph')) {
      if (!res.some((b) => b.t === 'media' || b.t === 'compare')) res.push({ t: 'media' });
      return;
    }
    // the drop zone of the canvas: a box with a bold title and a hint, no class
    const b = n.kids.find((k) => k.cls.includes('sm') && k.cls.includes('b'));
    const x = n.kids.find((k) => k.cls.includes('xs'));
    if (!sawDrop && b && x && /^(drop|choose|upload|add|take|tap|start recording)/i.test(textOf(b)) && n.kids.length <= 4) {
      sawDrop = true;
      res.push({ t: 'drop', title: textOf(b), hint: textOf(x) });
      return;
    }
    for (const k of n.kids) visit(k);
  };
  for (const k of card.kids.slice(1)) visit(k); // first child is the role header row
  // keep first button row only as primary / secondary
  const seen = new Set<string>();
  return res.filter((b) => {
    const key = JSON.stringify(b);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const spec: Record<number, unknown> = {};
for (const f of matrix.features) {
  const frames = routeOf.get(f.n);
  if (!frames) throw new Error(`Feature ${f.n} has no route row in rbac.md`);
  const base = (file: string): Node | undefined => {
    const p = join(screens, 'html', `${file}.html`);
    return existsSync(p) ? parse(readFileSync(p, 'utf8')) : undefined;
  };
  const one = (file: string): unknown => {
    const root = base(file);
    if (!root) return undefined;
    const h1 = find(root, (x) => x.tag === 'h1');
    const sub = h1?.parent
      ? find(h1.parent, (x) => x.cls.includes('sub') || (x.tag === 'p' && !x.cls.length) || x.tag === 'span')
      : undefined;
    const m = find(root, (x) => x.attrs['data-blk'] === 'M');
    const a = find(root, (x) => x.attrs['data-blk'] === 'A');
    const subText = (
      h1?.parent?.kids
        .filter((k) => k !== h1)
        .map(textOf)
        .find(Boolean) ?? (sub ? textOf(sub) : '')
    ).replace(/\s*\|\s*$/, '');
    const wrongAll = a ? findAll(a, (x) => x.kids.length === 0 && x.text.trim().length > 20).map((x) => x.text.trim()) : [];
    const wrong = a && textOf(a).startsWith('If something goes wrong') ? wrongAll : [];
    return {
      frame: file,
      title: h1 ? textOf(h1) : f.name,
      subtitle: subText,
      blocks: m ? blocksOf(m) : [],
      wrong,
    };
  };
  spec[f.n] = { s11: one(frames.s11), s12: frames.s12 ? one(frames.s12) : undefined, s13: frames.s13 || undefined };
}
writeFileSync(join(out, 'screens.json'), JSON.stringify(spec));

const feats = matrix.features.map((f) => ({
  n: f.n,
  name: f.name,
  module: f.module,
  home: f.home,
  tag: f.status,
  arch: f.arch_status,
  cls: f.cls,
  ...routeOf.get(f.n),
}));
writeFileSync(join(out, 'features.json'), JSON.stringify(feats, null, 1));
console.log(`snapshot written: ${feats.length} features, ${platform.length} platform keys`);
