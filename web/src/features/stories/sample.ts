import type { IconName } from '../../ui/Icon.tsx';
import type { PictureKey } from '../roots/pictures.ts';

/** Prepared example material for the Story studio: the made-up Walsh family and records. Not a reading of anyone's files. */
export interface Source {
  id: string;
  icon: IconName;
  name: string;
  when: string;
  pic?: PictureKey;
  /** What kind of thing it is, in plain words. */
  kind: string;
}
export const RECORDS: readonly Source[] = [
  { id: 'portrait', icon: 'image', name: 'Studio portrait, Eastbourne', when: 'c. 1878', pic: 'lady', kind: 'Photo' },
  { id: 'passenger', icon: 'list', name: 'Passenger list', when: '1899', pic: 'ellis', kind: 'Record' },
  { id: 'ellisfilm', icon: 'video', name: 'Arrivals at Ellis Island (public-domain film)', when: '1903', pic: 'ellis', kind: 'Film' },
  { id: 'census00', icon: 'list', name: '1900 census', when: '1900', pic: 'census', kind: 'Record' },
  { id: 'wedding', icon: 'image', name: 'Wedding portrait', when: 'c. 1903', pic: 'wedding', kind: 'Photo' },
  { id: 'census10', icon: 'list', name: '1910 census', when: '1910', pic: 'census', kind: 'Record' },
  { id: 'directory', icon: 'book', name: 'City directory', when: '1913', kind: 'Record' },
  { id: 'store', icon: 'image', name: 'The family store', when: '1913', pic: 'store', kind: 'Photo' },
  { id: 'postcard', icon: 'mail', name: 'Postcard from France', when: '1918', pic: 'postcard', kind: 'Letter' },
  { id: 'tape', icon: 'mic', name: 'Edward’s tape', when: '1987', kind: 'Tape' },
  { id: 'voicemail', icon: 'mic', name: 'Rose’s voicemail', when: '1997', kind: 'Voice' },
  { id: 'homemovie', icon: 'video', name: 'Home movies', when: '1946', pic: 'picnic1946', kind: 'Film' },
  { id: 'death', icon: 'file', name: 'Death certificate', when: '1960', kind: 'Record' },
  { id: 'headstone', icon: 'pin', name: 'Headstone', when: '1960', kind: 'Photo' },
  { id: 'newspaper', icon: 'file', name: 'St. Louis newspaper (background)', when: '1913', kind: 'Background' },
];
export const recordOf = (id: string): Source | undefined => RECORDS.find((r) => r.id === id);

export type Tag = 'rec' | 'mem' | 'ctx';
export const TAG_WORDS: Readonly<Record<Tag, string>> = { rec: 'From a record', mem: 'Family memory', ctx: 'Historical background' };

/** One line of a script: the words, where it came from, the record that backs it, and, for a tape, the second it is heard at. */
export type Line = readonly [text: string, tag: Tag, record: string, second?: number];

export type Format = 'film' | 'podcast' | 'book' | 'kids' | 'social';
export const FORMATS: readonly { id: Format; label: string; icon: IconName; tools: readonly number[] }[] = [
  { id: 'film', label: 'Film', icon: 'video', tools: [107, 118] },
  { id: 'podcast', label: 'Podcast', icon: 'mic', tools: [117] },
  { id: 'book', label: 'Book', icon: 'book', tools: [108, 109] },
  { id: 'kids', label: 'Children’s book', icon: 'image', tools: [108, 110] },
  { id: 'social', label: 'Share card', icon: 'share', tools: [116, 119] },
];

