import type { Box, Confidence } from '../roots/kit.tsx';
import type { PictureKey } from '../roots/pictures.ts';

/** Prepared example results for Profiles. The family is made up. Nothing here was read from anyone's file. */
export interface Clue extends Box {
  seen: string;
  means: string;
}
export type Fact = readonly [field: string, value: string, level: Confidence, source: string];
export interface Inference {
  title: string;
  text: string;
  level: Confidence;
  /** Clue numbers (from 1) this rests on. */
  from: readonly number[];
  /** A next search, with the reason in the text above. */
  next?: string;
}
export interface PhotoExample {
  id: PictureKey;
  title: string;
  where: string;
  clues: readonly Clue[];
  facts: readonly Fact[];
  inferences: readonly Inference[];
}

const c = (x: number, y: number, w: number, h: number, seen: string, means: string): Clue => ({ x, y, w, h, seen, means });

export const PHOTOS: readonly PhotoExample[] = [
  {
    id: 'elder',
    title: 'Cabinet card of Patrick',
    where: 'Walsh family album · about 1880',
    clues: [
      c(27, 17, 40, 38, 'An older man, white hair and chin beard', 'Looks about 65 to 75'),
      c(4, 50, 90, 30, 'Frock coat, wide lapels, small knotted tie', 'Men’s fashion of about 1875 to 1890'),
      c(68, 6, 30, 38, 'Plain backdrop, soft oval vignette', 'A studio cabinet portrait, made 1870s to 1890s'),
      c(10, 91, 88, 9, 'Handwriting: “Born Aug 9th 1811 · Died Oct 16th 1884”', 'Read with high confidence'),
      c(0, 87, 14, 13, 'Torn corner', 'Repair suggested; no writing was lost'),
    ],
    facts: [
      ['Name', 'Patrick Walsh', 'sure', 'Album label and family tree'],
      ['Born', '9 August 1811', 'sure', 'Clue 4'],
      ['Died', '16 October 1884', 'sure', 'Clue 4'],
      ['Photo taken', 'About 1878 to 1884', 'likely', 'Clues 1, 2, 3, 4'],
      ['Age in photo', 'About 67 to 73', 'likely', 'Clue 1'],
    ],
    inferences: [
      {
        title: 'Taken in his last years',
        text: 'He looks 67 to 73, and he was born in 1811, so the photo dates from about 1878 to 1884. The coat and the card style agree.',
        level: 'likely',
        from: [1, 2, 3, 4],
      },
      {
        title: 'The dates were written after he died',
        text: 'The death date is in the same hand and ink as the birth date. Someone kept this card in his memory after October 1884.',
        level: 'likely',
        from: [4],
      },
      {
        title: 'He could afford a city studio',
        text: 'A good frock coat and a professional cabinet card. His trade may be in a city directory.',
        level: 'possible',
        from: [2, 3],
        next: 'Search the 1880 U.S. census for a Patrick Walsh born 1811',
      },
    ],
  },
  {
    id: 'wedding',
    title: 'Wedding portrait',
    where: 'James Walsh and Nora Hart · about 1903',
    clues: [
      c(8, 4, 28, 56, 'Man, about 23 to 28', 'Matches James Walsh in 3 other photos'),
      c(57, 2, 34, 60, 'Woman, about 20 to 25', 'Matches Nora Hart in 4 other photos'),
      c(31, 63, 15, 32, 'Roses and fern buttonhole', 'Wedding flowers'),
      c(57, 0, 39, 34, 'Pompadour hair with a flower', 'A hairstyle of about 1900 to 1910'),
      c(47, 58, 50, 42, 'High-necked lace blouse', 'Fashion of about 1900 to 1908'),
    ],
    facts: [
      ['James born', 'About 1876 to 1880', 'likely', 'Clue 1 · records say 1878'],
      ['Nora born', 'About 1878 to 1883', 'likely', 'Clue 2 · records say 1880'],
      ['Event', 'Their wedding, about 1902 to 1905', 'likely', 'Clues 3, 4, 5'],
      ['Place', 'St. Louis (family story)', 'possible', 'Edward’s tape, 4:20'],
    ],
    inferences: [
      {
        title: 'The ages agree with the records',
        text: 'James (born 1878) and Nora (born 1880) would be 25 and 23 in 1903, which fits both faces.',
        level: 'likely',
        from: [1, 2],
      },
      {
        title: 'This is their wedding portrait',
        text: 'Matching flowers on both of them, best clothes, and a plain studio backdrop.',
        level: 'likely',
        from: [3, 5],
      },
      {
        title: 'Pin the wedding year',
        text: 'The 1910 census asks “years married”. If it says 7, they married in 1903.',
        level: 'possible',
        from: [4, 5],
        next: 'Find James and Nora in the 1910 census',
      },
    ],
  },
  {
    id: 'mother',
    title: 'A mother and two girls',
    where: 'Found in Nora’s album · nobody named yet',
    clues: [
      c(40, 12, 17, 15, 'A woman about 30 to 40 in a wide hat', 'Fashion of about 1919 to 1923'),
      c(30, 28, 40, 64, 'Two girls in matching capes and hats', 'Both look about 8 to 10, the same height'),
      c(3, 15, 35, 22, 'Weatherboard houses and a paling fence', 'A suburban street on a sunny day'),
      c(80, 94, 19, 6, 'Number on the plate: 00034677', 'A photographer’s or archive register number'),
    ],
    facts: [
      ['Taken', 'About 1919 to 1923', 'likely', 'Clues 1, 2'],
      ['People', 'A woman and two girls, perhaps mother and daughters', 'possible', 'Clue 2'],
      ['Names', 'Not known yet', 'possible', 'No writing found'],
    ],
    inferences: [
      {
        title: 'Probably not Nora with Margaret and Rose',
        text: 'Margaret (born 1913) and Rose (born 1915) were two years apart. These girls look the same age and height: twins, or cousins.',
        level: 'likely',
        from: [2],
      },
      {
        title: 'A professional took it',
        text: 'The plate carries a register number, so a studio’s records could name the family.',
        level: 'possible',
        from: [4],
      },
      {
        title: 'Ask the family',
        text: 'Who in Nora’s circle had twin girls born around 1912?',
        level: 'possible',
        from: [1, 2],
        next: 'Ask the family who had twin girls born around 1912',
      },
    ],
  },
  {
    id: 'soldier',
    title: 'World War I soldier (archive photo)',
    where: 'Public-domain archive photo · not part of the Walsh family',
    clues: [
      c(51, 14, 20, 18, 'Young man, about 20 to 28', 'No name on the photo'),
      c(10, 39, 74, 16, 'Two broad-brimmed campaign hats on the table', 'U.S. Army campaign hat, issued from 1911'),
      c(50, 29, 33, 18, 'Wool tunic with a high standing collar', 'U.S. Army service coat of about 1912 to 1920'),
      c(0, 0, 22, 12, 'Rounded corners on a dark metal plate', 'A tintype: cheap and quick, often made near camps'),
      c(20, 17, 26, 52, 'Water stain rings', 'Repair can remove them; the face is clear'),
    ],
    facts: [
      ['Name', 'Not known', 'sure', 'Nothing written on it'],
      ['Taken', 'About 1912 to 1920', 'likely', 'Clues 2, 3 and the archive title'],
      ['Service', 'U.S. Army, World War I', 'likely', 'Clues 2, 3'],
      ['Photo type', 'Tintype', 'likely', 'Clue 4'],
    ],
    inferences: [
      {
        title: 'World War I years',
        text: 'The campaign hats and the standing-collar tunic match U.S. Army dress of about 1912 to 1920. The archive also files it as a World War I soldier.',
        level: 'likely',
        from: [2, 3],
      },
      {
        title: 'A quick, cheap sitting',
        text: 'A tintype this late suggests a camp or fair photographer, not a city studio.',
        level: 'possible',
        from: [4],
      },
      {
        title: 'How to find his name',
        text: 'Once a town or first name turns up, match him against the 1917 to 1918 draft cards.',
        level: 'possible',
        from: [1],
        next: 'Search World War I draft cards',
      },
    ],
  },
];

