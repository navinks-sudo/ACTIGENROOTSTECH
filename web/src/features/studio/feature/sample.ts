// The shapes of the sample content on the "-studio" and "role view" pages. The words and pictures come from the design boards;
// every number on these pages is a made-up example, and the page says so.
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'plain';

/** A picture from the sample set, with how the design shows it (a crop point, a colour filter, a patch of "damage" drawn over it). */
export interface Pic {
  src: string;
  pos: string;
  filter: string;
  overlay: string;
}
export type Block =
  | { t: 'compare'; before: Pic; after: Pic; beforeLabel: string; afterLabel: string }
  | { t: 'image'; pic: Pic }
  | { t: 'seg'; options: string[]; on: number; off: boolean }
  | { t: 'chips'; options: string[]; on: number[]; off: boolean }
  | { t: 'toggle'; label: string; on: boolean; off: boolean }
  | { t: 'slider'; label: string; mode: string; value: string; pct: number; off: boolean }
  | { t: 'select'; label: string; value: string; off: boolean }
  | { t: 'kv'; label: string; value: string; tag: string; tone: Tone }
  | { t: 'text'; text: string; small: boolean; strong: boolean; tone?: Tone; badge?: boolean; head?: boolean }
  | { t: 'group'; row: boolean; wrap: boolean; kids: Block[] }
  | { t: 'note'; text: string; tone: Tone }
  | { t: 'button'; label: string; primary: boolean; off: boolean };

export interface Section {
  title: string;
  blocks: Block[];
}
export interface ScoreTable {
  head: string[];
  rows: { cells: string[]; tag: string; tone: Tone }[];
  note: string;
}
export interface StepLine {
  label: string;
  detail: string;
  secs: string;
  state: 'done' | 'warn';
}
export interface FeatureSample {
  no: number;
  title: string;
  sub: string;
  module: string;
  buildNote: string;
  /** The Item card's blocks, and any other cards the design shows besides Settings, Scores and Steps. */
  item: Block[];
  more: Section[];
  settings: Block[];
  scores: ScoreTable | null;
  steps: StepLine[];
  /** Only on the role views: who is being shown, and the sentence the design puts under "Viewing as". */
  /** The role card on a role view: the role, what it may do here, and the sentence the design puts under it. */
  roleView: { role: string; level: string; label: string; banner: string; tone: Tone } | null;
  viewing: { labels: string[]; on: number; note: string } | null;
}
