import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { App } from '../context.ts';
import { newId, now } from '../db.ts';
import { addSampleFile, tapeBytes } from './sample.ts';

/** The sex of the made-up Marlow family, as their sample papers give it. "A. Marlow" is a duplicate entry nobody has sorted out, so unknown. */
export const MARLOW_SEX: ReadonlyMap<string, 'female' | 'male'> = new Map([
  ['Edith Marlow', 'female'],
  ['Arthur Marlow', 'male'],
  ['Ruth Marlow', 'female'],
  ['Thomas Marlow', 'male'],
  ['Mary Marlow', 'female'],
]);

// More sample content for the Enterprise workspace (Harbour Lane Archive), so the Studio screens have something to show from the first sign-in.
// Only the public-domain pictures that already ship in web/public/roots are used. Everything is marked Sample, and nothing here claims an engine read anything.
const ROOTS = resolve(import.meta.dirname, '..', '..', '..', 'web', 'public', 'roots');
const DAY = 86_400_000;

const PHOTOS: { file: string; name: string; living?: 'unsure' }[] = [
  { file: 'edward.jpg', name: 'Studio portrait, a young man' },
  { file: 'elder.webp', name: 'Portrait of an older man' },
  { file: 'lady.webp', name: 'Portrait of a lady' },
  { file: 'wedding.webp', name: 'Wedding group' },
  { file: 'sisters.webp', name: 'Two sisters' },
  { file: 'soldier.webp', name: 'Portrait in uniform' },
  { file: 'store.webp', name: 'The corner shop' },
  { file: 'gweedore.webp', name: 'Cottage and cart' },
  { file: 'ellis.webp', name: 'Arrivals hall' },
  { file: 'picnic1946.webp', name: 'Picnic in a field' },
  { file: 'home1946.webp', name: 'Living room' },
  // Taken in the twentieth century: nobody can say whether the child is still alive, so the file waits for a person to decide.
  { file: 'mother.webp', name: 'Girls in white coats', living: 'unsure' },
];
const PAPERS: { file: string; name: string; col: string }[] = [
  { file: 'rx/book_before.jpg', name: 'Ledger page', col: 'Deeds and plans 2026 (example)' },
  { file: 'rx/note_before.jpg', name: 'Handwritten note', col: 'Deeds and plans 2026 (example)' },
  { file: 'rx/pc_before.jpg', name: 'Postcard, front', col: 'Deeds and plans 2026 (example)' },
  { file: 'rx/mf_before.jpg', name: 'Microfilm frame', col: 'Parish registers' },
];

interface Seeds {
  org: string;
  owner: string;
  edith: string;
  arthur: string;
  ruth: string;
  /** The four files the base sample already made, by the picture they came from. */
  archiveFiles: ReadonlyMap<string, string>;
  /** The collections the base sample made, by name. */
  cols: Map<string, string>;
}

