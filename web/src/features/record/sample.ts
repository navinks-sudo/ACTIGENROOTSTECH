// Prepared examples for the sample postcard, copied from the demonstration portal's record screen. Nothing here was read from anyone's file:
// it is shown only for the sample space's postcard, always under the Sample tag. Pictures are the public-domain items in /roots.

export interface SampleLine {
  text: string;
  /** Where the line sits on the card, as percent of the picture: top, left and right edge. */
  top: number;
  left: number;
  right: number;
}
export interface SampleRx {
  id: string;
  name: string;
  /** The short name on the page chooser. */
  short: string;
  before: string;
  after: string;
  ratio: number;
  /** One picture only: no wipe (a flattened book page, a torn edge). */
  single: boolean;
  steps: readonly string[];
  note: string;
}

export const POSTCARD = {
  language: 'Handwritten · English',
  date: 'October 28, 1918',
  agree: 96,
  after: '/roots/rx/pc_after.jpg',
  ratio: 1100 / 777,
  lines: [
    { text: 'Oct 28, 1918', top: 27.6, left: 35, right: 52 },
    { text: 'Dear Mil.', top: 30.6, left: 7, right: 23 },
    { text: 'This is another one', top: 34.6, left: 22, right: 51 },
    { text: 'of the many pretty places in', top: 38.9, left: 7, right: 50 },
    { text: 'France. I am thinking of buying a', top: 43.5, left: 7, right: 51 },
    { text: 'place like this for you and I when', top: 47.8, left: 7, right: 51 },
    { text: 'I get back. It has been two weeks', top: 52.1, left: 7, right: 51 },
    { text: 'since I last heard from you but', top: 56.5, left: 7, right: 51 },
    { text: 'I am expecting to get a lot of letters', top: 60.8, left: 7, right: 52 },
    { text: 'at one time and if I don’t get about', top: 65.2, left: 7, right: 52 },
    { text: 'six from you I sure will be diss-', top: 69.5, left: 7, right: 51 },
    { text: 'apointed. Have been awful busy and', top: 73.8, left: 7, right: 50 },
    { text: 'could not write a letter but will write', top: 77.4, left: 7, right: 51 },
    { text: 'you in the next day or so. Love and xx', top: 80.9, left: 7, right: 51 },
    { text: 'Hello to everybody.', top: 84.6, left: 19, right: 42 },
    { text: 'Ed.', top: 87.6, left: 43, right: 50 },
  ] satisfies readonly SampleLine[],
  /** The line above the stamp, read separately (top left of the card). */
  extra: { word: 'E. R. Dependahl', after: ' · U.S. Army, A.E.F., France', where: '(top left)', top: 6.5, left: 5.5, right: 23 },
  /** Two words the example reader was not sure about. `line` is the index of the line; -1 is the extra line. */
  unsure: [
    {
      id: 'diss',
      line: 10,
      word: 'diss-',
      why: 'The writer spelled it this way.',
      choices: [
        { label: 'Keep as written: “diss-apointed”', hint: 'Original spelling', shown: 'diss-apointed' },
        { label: 'Show as “disappointed”', hint: 'Modern spelling', shown: 'disappointed' },
      ],
    },
    {
      id: 'name',
      line: -1,
      word: 'E. R. Dependahl',
      why: 'The reader is not sure of this name.',
      choices: [
        { label: 'Dependahl', hint: '74%', shown: 'Dependahl' },
        { label: 'Dependahle', hint: '18%', shown: 'Dependahle' },
      ],
    },
  ] as const,
  facts: [
    ['From', '“Ed” · E. R. Dependahl, U.S. Army, France'],
    ['To', 'Miss M. O’Toole (“Mil”)'],
    ['Written', 'October 28, 1918'],
    ['Address', '1912 Dodier St., St. Louis, Missouri'],
    ['Postmark', 'U.S. Army Post Office, Oct 29, 1918'],
    ['Also on the card', 'Passed by the army censor'],
  ] as const,
  summary:
    'An American soldier in France writes to “Mil” in St. Louis two weeks before the Armistice. He hopes to buy a house like the one on the card when he gets back.',
  people: ['Mil (Miss M. O’Toole)', 'Ed (E. R. Dependahl)'],
  /** What the example reader boxed as printed or handwritten, as percent of the picture. */
  ink: [
    { kind: 'Printed', x: 50, y: 5, w: 45, h: 9 },
    { kind: 'Printed', x: 30, y: 15, w: 22, h: 5 },
    { kind: 'Handwritten · 14 lines', x: 6, y: 22, w: 58, h: 74 },
  ] as const,
  words: [
    ['Mil', 'A pet name. Often short for Mildred or Millicent; check family records for her full name.'],
    ['Carte postale · Correspondance', 'French for “postcard” and “message”. The card was printed in France for soldiers to send home.'],
    ['Censor stamp', 'Army mail was read by a censor before it left France. The round stamp shows it was passed.'],
    [
      '“two weeks before the Armistice”',
      'The fighting in the First World War stopped on 11 November 1918, two weeks after this card was written.',
    ],
  ] as const,
  cards: [
    {
      icon: 'pin',
      title: 'Place time machine',
      text: '1912 Dodier St., St. Louis, Missouri, as written in 1918. The street keeps its name today; house numbers may have changed, so the 1920 census is the next check.',
    },
    {
      icon: 'edit',
      title: 'Corrections detector',
      text: 'No overwritten words on this card. Example from the sample family: Nora’s baptism year was written 1879, then corrected to 1880. Both readings are kept.',
    },
    {
      icon: 'book',
      title: 'Will explainer (sample family)',
      text: 'James Walsh, 1951: the house on Dodier Street to his son Edward; $200 each to Margaret and Rose; his watch to his grandson Tom. Three relationships added to the tree, each linked to the will.',
    },
  ] as const,
  film: 'Letter film queued: read aloud over photos of France and St. Louis',
} as const;