/** Chromosome lengths in cM, chromosomes 1 to 22. */
export const CHROMOSOMES: readonly number[] = [
  286, 268, 223, 214, 204, 192, 187, 168, 166, 181, 158, 175, 126, 119, 141, 134, 128, 117, 107, 108, 62, 72,
];

export interface Match {
  key: string;
  initials: string;
  cm: number;
  from: string;
  tone: string;
  /** Shared pieces: chromosome, start, end (cM). */
  pieces: readonly (readonly [chromosome: number, start: number, end: number])[];
  range: string;
  fit: string;
  level: Confidence;
}
export const MATCHES: readonly Match[] = [
  {
    key: 'MD',
    initials: 'M.D.',
    cm: 212,
    from: 'First DNA site export',
    tone: '#0F6CBD',
    pieces: [
      [2, 40, 78],
      [5, 120, 151],
      [7, 60, 102],
      [9, 10, 34],
      [11, 88, 110],
      [14, 30, 52],
      [16, 70, 89],
      [20, 5, 19],
    ],
    range: '2nd cousin once removed (14 to 353 cM) or 2nd cousin (41 to 592 cM)',
    fit: 'Hart line: best fit is a grandchild of Ellen Hart, Nora’s sister',
    level: 'likely',
  },
  {
    key: 'KH',
    initials: 'K.H.',
    cm: 180,
    from: 'Second DNA site export',
    tone: '#5B9BD5',
    pieces: [
      [1, 150, 182],
      [7, 66, 98],
      [10, 20, 56],
      [13, 40, 66],
      [17, 90, 118],
      [19, 30, 56],
    ],
    range: '2nd cousin once removed (14 to 353 cM) or 3rd cousin (0 to 234 cM)',
    fit: 'Hart line: shares the same piece of chromosome 7 as M.D.',
    level: 'likely',
  },
  {
    key: 'JO',
    initials: 'J.O.',
    cm: 96,
    from: 'First DNA site export',
    tone: '#1F8A5B',
    pieces: [
      [3, 100, 128],
      [12, 40, 76],
      [18, 60, 92],
    ],
    range: '3rd cousin (0 to 234 cM) or 2nd cousin once removed (14 to 353 cM)',
    fit: 'Walsh line: James Walsh’s parents in Donegal',
    level: 'likely',
  },
  {
    key: 'PW',
    initials: 'P.W.',
    cm: 88,
    from: 'Third DNA site export',
    tone: '#6BBF8E',
    pieces: [
      [4, 20, 44],
      [12, 48, 80],
      [15, 70, 102],
    ],
    range: '3rd cousin (0 to 234 cM)',
    fit: 'Walsh line: shares the same piece of chromosome 12 as J.O.',
    level: 'likely',
  },
  {
    key: 'SB',
    initials: 'S.B.',
    cm: 41,
    from: 'Second DNA site export',
    tone: '#9DBFE3',
    pieces: [
      [6, 140, 162],
      [21, 20, 39],
    ],
    range: '3rd to 4th cousin (0 to 234 cM)',
    fit: 'Probably the Hart line; too little DNA to be sure',
    level: 'possible',
  },
  {
    key: 'RL',
    initials: 'R.L.',
    cm: 22,
    from: 'First DNA site export',
    tone: '#A0A6AE',
    pieces: [[8, 30, 52]],
    range: '4th cousin or further',
    fit: 'Not placed yet',
    level: 'possible',
  },
];
/** Pieces two matches share (chromosome, start, end), drawn as a frame around both. */
export const SHARED: readonly (readonly [number, number, number])[] = [
  [7, 66, 98],
  [12, 48, 76],
];
export const ORIGINS: readonly (readonly [place: string, percent: number, tone: string])[] = [
  ['Ireland', 54, '#1F8A5B'],
  ['England and Wales', 33, '#0F6CBD'],
  ['Scotland', 9, '#5B9BD5'],
  ['North-west Europe, broadly', 4, '#A0A6AE'],
];
export const DNA_INFERENCES: readonly (Inference & { show?: string })[] = [
  {
    title: 'Two family lines, confirmed by DNA',
    text: 'M.D. and K.H. share the same piece of chromosome 7, and J.O. and P.W. share the same piece of chromosome 12. Two groups, two lines: Hart and Walsh.',
    level: 'likely',
    from: [],
    show: 'Show me',
  },
  {
    title: 'The Walsh line goes back to Donegal',
    text: 'J.O. and P.W. both trace to Gweedore families. With Edward’s tape, that points to James Walsh’s parents.',
    level: 'likely',
    from: [],
    next: 'Find the 1901 Irish census, Gweedore',
  },
  {
    title: 'Your father’s Y-DNA fits the Walsh name',
    text: 'Tom’s Y-DNA test (sample) is R-L21, the most common line among men with Irish surnames.',
    level: 'possible',
    from: [],
    next: 'Invite another Walsh man to test',
  },
];