export function seedEnterpriseExtras(app: App, s: Seeds): void {
  const { db } = app;
  const { org, owner } = s;
  const userId = (email: string): string => db.one<{ id: string }>('SELECT id FROM users WHERE email=?', email)?.id ?? owner;
  const marcus = userId('marcus.bell@harbourlane.example.test');
  const priya = userId('priya.nair@harbourlane.example.test');
  const base = Date.now();
  let tick = 0;
  const at = (daysAgo: number): string => new Date(base - daysAgo * DAY + 60_000 * tick++).toISOString();
  const collection = (name: string): string => {
    const have = s.cols.get(name);
    if (have) return have;
    const id = newId();
    db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', id, org, name, now());
    s.cols.set(name, id);
    return id;
  };
  const has = (file: string): boolean => existsSync(join(ROOTS, file));

  // Photographs and papers, in three collections that a project would really have.
  const photos = collection('Family photographs');
  PHOTOS.forEach((p, i) => {
    if (has(p.file))
      addSampleFile(app, {
        spaceId: org,
        userId: i % 3 === 0 ? marcus : owner,
        src: join(ROOTS, p.file),
        name: p.name,
        collectionId: photos,
        living: p.living ?? 'no',
        note: 'Sample photograph: a public-domain picture.',
        at: at(24 - i),
      });
  });
  const paperIds = new Map<string, string>();
  for (const p of PAPERS)
    if (has(p.file))
      paperIds.set(
        p.name,
        addSampleFile(app, {
          spaceId: org,
          userId: marcus,
          src: join(ROOTS, p.file),
          name: p.name,
          collectionId: collection(p.col),
          living: 'no',
          note: 'Sample paper: a picture of a public-domain original.',
          kind: 'paper',
          at: at(12),
        }),
      );
  // A film is stood in for by one still frame, and a tape by a short tone. The notes say so.
  if (has('store.webp'))
    addSampleFile(app, {
      spaceId: org,
      userId: owner,
      src: join(ROOTS, 'store.webp'),
      name: 'Harbour regatta film',
      collectionId: collection('Oral histories and film'),
      living: 'no',
      note: 'Sample film: a still frame stands in for the film.',
      kind: 'film',
      at: at(9),
    });
  ['Oral history: the harbour in the fifties', 'Oral history: the shop on the corner'].forEach((name, i) =>
    addSampleFile(app, {
      spaceId: org,
      userId: marcus,
      src: 'generated tape',
      name,
      collectionId: collection('Oral histories and film'),
      living: 'no',
      note: 'Sample tape: a short tone stands in for the recording.',
      at: at(8 - i),
      bytes: tapeBytes(
        10 + i * 3,
        i + 2,
        Array.from({ length: 24 }, (_v, k) => 0.2 + 0.8 * Math.abs(Math.sin((k + 1) * (i + 2) * 0.6))),
      ),
    }),
  );

  // Typed page text, written by a person (not read by an engine): one page waits for a check, one is checked.
  const typed = (file: string | undefined, text: string, state: 'draft' | 'checked', by: string): void => {
    if (file)
      db.run('INSERT INTO transcripts(file_id,page,space_id,text,state,by,at) VALUES(?,?,?,?,?,?,?)', file, 1, org, text, state, by, now());
  };
  const census = s.archiveFiles.get('census.webp');
  const postcard = s.archiveFiles.get('postcard.webp');
  typed(
    census,
    'Sample text typed for this demo, not read from the picture.\nEdith Marlow, wife, born about 1881, Boston.',
    'draft',
    marcus,
  );
  typed(postcard, 'Sample text typed for this demo, not read from the picture.\nDear Edith, we arrive on Friday.', 'checked', priya);

  // One run was asked for, and no reading engine is connected, so nothing was started. This is what the Studio shows for it.
  db.run(
    "INSERT INTO jobs(id,space_id,feature_no,file_ids,options,status,message,credits,created_by,created) VALUES(?,?,?,?,?,'not_connected',?,0,?,?)",
    newId(),
    org,
    16,
    JSON.stringify([...paperIds.values()].slice(0, 2)),
    '{}',
    'Sample run: no reading engine is connected, so nothing was started.',
    marcus,
    at(3),
  );

  // More of the Marlow family, with places that have changed their names, so the research screens have something to work on.
  const person = (name: string, born: string, died: string): string => {
    const id = newId();
    db.run(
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
  const thomas = person('Thomas Marlow', '1850', '1920');
  const mary = person('Mary Marlow', '1852', '1931');
  const duplicate = person('A. Marlow', 'about 1879', '');
  const tie = (from: string, to: string, kind: 'parent' | 'partner'): void =>
    void db.run("INSERT INTO links(id,space_id,from_id,to_id,kind,state) VALUES(?,?,?,?,?,'confirmed')", newId(), org, from, to, kind);
  tie(thomas, mary, 'partner');
  tie(thomas, s.arthur, 'parent');
  tie(mary, s.arthur, 'parent');
  const event = (p: string, year: number, title: string, place: string): void =>
    void db.run('INSERT INTO events(id,space_id,person_id,year,title,place) VALUES(?,?,?,?,?,?)', newId(), org, p, year, title, place);
  event(thomas, 1850, 'Born', 'Queenstown');
  event(thomas, 1878, 'Married', 'Queenstown');
  event(thomas, 1920, 'Died', 'Boston');
  event(mary, 1852, 'Born', 'Kingstown');
  event(s.arthur, 1879, 'Born', 'Queenstown');
  event(s.arthur, 1905, 'Married', 'Boston');
  event(s.arthur, 1951, 'Died', 'Boston');
  event(duplicate, 1901, 'Census', 'Boston');

  // Where each fact came from. Edith's birth year is given twice on purpose: a record says 1881 and a caption says 1882.
  const fact = (
    person_id: string,
    field: string,
    value: string,
    kind: 'original' | 'derived' | 'caption' | 'told',
    file: string | undefined,
    cite: string,
    by: string,
  ): void =>
    void db.run(
      'INSERT INTO evidence(id,space_id,person_id,field,value,kind,file_id,cite,note,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      newId(),
      org,
      person_id,
      field,
      value,
      kind,
      file ?? null,
      cite,
      'Sample',
      by,
      now(),
    );
  fact(s.edith, 'Birth year', '1881', 'original', census, 'line 14', marcus);
  fact(s.edith, 'Birth year', '1882', 'caption', postcard, 'written on the back', marcus);
  fact(s.edith, 'Married', '1905', 'original', census, 'line 15', marcus);
  fact(s.edith, 'Married', '1905', 'derived', postcard, 'age on the card', marcus);
  fact(s.edith, 'Name', 'Edith Marlow', 'original', census, 'line 14', marcus);
  fact(s.edith, 'Name', 'Edyth Marlowe', 'caption', postcard, 'written on the back', marcus);
  fact(s.arthur, 'Birth year', '1879', 'original', census, 'line 13', marcus);
  fact(s.arthur, 'Birth year', '1880', 'told', undefined, 'told by a grandchild', marcus);
  fact(s.arthur, 'Died', '1951', 'original', undefined, 'death notice', owner);
  fact(thomas, 'Birth place', 'Queenstown', 'original', paperIds.get('Microfilm frame'), 'frame 1', marcus);
  fact(thomas, 'Died', '1920', 'original', undefined, 'death notice', owner);
  fact(thomas, 'Died', '1921', 'caption', undefined, 'pencil note on a photograph', marcus);
  fact(duplicate, 'Birth year', '1879', 'derived', census, 'age 22 in 1901', marcus);

  // One research project with notes, tasks and old place names.
  const project = newId();
  db.run(
    'INSERT INTO research_projects(id,space_id,name,question,created_by,created) VALUES(?,?,?,?,?,?)',
    project,
    org,
    'Marlow family origins',
    'Where did the Marlow family come from, and when did they cross?',
    owner,
    at(6),
  );
  for (const p of [s.edith, s.arthur, s.ruth, thomas, mary, duplicate])
    db.run('INSERT INTO research_people(project_id,person_id) VALUES(?,?)', project, p);
  const noteRow = (kind: 'note' | 'task', body: string, by: string, person: string | null, done: boolean): void =>
    void db.run(
      'INSERT INTO research_notes(id,project_id,space_id,kind,body,done,person_id,by,at,done_by,done_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      newId(),
      project,
      org,
      kind,
      body,
      done ? 1 : 0,
      person,
      by,
      at(5),
      done ? priya : null,
      done ? now() : null,
    );
  noteRow(
    'note',
    'Sample note: the census and the postcard disagree by one year on Edith. Check the original page before choosing.',
    marcus,
    s.edith,
    false,
  );
  noteRow('task', 'Sample task: look for a ship list that names Thomas Marlow.', marcus, thomas, false);
  noteRow('task', 'Sample task: add the place of the 1905 wedding.', owner, s.arthur, true);
  db.run('INSERT INTO research_places(project_id,old_name,current_name) VALUES(?,?,?)', project, 'Queenstown', 'Cobh');
  db.run('INSERT INTO research_places(project_id,old_name,current_name) VALUES(?,?,?)', project, 'Kingstown', 'Dun Laoghaire');
}