const R = '/roots/rx/';
export const RESTORE: readonly SampleRx[] = [
  {
    id: 'pc',
    name: 'Postcard: stains and yellowing',
    short: 'Postcard',
    before: `${R}pc_before.jpg`,
    after: `${R}pc_after.jpg`,
    ratio: 1100 / 777,
    single: false,
    steps: ['Paper whitened', 'Stains and yellowing removed', 'Ink kept exactly as written'],
    note: 'A 1918 postcard, cleaned with basic image processing.',
  },
  {
    id: 'note',
    name: 'Faded note: ink revealer',
    short: 'Faded note',
    before: `${R}note_before.jpg`,
    after: `${R}note_after.jpg`,
    ratio: 414 / 598,
    single: false,
    steps: ['Browned paper cleaned', 'Faded ink made darker', 'Uneven light evened out'],
    note: 'A handwritten note pasted into a bound book (Wellcome Collection).',
  },
  {
    id: 'book',
    name: 'Book shot on a phone: flatten',
    short: 'Book shot on a phone',
    before: `${R}book_before.jpg`,
    after: `${R}book_after.jpg`,
    ratio: 1,
    single: true,
    steps: ['Page found on the open book', 'Straightened and cropped', 'Shadows and tint removed'],
    note: 'A phone-style photo of an open bound book.',
  },
  {
    id: 'mf',
    name: 'Microfilm: negative to positive',
    short: 'Microfilm',
    before: `${R}mf_before.jpg`,
    after: `${R}mf_after.jpg`,
    ratio: 684 / 478,
    single: false,
    steps: ['Negative turned positive', 'Contrast restored', 'Scratches and dust reduced'],
    note: 'The negative is simulated from a 1900 census page.',
  },
  {
    id: 'sp',
    name: 'Small print: sharpen',
    short: 'Small print',
    before: `${R}sp_before.jpg`,
    after: `${R}sp_after.jpg`,
    ratio: 1100 / 323,
    single: false,
    steps: ['Enlarged three times', 'Edges sharpened', 'Paper cleaned'],
    note: 'Census entries, lines 52 to 58.',
  },
  {
    id: 'tear',
    name: 'Torn edge: flag, never guess',
    short: 'Torn edge',
    before: `${R}tear.jpg`,
    after: `${R}tear.jpg`,
    ratio: 1,
    single: true,
    steps: ['Torn corner found', 'Checked against the text lines', 'Marked “no text missing”'],
    note: 'If words were lost, they would be marked as missing, never invented.',
  },
];

/** The six actions under the Restore picker. The word the person types is matched the same way. */
export const RESTORE_ACTIONS = [
  { id: 'pc', label: 'Clean the stains' },
  { id: 'note', label: 'Make faded ink readable' },
  { id: 'book', label: 'Flatten this page' },
  { id: 'sp', label: 'Sharpen small print' },
  { id: 'word', label: 'Change a word' },
  { id: 'undo', label: 'Undo' },
] as const;
export type RestoreAction = (typeof RESTORE_ACTIONS)[number]['id'];

/** What a typed request means. Words on the original are never changed, so a request to change one is turned down with a plain reason. */
export function readRequest(q: string): RestoreAction | 'mf' | 'tear' | null {
  const s = q.toLowerCase();
  if (/undo|original|go back/.test(s)) return 'undo';
  if (/(add|write|change|replace).*(word|text|name)/.test(s) && !/note/.test(s)) return 'word';
  if (/stain|yellow|clean|spot|coffee|water/.test(s)) return 'pc';
  if (/faded|ink|pencil|pale|readable/.test(s)) return 'note';
  if (/flat|book|curve|bent/.test(s)) return 'book';
  if (/microfilm|negative|film/.test(s)) return 'mf';
  if (/small|sharpen|zoom|tiny|print/.test(s)) return 'sp';
  if (/tear|torn|missing|rip/.test(s)) return 'tear';
  return null;
}

/** The credit line under the Restore chooser. The demonstration's own credit list does not cover these pictures, so the owner still has to check every one before launch. */
export const RESTORE_CREDITS =
  'These pictures come from the demonstration portal (the faded note is credited there to the Wellcome Collection). Their credit lines are still to be checked before launch.';
