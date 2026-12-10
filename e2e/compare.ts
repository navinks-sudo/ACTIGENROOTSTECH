// Board-by-board comparison of the app with the ACTIGEN canvas pictures. It starts its own copy of the app on port 8092 with a fresh
// sample database, signs in as the person each board shows, takes a screenshot at the size of the canvas picture and counts how many
// pixels are the same. Nothing leaves this computer.
// Run:  node --env-file=.local/env e2e/compare.ts [board id prefix ...]      (the app must be built first: npm run build)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';
import { DatabaseSync } from 'node:sqlite';
import { BOARDS } from './boards.ts';
import { compare, decode, encode, TOLERANCE } from './png.ts';

const root = resolve(import.meta.dirname, '..');
const evidence = process.env.ACTIGEN_EVIDENCE ?? resolve(root, '..', 'evidence');
const pngDir = process.env.CANVAS_PNG ?? process.env.ACTIGEN_PNG ?? resolve(root, '..', '..', 'actigen-screens', 'png');
const outDir = process.env.COMPARE_OUT ?? join(evidence, 'compare');
mkdirSync(outDir, { recursive: true });
const PORT = Number(process.env.E2E_PORT ?? process.env.COMPARE_PORT ?? 8092);
const base = `http://127.0.0.1:${PORT}`;
const password = process.env.SEED_PASSWORD ?? '';
const THRESHOLD = 97;
const DETAIL = 90;
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-compare-'));
const env = { ...process.env, ACTIGEN_DATA_DIR: dataDir, ACTIGEN_PORT: String(PORT), ACTIGEN_API_PER_MINUTE: '60000' };
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const prefixes = process.argv.slice(2);

interface Row {
  id: string;
  route: string;
  size: string;
  match: number | null;
  detail?: number;
  note: string;
}

// The landing page and the sign-in screens were redesigned with the owner's approval; every other board is compared with the canvas.
const APPROVED = new Set(['S1-01', 'S1-02', 'S1-03', 'S2-01', 'S2-02', 'S2-03', 'S2-04', 'S2-05', 'S2-06', 'S2-07']);
const pngFor = (id: string): string | undefined => readdirSync(pngDir).find((f) => f.startsWith(`${id}-`) && f.endsWith('.png'));

