// The kinds of prepared result. One feature's sample is a short list of blocks; each block has one kind and is drawn by one scoped component.
// Everything here is made-up example content from the Walsh sample family or the portal's own examples. It is never a reading of anyone's file.

/** The public-domain pictures that already sit in the sample asset folder (web/public/samples). */
export type PicId =
  | 'wedding'
  | 'elder'
  | 'lady'
  | 'mother'
  | 'sisters'
  | 'home1946'
  | 'picnic1946'
  | 'ellis'
  | 'donegal'
  | 'galway'
  | 'census'
  | 'postcard'
  | 'store'
  | 'wac'
  | 'microfilm'
  | 'archive'
  | 'soldier'
  | 'gweedore'
  | 'lady_dust'
  | 'lady_fixed'
  | 'census_ink'
  | 'census_reveal'
  | 'postcard_reveal'
  | 'film_k0'
  | 'film_k1'
  | 'film_k2'
  | 'film_k3'
  | 'film_k4'
  | 'film_k5';

/** How sure the sample says it is. The words on screen are High, Medium and Low, never a percentage. */
export type Sure = 'high' | 'medium' | 'low';

/** A screen-only change that stands in for what a real run would do to a copy. Drawn with a filter; no picture is made. */
export type Tone = 'clean' | 'sharp' | 'brighter' | 'colour' | 'flat' | 'ink' | 'mirror';

