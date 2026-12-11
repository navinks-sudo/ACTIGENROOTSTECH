import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSpace, createUser } from '../accounts.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { sha256 } from '../crypto.ts';
import { notify } from '../notices.ts';
import { seedCanvas } from './canvas.ts';
import { newId, now } from '../db.ts';
import { filePath } from '../files.ts';
import { detect, isUtf8 } from '../sniff.ts';
import { MARLOW_SEX, seedEnterpriseExtras } from './enterpriseSample.ts';

// Everything here is made up and marked "Sample". The photographs are the public-domain pictures that came with the design files.
// sex: as written in the sample papers; Mil is left unknown, so the tree shows that shape too.
const PEOPLE: { key: string; name: string; born: string; died: string; deceased?: boolean; minor?: boolean; sex?: 'female' | 'male' }[] = [
  { key: 'patrick', name: 'Patrick Walsh', born: '1868', died: '1941', sex: 'male' },
  { key: 'bridget', name: 'Bridget Doherty', born: '1872', died: '1950', sex: 'female' },
  { key: 'thomas', name: 'Thomas Walsh', born: '1898', died: '1971', sex: 'male' },
  { key: 'mary', name: 'Mary Walsh', born: '1901', died: '1989', sex: 'female' },
  { key: 'eleanor', name: 'Eleanor Hughes', born: '1903', died: '1990', sex: 'female' },
  { key: 'francis', name: 'Francis Walsh', born: '1929', died: '2004', sex: 'male' },
  { key: 'anne', name: 'Anne Walsh', born: '1932', died: '2015', sex: 'female' },
  { key: 'dorothy', name: 'Dorothy Keane', born: '1931', died: '2010', sex: 'female' },
  { key: 'maeve', name: 'Maeve Walsh', born: '1958', died: '', sex: 'female' },
  { key: 'liam', name: 'Liam Walsh', born: '1961', died: '', sex: 'male' },
  { key: 'nora', name: 'Nora Walsh', born: '2004', died: '', sex: 'female' },
  { key: 'ben', name: 'Ben Walsh', born: '2014', died: '', minor: true, sex: 'male' },
  { key: 'ann', name: 'Ann Reilly', born: '1957', died: '', sex: 'female' },
  { key: 'peg', name: 'Peg Walsh', born: '1925', died: '2011', sex: 'female' },
  { key: 'mil', name: 'Mil Walsh', born: '1895', died: '1969' },
  { key: 'joseph', name: 'Joseph Hughes', born: '1874', died: '1948', sex: 'male' },
  { key: 'kathleen', name: 'Kathleen Doherty', born: '1899', died: '1982', sex: 'female' },
  { key: 'michael', name: 'Michael Walsh', born: '1934', died: '1999', sex: 'male' },
  { key: 'rose', name: 'Rose Keane', born: '1906', died: '1988', sex: 'female' },
  { key: 'edward', name: 'Edward Keane', born: '1903', died: '1975', sex: 'male' },
  { key: 'helen', name: 'Helen Hughes', born: '1931', died: '2008', sex: 'female' },
  { key: 'margaret', name: 'Margaret Doherty', born: '1851', died: '1921', sex: 'female' },
  { key: 'bridgetnew', name: 'Bridget', born: '', died: '', sex: 'female' },
];
const PARENT: [string, string][] = [
  ['patrick', 'thomas'],
  ['bridget', 'thomas'],
  ['patrick', 'mary'],
  ['bridget', 'mary'],
  ['thomas', 'francis'],
  ['eleanor', 'francis'],
  ['thomas', 'anne'],
  ['eleanor', 'anne'],
  ['francis', 'maeve'],
  ['dorothy', 'maeve'],
  ['francis', 'liam'],
  ['dorothy', 'liam'],
  ['maeve', 'nora'],
  ['maeve', 'ben'],
];
const PARTNER: [string, string][] = [
  ['patrick', 'bridget'],
  ['thomas', 'eleanor'],
  ['francis', 'dorothy'],
];
const EVENTS: [string, number, string, string][] = [
  ['patrick', 1868, 'Born', 'County Donegal'],
  ['thomas', 1898, 'Born', 'County Donegal'],
  ['thomas', 1921, 'Sailed to Boston', 'Boston'],
  ['eleanor', 1903, 'Born', 'Leeds'],
  ['francis', 1929, 'Born', 'Boston'],
  ['francis', 1946, 'Family picnic', 'Boston'],
  ['margaret', 1851, 'Born', 'County Donegal'],
  ['mil', 1857, 'Baptised', 'County Donegal'],
  ['joseph', 1873, 'Born', 'Leeds'],
  ['bridget', 1879, 'Married', 'County Donegal'],
  ['bridget', 1885, 'Portrait taken, about 1885', 'Dublin'],
  ['joseph', 1890, 'Apprenticed', 'Leeds'],
  ['thomas', 1903, 'Started school', 'County Donegal'],
  ['mary', 1907, 'Born in the family home', 'County Donegal'],
  ['kathleen', 1912, 'Born', 'Dublin'],
  ['mil', 1917, 'Wrote the postcard', 'St Louis'],
  ['mary', 1926, 'Wedding portrait, about 1926', 'Boston'],
  ['edward', 1931, 'Moved to Boston', 'Boston'],
  ['rose', 1934, 'Census taken at the house', 'Boston'],
  ['thomas', 1937, 'Bought the shop', 'Boston'],
  ['eleanor', 1939, 'Letters from Leeds begin', 'Leeds'],
  ['francis', 1940, 'Went to sea, about 1940', 'Boston'],
  ['anne', 1951, 'Married', 'Boston'],
  ['helen', 1955, 'Started work', 'Boston'],
  ['michael', 1960, 'Moved house', 'Boston'],
  ['maeve', 1966, 'First day at school', 'Boston'],
  ['liam', 1971, 'Won a prize', 'Boston'],
  ['peg', 1978, 'Told the story of the crossing', 'Boston'],
  ['maeve', 1984, 'Moved away', 'Chicago'],
  ['liam', 1990, 'Family reunion', 'Boston'],
  ['francis', 1996, 'Family reunion tape made', 'Boston'],
];
// The date is only "about" where the title says so; the Timelines tile marks those in amber.
const APPROX = /about/;
const MORE_PHOTOS: { file: string; as: string }[] = [
  { file: 'lady_dust.webp', as: 'Portrait before repair' },
  { file: 'elder.webp', as: 'Elder portrait' },
  { file: 'wedding.webp', as: 'Wedding portrait' },
  { file: 'sisters.webp', as: 'Two sisters' },
  { file: 'mother.webp', as: 'Girls in white coats' },
  { file: 'picnic1946.webp', as: 'Picnic field' },
  { file: 'home1946.webp', as: 'Living room' },
  { file: 'donegal.webp', as: 'Cottage and cart' },
  { file: 'store.webp', as: 'The shop' },
  { file: 'soldier.webp', as: 'Tintype portrait' },
];
const ARCHIVE: { file: string; as: string; col: string }[] = [
  { file: 'census.webp', as: 'Census page', col: 'Census returns' },
  { file: 'microfilm.webp', as: 'Parish microfilm frame', col: 'Parish registers' },
  { file: 'postcard.webp', as: 'Postcard', col: 'Letters and cards' },
  { file: 'archive.webp', as: 'Reading room', col: 'Letters and cards' },
];

