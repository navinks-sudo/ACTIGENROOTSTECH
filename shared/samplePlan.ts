// Sample plan table for the Features page and the Plan page. Sample prices: copied from the Roots demo portal, fictional, nothing is charged.
// DISPLAY ONLY. Nothing here decides who may do what; the role matrix and the server still do that (see docs/PRODUCTION_GAPS.md).

export const CATEGORIES = [
  'Bring it in',
  'Make it clear',
  'Read & listen',
  'Understand',
  'Connect',
  'Discover',
  'Tell the story',
  'Share',
  'Keep it safe',
  'Teams & archives',
] as const;

export type Media = 'papers' | 'photos' | 'tapes' | 'films';
/** The letters the table below uses for what a feature works with: d papers, p photos, a tapes, v films. */
export const MEDIA: readonly { key: Media; code: 'd' | 'p' | 'a' | 'v'; label: string }[] = [
  { key: 'papers', code: 'd', label: 'Papers' },
  { key: 'photos', code: 'p', label: 'Photos' },
  { key: 'tapes', code: 'a', label: 'Tapes' },
  { key: 'films', code: 'v', label: 'Films' },
];

export interface Tier {
  id: 'free' | 'family' | 'researcher' | 'archive';
  name: string;
  /** Sample price per month. null = by agreement. */
  price: number | null;
  for: string;
  highlights: readonly string[];
  limits: readonly (readonly [string, string])[];
}
export const TIERS: readonly Tier[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    for: 'Try it with a few family papers',
    highlights: ['Add anything', 'Page cleaner', 'Handwriting reader', 'Person pages', 'Family space'],
    limits: [
      ['50', 'pages a month'],
      ['1 h', 'of sound'],
      ['2', 'people'],
      ['1 GB', 'storage'],
    ],
  },
  {
    id: 'family',
    name: 'Family',
    price: 12,
    for: 'One family’s whole story',
    highlights: [
      'Everything in Free',
      'Voice to tree',
      'Ask your archive',
      'Photo repair and face finder',
      'Living portraits and Talk with Grandpa',
    ],
    limits: [
      ['2,000', 'pages a month'],
      ['10 h', 'of sound'],
      ['10', 'people'],
      ['50 GB', 'storage'],
    ],
  },
  {
    id: 'researcher',
    name: 'Researcher',
    price: 29,
    for: 'For people who research for others',
    highlights: [
      'Everything in Family',
      'Film clean-up and sharper film',
      'Memory scenes and family podcast',
      'Microfilm reels',
      'Client projects',
    ],
    limits: [
      ['10,000', 'pages a month'],
      ['50 h', 'of sound'],
      ['25', 'people'],
      ['500 GB', 'storage'],
    ],
  },
  {
    id: 'archive',
    name: 'Archive',
    price: null,
    for: 'Societies, libraries and archives',
    highlights: ['Everything in Researcher', 'Bulk processing', 'Volunteers', 'Old scripts', 'Your own brand'],
    limits: [
      ['No limit', 'pages'],
      ['No limit', 'sound'],
      ['Any', 'team size'],
      ['Custom', 'storage'],
    ],
  },
];
/** Every sample space is shown on the Family plan. */
export const SAMPLE_TIER = 1;