let server: ChildProcess | null = null;
let b: Browser | null = null;
try {
  if (password.length < 12) throw new Error('Run with the local settings file: node --env-file=.local/env e2e/compare.ts');
  const seeded = spawnSync(process.execPath, ['server/src/seed/cli.ts', '--sample'], { cwd: root, env, encoding: 'utf8' });
  if (seeded.status !== 0) throw new Error(`seed failed: ${seeded.stderr.slice(0, 300)}`);
  server = spawn(process.execPath, ['server/src/main.ts'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(`${base}/signin`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await wait(200);
  }
  const br = await Browser.launch();
  b = br;
  let who: string | null | undefined;
  const signIn = async (email: string | null): Promise<void> => {
    if (who === email) return;
    await br.clearSite();
    who = email;
    if (!email) return;
    await br.viewport(1440, 900);
    await br.goto(`${base}/signin`);
    await br.until("document.querySelector('input[type=password]')", 'sign-in form');
    const set = (sel: string, v: string): Promise<unknown> =>
      br.eval(
        `(() => { const el = document.querySelector(${JSON.stringify(sel)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event('input',{bubbles:true})); })()`,
      );
    await set('input[type=email]', email);
    await set('input[type=password]', password);
    await br.eval(`document.querySelector('button[type=submit]').click()`);
    await br.until("location.pathname !== '/signin'", 'a page after sign in', 15000);
    await wait(300);
  };

  // {photo}, {film}, {tape}, {paper} in a route become the address of a sample file of that kind
  const fill = async (route: string): Promise<string> => {
    const kind = /\{(\w+)\}/.exec(route)?.[1];
    if (!kind) return route;
    const db = new DatabaseSync(join(dataDir, 'actigen.db'));
    const row = db
      .prepare(
        "SELECT f.id AS id FROM files f JOIN spaces s ON s.id=f.space_id WHERE f.kind=? AND s.name LIKE 'Walsh%' ORDER BY f.created LIMIT 1",
      )
      .get(kind) as { id: string } | undefined;
    db.close();
    return route.replace(/\{\w+\}/, row?.id ?? 'missing');
  };
  const rows: Row[] = [];
  // The boards that show the bell with news are drawn first; then the news is marked read, as it is on every other board.
  let allRead = false;
  const chosen = BOARDS.filter((x) => !prefixes.length || prefixes.some((p) => x.id.startsWith(p))).sort(
    (p, q) => Number(!!q.unread) - Number(!!p.unread),
  );
  for (const bd of chosen) {
    if (!bd.unread && !allRead) {
      const db = new DatabaseSync(join(dataDir, 'actigen.db'));
      db.exec('UPDATE notices SET read_at=created WHERE read_at IS NULL');
      db.close();
      allRead = true;
    }
    if (APPROVED.has(bd.id)) {
      rows.push({
        id: bd.id,
        route: bd.route,
        size: '',
        match: null,
        note: 'Approved by the owner: a new design (see DIFFERENCES.md); not compared with the canvas',
      });
      continue;
    }
    const file = pngFor(bd.id);
    if (!file) {
      rows.push({ id: bd.id, route: bd.route, size: '', match: null, note: 'No canvas picture with this id' });
      continue;
    }
    const canvas = decode(readFileSync(join(pngDir, file)));
    try {
      await signIn(bd.as);
      await b.viewport(canvas.w, canvas.h);
      await b.goto(base + (await fill(bd.route)));
      await b.until("document.querySelector('h1, .fr')", 'a page', 12000).catch(() => undefined);
      await b.until("!document.querySelector('[role=status][aria-label=Loading]')", 'loading to end', 12000).catch(() => undefined);
      if (bd.steps) await b.eval(bd.steps);
      await b.eval(
        'document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => 0)))).then(() => true)',
      );
      await wait(bd.wait ?? 700);
      // The cursor is taken out of the box before the picture: with the cursor in a box the browser draws the text of the cards after it
      // in grey instead of colour edges, which the canvas pictures do not have. The ring round the box is checked on S2-01 (cursor kept).
      if (bd.id === 'S2-05') await b.eval('document.activeElement instanceof HTMLElement && document.activeElement.blur()');
      await wait(150);
      const shot = join(outDir, `${bd.id}-app.png`);
      await b.shot(shot);
      const d = compare(canvas, decode(readFileSync(shot)));
      writeFileSync(join(outDir, `${bd.id}-diff.png`), encode(d.sheet));
      const worst = [...d.cells]
        .sort((x, y) => x.match - y.match)
        .slice(0, 3)
        .filter((c) => c.match < 95)
        .map((c) => `(${c.x},${c.y}) ${c.match.toFixed(0)}%`);
      rows.push({
        id: bd.id,
        route: bd.route,
        size: `${canvas.w}x${canvas.h}`,
        match: d.match,
        detail: d.detail,
        note: worst.length ? `worst areas ${worst.join(', ')}` : '',
      });
      console.log(
        `${d.match >= THRESHOLD && d.detail >= DETAIL ? 'MATCH ' : 'DIFFER'}  ${bd.id}  ${d.match.toFixed(1)}%  detail ${d.detail.toFixed(1)}%  ${worst.join(' ')}`,
      );
    } catch (e) {
      rows.push({
        id: bd.id,
        route: bd.route,
        size: `${canvas.w}x${canvas.h}`,
        match: null,
        note: `could not be compared: ${(e as Error).message.slice(0, 120)}`,
      });
      console.log(`ERROR   ${bd.id}  ${(e as Error).message.slice(0, 160)}`);
    }
  }
  // merge with the earlier run so a partial run only updates its own rows
  const store = join(evidence, 'canvas-match.json');
  const old: Record<string, Row> = existsSync(store) ? (JSON.parse(readFileSync(store, 'utf8')) as Record<string, Row>) : {};
  for (const r of rows) old[r.id] = r;
  writeFileSync(store, JSON.stringify(old, null, 1));
  const all = Object.values(old).sort((p, q) => p.id.localeCompare(q.id, 'en', { numeric: true }));
  const ok = (r: Row): boolean => r.match !== null && r.match >= THRESHOLD && (r.detail ?? 0) >= DETAIL;
  const matched = all.filter(ok).length;
  const md = [
    '# Canvas match: app against canvas, board by board',
    '',
    `Method: each board is opened in the app at the size of its canvas picture (desktop 1440 wide, phone 390 wide), signed in as the person the board shows, on a fresh sample database. A pixel counts as the same when its three colour channels differ by at most ${TOLERANCE} added together. Match % is the share of pixels that are the same.`,
    `**Thresholds: Match % at least ${THRESHOLD}, and Detail % at least ${DETAIL}.** Detail % is the same measure counted only over pixels that carry content (an edge in either picture, or a difference), so a mostly flat page cannot hide a missing word or picture. A board that passes both is "Matches". Below is "Differs" and is either being fixed or is listed in DIFFERENCES.md.`,
    '',
    `Boards compared so far: ${all.length}. Matching: ${matched}. Differing: ${all.length - matched}.`,
    '',
    '| Board | App route | Size | Match % | Detail % | Result | Note |',
    '|---|---|---|---|---|---|---|',
    ...all.map(
      (r) =>
        `| ${r.id} | ${r.route} | ${r.size} | ${r.match === null ? 'n/a' : r.match.toFixed(1)} | ${r.detail === undefined ? 'n/a' : r.detail.toFixed(1)} | ${r.match === null ? 'Not compared' : ok(r) ? 'Matches' : 'Differs'} | ${r.note} |`,
    ),
    '',
  ].join('\n');
  writeFileSync(join(evidence, 'canvas-match.md'), md);
  console.log(`\n${matched} of ${all.length} boards pass both measures`);
} finally {
  await b?.close();
  server?.kill();
  await wait(300);
  rmSync(dataDir, { recursive: true, force: true });
}