export function addSampleFile(
  app: App,
  o: {
    spaceId: string;
    userId: string;
    src: string;
    name: string;
    collectionId: string | null;
    living: 'no' | 'unsure';
    note: string;
    pages?: number;
    /** Sample content only: the bytes to store instead of reading src. */
    bytes?: Buffer;
    /** A film is stood in for by a still frame; the note says so. */
    kind?: 'film' | 'paper';
    at?: string;
  },
): string {
  const bytes = o.bytes ?? readFileSync(o.src);
  const det = detect(bytes.subarray(0, 65536), (b) => isUtf8(b));
  if (!det) throw new Error(`Sample file is not a supported type: ${o.src}`);
  const id = newId();
  mkdirSync(join(app.cfg.dataDir, 'files', o.spaceId), { recursive: true });
  if (o.bytes) writeFileSync(filePath(app, o.spaceId, id), o.bytes);
  else copyFileSync(o.src, filePath(app, o.spaceId, id));
  app.db.run(
    'INSERT INTO files(id,space_id,collection_id,name,ext,mime,kind,size,sha256,uploaded_by,created,living,scan,pages,note,sample,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)',
    id,
    o.spaceId,
    o.collectionId,
    `${o.name}.${det.ext}`,
    det.ext,
    det.mime,
    o.kind ?? det.kind,
    bytes.length,
    createHash('sha256').update(bytes).digest('hex'),
    o.userId,
    o.at ?? now(),
    o.living,
    'not_scanned',
    o.pages ?? 1,
    o.note,
    'active',
  );
  app.db.run('UPDATE space_usage SET used_bytes=used_bytes+?, used_files=used_files+1 WHERE space_id=?', bytes.length, o.spaceId);
  return id;
}

