// The Enterprise Studio in a real browser. It starts its own copy of the app on port 8092 with a fresh sample database in a temporary folder,
// signs in as each role of the sample organisation, opens every Studio page, checks the page the way a reviewer would (one heading, names on
// everything, nothing wider than the window, enough contrast, no errors in the console, no refused calls) and saves a picture at 1440 and 390.
// Run:  node --env-file=.local/env e2e/studio.ts [part of a board id or address]      (the app must be built first: npm run build)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { FAMILY_FEATURES } from '../shared/familyFeatures.ts';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Browser } from './cdp.ts';
import { STUDIO_CASES, type StudioCase } from './studioCases.ts';

const root = resolve(import.meta.dirname, '..');
const shots = resolve(root, '..', '..', 'evidence', 'screens', 'studio');
const PORT = Number(process.env.E2E_PORT) || 8092;
const base = `http://127.0.0.1:${PORT}`;
const password = process.env.SEED_PASSWORD ?? '';
const dataDir = mkdtempSync(join(tmpdir(), 'actigen-studio-'));
// This work tree sits one folder deeper than the main app, so the sample pictures are found from here.
const assets = process.env.SAMPLE_ASSETS ?? resolve(root, '..', '..', '..', 'actigen-screens', 'assets');
const env = {
  ...process.env,
  SAMPLE_ASSETS: assets,
  ACTIGEN_DATA_DIR: dataDir,
  ACTIGEN_PORT: String(PORT),
  ACTIGEN_API_PER_MINUTE: '60000',
};
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const filter = process.argv[2] ?? '';
const WHO = {
  Admin: 'helen.ashford@harbourlane.example.test',
  Operator: 'marcus.bell@harbourlane.example.test',
  Checker: 'priya.nair@harbourlane.example.test',
  Viewer: 'tom.whitfield@harbourlane.example.test',
} as const;

/** The batch that addTestRows makes first: running, over the first four files. */
const BATCH = '00000000-0000-4000-8000-0000000000a1';
let failed = 0;
let total = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -- ${detail}`}`);
};

const PAGE_CHECK = `(() => {
  const out = [];
  // checkVisibility also leaves out what sits in a closed <details>, which still has an offsetParent in Chrome
  const vis = (e) => (e.checkVisibility ? e.checkVisibility() : e.offsetParent !== null) || getComputedStyle(e).position === 'fixed';
  const h1 = [...document.querySelectorAll('h1')].filter(vis);
  if (h1.length !== 1) out.push('has ' + h1.length + ' main headings');
  for (const i of document.querySelectorAll('img')) if (!i.hasAttribute('alt')) out.push('picture without alt text');
  for (const b of document.querySelectorAll('button,a[href],[role=button],[role=tab]')) {
    if (!vis(b)) continue;
    const name = (b.getAttribute('aria-label') || b.innerText || b.getAttribute('title') || '').trim();
    if (!name) out.push('control without a name: ' + b.outerHTML.slice(0, 80));
  }
  for (const i of document.querySelectorAll('input:not([type=hidden]):not([type=file]),select,textarea')) {
    if (!vis(i)) continue;
    const named = i.getAttribute('aria-label') || i.getAttribute('aria-labelledby') || (i.id && document.querySelector('label[for="' + CSS.escape(i.id) + '"]')) || i.closest('label');
    if (!named) out.push('field without a label: ' + i.outerHTML.slice(0, 80));
  }
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push('page is wider than the screen (' + document.documentElement.scrollWidth + ' > ' + window.innerWidth + ')');
  for (const f of document.querySelectorAll('[role=progressbar]')) if (!f.getAttribute('aria-label')) out.push('progress bar without a name');
  return out;
})()`;