export interface Source {
  id: string;
  title: string;
  where: string;
  picture?: PictureKey;
  kind: 'image' | 'dna' | 'tape';
}
export const SOURCES: readonly Source[] = [
  { id: 'wedding', title: 'Wedding portrait, about 1903', where: 'Walsh family album', picture: 'wedding', kind: 'image' },
  {
    id: 'gweedore',
    title: 'At Gweedore, Co. Donegal',
    where: 'Archive photo, public domain. The people in it are not the Walshes.',
    picture: 'gweedore',
    kind: 'image',
  },
  { id: 'dna', title: 'Chromosome 12, shared with J.O. and P.W.', where: 'From the example DNA file', kind: 'dna' },
  { id: 'tape', title: 'Edward Walsh talks, 1987', where: 'Tape, 4:20: “My grandfather came out of Gweedore”', kind: 'tape' },
];
export const WHOLE = {
  who: 'James Walsh',
  line: 'Great-grandfather · built from 1 photo, 2 DNA matches, 1 place photo and Edward’s tape',
  bio: [
    ['James Walsh was born about 1878 ', 'wedding', 'photo'],
    [', most likely to a family from Gweedore in County Donegal ', 'tape', 'tape'],
    ['', 'dna', 'DNA'],
    ['. He married Nora Hart in St. Louis about 1903 ', 'wedding', 'photo'],
    ['. Their son Edward was born in 1909.', '', ''],
  ] as const,
  facts: [
    ['Born', 'About 1878', 'likely', [['wedding', 'Photo age']]],
    [
      'Family from',
      'Gweedore, Co. Donegal',
      'likely',
      [
        ['tape', 'Tape'],
        ['dna', 'DNA'],
        ['gweedore', 'Place'],
      ],
    ],
    ['Married', 'Nora Hart, about 1903', 'likely', [['wedding', 'Wedding photo']]],
    ['Father’s line', 'Walsh, Donegal', 'possible', [['dna', 'Y-DNA, sample']]],
  ] as const,
  next: [
    [
      'No birth record yet',
      'Two sources agree on about 1878, but nothing official. Irish civil births began in 1864.',
      'Search Irish civil births 1876 to 1880, Dunfanaghy district',
    ],
    [
      'When did he leave Ireland?',
      'A passenger list would show his age and his parish.',
      'Search U.S. arrivals 1895 to 1902 for James Walsh, age 17 to 24',
    ],
    [
      'Who were his parents?',
      'J.O. and P.W. point to the same couple. A 1901 census of Gweedore could name them.',
      'Open the 1901 Irish census, Gweedore',
    ],
  ] as const,
};