/** A small tape that really plays: a soft tone in bursts, 8 kHz, 16 bit. It is sample content and says so in its note. */
export function tapeBytes(seconds: number, seed: number, levels: number[]): Buffer {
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
    const t = i / rate;
    const level = levels[Math.min(levels.length - 1, Math.floor((i * levels.length) / n))] ?? 0;
    b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * (180 + seed * 23) * t) * 30000 * level), 44 + i * 2);
  }
  return b;
}

const WALSH_PAPERS: { file: string; as: string }[] = [
  { file: 'postcard.webp', as: 'Postcard to Mil' },
  { file: 'census.webp', as: 'Census page 3' },
  { file: 'ellis.webp', as: 'Ellis Island record' },
  { file: 'archive.webp', as: 'Archive shelves' },
  { file: 'census_reveal.webp', as: 'Census 1900, page 1' },
  { file: 'postcard_reveal.webp', as: 'Postcard, front' },
  { file: 'census.webp', as: 'Census 1900, page 2' },
  { file: 'postcard_reveal.webp', as: 'Postcard, back' },
  { file: 'census_reveal.webp', as: 'Census 1910, page 1' },
  { file: 'census.webp', as: 'Census 1910, page 2' },
  { file: 'postcard.webp', as: 'Letter from Leeds' },
  { file: 'microfilm.webp', as: 'Parish register frame' },
];
/** How loud the newest tape is across its length, 24 steps: the picture on the Home screen of the sample. */
const TAPE_SHAPE = [5, 9, 12, 14, 15, 15, 12, 8, 5, 10, 16, 20, 23, 25, 24, 22, 19, 14, 10, 5, 7, 9, 10, 9].map((h) => (h - 5) / 20);
const WALSH_TAPES = [
  'Wedding speech 1951',
  'Reunion 1990',
  'Christmas 1984',
  'Grandad tells the shop story',
  'Aunt Peg talks about the crossing',
];
const FILMS: [string, string][] = [
  ['film_k0.webp', 'Home movie: the party'],
  ['film_k1.webp', 'Home movie: the birthday'],
  ['film_k2.webp', 'Home movie: the picnic'],
];