const CONTRAST = `(() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (css) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bottom) => top[3] >= 1 ? top : [top[0] * top[3] + bottom[0] * (1 - top[3]), top[1] * top[3] + bottom[1] * (1 - top[3]), top[2] * top[3] + bottom[2] * (1 - top[3]), 1];
  // text over a picture or a gradient (a thumbnail caption) has no single backdrop colour to measure, so it is left out
  const pictured = (el) => { for (let e = el; e; e = e.parentElement) { if (getComputedStyle(e).backgroundImage !== 'none') return true; if (rgba(getComputedStyle(e).backgroundColor)[3] >= 1) return false; } return false; };
  const backdrop = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } } let bg = [255, 255, 255, 1]; for (const c of stack.reverse()) bg = over(c, bg); return bg; };
  const bad = []; let checked = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.textContent.trim() || el.closest('[disabled],[aria-disabled=true],script,style')) continue;
    seen.add(el);
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || (el.offsetParent === null && st.position !== 'fixed')) continue;
    if (st.clipPath !== 'none' && st.position === 'absolute') continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || pictured(el)) continue;
    const bg = backdrop(el); const fg = over(rgba(st.color), bg);
    const a = lum(fg) + 0.05, b = lum(bg) + 0.05; const ratio = Math.max(a, b) / Math.min(a, b);
    const px = parseFloat(st.fontSize); const large = px >= 24 || (px >= 18.66 && parseInt(st.fontWeight, 10) >= 700);
    checked++;
    if (ratio < (large ? 3 : 4.5)) bad.push(ratio.toFixed(2) + ' "' + n.textContent.trim().slice(0, 30) + '"');
  }
  return { checked, bad };
})()`;

/** A few real rows so the live parts have something to show: a batch running, one waiting, one that could not start, pages waiting for a check. */
/** Which features the server hides from which role, so the run knows when a page should say no. */
function hiddenCells(): Set<string> {
  const db = new DatabaseSync(join(dataDir, 'actigen.db'));
  const out = new Set<string>();
  for (const r of db
    .prepare(
      "SELECT p.feature_no AS n, p.role AS role FROM feature_permissions p JOIN level_actions l ON l.level=p.level AND l.action='view' WHERE l.outcome='deny'",
    )
    .all())
    out.add(`${String(r.n)}:${String(r.role)}`);
  // family and personal features are hidden from every role of an organisation until its Admin switches them on
  for (const n of FAMILY_FEATURES) for (const role of Object.keys(WHO)) out.add(`${n}:${role}`);
  db.close();
  return out;
}

/** The newest file of one kind in the sample organisation. */
function kindOf(db: DatabaseSync, kind: string): string {
  const row = db
    .prepare(
      "SELECT f.id AS id FROM files f JOIN spaces s ON s.id=f.space_id WHERE s.account_type='enterprise' AND f.status='active' AND f.kind=? ORDER BY f.created DESC LIMIT 1",
    )
    .get(kind);
  return typeof row?.id === 'string' ? row.id : '';
}

/** A short tape that really plays (a soft tone in bursts, 8 kHz, 16 bit), so the audio screen has a recording to show. */
function toneBytes(seconds: number): Buffer {
  const rate = 8000;
  const n = rate * seconds;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0, 'ascii');
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8, 'ascii');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii');
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const burst = 0.25 + 0.75 * Math.abs(Math.sin((i / rate) * 2.1));
    b.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 220) * 9000 * burst), 44 + i * 2);
  }
  return b;
}

/** The first project and file of the sample workspace, for addresses that need an id. */
function firstIds(): { project: string; file: string; tape: string; film: string; stone: string } {
  const db = new DatabaseSync(join(dataDir, 'actigen.db'));
  const text = (v: unknown): string => (typeof v === 'string' ? v : '');
  const out = {
    project: text(
      db
        // the fullest project: a list of one item shows no view buttons, so the views would have nothing to switch
        .prepare(
          'SELECT c.id AS id FROM collections c JOIN spaces s ON s.id=c.space_id WHERE s.account_type=? ORDER BY (SELECT count(*) FROM files f WHERE f.collection_id=c.id) DESC, c.name LIMIT 1',
        )
        .get('enterprise')?.id,
    ),
    file: text(
      db
        .prepare(
          "SELECT f.id AS id FROM files f JOIN spaces s ON s.id=f.space_id WHERE s.account_type='enterprise' AND f.status='active' ORDER BY f.created LIMIT 1",
        )
        .get()?.id,
    ),
    tape: kindOf(db, 'tape'),
    film: kindOf(db, 'film'),
    stone: kindOf(db, 'photo'),
  };
  db.close();
  return out;
}

