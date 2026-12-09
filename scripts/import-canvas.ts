// Turns the ACTIGEN screens canvas (HTML boards, read-only) into sample data for the seed:
//   server/src/seed/canvas/<board id>.json.gz   the part of each board that is the page itself (not the menus, which the app draws)
//   server/src/seed/canvas/assets/*              the sample pictures and the logo the boards use
// Run from the app folder:  node scripts/import-canvas.ts [path to actigen-screens]
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { find, hasClass, isEl, parse, text, type Node } from './canvas-parse.ts';

const root = resolve(import.meta.dirname, '..');
const screens = resolve(process.argv[2] ?? join(root, '..', '..', 'actigen-screens'));
const out = join(root, 'server', 'src', 'seed', 'canvas');
mkdirSync(join(out, 'assets'), { recursive: true });

type El = Exclude<Node, string>;
const kidsOf = (n: El): El[] => (n.c ?? []).filter(isEl);
const classes = (n: El): string[] => (n.a?.class ?? '').split(/\s+/).filter(Boolean);

/** Picture paths in the boards point at ../assets/; the app serves them from one place. Rewritten when the board is drawn. */
const assets = new Set<string>();
function collect(n: Node): void {
  if (!isEl(n)) return;
  for (const k of ['src']) {
    const v = n.a?.[k];
    const m = v ? /(?:\.\.\/)?assets\/(.+)$/.exec(v) : null;
    if (m?.[1]) {
      assets.add(m[1]);
      if (n.a) n.a[k] = m[1];
    }
  }
  const st = n.a?.style;
  if (st?.includes('url(')) {
    for (const m of st.matchAll(/url\((?:\.\.\/)?assets\/([^)'"]+)\)/g)) if (m[1]) assets.add(m[1]);
    if (n.a) n.a.style = st.replace(/url\((?:\.\.\/)?assets\//g, 'url(');
  }
  for (const c of n.c ?? []) collect(c);
}

interface Board {
  id: string;
  title: string;
  w: number;
  h: number;
  /** side: the person's menu; rail: the Studio rail; bare: nothing around it (sign-in, landing, sheets) */
  shell: 'side' | 'rail' | 'bare';
  rootClass: string;
  rootStyle: string;
  /** the menu entry the board shows as selected */
  navOn: string;
  /** how the page area itself is set (padding, overflow), when the board sets it */
  mainClass: string;
  mainStyle: string;
  topbar?: Node;
  rail?: Node;
  main: Node[];
  /** anything drawn over the page after the main part */
  after: Node[];
}

const files = readdirSync(join(screens, 'html')).filter((f) => f.endsWith('.html') && !f.startsWith('_'));
let count = 0;
const index: { id: string; title: string; shell: string; w: number; h: number; navOn: string }[] = [];
for (const f of files) {
  const m = /^(S\d+-\d+)-/.exec(f);
  if (!m?.[1]) continue;
  const id = m[1];
  const html = readFileSync(join(screens, 'html', f), 'utf8');
  const bodyAt = html.indexOf('<body');
  const tree = parse(html.slice(html.indexOf('>', bodyAt) + 1));
  const fr = tree.find((n): n is El => isEl(n) && hasClass(n, 'fr'));
  if (!fr) throw new Error(`${f}: no board root`);
  const style = fr.a?.style ?? '';
  const size = /width:(\d+)px(?:;height:(\d+)px)?/.exec(style);
  const w = Number(size?.[1] ?? 0);
  const h = Number(size?.[2] ?? 0);
  const kids = kidsOf(fr);
  const first = kids[0];
  let b: Board;
  if (first && classes(first).includes('topbar')) {
    const flex = kids.find((k) => (k.a?.style ?? '').includes('display:flex') && !k.a?.class);
    if (!flex) throw new Error(`${f}: no body under the top bar`);
    const inner = kidsOf(flex);
    const side = inner.find((k) => classes(k).includes('side'));
    const rail = inner.find((k) => classes(k).includes('rail'));
    const main = inner.find((k) => !classes(k).includes('side') && !classes(k).includes('rail'));
    const flexAt = kids.indexOf(flex);
    const after = kids.slice(flexAt + 1).filter((k) => !classes(k).includes('tabbar') && !classes(k).includes('sample'));
    const on = side ? find(side.c ?? [], (e) => classes(e).includes('nav') && classes(e).includes('on')) : undefined;
    b = {
      id,
      title: text(find(tree, (e) => e.t === 'h1')).trim(),
      w,
      h,
      shell: side ? 'side' : 'rail',
      rootClass: (fr.a?.class ?? '').trim(),
      rootStyle: style,
      navOn: on ? text(on).trim() : '',
      mainClass: (main?.a?.class ?? '').trim(),
      mainStyle: main?.a?.style ?? '',
      ...(side ? {} : { topbar: first, ...(rail ? { rail } : {}) }),
      main: main ? [main] : [],
      after,
    };
    if (side) b.main = main?.c ?? [];
    else b.main = main ? [main] : [];
  } else {
    b = {
      id,
      title: text(find(tree, (e) => e.t === 'h1')).trim(),
      w,
      h,
      shell: 'bare',
      rootClass: (fr.a?.class ?? '').trim(),
      rootStyle: style,
      navOn: '',
      mainClass: '',
      mainStyle: '',
      main: fr.c ?? [],
      after: [],
    };
  }
  collect({ t: 'x', c: [...b.main, ...b.after, ...(b.topbar ? [b.topbar] : []), ...(b.rail ? [b.rail] : [])] });
  writeFileSync(join(out, `${id}.json.gz`), gzipSync(Buffer.from(JSON.stringify(b)), { level: 9 }));
  index.push({ id, title: b.title, shell: b.shell, w, h, navOn: b.navOn });
  count++;
}
writeFileSync(join(out, 'index.json'), JSON.stringify(index));
for (const a of assets) {
  const src = join(screens, 'assets', a);
  if (existsSync(src)) copyFileSync(src, join(out, 'assets', a));
  else console.log('missing picture:', a);
}
console.log(`${count} boards written, ${assets.size} pictures copied`);
