// Bring it in: prepared examples, one for each feature number (1 to 13). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const BRING_IT_IN: readonly SampleData[] = [
  {
    no: 1,
    name: 'Add anything',
    shows: 'Four sample files added at once. Each keeps its original, and each says what happens next.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        summary:
          'Four sample files were added in one go. The originals are kept exactly as they arrived. Reading starts with the first one.',
      },
      {
        kind: 'checklist',
        heading: 'Added just now (sample)',
        items: [
          {
            text: 'Postcard from France, 1918: a paper record, 1 page. Original kept. Reading started.',
            state: 'done',
          },
          {
            text: 'Wedding portrait, about 1903: a photo. Original kept. Faces will be offered for naming.',
            state: 'done',
          },
          {
            text: 'Edward talks, 1987: a tape, 4 minutes. Original kept. Waiting its turn.',
            state: 'next',
          },
          {
            text: 'Home movie, 1946: a film, 30 seconds. Original kept. Waiting its turn.',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 2,
    name: 'Phone scan coach',
    shows: 'Your phone helps you take a sharp, glare-free scan.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'postcard',
        summary: 'Sharp and flat. Kept as a new page.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Lay the paper on a dark, plain surface',
            state: 'next',
          },
          {
            text: 'Hold the phone flat above it',
            state: 'next',
          },
          {
            text: 'Wait for the frame to turn steady',
            state: 'next',
          },
          {
            text: 'Tilt away from the lamp if you see glare',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 3,
    name: 'Headstone reader',
    shows: 'Photograph a grave. Get names, dates and the place.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'Stone reading (stand-in picture)',
        picture: 'gweedore',
        lines: [
          {
            text: 'In loving memory of',
          },
          {
            text: 'WILLIAM EXAMPLE',
          },
          {
            text: 'who died 4th May 1880',
          },
          {
            text: 'aged 62 years',
          },
        ],
        facts: [
          {
            label: 'Name',
            value: 'William Example',
            sure: 'high',
          },
          {
            label: 'Died',
            value: '4 May 1880',
            sure: 'medium',
          },
          {
            label: 'Born',
            value: 'about 1818',
            sure: 'medium',
          },
          {
            label: 'Place',
            value: "Old cemetery (from the photo's location)",
            sure: 'low',
          },
        ],
      },
    ],
  },
  {
    no: 4,
    name: 'Microfilm reels',
    shows: 'Feed a whole reel. Every frame becomes a page.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'microfilm',
        summary: 'A reel of 6 sample frames became 6 pages, numbered in order.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Name the reel and its box',
            state: 'next',
          },
          {
            text: 'Set where one frame ends and the next begins',
            state: 'next',
          },
          {
            text: 'Mark blank leader so it is skipped',
            state: 'next',
          },
          {
            text: 'Check the first three frames',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 5,
    name: 'Old tapes & films',
    shows: 'Bring in cassettes, reels, VHS and home movies.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Brought in from tape',
        lengthSec: 240,
        seed: 5,
        marks: [
          {
            at: 0,
            label: 'Side A',
          },
          {
            at: 130,
            label: 'Side B',
          },
        ],
      },
      {
        kind: 'transcript',
        heading: 'Written down',
        speakers: ['Voice 1', 'Voice 2'],
        lines: [
          {
            at: 0,
            len: 38,
            speaker: 0,
            text: 'This is Wednesday evening. Tell me about the old house.',
          },
          {
            at: 40,
            len: 55,
            speaker: 1,
            text: 'It had a red door, and the well was down past the ash tree.',
          },
          {
            at: 98,
            len: 30,
            speaker: 0,
            text: 'Who lived there with you?',
          },
          {
            at: 130,
            len: 62,
            speaker: 1,
            text: 'My brother Patrick, until he went to Boston in the spring.',
          },
          {
            at: 196,
            len: 44,
            speaker: 1,
            text: 'She hums a few bars of a hymn.',
          },
        ],
        chapters: [
          {
            at: 0,
            title: 'Side A',
          },
          {
            at: 130,
            title: 'Side B',
          },
        ],
      },
    ],
  },
  {
    no: 6,
    name: 'Family interview',
    shows: 'The app asks questions and records the answers.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'elder',
        summary: 'A sample answer was saved under the question, with the date.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Choose who is being asked',
            state: 'next',
          },
          {
            text: '“Where did you live as a child?”',
            state: 'next',
          },
          {
            text: '“Who cooked on holidays?”',
            state: 'next',
          },
          {
            text: '“What did your father do for work?”',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 7,
    name: 'Event recording',
    shows: 'Collect short stories at a reunion or event.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'picnic1946',
        summary: 'A one-minute sample story joined the event, waiting for a name.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Name the event',
            state: 'next',
          },
          {
            text: 'Show the sign that says recording is on',
            state: 'next',
          },
          {
            text: 'Each person says their name first',
            state: 'next',
          },
          {
            text: 'Ask for one short memory',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 8,
    name: 'Rare recordings',
    shows: 'Wax cylinders, 78s, reel-to-reel, Dictabelts and voicemail.',
    ai: false,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 181,
        seed: 8,
        marks: [
          {
            at: 0,
            label: 'Needle drop and hiss',
          },
          {
            at: 14,
            label: 'A man gives a date',
          },
          {
            at: 62,
            label: 'Singing starts',
          },
          {
            at: 151,
            label: 'Recording ends',
          },
        ],
      },
      {
        kind: 'text',
        summary: 'A sample copy was made at full length; the original is untouched.',
      },
    ],
  },
  {
    no: 9,
    name: 'Whole-book capture',
    shows: 'Film the pages turning; every page captured, flattened and numbered.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'census',
        summary: 'Page captured, flattened and numbered.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Open the book in the cradle',
            state: 'next',
          },
          {
            text: 'Start filming',
            state: 'next',
          },
          {
            text: 'Turn pages at an easy pace',
            state: 'next',
          },
          {
            text: 'Check the page count against the book',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 10,
    name: 'Shoebox sorter',
    shows: 'Mixed scans sorted into record types in one pass.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'store',
        items: [
          {
            title: '3 scans look like letters',
            reason: 'Folded paper, handwriting, a greeting at the top',
            sure: 'medium',
          },
          {
            title: '5 look like photographs',
            reason: 'No ruled lines, faces or scenery',
            sure: 'medium',
          },
          {
            title: '1 looks like a certificate',
            reason: 'Printed form with a seal',
            sure: 'medium',
          },
          {
            title: '2 are not sure',
            reason: 'Left for you to sort',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 11,
    name: 'Hands-free archive mode',
    shows: 'Scan and file by voice, with both hands on the book.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'microfilm',
        summary: 'Heard “next page”: the scan was filed as page 2.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Say the collection name',
            state: 'next',
          },
          {
            text: 'Say “scan” when the page is flat',
            state: 'next',
          },
          {
            text: 'Say “next page” to number it',
            state: 'next',
          },
          {
            text: 'Say “stop” to finish',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 12,
    name: 'Album page splitter',
    shows: 'One scan of an album page becomes separate photos.',
    ai: true,
    blocks: [
      {
        kind: 'faces',
        picture: 'store',
        marks: [
          {
            x: 4,
            y: 6,
            w: 44,
            h: 42,
            label: 'Photo 1',
            state: 'crop',
          },
          {
            x: 52,
            y: 6,
            w: 44,
            h: 42,
            label: 'Photo 2',
            state: 'crop',
          },
          {
            x: 24,
            y: 52,
            w: 52,
            h: 42,
            label: 'Photo 3',
            state: 'crop',
          },
        ],
        note: 'How an album page would be split.',
      },
    ],
  },
  {
    no: 13,
    name: 'Front and back pairing',
    shows: 'Writing on the back attached to the right photo.',
    ai: true,
    blocks: [
      {
        kind: 'sideBySide',
        heading: 'Front and back, paired',
        left: {
          title: 'Front',
          picture: 'picnic1946',
        },
        right: {
          title: 'Back',
          lines: ['On the road to the farm, summer. Mother said to keep this one.'],
        },
      },
    ],
  },
];