function addTestRows(): void {
  const db = new DatabaseSync(join(dataDir, 'actigen.db'));
  const text = (v: unknown): string => (typeof v === 'string' ? v : '');
  const space = text(db.prepare("SELECT id FROM spaces WHERE account_type='enterprise'").get()?.id);
  const helen = text(db.prepare('SELECT id FROM users WHERE email=?').get(WHO.Admin)?.id);
  const files = db
    .prepare("SELECT id FROM files WHERE space_id=? AND status='active' ORDER BY created LIMIT 4")
    .all(space)
    .map((f) => text(f.id));
  if (!space || !helen || files.length === 0) throw new Error('The sample organisation is not as expected');
  const job = db.prepare(
    'INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
  );
  const ids = JSON.stringify(files);
  const at = new Date().toISOString();
  job.run('00000000-0000-4000-8000-0000000000a1', space, 37, ids, '{}', 'running', 'Reading page 3 of 7', 0, helen, at);
  job.run('00000000-0000-4000-8000-0000000000a2', space, 16, JSON.stringify(files.slice(0, 1)), '{}', 'queued', '', 0, helen, at);
  job.run('00000000-0000-4000-8000-0000000000a3', space, 38, ids, '{}', 'not_connected', '', 0, helen, at);
  const page = db.prepare('INSERT OR REPLACE INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,?,?,?)');
  files.forEach((f, i) =>
    page.run(f, 1, space, 'Sample page text written for this test run.', i % 2 === 0 ? 'checked' : 'draft', helen, at),
  );
  // a tape and a film (a still frame stands in for it), both labelled sample, in their own project
  const col = '00000000-0000-4000-8000-0000000000c1';
  db.prepare('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)').run(col, space, 'Oral history tapes', at);
  const media = db.prepare(
    'INSERT INTO files(id,space_id,collection_id,name,ext,mime,kind,size,sha256,uploaded_by,created,living,scan,pages,note,sample,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)',
  );
  mkdirSync(join(dataDir, 'files', space), { recursive: true });
  const put = (id: string, name: string, ext: string, mime: string, kind: string, bytes: Buffer, note: string): void => {
    writeFileSync(join(dataDir, 'files', space, id), bytes);
    media.run(
      id,
      space,
      col,
      name,
      ext,
      mime,
      kind,
      bytes.length,
      createHash('sha256').update(bytes).digest('hex'),
      helen,
      at,
      'no',
      'not_scanned',
      1,
      note,
      'active',
    );
  };
  put(
    '00000000-0000-4000-8000-0000000000d1',
    'grandad_tape.wav',
    'wav',
    'audio/wav',
    'tape',
    toneBytes(6),
    'Sample tape: a short tone stands in for the recording.',
  );
  put(
    '00000000-0000-4000-8000-0000000000d2',
    'reel_1946_a.webp',
    'webp',
    'image/webp',
    'film',
    readFileSync(join(assets, 'film_k0.webp')),
    'Sample film: a still frame stands in for the film.',
  );
  db.close();
}

class Walker {
  readonly b: Browser;
  constructor(b: Browser) {
    this.b = b;
  }
  async signIn(email: string): Promise<void> {
    await this.b.clearSite();
    await this.b.goto(`${base}/signin`);
    await this.b.until("document.querySelector('input[type=password]')", 'sign-in form');
    await this.b.fill('Email', email);
    await this.b.fill('Password', password);
    await this.b.eval("document.querySelector('button[type=submit]').click()");
    await this.b.until("location.pathname !== '/signin' && document.querySelector('h1')", 'a page after sign in', 20000);
    await wait(300);
  }
  async open(path: string): Promise<void> {
    await this.b.eval(`(history.pushState(null, '', ${JSON.stringify(path)}), window.dispatchEvent(new Event('popstate')), true)`);
    await wait(450); // the new page's code and data take a moment; the old page's heading is still on screen until they arrive
    await this.b.until(
      "!document.querySelector('[role=status][aria-label=Loading]') && document.querySelector('main h1')",
      `the page ${path} to finish loading`,
      15000,
    );
    await wait(250);
  }
  /** A picture of the whole page, at the width given. */
  async picture(file: string, width: number): Promise<void> {
    await this.b.viewport(width, 900);
    await wait(350);
    const h = await this.b.eval<number>('Math.min(4000, Math.max(900, document.documentElement.scrollHeight))');
    await this.b.viewport(width, h);
    await wait(1700); // let counts, bars and lines finish drawing
    await this.b.shot(file);
    await this.b.viewport(1440, 900);
  }
}