/** The Walsh sample family as the Individual boards show it: 12 papers, 48 photos, 3 films, 5 tapes, small notices. Everything says Sample. */
function seedWalshPack(app: App, assets: string, fam: string, owner: string): void {
  const DAY = 86_400_000;
  const base = Date.now();
  let tick = 0;
  const add = (
    file: string,
    name: string,
    o: { kind?: 'film' | 'paper'; living?: 'no' | 'unsure'; note?: string; ago?: number } = {},
  ): string | null => {
    const src = join(assets, file);
    return existsSync(src)
      ? addSampleFile(app, {
          spaceId: fam,
          userId: owner,
          src,
          name,
          collectionId: null,
          living: o.living ?? 'no',
          note: o.note ?? 'Sample photograph',
          at: new Date(base - (o.ago ?? 30 * DAY) + 60_000 * tick++).toISOString(),
          ...(o.kind ? { kind: o.kind } : {}),
        })
      : null;
  };
  const ids = new Map<string, string>();
  for (const p of WALSH_PAPERS) {
    const id = add(p.file, p.as, { kind: 'paper', note: 'Sample paper: a picture of a public-domain original.' });
    if (id) ids.set(p.as, id);
  }
  const photo = (file: string, name: string, living: 'no' | 'unsure' = 'no', ago?: number): void =>
    void add(file, name, { living, ...(ago !== undefined ? { ago } : {}) });
  photo('lady_fixed.webp', 'Portrait, about 1885', 'no', 25 * DAY);
  photo('elder.webp', 'Elder portrait', 'no', 25 * DAY);
  photo('wedding.webp', 'Wedding day', 'no', 25 * DAY);
  photo('sisters.webp', 'Sisters', 'no', 25 * DAY);
  for (let i = 0; i < 37; i++) {
    const m = MORE_PHOTOS[i % MORE_PHOTOS.length];
    if (m) photo(m.file, `Family photo ${String(i + 5).padStart(2, '0')}`, 'no', 20 * DAY);
  }
  photo('ellis.webp', 'Arrivals at Ellis Island', 'no', 6 * DAY);
  photo('soldier.webp', 'Soldier portrait', 'no', 5 * DAY);
  photo('mother.webp', 'Mother and child', 'unsure', 4 * DAY);
  photo('donegal.webp', 'Cottage and cart', 'no', 3 * DAY);
  photo('store.webp', 'The shop', 'no', 2 * DAY);
  photo('picnic1946.webp', 'Picnic 1946', 'no', DAY);
  photo('home1946.webp', 'Family home 1946', 'no', DAY / 2);
  for (const [file, name] of FILMS)
    add(file, name, { kind: 'film', note: 'Sample film: a still frame stands in for the film.', ago: 15 * DAY });
  WALSH_TAPES.forEach((name, i) =>
    addSampleFile(app, {
      spaceId: fam,
      userId: owner,
      src: 'generated tape',
      name,
      collectionId: null,
      living: 'no',
      note: 'Sample tape: a short tone stands in for the recording.',
      at: new Date(base - 10 * DAY + 60_000 * i).toISOString(),
      bytes: tapeBytes(
        12 + i * 2,
        i + 1,
        i === WALSH_TAPES.length - 1
          ? TAPE_SHAPE
          : Array.from({ length: 24 }, (_v, k) => 0.2 + 0.8 * Math.abs(Math.sin((k + 1) * (i + 2) * 0.7))),
      ),
    }),
  );
  // Waiting for you: one reading that needs a check, one repair that is still working (a sample, not a real run).
  const postcard = ids.get('Postcard to Mil');
  if (postcard)
    app.db.run(
      'INSERT INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,?,?,?)',
      postcard,
      1,
      fam,
      'Dear [?Mil?],',
      'draft',
      owner,
      now(),
    );
  const wedding = app.db.one<{ id: string }>("SELECT id FROM files WHERE space_id=? AND name LIKE 'Wedding day%'", fam)?.id;
  app.db.run(
    "INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created) VALUES(?,?,?,?,?,'working',?,0,?,?)",
    newId(),
    fam,
    16,
    JSON.stringify(wedding ? [wedding] : []),
    '{}',
    'Wedding scan, restoring',
    owner,
    now(),
  );
  // The bell, as the Notifications board shows it. Times are fixed: this is sample content, it ages like any record.
  const at = (iso: string): string => new Date(iso).toISOString();
  const N = (
    kind: Parameters<typeof notify>[1]['kind'],
    title: string,
    body: string,
    when: string,
    to: string,
    action: string,
    read: boolean,
  ): void => {
    notify(app, { space: fam, user: owner, kind, title, body, to, action, at: at(when) });
    if (read) app.db.run('UPDATE notices SET read_at=? WHERE user_id=? AND created=?', at(when), owner, at(when));
  };
  N(
    'done',
    'Reading finished',
    'Postcard to Mil. 1 word needs your check.',
    '2026-12-03T09:50:00Z',
    postcard ? `/app/files/${postcard}` : '',
    'Check it',
    false,
  );
  N(
    'restored',
    'Restoration finished',
    'Portrait, about 1885. See before and after.',
    '2026-12-03T09:00:00Z',
    '/app/tools/16',
    'Open',
    false,
  );
  N(
    'problem',
    'Could not read one page',
    'letter_1918.pdf, page 3 is too dark. Try a new scan.',
    '2026-12-03T08:00:00Z',
    '/app/tools/156',
    'See page',
    true,
  );
  N('shared', 'Ann Reilly opened your tree', 'She can look and add notes.', '2026-12-02T15:00:00Z', '', '', true);
  N('credits', 'Credits renewed', '300 credits added for December.', '2026-12-01T08:00:00Z', '', '', true);
  N('done', 'Reading finished', 'Census page 3, all fields confident.', '2026-11-28T11:00:00Z', '', '', true);
  N('restored', 'Restoration finished', 'Wedding portrait, about 1903.', '2026-11-27T11:00:00Z', '', '', true);
  N('tape', 'Tape written out', 'Aunt Peg talks about the crossing, 6 min.', '2026-11-26T11:00:00Z', '/app/audio', 'Open', true);
}

