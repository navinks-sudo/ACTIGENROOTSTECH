import type { FileOut } from '../../../../shared/contract/library.ts';
import { longDate } from '../../../../shared/recordText.ts';
import type { IconName } from '../../ui/Icon.tsx';
import { sizeText } from '../files/areas.ts';

/** The four screens the demonstration portal has for one item: a page of paper, a photo, a tape and a film. */
export type Variant = 'paper' | 'photo' | 'tape' | 'film';
export const variantOf = (f: FileOut): Variant => (f.kind === 'text' ? 'paper' : f.kind);

export const KIND_CHIP: Record<Variant, string> = { paper: 'Papers', photo: 'Photos', tape: 'Tapes', film: 'Video' };
/** The list a record's breadcrumb goes back to. */
export const BACK: Record<Variant, string> = { paper: '/app/library', photo: '/app/photos', tape: '/app/audio', film: '/app/videos' };
/** What the saved text is called on each screen. */
export const KIND_WORDS: Record<Variant, string> = { paper: 'words', photo: 'notes', tape: 'transcript', film: 'notes' };
/** One saved page of text, as the server sends it. */
export interface PageRow {
  page: number;
  text: string;
  state: 'draft' | 'checked';
  by: string;
  at: string;
}

export type TabId =
  | 'words'
  | 'scenes'
  | 'census'
  | 'links'
  | 'keep'
  | 'facts'
  | 'how'
  | 'restore'
  | 'explain'
  | 'who'
  | 'clues'
  | 'sound'
  | 'insights'
  | 'understand'
  | 'living';
export interface TabDef {
  id: TabId;
  label: string;
  icon: IconName;
}
export const TABS: Record<Variant, readonly TabDef[]> = {
  paper: [
    { id: 'words', label: 'Words', icon: 'list' },
    { id: 'facts', label: 'Facts', icon: 'sparkle' },
    { id: 'how', label: 'How it was read', icon: 'shield' },
    { id: 'restore', label: 'Restore', icon: 'wand' },
    { id: 'explain', label: 'Explain', icon: 'book' },
  ],
  photo: [
    { id: 'words', label: 'Notes', icon: 'list' },
    { id: 'who', label: 'Who’s here', icon: 'face' },
    { id: 'clues', label: 'Date and clues', icon: 'search' },
    { id: 'restore', label: 'Repair', icon: 'wand' },
    { id: 'insights', label: 'People insights', icon: 'users' },
    { id: 'links', label: 'Linked records', icon: 'link' },
  ],
  tape: [
    { id: 'words', label: 'Transcript', icon: 'list' },
    { id: 'sound', label: 'Sound lab', icon: 'sound' },
    { id: 'insights', label: 'Insights', icon: 'bars' },
    { id: 'keep', label: 'Share and keep', icon: 'share' },
  ],
  film: [
    { id: 'words', label: 'Notes', icon: 'list' },
    { id: 'scenes', label: 'Key scenes', icon: 'cal' },
    { id: 'restore', label: 'Restore', icon: 'wand' },
    { id: 'understand', label: 'Understand', icon: 'eye' },
    { id: 'living', label: 'Living portraits', icon: 'face' },
  ],
};

/** What a tab that needs a reading engine shows. For a prepared example, `sampleNo` is the feature whose example is drawn. For a person's own file, the Not connected panel says what would appear and the real way to get something now. */
export interface Found {
  sampleNo: number;
  /** The number of the tool page to point to, and its name. */
  tool: number;
  toolName: string;
  what: string;
  instead: string;
}
const TYPE_IT = 'Type the words yourself in the first tab. They are saved with the original, and a second person can check them.';
/** The census table tab: only for a page of paper whose name says it is a census. */
export const CENSUS_TAB: TabDef = { id: 'census', label: 'Census table', icon: 'list' };
export const isCensus = (f: FileOut): boolean => variantOf(f) === 'paper' && /census/i.test(f.name);

