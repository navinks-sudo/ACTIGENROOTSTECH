import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createSpace, createUser } from '../accounts.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { CATALOGUE_FEATURE } from '../../../shared/contract/archive.ts';
import { newId, now } from '../db.ts';
import { addSampleFile } from './sample.ts';

export const ARCHIVE_NAME = 'Larkfield Archive (Sample)';

// A made-up archive. Every name, date and reference here is fictional sample content. The pictures are the public-domain ones that came with the design files.
// No count is stored: the wall, the totals and the rules are all worked out from these rows when a page asks.
interface Pic {
  file: string;
  title: string;
  date: string;
  creator: string;
  extent: string;
  kind?: 'paper';
  living?: 'unsure';
}
const PHOTOS: Pic[] = [
  {
    file: 'lady_fixed.webp',
    title: 'Portrait of a woman in a feathered hat',
    date: 'about 1885',
    creator: 'Unknown studio, Dublin',
    extent: '1 photograph, 14 x 10 cm',
  },
  {
    file: 'wedding.webp',
    title: 'Wedding photograph, Walsh and Adams',
    date: '1919 (from the caption)',
    creator: 'Unknown studio, Boston',
    extent: '1 photograph, 14 x 9 cm',
  },
  { file: 'sisters.webp', title: 'Two girls in white collars', date: 'about 1932', creator: 'Unknown', extent: '1 photograph' },
  { file: 'picnic1946.webp', title: 'Family on a hillside', date: '1946', creator: 'Unknown', extent: '1 photograph' },
  { file: 'store.webp', title: 'House and family outside', date: 'about 1938', creator: 'Unknown', extent: '1 photograph' },
  { file: 'home1946.webp', title: 'Family in a living room', date: '1946', creator: 'Unknown', extent: '1 photograph' },
  { file: 'soldier.webp', title: 'Portrait of a man (tintype)', date: 'about 1865', creator: 'Unknown', extent: '1 tintype' },
  { file: 'elder.webp', title: 'Portrait of an older man', date: 'about 1910', creator: 'Unknown studio', extent: '1 photograph' },
  { file: 'donegal.webp', title: 'Cottage and horse cart', date: 'about 1928', creator: 'Unknown', extent: '1 photograph' },
  { file: 'ellis.webp', title: 'Family with bundles', date: 'about 1921', creator: 'Unknown', extent: '1 photograph' },
  { file: 'census.webp', title: 'Census page, 1900', date: '1900', creator: 'Census office', extent: '1 page', kind: 'paper' },
  {
    file: 'postcard.webp',
    title: 'Postcard, 28 Oct 1918',
    date: '1918 (from the card)',
    creator: 'Unknown',
    extent: '1 postcard',
    kind: 'paper',
  },
  { file: 'mother.webp', title: 'Mother and child', date: '1963', creator: 'Unknown', extent: '1 photograph', living: 'unsure' },
  { file: 'archive.webp', title: 'Storage cabinets', date: '1974', creator: 'Larkfield staff', extent: '1 photograph' },
  { file: 'microfilm.webp', title: 'Microfilm reader', date: '', creator: 'Larkfield staff', extent: '1 photograph' },
];
const REGISTERS: Pic[] = [
  {
    file: 'microfilm.webp',
    title: 'Parish register, frame 1',
    date: '1871',
    creator: 'Parish clerk',
    extent: '1 microfilm frame',
    kind: 'paper',
  },
  { file: 'census.webp', title: 'Census page, 1900, second copy', date: '1900', creator: 'Census office', extent: '1 page', kind: 'paper' },
  {
    file: 'microfilm.webp',
    title: 'Parish register, frame 2',
    date: '1874',
    creator: 'Parish clerk',
    extent: '1 microfilm frame',
    kind: 'paper',
  },
  { file: 'census.webp', title: 'Census page, 1910', date: '1910', creator: 'Census office', extent: '1 page', kind: 'paper' },
  {
    file: 'microfilm.webp',
    title: 'Parish register, frame 3',
    date: '',
    creator: 'Parish clerk',
    extent: '1 microfilm frame',
    kind: 'paper',
  },
  { file: 'census.webp', title: 'Census page, 1910, second copy', date: '1910', creator: 'Census office', extent: '1 page', kind: 'paper' },
];
const POSTCARDS: Pic[] = [
  {
    file: 'postcard.webp',
    title: 'Postcard from the harbour, front',
    date: '1918',
    creator: 'Unknown',
    extent: '1 postcard',
    kind: 'paper',
  },
  {
    file: 'postcard.webp',
    title: 'Postcard from the harbour, back',
    date: '1918',
    creator: 'Unknown',
    extent: '1 postcard',
    kind: 'paper',
  },
  {
    file: 'postcard.webp',
    title: 'Postcard of the market square',
    date: 'about 1925',
    creator: 'Unknown',
    extent: '1 postcard',
    kind: 'paper',
  },
  {
    file: 'postcard.webp',
    title: 'Postcard of the lighthouse',
    date: 'about 1931',
    creator: 'Unknown',
    extent: '1 postcard',
    kind: 'paper',
  },
  { file: 'postcard.webp', title: 'Postcard, the ferry', date: '1959', creator: 'Unknown', extent: '1 postcard', kind: 'paper' },
  { file: 'postcard.webp', title: 'Postcard, the old pier', date: '', creator: 'Unknown', extent: '1 postcard', kind: 'paper' },
];