let server: ChildProcess | null = null;
let serverErrors = '';
let b: Browser | null = null;
try {
  if (password.length < 12) throw new Error('Run with the local settings file: node --env-file=.local/env e2e/studio.ts');
  mkdirSync(shots, { recursive: true });
  const seeded = spawnSync(process.execPath, ['server/src/seed/cli.ts', '--sample'], { cwd: root, env, encoding: 'utf8' });
  check('fresh sample database made', seeded.status === 0, seeded.stderr.slice(0, 200));
  addTestRows();
  const hidden = hiddenCells();
  const ids = firstIds();
  server = spawn(process.execPath, ['server/src/main.ts'], { cwd: root, env, stdio: ['ignore', 'ignore', 'pipe'] });
  server.stderr?.on('data', (d: Buffer) => {
    serverErrors += d.toString();
  });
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
  b = await Browser.launch();
  const w = new Walker(b);
  await b.viewport(1440, 900);
  const cases: StudioCase[] = STUDIO_CASES.filter((c) => !filter || c.board.includes(filter) || c.path.includes(filter));
  const roles = [...new Set(cases.flatMap((c) => c.roles))];
  for (const role of roles) {
    await w.signIn(WHO[role]);
    // the Studio is where an organisation lands
    const landed = await b.eval<string>('location.pathname');
    check(`${role} lands in the Studio`, landed === '/studio/projects', landed);
    for (const c of cases.filter((x) => x.roles.includes(role))) {
      const path = c.path
        .replace('{project}', ids.project)
        .replace('{file}', ids.file)
        .replace('{tape}', ids.tape)
        .replace('{film}', ids.film)
        .replace('{stone}', ids.stone)
        .replace('{batch}', BATCH);
      const label = `${c.board} ${c.path} as ${role}`;
      const says = c.deniedFor?.includes(role) === true || (c.feature !== undefined && hidden.has(`${c.feature}:${role}`));
      b.seen.console.length = 0;
      b.seen.refused.length = 0;
      try {
        await w.open(path);
        if (process.env.STUDIO_EVAL && role === (process.env.STUDIO_EVAL_ROLE ?? 'Admin')) {
          await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
          await wait(300);
          console.log('EVAL', JSON.stringify(await b.eval(process.env.STUDIO_EVAL)));
          await b.viewport(1440, 900);
        }
        const problems = await b.eval<string[]>(PAGE_CHECK);
        check(`${label}: page check`, problems.length === 0, problems.slice(0, 3).join('; '));
        const contrast = await b.eval<{ checked: number; bad: string[] }>(CONTRAST);
        check(`${label}: contrast (${contrast.checked} texts)`, contrast.bad.length === 0, contrast.bad.slice(0, 4).join('; '));
        // a refusal is the Studio's alert, or, on a feature with a screen of its own, the refusal page with its request-access card
        const denied = await b.eval<boolean>(
          "Boolean(document.querySelector('[role=alert]')) || [...document.querySelectorAll('h1')].some((h) => h.innerText.trim() === 'This tool is not part of your role')",
        );
        check(
          `${label}: opens${says ? ' (and says no)' : ''}`,
          says ? denied : !denied,
          await b.eval<string>('document.body.innerText.slice(0,160)'),
        );
        check(
          `${label}: quiet console and no refused calls`,
          (says ? b.seen.console.filter((m) => !/403/.test(m)) : b.seen.console).length === 0 && (says || b.seen.refused.length === 0),
          JSON.stringify([...b.seen.console, ...b.seen.refused]).slice(0, 300),
        );
        if (c.check) await c.check(b, role, (name, ok, detail) => check(`${label}: ${name}`, ok, detail ?? ''));
        if (role === 'Admin' && process.env.STUDIO_SHOTS !== '0') {
          await w.picture(join(shots, `${c.board}-1440.png`), 1440);
          await w.picture(join(shots, `${c.board}-390.png`), 390);
          await b.viewport(390, 844);
          const wide = await b.eval<number>('document.documentElement.scrollWidth');
          const culprits =
            wide > 391
              ? await b.eval<string[]>(
                  "[...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > 392 && !e.closest('[aria-hidden=true]')).slice(0, 5).map((e) => e.tagName + '.' + String(e.className).slice(0, 40) + ' ' + Math.round(e.getBoundingClientRect().right))",
                )
              : [];
          check(`${label}: fits a 390 px phone`, wide <= 391, `${wide} ${culprits.join(' | ')}`);
          await b.viewport(1440, 900);
        }
      } catch (e) {
        check(label, false, e instanceof Error ? e.message : String(e));
      }
    }
  }
} catch (e) {
  check('the run', false, e instanceof Error ? e.message : String(e));
} finally {
  if (b) await b.close();
  server?.kill();
  await wait(400);
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {
    // the system clears the temporary folder later
  }
}
if (serverErrors.trim()) console.log(`server said: ${serverErrors.trim().slice(0, 400)}`);
console.log(`\n${total - failed} of ${total} checks passed`);
process.exit(failed ? 1 : 0);
