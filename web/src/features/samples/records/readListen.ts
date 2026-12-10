// Read and listen: prepared examples, one for each feature number (37 to 51). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const READ_LISTEN: readonly SampleData[] = [
  {
    no: 37,
    name: 'Handwriting reader',
    shows: 'Reads joined-up, copperplate and printed pages.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'Line by line reading',
        picture: 'postcard',
        lines: [
          {
            text: 'Dear Mary,',
          },
          {
            text: 'we came into the harbour on Tuesday',
          },
          {
            text: 'and the children are well, thank God.',
          },
          {
            text: 'Thomas has found work at the mill',
          },
          {
            text: 'and sends you ten shillings.',
          },
          {
            text: 'Write to us care of Mrs. Hale.',
          },
        ],
      },
    ],
  },
  {
    no: 38,
    name: 'Over 100 languages',
    shows: 'Reads records in more than 100 languages.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'ellis',
        items: [
          {
            title: 'Sample line read as German',
            reason: '“Geboren am dritten Mai” · born on the third of May',
            sure: 'medium',
          },
          {
            title: 'Sample line read as Irish',
            reason: '“Baile an Teampaill” · town of the church',
            sure: 'medium',
          },
          {
            title: 'Sample line read as Italian',
            reason: '“Nato a Palermo” · born at Palermo',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 39,
    name: 'Old scripts',
    shows: 'Old German script, Gaelic type, shorthand and more.',
    ai: true,
    blocks: [
      {
        kind: 'sideBySide',
        heading: 'Old script, letter by letter',
        left: {
          title: 'Old script',
          picture: 'postcard',
          lines: ['Liebe Maria,', 'wir sind am Dienstag', 'im Hafen angekommen.'],
        },
        right: {
          title: "In today's letters",
          lines: [
            'Dear Mary,',
            'we came into the harbour on Tuesday',
            'and the children are well, thank God.',
            'Thomas has found work at the mill',
            'and sends you ten shillings.',
            'Write to us care of Mrs. Hale.',
          ],
        },
      },
    ],
  },
  {
    no: 40,
    name: 'Registers to tables',
    shows: 'Every row of a census or register becomes a spreadsheet row.',
    ai: true,
    blocks: [
      {
        kind: 'table',
        picture: 'census',
        columns: ['Name', 'Relation', 'Age', 'Born'],
        rows: [
          ['Thomas Example', 'Head', '41', 'Cork'],
          ['Mary Example', 'Wife', '38', 'Clare'],
          ['Ellen Example', 'Daughter', '14', 'Cork'],
          ['Patrick Example', 'Son', '11', 'Boston'],
          ['Bridget Example', 'Daughter', '6', 'Boston'],
        ],
        caption: 'Read from the sample census page.',
      },
    ],
  },
  {
    no: 41,
    name: 'Keep the page look',
    shows: 'A Word file that keeps the columns and layout.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'census',
        summary: 'Preview of a file that keeps two columns and the headings.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Two columns kept side by side',
            state: 'done',
          },
          {
            text: 'Headings stay headings',
            state: 'done',
          },
          {
            text: 'Tables stay tables',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 42,
    name: 'Newspaper clipper',
    shows: 'Cuts a page into articles and finds family notices.',
    ai: true,
    blocks: [
      {
        kind: 'faces',
        heading: 'Notices cut from the page',
        picture: 'store',
        marks: [
          {
            x: 8,
            y: 14,
            w: 38,
            h: 30,
            label: 'Marriage notice',
            state: 'crop',
          },
          {
            x: 52,
            y: 22,
            w: 40,
            h: 24,
            label: 'Shop advertisement',
            state: 'crop',
          },
          {
            x: 16,
            y: 56,
            w: 62,
            h: 28,
            label: 'Family notice',
            state: 'crop',
          },
        ],
        note: 'Each box is cut out as its own item, with its own reading.',
      },
    ],
  },
  {
    no: 43,
    name: 'Speech to words',
    shows: 'Writes down every word spoken on a tape.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Every word written down',
        lengthSec: 240,
        seed: 43,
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
      },
    ],
  },
  {
    no: 44,
    name: 'Who is speaking',
    shows: 'Labels each voice by name.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Who is speaking',
        lengthSec: 240,
        seed: 44,
      },
      {
        kind: 'transcript',
        heading: 'Written down',
        speakers: ['Interviewer (named by you)', 'Grandmother (named by you)'],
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
        lanes: true,
      },
    ],
  },
  {
    no: 45,
    name: 'Signs in films',
    shows: 'Reads signs and titles that appear on screen.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        frames: ['film_k0', 'film_k1', 'film_k2', 'film_k3', 'film_k4', 'film_k5'],
        lengthSec: 105,
        subtitles: [
          {
            at: 8,
            text: 'Shop sign: “Provisions”',
          },
          {
            at: 41,
            text: 'Street name board',
          },
          {
            at: 75,
            text: 'Title card with a year',
          },
        ],
      },
      {
        kind: 'text',
        summary: '3 sample signs listed with their times.',
      },
    ],
  },
  {
    no: 46,
    name: 'Chapters',
    shows: 'Splits long tapes and films into topics.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Chapters',
        lengthSec: 240,
        seed: 46,
        marks: [
          {
            at: 0,
            label: 'Beginning',
          },
          {
            at: 40,
            label: 'The house',
          },
          {
            at: 130,
            label: 'Patrick leaves',
          },
          {
            at: 196,
            label: 'The hymn',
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
            title: 'Beginning',
          },
          {
            at: 40,
            title: 'The house',
          },
          {
            at: 130,
            title: 'Patrick leaves',
          },
          {
            at: 196,
            title: 'The hymn',
          },
        ],
      },
    ],
  },
  {
    no: 47,
    name: 'Subtitles',
    shows: 'Captions for any film or tape, in many languages.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        heading: 'Subtitles',
        frames: ['film_k0', 'film_k1', 'film_k2', 'film_k3', 'film_k4', 'film_k5'],
        lengthSec: 30,
        subtitles: [
          {
            at: 0,
            text: '[children talking]',
          },
          {
            at: 10,
            text: 'Come here to me, pet.',
          },
          {
            at: 20,
            text: 'Blow them all out!',
          },
        ],
        languages: {
          English: ['[children talking]', 'Come here to me, pet.', 'Blow them all out!'],
          French: ['[les enfants parlent]', 'Viens ici, ma puce.', 'Souffle-les toutes !'],
        },
      },
    ],
  },
  {
    no: 48,
    name: 'Corrections detector',
    shows: 'Finds overwritten entries and keeps both readings.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'census',
        items: [
          {
            title: 'Age 36 written over 38',
            reason: 'Line 4: first stroke still visible',
            sure: 'medium',
          },
          {
            title: 'Surname spelling changed',
            reason: '“Hartly” altered to “Hartley”',
            sure: 'medium',
          },
          {
            title: 'A struck-out occupation',
            reason: 'Underneath: “labourer”',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 49,
    name: 'Ink vs printed form',
    shows: 'Separates handwriting from the printed form.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'census',
        after: {
          tone: 'ink',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Printed rules on one layer', 'Handwriting on another', 'Original kept whole'],
        kept: ['The original is always kept as it was'],
        note: 'Handwriting and printed form split into two layers.',
      },
    ],
  },
  {
    no: 50,
    name: 'Edit papers by voice',
    shows: 'Repair, correct and add facts by speaking.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'postcard',
        summary: 'Heard “the year is 1918”: shown as a suggested change for you to accept.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Open a record',
            state: 'next',
          },
          {
            text: 'Say what is wrong',
            state: 'next',
          },
          {
            text: 'Check the suggested change',
            state: 'next',
          },
          {
            text: 'Accept it as a new version',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 51,
    name: 'Edit photos by voice',
    shows: 'Repair, name and search photos by speaking.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'wedding',
        summary: 'Heard “find wedding photos”: 2 sample photos shown.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Open a photo',
            state: 'next',
          },
          {
            text: 'Say who is in it',
            state: 'next',
          },
          {
            text: 'Say what to repair',
            state: 'next',
          },
          {
            text: 'Say what to search for',
            state: 'next',
          },
        ],
      },
    ],
  },
];