type Plan = 'accepted' | 'draft' | 'none';
interface Coll {
  name: string;
  prefix: string;
  pics: Pic[];
  /** How many times to walk the picture list (the first collection is a wall of 32). */
  count: number;
  plan: (k: number) => Plan;
  /** When set, only these people (by role) may open the collection: an access list. */
  list?: { role: 'Operator' | 'Checker'; level: 'Full' | 'View only' }[];
  details: { depositor: string; from: string; to: string };
}
const DRAFTS = new Set([1, 3, 6, 9, 12, 17, 21, 25]);
const COLLECTIONS: Coll[] = [
  {
    name: 'Walsh and Adams papers',
    prefix: 'WA/PH',
    pics: PHOTOS,
    count: 32,
    plan: (k) => (k >= 28 ? 'none' : DRAFTS.has(k) ? 'draft' : 'accepted'),
    details: { depositor: 'The Walsh and Adams families (sample)', from: '1865', to: '1974' },
  },
  {
    name: 'Larkfield parish registers',
    prefix: 'LP/RG',
    pics: REGISTERS,
    count: 6,
    plan: (k) => (k === 5 ? 'none' : k % 3 === 2 ? 'draft' : 'accepted'),
    list: [
      { role: 'Operator', level: 'Full' },
      { role: 'Checker', level: 'View only' },
    ],
    details: { depositor: 'Larkfield parish (sample)', from: '1871', to: '1910' },
  },
  {
    name: 'Harbour Street postcards',
    prefix: 'HS/PC',
    pics: POSTCARDS,
    count: 6,
    plan: (k) => (k === 5 ? 'none' : k === 4 ? 'draft' : 'accepted'),
    details: { depositor: 'A local collector (sample)', from: '1918', to: '1959' },
  },
];

/**
 * A fictional archive with its own four people (collection manager, staff, volunteer, public viewer), three collections of catalogue records, an access list on one collection, and the rules that decide what the public catalogue shows.
 * Passwords come from the caller; they are never written to a file or printed.
 */
