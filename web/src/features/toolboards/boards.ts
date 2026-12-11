import type { FileOut } from '../../../../shared/contract/library.ts';

/** The small real parts a screen can add under its tools. */
export type Extra = 'faces' | 'treehints' | 'places' | 'research';

export interface ToolBoardSpec {
  title: string;
  sub: string;
  /** The tool numbers this screen is about. A tool the person's role may not open is left out. */
  tools: readonly number[];
  /** Shows the person's own files of these kinds under the tools, so the screen has real content. */
  kinds?: readonly FileOut['kind'][];
  filesTitle?: string;
  extra?: Extra;
}

/** The Individual screens that are made of tools: one entry per canvas board. Each shows its tools with their honest state, and the person's real files where files are the subject. */
export const TOOL_BOARDS: Record<string, ToolBoardSpec> = {
  'S4-38': {
    title: 'Sort a shoebox',
    sub: 'Drop a mixed pile of scans. Sorting them by what they are needs a reading engine; adding them works now.',
    tools: [10],
    kinds: ['paper', 'photo', 'text'],
    filesTitle: 'Papers and photos in your space',
  },
  'S4-39': {
    title: 'Album pages and photo backs',
    sub: 'Cut an album page into single photos, and keep the writing on the back with its photo.',
    tools: [12, 13],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-54': {
    title: 'Faces in your photos and films',
    sub: 'Find the same person across photos and films. Always your choice, always with permission.',
    tools: [77, 91],
    extra: 'faces',
  },
  'S4-55': {
    title: 'Your family tree',
    sub: 'Everyone in one tree, with the record behind every link and hints for what to check next.',
    tools: [81, 80, 79],
    extra: 'treehints',
  },
  'S4-28': {
    title: 'Places',
    sub: 'Every place from your records. The map itself is not drawn yet.',
    tools: [58, 63, 70, 100],
    extra: 'places',
  },
  'S4-29': {
    title: 'Research board',
    sub: 'What to do next. Your own notes work now; finding conflicts and gaps needs a reading engine.',
    tools: [86, 88, 105, 104],
    extra: 'research',
  },
  'S4-30': {
    title: 'Make a story',
    sub: 'Pick a story. We draft it from your own files and show where every line came from, once the writing engine is connected.',
    tools: [107, 108, 117, 110, 116, 118, 119, 109],
  },
  'S4-31': {
    title: 'Memory fun',
    sub: 'Make an old photo move, talk, sing or dance, for family eyes only. Nothing is made until a picture engine is connected.',
    tools: [121, 122, 123, 124, 125, 126, 150],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-17': {
    title: 'Read a headstone',
    sub: 'Photograph a grave, or use a photo you already have. Reading the worn letters needs a reading engine; adding the photo works now.',
    tools: [3],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-18': {
    title: 'Headstone read',
    sub: 'What a headstone says, with the letters it was unsure of marked. Nothing has been read yet.',
    tools: [3],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-19': {
    title: 'Check the worn letters',
    sub: 'Letters the reading was unsure of are shown here for you to confirm. Nothing has been read yet, so there is nothing to check.',
    tools: [3],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-27': {
    title: 'Family interview',
    sub: 'Record a relative with a phone or laptop. The questions are suggestions. Writing out the words needs a reading engine.',
    tools: [6, 7, 8],
    kinds: ['tape'],
    filesTitle: 'Recordings in your space',
  },
  'S4-32': {
    title: 'Family space',
    sub: 'A private place for the people you choose. Who can look is set on its own page.',
    tools: [133, 134, 139, 143, 142],
  },
  'S4-34': {
    title: 'Build the tree',
    sub: 'From records and from your voice. You approve each person. Nothing joins your tree until you say so.',
    tools: [83, 82, 87, 137],
  },
  'S4-37': {
    title: 'Scan a whole book',
    sub: 'Turn the pages and we take, flatten and number every page. Adding pages works now; flattening and numbering need an engine.',
    tools: [9, 11],
  },
  'S4-40': {
    title: 'Reels, tapes and films',
    sub: 'Bring in a microfilm reel, or a tape or film that has already been turned into a file.',
    tools: [4, 5],
    kinds: ['tape', 'film'],
    filesTitle: 'Recordings and films in your space',
  },
  'S4-41': {
    title: 'Clean up a page',
    sub: 'Stains, shadows and tiny writing. The original is never touched.',
    tools: [27, 29, 31],
    kinds: ['paper'],
    filesTitle: 'Papers in your space',
  },
  'S4-42': {
    title: 'Repair a photo',
    sub: 'Scratches, spots, colour and size. Faces are protected and the original is always kept.',
    tools: [33, 34, 35, 36],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-43': {
    title: 'Repair a tape',
    sub: 'Fix a tape that runs fast or slow, and remove clicks and gaps. The original is kept.',
    tools: [21, 22],
    kinds: ['tape'],
    filesTitle: 'Recordings in your space',
  },
  'S4-44': {
    title: 'Repair a film',
    sub: 'See where a film is damaged, fix it, and make the picture sharper. The original is kept.',
    tools: [24, 25],
    kinds: ['film'],
    filesTitle: 'Films in your space',
  },
  'S4-45': {
    title: 'Read in any language',
    sub: 'Pick the language and the old writing style, then read the translation next to the original.',
    tools: [38, 39, 55],
    kinds: ['paper', 'text'],
    filesTitle: 'Papers in your space',
  },
  'S4-46': {
    title: 'Check the reading',
    sub: 'Ways to see where a reading may be wrong before you trust a page.',
    tools: [57, 59, 48, 49],
    kinds: ['paper'],
    filesTitle: 'Papers in your space',
  },
  'S4-47': {
    title: 'Registers, page layout, newspapers',
    sub: 'Turn rows into a spreadsheet, keep the page look in Word, and cut a newspaper into articles.',
    tools: [40, 41, 42],
    kinds: ['paper'],
    filesTitle: 'Papers in your space',
  },
  'S4-48': {
    title: 'Edit by voice',
    sub: 'Talk instead of typing: correct and add facts to papers, and name and search photos.',
    tools: [50, 51],
  },
  'S4-49': {
    title: 'Read a tape',
    sub: 'Words, speakers, names, places and sounds from one recording, each linked back to the moment it happens.',
    tools: [43, 66, 44, 65, 67],
    kinds: ['tape'],
    filesTitle: 'Recordings in your space',
  },
  'S4-50': {
    title: 'What this record says',
    sub: 'The type, a short summary, the facts and the dates, each tied to the place on the page.',
    tools: [54, 52, 56, 53],
    kinds: ['paper'],
    filesTitle: 'Papers in your space',
  },
  'S4-51': {
    title: 'Explain an old document',
    sub: 'Hard words in plain English, and a will or deed explained with who each person is in your tree.',
    tools: [68, 69],
    kinds: ['paper'],
    filesTitle: 'Papers in your space',
  },
  'S4-52': {
    title: 'Clues in a photo',
    sub: 'Dating a photo from several clues. Every clue says why, and the date is a range.',
    tools: [71, 72, 73, 74, 75],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-53': {
    title: 'Understand a film',
    sub: 'One timeline for scenes, people, writing and objects, with a plain description of each scene.',
    tools: [60, 61, 62],
    kinds: ['film'],
    filesTitle: 'Films in your space',
  },
  'S4-56': {
    title: 'Link a photo to its record and its tape',
    sub: 'Connect a photo to the record of the same event and to the moment a tape talks about it.',
    tools: [93, 94],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-57': {
    title: 'Make a photo move',
    sub: 'Ways to bring an old photo to life. Always labelled as made up, never presented as real.',
    tools: [111, 112, 113, 126],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-58': {
    title: 'Scenes and profile pictures',
    sub: 'Show an ancestor in a new scene, clearly marked as art, and make a clean cut-out for their page.',
    tools: [115, 120],
    kinds: ['photo'],
    filesTitle: 'Photos in your space',
  },
  'S4-59': {
    title: 'Compare faces across the family',
    sub: 'Ways to see a family resemblance, using real photos and your own. Only with permission.',
    tools: [130, 132, 131],
    extra: 'faces',
  },
  'S4-60': {
    title: 'Keep your family safe',
    sub: 'Your originals, real voices and photo honesty, in plain terms.',
    tools: [147, 148, 149],
  },
  'S4-61': {
    title: 'Share and take it with you',
    sub: 'Source notes, privacy blur, spoken descriptions, archive copies and one export of everything.',
    tools: [138, 140, 141, 145, 151],
  },
};
