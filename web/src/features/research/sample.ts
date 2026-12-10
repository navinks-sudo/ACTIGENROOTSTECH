/** Prepared example material for the Research desk: the made-up Walsh family and made-up records. Not a reading of anyone's files. */
export interface Source {
  id: string;
  name: string;
  says: string;
  year: string;
  agrees: boolean;
  /** Why it counts for more or less, in plain words. */
  weight: string;
}
export const SOURCES: readonly Source[] = [
  {
    id: 'tape',
    name: 'Edward’s tape, 1987 (at 4:20)',
    says: '“Nineteen years old” in 1899',
    year: '1880',
    agrees: true,
    weight: 'Told by her son, who knew her well',
  },
  { id: 'list', name: 'Passenger list, 1899', says: 'Age 19', year: '1880', agrees: true, weight: 'Made at the time' },
  { id: 'census', name: '1900 census', says: 'Born March 1880', year: '1880', agrees: true, weight: 'Made in her lifetime' },
  {
    id: 'death',
    name: 'Death certificate, 1960',
    says: 'Born 1879, told by Edward',
    year: '1879',
    agrees: false,
    weight: 'Given 60 years later by her son',
  },
  { id: 'stone', name: 'Headstone', says: '1881 to 1960', year: '1881', agrees: false, weight: 'Carved after her death' },
];

export const MEMORY = {
  said: 'Edward on tape (4:20): “She came over from England on her own.”',
  record: 'The 1899 passenger list: on the next line, “Mary Hart, 22”, travelling with Nora.',
  reading:
    'The tape and the list do not agree about whether Nora travelled alone. The list was made at the time, so it carries more weight. The tape may mean she had no parent with her.',
  next: 'Mary Hart in the 1900 census, St. Louis and Chicago',
};

export const PROOF: readonly (readonly [heading: string, text: string])[] = [
  ['Question', 'In what year was Nora Hart, later Nora Walsh of St. Louis, born?'],
  ['Conclusion', 'Nora Hart was born in 1880, probably in March, in or near Eastbourne, England.'],
  [
    'Evidence',
    'Her son Edward recalled on tape that she crossed the Atlantic “nineteen years old” in 1899 [1]. The 1899 passenger list gives her age as 19 [2]. The 1900 census records her birth as March 1880 [3].',
  ],
  [
    'Conflicts and how they are resolved',
    'Her death certificate gives 1879; the informant was her son, giving the information decades later [4]. Her headstone gives 1881 and was carved after her death [5]. Both are later, derivative sources, so they carry less weight than the three records made in her lifetime.',
  ],
];
export const CITES: readonly string[] = [
  'Edward Walsh, oral history, cassette, 1987, at 4:20.',
  'Passenger list, New York, 1899 (sample record).',
  '1900 U.S. census, St. Louis (sample record).',
  'Death certificate, 1960 (sample record).',
  'Headstone, St. Louis (sample record).',
];
export const proofText = (): string =>
  PROOF.map(([h, t]) => `${h}: ${t}`).join(' ') + ' Sources: ' + CITES.map((c, i) => `[${i + 1}] ${c}`).join(' ');

export interface Mark {
  year: number;
  what: string;
}
export const SPAN = { from: 1878, to: 1951 };
export const MARKS: readonly Mark[] = [
  { year: 1878, what: 'Baptism, Gweedore' },
  { year: 1896, what: 'Passenger list' },
  { year: 1903, what: 'Marriage, St. Louis' },
  { year: 1910, what: '1910 census' },
  { year: 1913, what: 'Store photo' },
  { year: 1951, what: 'Death' },
];
export const GAPS: readonly { from: number; to: number; what: string; try: string; where: string }[] = [
  {
    from: 1879,
    to: 1895,
    what: '17 years with no record',
    try: 'He was in Ireland as a boy. Try the 1901 census of Ireland for his parents’ household, and school registers for Gweedore.',
    where: 'Ireland',
  },
  {
    from: 1914,
    to: 1950,
    what: 'Few records after 1913',
    try: 'Try the 1920, 1930 and 1940 U.S. censuses, city directories for Dodier Street, and his draft card (1917 to 1918).',
    where: 'St. Louis',
  },
];

export const BRICK: readonly { title: string; why: string }[] = [
  {
    title: 'Irish civil birth registers, 1878, County Donegal',
    why: 'His baptism is from Gweedore in 1878, and civil birth registration began in Ireland in 1864, so a birth entry naming both parents should exist.',
  },
  {
    title: '1901 census of Ireland, Gweedore area',
    why: 'His parents and younger siblings may still be at home. Edward said “the wind could take the roof off a church”, so look for a coastal townland.',
  },
  {
    title: 'His 1903 marriage record, full copy',
    why: 'U.S. marriage records often name the parents of the groom. The archive only has the photo, not the record itself.',
  },
  { title: 'Ship from Derry, 1896', why: 'Passenger lists sometimes give the nearest relative left behind in Ireland.' },
];

export interface Match {
  id: string;
  who: string;
  cm: number;
  from: string;
}
export const MATCHES: readonly Match[] = [
  { id: 'md', who: 'M.D.', cm: 212, from: 'First DNA site export' },
  { id: 'kh', who: 'K.H.', cm: 180, from: 'Second DNA site export' },
  { id: 'jo', who: 'J.O.', cm: 96, from: 'First DNA site export' },
  { id: 'pw', who: 'P.W.', cm: 88, from: 'Third DNA site export' },
  { id: 'sb', who: 'S.B.', cm: 41, from: 'Second DNA site export' },
  { id: 'rl', who: 'R.L.', cm: 22, from: 'First DNA site export' },
];
export const CLUSTERS: readonly { name: string; text: string; ids: readonly string[] }[] = [
  {
    name: 'Hart cluster · 3 matches',
    text: 'M.D., K.H. and S.B. fit Mary Hart’s line, Nora’s cousin on the 1899 passenger list.',
    ids: ['md', 'kh', 'sb'],
  },
  {
    name: 'Walsh cluster · 2 matches',
    text: 'J.O. and P.W. fit James Walsh’s Donegal family. Next: the 1901 Irish census.',
    ids: ['jo', 'pw'],
  },
  { name: 'Unplaced · 1 match', text: 'R.L. is too distant to place yet.', ids: ['rl'] },
];