export async function seedArchivesSample(app: App, assets: string, password: string): Promise<string[]> {
  if (app.db.one('SELECT 1 AS x FROM spaces WHERE name=?', ARCHIVE_NAME)) throw new Error('The sample archive is already there.');
  const made: string[] = [];
  const space = createSpace(app, { name: ARCHIVE_NAME, accountType: 'archives', sample: true, credits: 300 });
  const mk = async (role: string, name: string, email: string): Promise<string> => {
    made.push(`${email}  (${role})`);
    const id = await createUser(app, { email, name, spaceId: space, role, password });
    app.db.run('UPDATE users SET must_change=0 WHERE id=?', id);
    return id;
  };
  const ruth = await mk('Admin', 'Ruth Calder', 'ruth.calder@larkfield.example.test');
  const daniel = await mk('Operator', 'Daniel Okoro', 'daniel.okoro@larkfield.example.test');
  const mei = await mk('Checker', 'Mei Lin Tan', 'mei.lin@larkfield.example.test');
  await mk('Viewer', 'Grace Whitlock', 'grace.whitlock@larkfield.example.test');
  const by = { Operator: daniel, Checker: mei } as const;
  // One ACTIGEN staff person (platform support). They belong to no space, so they can open only the platform page until an Admin opens a pass.
  const staffEmail = 'sam.rivers@actigen-staff.example.test';
  made.push(`${staffEmail}  (Support, ACTIGEN staff)`);
  const staff = await createUser(app, { email: staffEmail, name: 'Sam Rivers', spaceId: null, role: 'Support', password });
  app.db.run('UPDATE users SET must_change=0 WHERE id=?', staff);

  const t0 = Date.parse('2026-11-02T09:00:00Z');
  let tick = 0;
  for (const c of COLLECTIONS) {
    const cid = newId();
    app.db.run('INSERT INTO collections(id,space_id,name,created) VALUES(?,?,?,?)', cid, space, c.name, now());
    app.db.run(
      'INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?)',
      space,
      `archive.collection.${cid}`,
      JSON.stringify({ reference: c.prefix, ...c.details }),
    );
    for (const l of c.list ?? [])
      app.db.run('INSERT INTO collection_access(space_id,collection_id,user_id,level) VALUES(?,?,?,?)', space, cid, by[l.role], l.level);
    for (let k = 0; k < c.count; k++) {
      const pic = c.pics[k % c.pics.length];
      if (!pic) continue;
      const src = join(assets, pic.file);
      if (!existsSync(src)) continue;
      const second = k >= c.pics.length;
      const title = second ? `${pic.title}, second print` : pic.title;
      const reference = `${c.prefix}/${String(k + 1).padStart(4, '0')}`;
      const fileId = addSampleFile(app, {
        spaceId: space,
        userId: daniel,
        src,
        name: reference.replaceAll('/', '-'),
        collectionId: cid,
        living: pic.living ?? 'no',
        note: 'Sample item: a public-domain picture stands in for the original.',
        ...(pic.kind ? { kind: pic.kind } : {}),
        at: new Date(t0 + 60_000 * tick++).toISOString(),
      });
      const plan = c.plan(k);
      if (plan === 'none') continue;
      const body = { reference, title, date: pic.date, creator: pic.creator, extent: pic.extent, rights: 'No known restrictions (sample)' };
      const at = new Date(t0 + 3_600_000 + 60_000 * tick).toISOString();
      app.db.run(
        'INSERT INTO results(id,space_id,job_id,feature_no,file_id,page,body,source,state,created_by,decided_by,created) VALUES(?,?,NULL,?,?,0,?,?,?,?,?,?)',
        newId(),
        space,
        CATALOGUE_FEATURE,
        fileId,
        JSON.stringify(body),
        'person',
        plan,
        daniel,
        plan === 'accepted' ? ruth : null,
        at,
      );
    }
  }
  // The rules the Access rules view shows. Nothing is hidden or opened here beyond what these three values say.
  for (const [key, value] of [
    ['archive.closure_years', '75'],
    ['archive.public_catalogue', 'on'],
    ['archive.reading_room', 'on'],
  ] as const)
    app.db.run('INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?)', space, key, value);
  // Two client projects for the Team screen (S5-28): small lists kept by feature 155. Fictional, and named as samples.
  for (const [title, body, state] of [
    ['Parish register, St Mary (Sample)', '412 pages, due 20 Dec. A made-up project.', 'open'],
    ['Estate letters, 1890 to 1920 (Sample)', '96 items, delivered. A made-up project.', 'done'],
  ] as const)
    app.db.run(
      'INSERT INTO items(id,space_id,feature_no,title,body,state,owner,created) VALUES(?,?,155,?,?,?,?,?)',
      newId(),
      space,
      title,
      body,
      state,
      daniel,
      new Date(t0).toISOString(),
    );
  audit(app.db, { space, actor: ruth, role: 'Admin', action: 'seed.archives', target: ARCHIVE_NAME });
  return made;
}