export interface TextLine {
  text: string;
  /** Words the reading is unsure about; the first is what was read, the rest are other possibilities. */
  unsure?: readonly string[];
}
export interface Fact {
  label: string;
  value: string;
  sure: Sure;
  /** Where in the record it came from, for example "line 3". */
  source?: string;
}
export interface TextBlock {
  kind: 'text';
  heading?: string;
  picture?: PicId;
  /** One short paragraph, for a summary or a result in words. */
  summary?: string;
  lines?: readonly TextLine[];
  facts?: readonly Fact[];
  /** Old words or place names with what they mean now. */
  notes?: readonly { term: string; meaning: string }[];
}
export interface TableBlock {
  kind: 'table';
  heading?: string;
  picture?: PicId;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  /** [row, column] of cells the sample marks as unsure. */
  unsure?: readonly (readonly [number, number])[];
  caption?: string;
}
export interface BeforeAfterBlock {
  kind: 'beforeAfter';
  heading?: string;
  before: PicId;
  /** Either a real prepared "after" picture, or a tone drawn on the same picture. */
  after: PicId | { tone: Exclude<Tone, 'mirror'> };
  beforeLabel?: string;
  afterLabel?: string;
  /** What changed, in plain words. */
  changes?: readonly string[];
  /** What was deliberately left alone. */
  kept?: readonly string[];
  note?: string;
}
export interface TimelineItem {
  year: number;
  label: string;
  detail: string;
  source?: string;
  sure?: Sure;
}
export interface TimelineBlock {
  kind: 'timeline';
  heading?: string;
  items: readonly TimelineItem[];
  /** Spans with no record, drawn as gaps. */
  gaps?: readonly { from: number; to: number; hint: string }[];
}
export interface Suggestion {
  title: string;
  /** Why it is suggested. Every suggestion has one. */
  reason: string;
  sure?: Sure;
  source?: string;
  picture?: PicId;
}
export interface SuggestionsBlock {
  kind: 'suggestions';
  heading?: string;
  picture?: PicId;
  items: readonly Suggestion[];
}
export interface TranscriptLine {
  /** Seconds from the start. */
  at: number;
  /** How long the speaker talks, in seconds. Used for the speaker lanes. */
  len?: number;
  speaker: number;
  text: string;
  unsure?: boolean;
}
export interface TranscriptBlock {
  kind: 'transcript';
  heading?: string;
  speakers: readonly string[];
  lines: readonly TranscriptLine[];
  chapters?: readonly { at: number; title: string }[];
  tags?: readonly { at: number; label: string; type: 'person' | 'place' | 'song' | 'sound' }[];
  /** A word that was searched for; the lines that hold it are marked. */
  find?: string;
  /** Show who speaks when, one lane for each voice. */
  lanes?: boolean;
}
export interface MapPoint {
  label: string;
  /** Position on the sketch, 0 to 100 from the left and from the top. */
  x: number;
  y: number;
  year: string;
  detail: string;
  sure?: Sure;
}
export interface MapBlock {
  kind: 'map';
  heading?: string;
  points: readonly MapPoint[];
  /** Pairs of point labels joined by a line, in order of the journey. */
  route?: readonly string[];
}
export type MarkState = 'named' | 'unnamed' | 'permission' | 'blurred' | 'clue' | 'crop';
export interface PictureMark {
  x: number;
  y: number;
  /** Width and height of a box, in percent. Left out: a pin. */
  w?: number;
  h?: number;
  label: string;
  state: MarkState;
  detail?: string;
}
export interface FacesBlock {
  kind: 'faces';
  heading?: string;
  picture: PicId;
  marks: readonly PictureMark[];
  /** For dating: the span the clues point to, inside a wider scale. */
  range?: { min: number; max: number; from: number; to: number };
  /** Other pictures the same person or group may appear in. */
  also?: readonly PicId[];
  note?: string;
}
export interface ConflictRow {
  source: string;
  says: string;
  /** The value it gives for the thing in question, to compare. */
  value: string;
  weight?: 'stronger' | 'weaker';
}
export interface ConflictBlock {
  kind: 'conflict';
  question: string;
  rows: readonly ConflictRow[];
  assessment: { lean: string; how: string; why: string };
  /** What the person can decide. Shown as the words only; nothing is decided here. */
  choices?: readonly string[];
}
export interface ReportSection {
  heading: string;
  body: string;
  /** Numbers or names of the sources it relies on. */
  cites?: readonly string[];
}
export interface ReportBlock {
  kind: 'report';
  heading?: string;
  picture?: PicId;
  sections: readonly ReportSection[];
  sources?: readonly string[];
}
export interface SoundBlock {
  kind: 'sound';
  heading?: string;
  lengthSec: number;
  /** Decides the shape of the sample wave. The wave is a drawing, not a recording. */
  seed: number;
  marks?: readonly { at: number; label: string }[];
  /** Draw a second wave to show what was cleaned. */
  cleaned?: { fault: 'hiss' | 'clicks' | 'speed' | 'music'; before: string; after: string };
}
export interface Track {
  name: string;
  items: readonly { at: number; len: number; label: string }[];
}
export interface ScenesBlock {
  kind: 'scenes';
  heading?: string;
  frames: readonly PicId[];
  lengthSec: number;
  tracks?: readonly Track[];
  subtitles?: readonly { at: number; text: string }[];
  languages?: Readonly<Record<string, readonly string[]>>;
  questions?: readonly { q: string; a: string; at: number }[];
  /** Describe frames that were steadied. */
  steadied?: boolean;
}
export type CheckState = 'done' | 'next' | 'blocked' | 'on' | 'off';
export interface ChecklistBlock {
  kind: 'checklist';
  heading?: string;
  items: readonly { text: string; state: CheckState }[];
}
export interface Side {
  title: string;
  picture?: PicId;
  tone?: Tone;
  lines?: readonly string[];
  caption?: string;
}
export interface SideBySideBlock {
  kind: 'sideBySide';
  heading?: string;
  left: Side;
  right: Side;
  /** Indexes of lines that differ between the two sides. */
  differs?: readonly number[];
  /** A plain label on the right-hand side, for example "AI imagined". */
  label?: string;
}

export interface TreePerson {
  id: string;
  label: string;
  /** Position in the box, 0 to 100 across and down. */
  x: number;
  y: number;
}
export interface TreeBlock {
  kind: 'tree';
  heading?: string;
  /** A sentence for screen readers that says what the tree shows. */
  label: string;
  people: readonly TreePerson[];
  links: readonly { from: string; to: string }[];
  note?: string;
}

export type Block =
  | TextBlock
  | TableBlock
  | BeforeAfterBlock
  | TimelineBlock
  | TreeBlock
  | SuggestionsBlock
  | TranscriptBlock
  | MapBlock
  | FacesBlock
  | ConflictBlock
  | ReportBlock
  | SoundBlock
  | ScenesBlock
  | ChecklistBlock
  | SideBySideBlock;

export type BlockKind = Block['kind'];

/** One feature's prepared result. */
export interface SampleData {
  /** The feature number, 1 to 161, as in seed/features.json. */
  no: number;
  /** The feature name, as in seed/features.json (checked by a test). */
  name: string;
  /** One plain line under the Sample note: what the feature does, or what the example shows. */
  shows: string;
  /** True when a real run would be made by AI. The result then carries "AI draft · you decide". */
  ai: boolean;
  blocks: readonly Block[];
  /** An extra plain line under the result, for example "Nothing was sent." */
  note?: string;
}