type Row = readonly [category: number, media: string, tier: number, price: number, name: string, blurb: string];
// One row per feature, in feature-number order (row 0 is feature 1). The names are checked against seed/features.json by a test.
const ROWS: readonly Row[] = [
  [0, 'dpav', 0, 0, 'Add anything', 'Drop in letters, photos, tapes and films.'],
  [0, 'dp', 0, 0, 'Phone scan coach', 'Your phone helps you take a sharp, glare-free scan.'],
  [0, 'p', 1, 2, 'Headstone reader', 'Photograph a grave. Get names, dates and the place.'],
  [0, 'd', 2, 9, 'Microfilm reels', 'Feed a whole reel. Every frame becomes a page.'],
  [0, 'av', 1, 3, 'Old tapes & films', 'Bring in cassettes, reels, VHS and home movies.'],
  [0, 'av', 1, 3, 'Family interview', 'The app asks questions and records the answers.'],
  [0, 'av', 2, 5, 'Event recording', 'Collect short stories at a reunion or event.'],
  [0, 'a', 2, 4, 'Rare recordings', 'Wax cylinders, 78s, reel-to-reel, Dictabelts and voicemail.'],
  [0, 'd', 1, 3, 'Whole-book capture', 'Film the pages turning; every page captured, flattened and numbered.'],
  [0, 'dp', 0, 0, 'Shoebox sorter', 'Mixed scans sorted into record types in one pass.'],
  [0, 'd', 2, 3, 'Hands-free archive mode', 'Scan and file by voice, with both hands on the book.'],
  [0, 'p', 0, 0, 'Album page splitter', 'One scan of an album page becomes separate photos.'],
  [0, 'p', 1, 1, 'Front and back pairing', 'Writing on the back attached to the right photo.'],
  [1, 'd', 0, 0, 'Page cleaner', 'Removes stains, fading and show-through.'],
  [1, 'd', 2, 6, 'Microfilm rescue', 'Brings faded, scratched film frames back to life.'],
  [1, 'p', 1, 3, 'Photo repair', 'Fixes tears, scratches and fading.'],
  [1, 'p', 1, 2, 'Photo colour', 'Adds colour to old photos, clearly marked as AI.'],
  [1, 'a', 1, 3, 'Sound clean-up', 'Removes hiss and hum from old tapes.'],
  [1, 'v', 2, 5, 'Film clean-up', 'Steadies shaky, flickering home movies.'],
  [1, 'dpv', 0, 0, 'Before & after', 'Slide to compare the original and the repair.'],
  [1, 'a', 1, 2, 'Speed & pitch fix', 'Fixes tapes that ran too fast, too slow or wobbled.'],
  [1, 'a', 1, 2, 'Crackle & dropout repair', 'Fills gaps and removes clicks on worn tapes and records.'],
  [1, 'a', 1, 3, 'Voices from music', 'Turns down the TV or music behind a voice.'],
  [1, 'v', 1, 2, 'Damage map', 'Shows scratches, dust and flicker in a film, then fixes them.'],
  [1, 'v', 2, 4, 'Sharper film', 'Sharper picture and smoother motion for old film.'],
  [1, 'd', 1, 2, 'Faded ink revealer', 'Brings back pale ink and pencil. The words are never changed.'],
  [1, 'd', 1, 2, 'Stain and yellowing removal', 'Cleans stains, foxing and yellowing without touching the ink.'],
  [1, 'd', 1, 2, 'Page flattening', 'Straightens curved pages from phone photos of books.'],
  [1, 'd', 1, 1, 'Shadow and glare removal', 'Removes hand shadows and flash glare from phone shots.'],
  [1, 'd', 1, 2, 'Fold and tear repair', 'Flattens folds; missing text is marked, never guessed.'],
  [1, 'd', 1, 1, 'Small-print sharpening', 'Makes tiny directory and census writing legible.'],
  [1, 'dp', 1, 2, 'Edit by prompt', 'Type what to fix; a labelled copy is made and the original kept.'],
  [1, 'p', 1, 2, 'Spot and foxing removal', 'Spots removed from photos; faces are protected.'],
  [1, 'p', 2, 2, 'Colour from records', 'Colours taken from what records describe, not guessed.'],
  [1, 'p', 1, 1, 'Tintype and plate correction', 'Mirror-reversed tintypes flipped; plate negatives made positive.'],
  [1, 'p', 1, 1, 'Photo upscale', 'Small snapshots enlarged for printing.'],
  [2, 'd', 0, 0, 'Handwriting reader', 'Reads joined-up, copperplate and printed pages.'],
  [2, 'd', 0, 0, 'Over 100 languages', 'Reads records in more than 100 languages.'],
  [2, 'd', 3, 9, 'Old scripts', 'Old German script, Gaelic type, shorthand and more.'],
  [2, 'd', 1, 3, 'Registers to tables', 'Every row of a census or register becomes a spreadsheet row.'],
  [2, 'd', 1, 2, 'Keep the page look', 'A Word file that keeps the columns and layout.'],
  [2, 'd', 2, 5, 'Newspaper clipper', 'Cuts a page into articles and finds family notices.'],
  [2, 'av', 1, 3, 'Speech to words', 'Writes down every word spoken on a tape.'],
  [2, 'av', 1, 2, 'Who is speaking', 'Labels each voice by name.'],
  [2, 'v', 2, 3, 'Signs in films', 'Reads signs and titles that appear on screen.'],
  [2, 'av', 1, 2, 'Chapters', 'Splits long tapes and films into topics.'],
  [2, 'av', 1, 1, 'Subtitles', 'Captions for any film or tape, in many languages.'],
  [2, 'd', 1, 2, 'Corrections detector', 'Finds overwritten entries and keeps both readings.'],
  [2, 'd', 2, 2, 'Ink vs printed form', 'Separates handwriting from the printed form.'],
  [2, 'd', 1, 3, 'Edit papers by voice', 'Repair, correct and add facts by speaking.'],
  [2, 'p', 1, 3, 'Edit photos by voice', 'Repair, name and search photos by speaking.'],
  [3, 'd', 0, 0, 'Record type', 'Knows a census page from a deed or a letter.'],
  [3, 'dpav', 0, 0, 'Facts finder', 'Pulls out names, dates, places and relatives.'],
  [3, 'd', 1, 2, 'Old dates', 'Turns Old Style, Quaker and church dates into today’s.'],
  [3, 'dav', 1, 3, 'Translation', 'Side by side with the original.'],
  [3, 'dav', 1, 2, 'Short summary', 'A few lines on what a record says.'],
  [3, 'da', 0, 0, 'Unsure words', 'Highlights words the AI wasn’t sure about.'],
  [3, 'dpav', 1, 2, 'Old place names', 'Kingstown becomes Dún Laoghaire, Bytown becomes Ottawa.'],
  [3, 'd', 1, 3, 'Checked twice', 'Two AIs read every page and compare answers.'],
  [3, 'v', 1, 2, 'Film timeline', 'Scenes, people, writing and objects on one timeline.'],
  [3, 'v', 1, 2, 'Scene descriptions', 'Each scene described in plain words.'],
  [3, 'v', 1, 2, 'Things in films', 'Finds objects and events, like weddings, cars and Christmas trees.'],
  [3, 'v', 1, 2, 'Place clues', 'Signs and landmarks that hint where a film was made.'],
  [3, 'v', 1, 2, 'Film dating', 'Reads codes on the film edge and other clues to date a reel.'],
  [3, 'av', 1, 2, 'Names & places heard', 'Spoken names and places link to people and the map.'],
  [3, 'av', 1, 1, 'Sound moments', 'Finds laughter, singing, bells and clocks.'],
  [3, 'av', 1, 2, 'Song finder', 'Names songs and hymns that are sung or hummed.'],
  [3, 'd', 0, 0, 'Old words explained', 'Archaic words, abbreviations and phrases explained.'],
  [3, 'd', 1, 2, 'Will and deed explainer', 'Who inherits what, with the relationships added.'],
  [3, 'dpav', 1, 2, 'Place time machine', 'A place’s name and boundary at the time of the record.'],
  [3, 'p', 1, 2, 'Photo dating with reasons', 'A date range from format, studio, clothing and objects.'],
  [3, 'p', 1, 2, 'Studio and photographer finder', 'The studio stamp gives the town and years it was active.'],
  [3, 'p', 0, 0, 'Photo format identifier', 'Daguerreotype, tintype, carte de visite, cabinet card or snapshot.'],
  [3, 'pv', 1, 1, 'Objects as clues', 'Cars, radios and shop signs help date a photo.'],
  [3, 'pv', 1, 1, 'Uniforms and insignia', 'Military branch, rank and era recognised.'],
  [4, 'dpav', 0, 0, 'Person pages', 'One page per person, built from every record.'],
  [4, 'pv', 1, 4, 'Face finder', 'Finds the same person across photos and films.'],
  [4, 'dpav', 1, 2, 'Name spellings', 'Walsh, Welsh and Walshe are found as one person.'],
  [4, 'dpav', 1, 3, 'Smart hints', '“This record may mention your great-grandmother.”'],
  [4, 'dpav', 1, 2, 'Family links', 'Who is linked to whom, and which record shows it.'],
  [4, 'dpav', 0, 0, 'Family tree', 'Everyone in one tree, built from your records.'],
  [4, 'a', 1, 3, 'Voice to tree', 'Talk about your family. The tree fills itself in as you speak.'],
  [4, 'dpav', 1, 3, 'Tree from records', 'People found in records are suggested as new branches.'],
  [4, 'a', 2, 3, 'Voice finder', 'Recognises the same voice across tapes, with permission.'],
  [4, 'dpav', 2, 2, 'Duplicate finder', 'Spots the same record or person added twice.'],
  [4, 'a', 1, 4, 'Memory vs records', 'Checks what was said on tape against your records.'],
  [4, 'd', 1, 2, 'Census to tree', 'A page of people created in one click, each linked to the page.'],
  [4, 'dpav', 2, 3, 'Conflict board', 'Every disagreement between records, side by side.'],
  [4, 'dpav', 2, 4, 'Proof report', 'A written proof argument with every source cited.'],
  [4, 'dpav', 2, 4, 'DNA bridge', 'Links DNA match lists to the documents that explain them.'],
  [4, 'p', 2, 2, 'Family resemblance hint', 'Suggests which branch an unknown face may belong to. Hint only.'],
  [4, 'p', 1, 1, 'Who’s missing', 'Spots family members who aren’t in a group photo.'],
  [4, 'p', 1, 2, 'Photo to record link', 'Photos linked to the records of the same event.'],
  [4, 'pa', 1, 2, 'Photo to tape link', 'A photo plays the moment a tape talks about it.'],
  [4, 'pv', 1, 2, 'Same-day grouping', 'Photos from the same day or event grouped together.'],
  [5, 'dpav', 1, 4, 'Ask your archive', 'Ask in your own words. Every answer shows its source.'],
  [5, 'dpav', 0, 0, 'Search by meaning', 'Finds what you mean, not just the words you type.'],
  [5, 'pv', 1, 3, 'Search by face', 'Every photo and film moment with one person.'],
  [5, 'dpav', 1, 2, 'Life timeline', 'Every event of a life, in order, with sources.'],
  [5, 'dpav', 1, 2, 'Records on a map', 'Places from records on a map, with a time slider.'],
  [5, 'av', 1, 2, 'Jump to the moment', 'A search result plays from that exact second.'],
  [5, 'v', 1, 3, 'Ask this film', 'Ask a question and jump to the moment in the film.'],
  [5, 'a', 1, 1, 'Next questions', 'Suggests what to ask living relatives next.'],
  [5, 'dpav', 1, 2, 'Timeline gap finder', 'Spots missing years and suggests where to look.'],
  [5, 'dpav', 2, 4, 'Brick-wall breaker', 'Suggests the next record to search, and why.'],
  [6, 'd', 1, 2, 'Read aloud', 'Hear a letter read, word by word.'],
  [6, 'dpav', 2, 6, 'Story reel', 'A short film made from a person’s records.'],
  [6, 'dp', 1, 4, 'Family book', 'A book of the life story, ready to print.'],
  [6, 'dpav', 1, 2, 'Family at a glance', 'One picture of people, places and years.'],
  [6, 'dpav', 1, 3, 'Memory page', 'A page for one ancestor to share with family.'],
  [6, 'p', 1, 2, 'Living portrait', 'An old photo gently blinks and smiles. Labelled as AI.'],
  [6, 'pa', 1, 3, 'In their own voice', 'A photo speaks a real recording of that person.'],
  [6, 'pd', 1, 3, 'Reads their letter', 'A photo reads a letter that person wrote.'],
  [6, 'pa', 1, 5, 'Talk with Grandpa', 'Ask questions. Answers use only their own words, with sources.'],
  [6, 'pv', 2, 4, 'Memory scenes', 'Show an ancestor in a new scene, clearly marked as AI art.'],
  [6, 'v', 1, 2, 'Highlights', 'A 30-second best-of from long films.'],
  [6, 'ad', 2, 4, 'Family podcast', 'A narrated episode made from tapes and records.'],
  [6, 'd', 1, 3, 'Letter film', 'A letter read aloud over photos of the places it mentions.'],
  [6, 'p', 2, 2, 'Then and now', 'A photographed place beside today’s view.'],
  [6, 'p', 0, 0, 'Profile cut-out', 'A face cut out cleanly for a person page.'],
  [6, 'p', 1, 2, 'Memory Fun: talk', 'A photo speaks a real recording or a narrator script.'],
  [6, 'p', 2, 3, 'Memory Fun: sing', 'A photo sings a public-domain song.'],
  [6, 'p', 2, 4, 'Memory Fun: dance', 'A photo dances, copying a dance video.'],
  [6, 'p', 2, 4, 'Memory Fun: any action', 'Describe the action and the photo comes alive.'], // scan-ok: the feature's name has the word any in it
  [6, 'p', 2, 3, 'Memory Fun: group', 'Everyone in a group photo moves together.'],
  [6, 'p', 1, 2, 'Animated greeting card', 'A photo waves with a holiday or birthday message.'],
  [6, 'p', 1, 3, 'Grandpa through the years', 'An ancestor’s photo shown at any age or year. Labelled AI imagined.'],
  [6, 'p', 1, 2, 'Me through the years', 'Your own photo at any age, like you in 2080.'],
  [6, 'p', 1, 3, 'Me in their time', 'You in your ancestor’s era, styled from the family’s real photos.'],
  [6, 'p', 1, 2, 'Same age, side by side', 'You and an ancestor at the same age, side by side.'],
  [6, 'p', 1, 2, 'Family face timeline', 'The family face across generations, from real photos.'],
  [6, 'p', 1, 2, 'Whose features?', 'Which features you share with which ancestor. For fun.'],
  [7, 'dpav', 0, 0, 'Family space', 'Invite relatives to look, name faces and fix words.'],
  [7, 'pv', 1, 1, 'Ask a relative', '“Who is this?” sent to family by text or email.'],
  [7, 'dpav', 0, 0, 'Hide living people', 'Living relatives are hidden before anything is shared.'],
  [7, 'pv', 0, 0, 'Face permission', 'Each person decides if their face is matched.'],
  [7, 'dpav', 1, 2, 'Family tree file', 'Send people to other family tree apps (GEDCOM).'],
  [7, 'dpav', 1, 1, 'One-click source', 'A ready-made source note for any page.'],
  [7, 'a', 1, 1, 'Audio postcard', 'A short clip with captions to send to family.'],
  [7, 'v', 1, 2, 'Privacy blur', 'Blurs living people before a film is shared publicly.'],
  [7, 'v', 1, 2, 'Audio description', 'A narrator describes silent films for people who can’t see them.'],
  [7, 'dpav', 0, 0, 'Share centre', 'Family links, social cards, cloud drives and print, with a privacy check.'],
  [7, 'dpav', 1, 1, '“On this day” email', 'A daily family card from dated records.'],
  [8, 'dpav', 0, 0, 'Change history', 'Every AI change and every human fix is kept.'],
  [8, 'dpav', 2, 4, 'Archive-safe copies', 'Long-lasting copies libraries and archives accept.'],
  [8, 'dpav', 2, 2, 'Research diary', 'Remembers what you searched and what you found.'],
  [8, 'dpav', 0, 0, 'Original always kept', 'Fixes never touch the original file.'],
  [8, 'a', 0, 0, 'Voice kept safe', 'Real voices are kept. Voice copies can never be downloaded.'],
  [8, 'p', 2, 2, 'AI-fake detector', 'Flags photos that look AI-made or edited.'],
  [8, 'p', 0, 0, 'Memory Fun guardrails', 'Labels, consent and blocked prompts on every animation.'],
  [8, 'dpav', 0, 0, 'Export everything', 'GEDCOM 7, PDF/A, Word, Excel, MP4, MP3, IIIF or a full ZIP.'],
  [9, 'dpav', 3, 19, 'Bulk processing', 'Thousands of pages or hours of sound in one go.'],
  [9, 'dpav', 2, 5, 'Check queue', 'One list of everything that needs a human look.'],
  [9, 'dpav', 3, 9, 'Volunteers', 'Invite volunteers to check readings.'],
  [9, 'dpav', 2, 6, 'Client projects', 'Cases, tasks and reports for researchers.'],
  [9, 'dpav', 2, 4, 'Big collection view', 'Browse huge collections as picture walls.'],
  [9, 'dpav', 3, 19, 'Connect your systems', 'Link your catalogue or website to your archive.'],
  [9, 'dpav', 3, 29, 'Your own brand', 'Your collection on your own website, under your name.'],
  [9, 'v', 2, 3, 'Catalogue record', 'Fills in archive catalogue fields for each film.'],
  [9, 'dpav', 1, 3, 'Connect your AI', 'Use your archive from your own AI assistant, with sources.'],
  [9, 'dpav', 1, 0, 'Bring your own AI key', 'Heavy AI use billed to your own AI account.'],
];

export interface PlanRow {
  /** The feature number: the same number as /app/tools/<n>. */
  no: number;
  name: string;
  blurb: string;
  category: number;
  media: readonly Media[];
  /** Index in TIERS of the first plan that includes it. */
  tier: number;
  /** Sample price per month as an add-on. */
  price: number;
}
export const PLAN_ROWS: readonly PlanRow[] = ROWS.map(([category, codes, tier, price, name, blurb], i) => ({
  no: i + 1,
  name,
  blurb,
  category,
  media: MEDIA.filter((m) => codes.includes(m.code)).map((m) => m.key),
  tier,
  price,
}));

/** On = the plan includes it, or a sample add-on was turned on for it. */
export const isOn = (row: PlanRow, planTier: number, addons: ReadonlySet<number>): boolean => row.tier <= planTier || addons.has(row.no);
/** Sample monthly total: the plan plus the add-ons that the plan does not already include. null when the plan is by agreement. */
export function sampleTotal(planTier: number, addons: ReadonlySet<number>): number | null {
  const base = TIERS[planTier]?.price ?? null;
  if (base === null) return null;
  return PLAN_ROWS.filter((r) => addons.has(r.no) && r.tier > planTier).reduce((n, r) => n + r.price, base);
}