export const FOUND: Record<Variant, Partial<Record<TabId, Found>>> = {
  paper: {
    facts: {
      sampleNo: 53,
      tool: 53,
      toolName: 'Facts finder',
      what: 'Who a page is from and to, when it was written, the address and any postmark, each one shown with the words it came from.',
      instead: 'Write what you know in the file’s note, or type it into Words.',
    },
    how: {
      sampleNo: 59,
      tool: 59,
      toolName: 'Checked twice',
      what: 'Whether two readers read the page and how often they agree, and which words they disagreed on.',
      instead: 'The counts of pages typed, pages checked and words marked as unsure are real and shown here.',
    },
    restore: {
      sampleNo: 14,
      tool: 14,
      toolName: 'Page cleaner',
      what: 'A cleaned copy of the page next to the original, with a log that shows the words did not change.',
      instead: 'The AI lab below works on your own picture, in your browser, and never changes the original.',
    },
    explain: {
      sampleNo: 68,
      tool: 68,
      toolName: 'Old words explained',
      what: 'Old words and phrases on the page explained in plain language, with the place, will and corrections notes.',
      instead: TYPE_IT,
    },
  },
  photo: {
    who: {
      sampleNo: 77,
      tool: 77,
      toolName: 'Face finder',
      what: 'The faces found in the photo, boxed, so you can say who each one is. Names are only ever added by you.',
      instead:
        'Draw a box around a face under Names on this photo and say who it is, or write it in Notes. Nothing is matched to a face without the person’s permission.',
    },
    clues: {
      sampleNo: 71,
      tool: 71,
      toolName: 'Photo dating with reasons',
      what: 'A date range for the photo, with the clues behind it: clothes, objects, the studio style.',
      instead: 'Write the date you know in Notes, or in the file’s note.',
    },
    restore: {
      sampleNo: 16,
      tool: 16,
      toolName: 'Photo repair',
      what: 'Spots and scratches found and repaired, with the face left alone.',
      instead: 'The AI lab below works on your own picture, in your browser, and never changes the original.',
    },
    insights: {
      sampleNo: 92,
      tool: 92,
      toolName: 'Who’s missing',
      what: 'Who in your tree is not in the photo, family resemblance hints, and who might be the people nobody has named.',
      instead: 'Write who you know is in the photo in Notes. Nothing is guessed about a face without the person’s permission.',
    },
    links: {
      sampleNo: 93,
      tool: 93,
      toolName: 'Photo to record link',
      what: 'The letters, census pages and other records that match this photo, each with the reason for the match.',
      instead: 'Add the names, places and dates you know to the file’s note. Search finds them in your own records.',
    },
  },
  tape: {
    sound: {
      sampleNo: 18,
      tool: 18,
      toolName: 'Sound clean-up',
      what: 'The hiss taken down, and voices lifted from music, with the original kept.',
      instead: 'The original recording plays above, exactly as it was added.',
    },
    insights: {
      sampleNo: 65,
      tool: 65,
      toolName: 'Names & places heard',
      what: 'Names and places heard on the tape, linked to your tree, and what was said compared with the records.',
      instead: TYPE_IT,
    },
    keep: {
      sampleNo: 139,
      tool: 139,
      toolName: 'Audio postcard',
      what: 'A short audio postcard or family podcast cut from the tape, and the voice kept safe with the family’s permission.',
      instead: 'The original recording is kept unchanged. Export the typed transcript, or share it from the Sharing page.',
    },
  },
  film: {
    restore: {
      sampleNo: 19,
      tool: 19,
      toolName: 'Film clean-up',
      what: 'A restored copy with flicker and shake reduced, next to the original.',
      instead: 'The original film plays above, exactly as it was added.',
    },
    understand: {
      sampleNo: 60,
      tool: 60,
      toolName: 'Film timeline',
      what: 'A timeline of the scenes, who is on screen and when, with a question box that answers only from what can be seen.',
      instead: 'Write the scenes you know in Notes, with the time of each.',
    },
    living: {
      sampleNo: 111,
      tool: 111,
      toolName: 'Living portrait',
      what: 'A gentle moving portrait made from a still photo, always labelled as AI and for family only.',
      instead: 'Living portraits are never made for a person who might be alive, and need family permission.',
    },
  },
};

/** A prepared example is shown only in the sample space. The postcard has its own, copied from the demonstration portal; any other sample file gets the matching example from the feature list. */
export type Example = 'postcard' | 'generic';
export const exampleFor = (f: FileOut): Example | null =>
  !f.sample ? null : variantOf(f) === 'paper' && /^postcard/i.test(f.name) ? 'postcard' : 'generic';

export const mightBeAlive = (f: FileOut): boolean => f.living === 'yes' || f.living === 'unsure';

/** The plain facts the app really has about the file. No reading is needed for any of them. */
export function aboutRows(f: FileOut): readonly (readonly [string, string])[] {
  const rows: [string, string][] = [
    ['Name', f.name],
    ['Kind', KIND_CHIP[variantOf(f)]],
    ['Added', longDate(f.created)],
    ['Size', sizeText(f.size)],
  ];
  if (f.pages > 0) rows.push(['Pages', String(f.pages)]);
  if (f.note.trim()) rows.push(['Note', f.note.trim()]);
  rows.push(['Original', 'Kept unchanged'], ['Virus check', f.scan === 'clean' ? 'Clean' : 'Not checked']);
  return rows;
}

/** What the browser can show of the file itself: a picture, a player, or nothing it can draw (a PDF or a text file opens in its own tab). */
export type Media = 'image' | 'audio' | 'video' | 'none';
export const mediaOf = (f: FileOut): Media =>
  f.mime.startsWith('image/') ? 'image' : f.mime.startsWith('audio/') ? 'audio' : f.mime.startsWith('video/') ? 'video' : 'none';