/** Brings a database seeded before the tree used sex (or before event titles lost their "(Sample)" ending) up to date. Only spaces marked
 * sample, and only their sample people; a sex someone already recorded is kept. Safe to run again: the second run changes nothing. */
export function backfillSamples(app: App): { people: number; events: number } {
  const sexes = new Map<string, 'female' | 'male'>([...MARLOW_SEX, ...PEOPLE.flatMap((p) => (p.sex ? [[p.name, p.sex] as const] : []))]);
  const IN_SAMPLE = 'space_id IN (SELECT id FROM spaces WHERE sample=1)';
  let people = 0;
  let events = 0;
  app.db.tx(() => {
    for (const [name, sex] of sexes)
      people += app.db.run(`UPDATE people SET sex=? WHERE ${IN_SAMPLE} AND sample=1 AND name=? AND sex='unknown'`, sex, name);
    events = app.db.run(`UPDATE events SET title=substr(title,1,length(title)-9) WHERE ${IN_SAMPLE} AND title LIKE '% (Sample)'`);
    if (people + events > 0)
      audit(app.db, { space: null, actor: null, role: null, action: 'seed.backfill', target: 'sample spaces', detail: { people, events } });
  });
  return { people, events };
}

/** Two sample workspaces and one platform support person. Passwords come from the caller; they are never written to a file or printed. */
export async function seedSample(app: App, assets: string, password: string, guestCode: string | null): Promise<string[]> {
  const made: string[] = [];
  const mk = async (spaceId: string | null, role: string, name: string, email: string): Promise<string> => {
    made.push(`${email}  (${role})`);
    return createUser(app, { email, name, spaceId, role, password });
  };
  const noMust = (): void => void app.db.run('UPDATE users SET must_change=0 WHERE email LIKE ?', '%.example.test');
  if (app.db.one('SELECT 1 AS x FROM spaces WHERE name=?', 'Harbour Lane Archive (Sample)'))
    throw new Error('The sample data is already there.');

  // A small organisation (the "studio" style of the app).
  const org = createSpace(app, { name: 'Harbour Lane Archive (Sample)', accountType: 'enterprise', sample: true, credits: 400 });
  const helen = await mk(org, 'Admin', 'Helen Ashford', 'helen.ashford@harbourlane.example.test');
  await mk(org, 'Operator', 'Marcus Bell', 'marcus.bell@harbourlane.example.test');
  await mk(org, 'Checker', 'Priya Nair', 'priya.nair@harbourlane.example.test');
  await mk(org, 'Viewer', 'Tom Whitfield', 'tom.whitfield@harbourlane.example.test');
  const cols = new Map<string, string>();
  const archiveFiles = new Map<string, string>();
  for (const a of ARCHIVE) {
    if (!cols.has(a.col)) {
      const cid = newId();
      app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', cid, org, a.col, now());
      cols.set(a.col, cid);
    }
    const src = join(assets, a.file);
    if (existsSync(src))
      archiveFiles.set(
        a.file,
        addSampleFile(app, {
          spaceId: org,
          userId: helen,
          src,
          name: a.as,
          collectionId: cols.get(a.col) ?? null,
          living: 'no',
          note: 'Sample',
        }),
      );
  }
  // A few made-up people (the Marlow family; nobody real) so the People screen has rows from the first sign-in. They are tree entries,
  // not sign-ins, so there is no password for them. One birth year is given twice on purpose, so the evidence screens have a conflict to show.
  const marlow = (name: string, born: string, died: string): string => {
    const id = newId();
    app.db.run(
      'INSERT INTO people(id,space_id,name,born,died,deceased,minor,sex,sample,created) VALUES(?,?,?,?,?,?,0,?,1,?)',
      id,
      org,
      name,
      born,
      died,
      died ? 1 : 0,
      MARLOW_SEX.get(name) ?? 'unknown',
      now(),
    );
    return id;
  };
  const edith = marlow('Edith Marlow', '1881', '1949');
  const arthur = marlow('Arthur Marlow', '1879', '1951');
  const ruth = marlow('Ruth Marlow', '1920', '');
  const tie = (from: string, to: string, kind: 'parent' | 'partner'): void =>
    void app.db.run("INSERT INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,'confirmed')", newId(), org, from, to, kind);
  tie(arthur, edith, 'partner');
  tie(arthur, ruth, 'parent');
  tie(edith, ruth, 'parent');
  const fact = (person: string, year: number, title: string, place: string, file: string | undefined): void =>
    void app.db.run(
      'INSERT INTO events(id,space_id,person_id,year,title,place,file_id) VALUES(?,?,?,?,?,?,?)',
      newId(),
      org,
      person,
      year,
      title,
      place,
      file ? (archiveFiles.get(file) ?? null) : null,
    );
  fact(edith, 1881, 'Born', 'Boston', 'census.webp');
  fact(edith, 1882, 'Born', 'Boston', 'postcard.webp');
  fact(edith, 1905, 'Married', 'Boston', undefined);
  fact(arthur, 1905, 'Married', 'Boston', undefined);
  app.db.run('INSERT INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', edith, org, 'Edyth Marlowe');
  seedEnterpriseExtras(app, { org, owner: helen, edith, arthur, ruth, archiveFiles, cols });

  // A family (the "individual" style).
  const fam = createSpace(app, { name: 'Walsh family (Sample)', accountType: 'individual', sample: true, credits: 186 });
  app.db.run('INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?)', fam, 'home_blurb', 'Sample family: the Walsh papers.');
  await mk(fam, 'Admin', 'Maeve Walsh', 'maeve.walsh@walsh.example.test');
  const sam = await mk(fam, 'Admin', 'Sam Okafor', 'sam.okafor@walsh.example.test');
  await mk(fam, 'Operator', 'Liam Walsh', 'liam.walsh@walsh.example.test');
  await mk(fam, 'Viewer', 'Nora Walsh', 'nora.walsh@walsh.example.test');
  const ids = new Map<string, string>();
  for (const p of PEOPLE) {
    const id = newId();
    ids.set(p.key, id);
    app.db.run(
      'INSERT INTO people(id,space_id,name,born,died,deceased,minor,sex,sample,created) VALUES(?,?,?,?,?,?,?,?,1,?)',
      id,
      fam,
      p.name,
      p.born,
      p.died,
      p.died ? 1 : 0,
      p.minor ? 1 : 0,
      p.sex ?? 'unknown',
      now(),
    );
  }
  const pid = (k: string): string => ids.get(k) ?? '';
  const link = (a: string, b: string, kind: 'parent' | 'partner'): void =>
    void app.db.run(
      "INSERT INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,'confirmed')",
      newId(),
      fam,
      pid(a),
      pid(b),
      kind,
    );
  for (const [a, b] of PARENT) link(a, b, 'parent');
  for (const [a, b] of PARTNER) link(a, b, 'partner');
  for (const [k, year, title, place] of EVENTS)
    app.db.run(
      'INSERT INTO events(id,space_id,person_id,year,title,place,approx) VALUES(?,?,?,?,?,?,?)',
      newId(),
      fam,
      pid(k),
      year,
      title,
      place,
      APPROX.test(title) ? 1 : 0,
    );
  app.db.run('INSERT INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', pid('patrick'), fam, 'Padraig Walsh');
  seedWalshPack(app, assets, fam, sam);

  // One person from the platform team, who reaches a space only through a pass the Admin opens.
  await mk(null, 'Support', 'Sam Rivera', 'sam.rivera@platform.example.test');
  noMust();
  if (guestCode)
    app.db.run(
      'INSERT INTO passes(id,code_hash,space_id,label,max_guests,expires,active) VALUES(?,?,?,?,?,?,1)',
      newId(),
      sha256(guestCode.trim().toUpperCase()),
      fam,
      'Sample family day',
      5,
      Date.now() + 30 * 86_400_000,
    );
  seedCanvas(app);
  audit(app.db, { space: null, actor: null, role: null, action: 'seed.sample', target: 'two sample workspaces' });
  return made;
}