export interface Story {
  id: string;
  name: string;
  icon: IconName;
  about: string;
  fmt: Format;
  who: string;
  lines: readonly Line[];
  gaps: readonly string[];
}
export const STORIES: readonly Story[] = [
  {
    id: 'life',
    name: 'Life story film',
    icon: 'video',
    about: 'A short film of a whole life, with sources at the end.',
    fmt: 'film',
    who: 'Nora Walsh, 1880 to 1960',
    lines: [
      ['Nora Hart was born by the sea in Eastbourne, England, about 1880.', 'rec', 'portrait'],
      ['At nineteen she crossed the Atlantic with a single trunk.', 'mem', 'tape', 260],
      ['She arrived at New York in 1899, where ferries carried new arrivals to Ellis Island.', 'rec', 'passenger'],
      ['In 1903, in St. Louis, she married James Walsh, a carter from Donegal.', 'rec', 'wedding'],
      ['Together they ran a small store on Dodier Street.', 'rec', 'directory'],
      ['“Mother ran the counter. Father did the deliveries with a horse called Captain.”', 'mem', 'tape', 95],
      ['Shops like theirs relied on horse-drawn deliveries until motor vans took over in the 1920s.', 'ctx', 'newspaper'],
      ['She died in St. Louis in 1960, remembered by her son Edward on tape in 1987.', 'rec', 'death'],
    ],
    gaps: ['Her parents in Eastbourne', 'Her exact birth date'],
  },
  {
    id: 'journey',
    name: 'Journey map',
    icon: 'pin',
    about: 'A route drawn from the dated places in the records.',
    fmt: 'film',
    who: 'James Walsh, 1878 to 1951',
    lines: [
      ['James Walsh was baptised in Gweedore, County Donegal, in 1878.', 'rec', 'portrait'],
      ['In 1896 he sailed from Derry and arrived in New York.', 'rec', 'passenger'],
      ['Arrivals like James came through Ellis Island, as filmed in 1903.', 'ctx', 'ellisfilm'],
      ['By 1900 he was living in St. Louis, Missouri.', 'rec', 'census00'],
      ['In 1903 he married Nora Hart there.', 'rec', 'wedding'],
    ],
    gaps: ['The ship’s name in 1896', 'His parents in Donegal'],
  },
  {
    id: 'house',
    name: 'The house story',
    icon: 'home',
    about: 'Everyone who lived at one address, decade by decade.',
    fmt: 'book',
    who: '1912 Dodier Street, St. Louis',
    lines: [
      ['In 1910 the census finds James, Nora and their four children at Dodier Street.', 'rec', 'census10'],
      ['The 1913 city directory lists the family store at the same address.', 'rec', 'directory'],
      ['A soldier’s postcard of 1918 is addressed to Miss M. O’Toole at 1912 Dodier St.', 'rec', 'postcard'],
      ['Edward remembered growing up above the store.', 'mem', 'tape', 95],
      ['Streets like Dodier filled with brick two-family houses between 1890 and 1915.', 'ctx', 'newspaper'],
    ],
    gaps: ['Who lived there before 1910', 'Deed or sale records'],
  },
  {
    id: 'day',
    name: 'A day in their life',
    icon: 'sun',
    about: 'Facts from the records, clearly mixed with labelled background.',
    fmt: 'book',
    who: 'James Walsh, a Tuesday in 1913',
    lines: [
      ['James was a carter, as the 1910 census records.', 'rec', 'census10'],
      ['He did the deliveries with a horse called Captain.', 'mem', 'tape', 95],
      ['Carters started at dawn, loading goods from rail yards and wholesale markets.', 'ctx', 'newspaper'],
      ['The store opened on Dodier Street, with Nora at the counter.', 'rec', 'store'],
      ['In 1913 St. Louis had over 680,000 people and busy streetcar lines.', 'ctx', 'newspaper'],
    ],
    gaps: ['A newspaper mention of the store'],
  },
  {
    id: 'letters',
    name: 'Letters story',
    icon: 'mail',
    about: 'Letters in date order, read aloud over the places they mention.',
    fmt: 'film',
    who: 'The tin box of letters',
    lines: [
      ['On 28 October 1918, a soldier signing himself “Ed” wrote from France.', 'rec', 'postcard'],
      ['“Dear Mil. This is another one of the many pretty places in France.”', 'rec', 'postcard'],
      ['He hoped to buy a place like it when he got back.', 'rec', 'postcard'],
      ['Two weeks later, on 11 November, the fighting stopped.', 'ctx', 'newspaper'],
      ['“Mother kept every letter in a biscuit tin. Even ones that weren’t ours.”', 'mem', 'tape', 1330],
    ],
    gaps: ['Who “Ed” and “Mil” were'],
  },
  {
    id: 'own',
    name: 'In their own words',
    icon: 'mic',
    about: 'Only words the person really said or wrote. Every line plays.',
    fmt: 'podcast',
    who: 'Edward Walsh, 1909 to 1999',
    lines: [
      ['“Mother ran the counter. Father did the deliveries with a horse called Captain.”', 'mem', 'tape', 95],
      ['“She came over from England on her own. Nineteen years old, with one trunk.”', 'mem', 'tape', 260],
      ['“Margaret wanted to write. In ’43 she went to Europe for the papers.”', 'mem', 'tape', 550],
      ['“Gweedore. He said the wind there could take the roof off a church.”', 'mem', 'tape', 1050],
    ],
    gaps: [],
  },
  {
    id: 'podcast',
    name: 'Family podcast',
    icon: 'sound',
    about: 'A narrated episode built around real tape clips.',
    fmt: 'podcast',
    who: 'Episode 1: The store',
    lines: [
      ['Narrator: In 1913, on Dodier Street in St. Louis, a small store opened its doors.', 'rec', 'directory'],
      ['Clip: “Mother ran the counter. Father did the deliveries…”', 'mem', 'tape', 95],
      ['Narrator: The horse was called Captain, and every child on the street knew him.', 'mem', 'tape', 95],
      ['Narrator: Stores like this were the heart of the neighbourhood.', 'ctx', 'newspaper'],
    ],
    gaps: ['A photo of Captain'],
  },
  {
    id: 'mystery',
    name: 'The mystery story',
    icon: 'search',
    about: 'The research told as a detective story: clue, conflict, proof.',
    fmt: 'book',
    who: 'The case of the missing cousin',
    lines: [
      ['The clue: Grandma Rose always said Nora came with her cousin Mary.', 'mem', 'voicemail'],
      ['The conflict: Edward said she came “on her own”.', 'mem', 'tape', 260],
      ['The search: the 1899 passenger list, read line by line.', 'rec', 'passenger'],
      ['The answer: on the next line, “Mary Hart, 22”, travelling with Nora.', 'rec', 'passenger'],
      ['Still open: where did Mary go? Next search: Chicago, 1900 census.', 'rec', 'census00'],
    ],
    gaps: ['Mary Hart after 1899'],
  },
  {
    id: 'kids',
    name: 'Children’s picture book',
    icon: 'image',
    about: 'Short sentences and big real photos for grandchildren.',
    fmt: 'kids',
    who: 'Great-great-grandma Nora',
    lines: [
      ['This is Nora. She lived by the sea in England.', 'rec', 'portrait'],
      ['When she was 19, she sailed across the ocean on a big ship.', 'mem', 'tape', 260],
      ['She married James. Look at her lovely dress!', 'rec', 'wedding'],
      ['They had a shop and a horse called Captain.', 'mem', 'tape', 95],
    ],
    gaps: [],
  },
  {
    id: 'onthisday',
    name: 'On this day',
    icon: 'cal',
    about: 'Daily cards from dated records, ready to share.',
    fmt: 'social',
    who: 'Daily family cards',
    lines: [
      ['On 28 October 1918, a postcard was written from France to 1912 Dodier Street.', 'rec', 'postcard'],
      ['In 1903, James Walsh and Nora Hart were married in St. Louis.', 'rec', 'wedding'],
    ],
    gaps: [],
  },
  {
    id: 'book',
    name: 'Family book',
    icon: 'book',
    about: 'Chapters per generation, with codes that would play tapes and films.',
    fmt: 'book',
    who: 'The Walsh family, 1811 to 1987',
    lines: [
      ['Chapter 1: Eastbourne and Gweedore, two families on two islands.', 'rec', 'portrait'],
      ['Chapter 2: The crossing, 1896 and 1899.', 'rec', 'passenger'],
      ['Chapter 3: Dodier Street, the store and Captain.', 'rec', 'store'],
      ['Chapter 4: Margaret goes to war, 1943.', 'mem', 'tape', 550],
      ['Chapter 5: Edward remembers, 1987.', 'mem', 'tape', 95],
    ],
    gaps: ['Patrick Walsh’s life in Donegal'],
  },
];

