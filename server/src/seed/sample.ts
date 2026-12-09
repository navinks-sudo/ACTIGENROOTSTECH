import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createSpace, createUser } from '../accounts.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { sha256 } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { filePath } from '../files.ts';
import { detect, isUtf8 } from '../sniff.ts';

// Everything here is made up and marked "Sample". The photographs are the public-domain pictures that came with the design files.
const PEOPLE: { key: string; name: string; born: string; died: string; deceased?: boolean; minor?: boolean }[] = [
  { key: 'patrick', name: 'Patrick Walsh', born: '1868', died: '1941' },
  { key: 'bridget', name: 'Bridget Doherty', born: '1872', died: '1950' },
  { key: 'thomas', name: 'Thomas Walsh', born: '1898', died: '1971' },
  { key: 'mary', name: 'Mary Walsh', born: '1901', died: '1989' },
  { key: 'eleanor', name: 'Eleanor Hughes', born: '1903', died: '1990' },
  { key: 'francis', name: 'Francis Walsh', born: '1929', died: '2004' },
  { key: 'anne', name: 'Anne Walsh', born: '1932', died: '2015' },
  { key: 'dorothy', name: 'Dorothy Keane', born: '1931', died: '2010' },
  { key: 'maeve', name: 'Maeve Walsh', born: '1958', died: '' },
  { key: 'liam', name: 'Liam Walsh', born: '1961', died: '' },
  { key: 'nora', name: 'Nora Walsh', born: '2004', died: '' },
  { key: 'ben', name: 'Ben Walsh', born: '2014', died: '', minor: true },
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
  ['patrick', 1868, 'Born (Sample)', 'County Donegal'],
  ['thomas', 1898, 'Born (Sample)', 'County Donegal'],
  ['thomas', 1921, 'Sailed to Boston (Sample)', 'Boston'],
  ['eleanor', 1903, 'Born (Sample)', 'Leeds'],
  ['francis', 1929, 'Born (Sample)', 'Boston'],
  ['francis', 1946, 'Family picnic (Sample)', 'Boston'],
];
const PHOTOS: { file: string; as: string; living: 'no' | 'unsure'; note: string }[] = [
  { file: 'home1946.webp', as: 'Family home 1946', living: 'no', note: 'Sample photograph' },
  { file: 'picnic1946.webp', as: 'Picnic 1946', living: 'no', note: 'Sample photograph' },
  { file: 'wedding.webp', as: 'Wedding day', living: 'no', note: 'Sample photograph' },
  { file: 'sisters.webp', as: 'Sisters', living: 'no', note: 'Sample photograph' },
  { file: 'soldier.webp', as: 'Soldier portrait', living: 'no', note: 'Sample photograph' },
  { file: 'mother.webp', as: 'Mother and child', living: 'unsure', note: 'Sample photograph. Marked as possibly showing someone alive.' },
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
  },
): string {
  const bytes = readFileSync(o.src);
  const det = detect(bytes.subarray(0, 65536), (b) => isUtf8(b));
  if (!det) throw new Error(`Sample file is not a supported type: ${o.src}`);
  const id = newId();
  mkdirSync(join(app.cfg.dataDir, 'files', o.spaceId), { recursive: true });
  copyFileSync(o.src, filePath(app, o.spaceId, id));
  app.db.run(
    'INSERT INTO files(id,space_id,collection_id,name,ext,mime,kind,size,sha256,uploaded_by,created,living,scan,pages,note,sample,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)',
    id,
    o.spaceId,
    o.collectionId,
    `${o.name}.${det.ext}`,
    det.ext,
    det.mime,
    det.kind,
    statSync(o.src).size,
    createHash('sha256').update(bytes).digest('hex'),
    o.userId,
    now(),
    o.living,
    'not_scanned',
    o.pages ?? 1,
    o.note,
    'active',
  );
  app.db.run('UPDATE space_usage SET used_bytes=used_bytes+?, used_files=used_files+1 WHERE space_id=?', bytes.length, o.spaceId);
  return id;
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
  for (const a of ARCHIVE) {
    if (!cols.has(a.col)) {
      const cid = newId();
      app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', cid, org, a.col, now());
      cols.set(a.col, cid);
    }
    const src = join(assets, a.file);
    if (existsSync(src))
      addSampleFile(app, {
        spaceId: org,
        userId: helen,
        src,
        name: a.as,
        collectionId: cols.get(a.col) ?? null,
        living: 'no',
        note: 'Sample',
      });
  }

  // A family (the "individual" style).
  const fam = createSpace(app, { name: 'Walsh family (Sample)', accountType: 'individual', sample: true, credits: 60 });
  const maeve = await mk(fam, 'Admin', 'Maeve Walsh', 'maeve.walsh@walsh.example.test');
  await mk(fam, 'Operator', 'Liam Walsh', 'liam.walsh@walsh.example.test');
  await mk(fam, 'Viewer', 'Nora Walsh', 'nora.walsh@walsh.example.test');
  const ids = new Map<string, string>();
  for (const p of PEOPLE) {
    const id = newId();
    ids.set(p.key, id);
    app.db.run(
      'INSERT INTO people(id,space_id,name,born,died,deceased,minor,sample,created) VALUES(?,?,?,?,?,?,?,1,?)',
      id,
      fam,
      p.name,
      p.born,
      p.died,
      p.died ? 1 : 0,
      p.minor ? 1 : 0,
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
    app.db.run('INSERT INTO events(id,space_id,person_id,year,title,place) VALUES(?,?,?,?,?,?)', newId(), fam, pid(k), year, title, place);
  app.db.run('INSERT INTO spellings(person_id,space_id,variant) VALUES(?,?,?)', pid('patrick'), fam, 'Padraig Walsh');
  for (const ph of PHOTOS) {
    const src = join(assets, ph.file);
    if (existsSync(src))
      addSampleFile(app, { spaceId: fam, userId: maeve, src, name: ph.as, collectionId: null, living: ph.living, note: ph.note });
  }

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
  audit(app.db, { space: null, actor: null, role: null, action: 'seed.sample', target: 'two sample workspaces' });
  return made;
}
