/** The feature numbers each board of the catalogue group lists, and the sample words drawn on the canvas. Samples are shown only in a labelled sample workspace. */
export type Rule = 'Auto-accept' | 'Review' | 'Always a person';
export interface Claim {
  claim: string;
  from: string;
  conf: number;
  rule: Rule;
}
export const CLAIM_GROUPS = {
  Documents: [52, 53, 54, 56, 68, 69],
  Photos: [71, 72, 73, 74, 75],
  Films: [60, 61, 62],
  Tapes: [43, 44, 65, 66, 67],
} as const;
export type ClaimGroup = keyof typeof CLAIM_GROUPS;

/** Sample claims, one per feature (the canvas rows). */
export const SAMPLE_CLAIMS: Readonly<Record<number, Claim>> = {
  52: { claim: '1900 census page', from: 'Page, heading', conf: 0.93, rule: 'Auto-accept' },
  53: { claim: '5 facts: Mary Adams, 39, John (son), Adams County, 1900', from: 'Lines 14 to 17', conf: 0.91, rule: 'Review' },
  54: { claim: '4th month 10, 1745 = 21 June 1745', from: 'Line 3', conf: 0.86, rule: 'Review' },
  56: { claim: '3 sentences, each with a source line', from: 'Whole page', conf: 0.9, rule: 'Review' },
  68: { claim: '"messuage" explained from the word list', from: 'Line 6', conf: 0.8, rule: 'Auto-accept' },
  69: { claim: '3 heirs, 1 not in the tree', from: 'Whole page', conf: 0.78, rule: 'Always a person' },
  71: { claim: '1881 to 1895 from 3 clues', from: 'Whole photo', conf: 0.72, rule: 'Review' },
  72: { claim: '"J. Cooper, Boston", 1881 to 1899', from: 'Lower left stamp', conf: 0.64, rule: 'Review' },
  73: { claim: 'Cabinet card', from: 'Edges, size', conf: 0.74, rule: 'Auto-accept' },
  74: { claim: 'Radio cabinet (1940s), wallpaper', from: 'Two regions', conf: 0.66, rule: 'Review' },
  75: { claim: 'Possible military coat, branch unknown', from: 'Centre', conf: 0.35, rule: 'Always a person' },
  60: { claim: '5 scenes, 2 people, 3 objects', from: '0:00 to 4:12', conf: 0.83, rule: 'Review' },
  61: { claim: '4 descriptions written', from: 'Scenes 1 to 4', conf: 0.81, rule: 'Review' },
  62: { claim: 'Cake, cups, red wagon', from: 'Frames 12, 40, 88', conf: 0.77, rule: 'Review' },
  43: { claim: '8,420 words, 46 minutes', from: 'Whole tape', conf: 0.92, rule: 'Auto-accept' },
  44: { claim: '3 voices found, 2 named by you', from: 'Whole tape', conf: 0.85, rule: 'Review' },
  65: { claim: 'Cork, Boston, Uncle Pat', from: '0:12, 0:25', conf: 0.79, rule: 'Review' },
  66: { claim: 'Laughter 3, singing 2, bells 3', from: 'Several', conf: 0.7, rule: 'Review' },
  67: { claim: '"Danny Boy" 78%', from: '0:42', conf: 0.78, rule: 'Always a person' },
};

export interface RuleRow {
  no: number;
  hint: string;
  /** The switch's usual position in a new workspace. */
  on: boolean;
  /** Nobody can move this switch. */
  locked?: boolean;
  /** A number drawn beside the row (a threshold), or a word. */
  chip?: string;
}
export interface RuleGroup {
  id: string;
  title: string;
  note: string;
  rows: readonly RuleRow[];
  footer?: string;
}
/** The four groups of switches of the safety, privacy and sharing board. The words under each name are the board's. */
export const RULE_GROUPS: readonly RuleGroup[] = [
  {
    id: 'faces',
    title: 'People and faces',
    note: 'Consent first',
    footer: 'A person who says no is skipped everywhere, and the choice is logged with the date.',
    rows: [
      { no: 77, hint: 'Living people must agree. Matching stays off until each person says yes.', on: true },
      { no: 91, hint: 'Off. Needs a legal review before anyone can turn it on.', on: false, locked: true },
      { no: 120, hint: 'Cut-out is a copy of the face box.', on: true },
      { no: 51, hint: 'Spoken photo edits are logged with who said them.', on: true },
    ],
  },
  {
    id: 'links',
    title: 'Links, hints and the tree',
    note: 'Suggestions only',
    rows: [
      { no: 79, hint: 'Suggestions only. Nothing is saved until a person says so.', on: true },
      { no: 80, hint: 'Every link must show a record, caption or note.', on: true, locked: true },
      { no: 81, hint: 'Read-only tree data. Living people are private.', on: true },
      { no: 93, hint: 'Suggest when the match score is at least 0.80.', on: true, chip: '0.80' },
      { no: 94, hint: 'Suggest when the match score is at least 0.80.', on: true, chip: '0.80' },
    ],
  },
  {
    id: 'stories',
    title: 'Stories made with AI',
    note: 'All off until allowed',
    rows: [
      { no: 111, hint: 'Living people blocked. AI label burnt in.', on: false },
      { no: 112, hint: 'Only real recordings. Never a made-up voice.', on: false },
      { no: 113, hint: 'Narrator voice is marked as AI.', on: false },
      { no: 115, hint: 'Art styles only, never photo-like.', on: false },
      { no: 126, hint: 'Only photos of people you may animate.', on: false },
      { no: 130, hint: 'Your own photo only.', on: true },
      { no: 131, hint: 'Real photos only, in date order.', on: true },
      { no: 132, hint: 'Marked "for fun, not DNA".', on: true },
    ],
  },
  {
    id: 'originals',
    title: 'Originals, sharing and export',
    note: 'Two are locked on',
    rows: [
      { no: 147, hint: 'The repair engine cannot write over an original.', on: true, locked: true },
      { no: 148, hint: 'Voice copies can never be downloaded.', on: true, locked: true },
      { no: 149, hint: 'Flag photos scoring above 0.60 as possibly edited or AI-made.', on: true, chip: '0.60' },
      { no: 138, hint: 'Source notes in plain, footnote and GEDCOM forms.', on: true },
      { no: 140, hint: 'Blur living people on every public copy.', on: true },
      { no: 141, hint: 'AI narrator, marked as AI.', on: true },
      { no: 145, hint: 'PDF/A, TIFF, WAV and MP4 with checksums.', on: true },
      { no: 151, hint: 'Who can export: admins and the owner.', on: true, chip: 'Admins' },
    ],
  },
];