export interface Edit {
  short: boolean;
  facts: boolean;
  casual: boolean;
}
export const PLAIN: Edit = { short: false, facts: false, casual: false };

const CASUAL: readonly (readonly [string, string])[] = [
  ['crossed the Atlantic', 'sailed all the way across the Atlantic'],
  ['Together they ran', 'The two of them ran'],
  ['She died', 'She passed away'],
];

/** The lines a story shows after the changes asked for. Facts only keeps lines with a record behind them; shorter keeps four. */
export function scriptOf(s: Story, e: Edit): Line[] {
  let out = s.lines.slice();
  if (e.facts) out = out.filter((l) => l[1] === 'rec');
  if (e.short) out = out.slice(0, 4);
  return out.map(([t, ...rest]) => [e.casual ? CASUAL.reduce((x, [a, b]) => x.replace(a, b), t) : t, ...rest]);
}

export const mmss = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export type Request =
  | { kind: 'edit'; patch: Partial<Edit>; said: string }
  | { kind: 'format'; format: Format; said: string }
  | { kind: 'living'; said: string }
  | { kind: 'reset'; said: string }
  | { kind: 'help'; said: string };

/** Understands a few plain requests. Nothing is sent anywhere: this is how the example answers. */
export function understand(q: string): Request {
  const w = q.toLowerCase();
  if (/short/.test(w)) return { kind: 'edit', patch: { short: true }, said: 'Shortened to the four strongest lines.' };
  if (/only fact|facts only|just facts|records only/.test(w))
    return { kind: 'edit', patch: { facts: true }, said: 'Only lines backed by a record are kept.' };
  if (/less formal|casual|friendl|warm/.test(w))
    return { kind: 'edit', patch: { casual: true }, said: 'The tone is warmer and less formal. The facts are unchanged.' };
  if (/child|kid|grandchild/.test(w)) return { kind: 'format', format: 'kids', said: 'Turned into a children’s picture book.' };
  if (/podcast|audio/.test(w)) return { kind: 'format', format: 'podcast', said: 'Turned into a podcast episode.' };
  if (/film|video/.test(w)) return { kind: 'format', format: 'film', said: 'Turned into a film.' };
  if (/living|privacy|private/.test(w)) return { kind: 'living', said: 'Checked: no living people are named in this story.' };
  if (/reset|undo|original/.test(w)) return { kind: 'reset', said: 'Back to the full draft.' };
  return {
    kind: 'help',
    said: 'Try: make it shorter, only facts, less formal, for my grandchildren, as a podcast, remove living people, or undo.',
  };
}
