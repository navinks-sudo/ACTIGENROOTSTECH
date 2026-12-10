// Share: prepared examples, one for each feature number (133 to 143). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const SHARE: readonly SampleData[] = [
  {
    no: 133,
    name: 'Family space',
    shows: 'Who is in the family space and what each role may do, in plain words.',
    ai: false,
    blocks: [
      {
        kind: 'table',
        heading: 'Roles in the Walsh family space (sample)',
        columns: ['Role', 'Can do', 'Cannot do'],
        rows: [
          ['Owner', 'Everything, including inviting and removing people', 'Nothing is hidden from the owner'],
          ['Family editor', 'Add records, name people, correct readings', 'Change who is in the space'],
          ['Family reader', 'Look at everything shared with them', 'Change or add anything'],
          ['Checker', 'Check unsure readings in their own batch', 'See anything outside their batch'],
        ],
        caption: 'Sample roles. The real list is whatever the owner of your space sets, and the server enforces it.',
      },
    ],
  },
  {
    no: 134,
    name: 'Ask a relative',
    shows: '“Who is this?” sent to family by text or email.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'mother',
        summary: 'Draft ready: “Who is this?” with the photo. Nothing was sent.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Hide names of living people',
            state: 'on',
          },
          {
            text: 'Let them answer without an account',
            state: 'on',
          },
          {
            text: 'Remind after a week',
            state: 'off',
          },
        ],
      },
    ],
  },
  {
    no: 135,
    name: 'Hide living people',
    shows: 'The same people in the private tree and in a shared copy, with living people hidden.',
    ai: false,
    blocks: [
      {
        kind: 'table',
        heading: 'What a shared copy shows',
        columns: ['Person', 'Born', 'In the shared copy'],
        rows: [
          ['James Walsh', '1878', 'Shown, with dates and records'],
          ['Edward Walsh', '1909', 'Shown, with dates and records'],
          ['A living person', '1948', 'Hidden: shown only as “Living”'],
          ['A living person', '1984', 'Hidden: shown only as “Living”'],
        ],
        caption:
          'People with no death date who may still be alive are hidden before anything is shared. You can change this person by person.',
      },
    ],
  },
  {
    no: 136,
    name: 'Face permission',
    shows: 'Faces matched only for people who agreed; everyone else stays unnamed.',
    ai: false,
    blocks: [
      {
        kind: 'faces',
        picture: 'sisters',
        marks: [
          {
            x: 64.8,
            y: 41.1,
            w: 19.4,
            h: 26.2,
            label: 'Person A',
            state: 'permission',
            detail: 'Has not agreed yet. Not matched.',
          },
          {
            x: 13.9,
            y: 36.9,
            w: 25.4,
            h: 34.2,
            label: 'Person B',
            state: 'named',
            detail: 'Agreed. Name suggested from other photos.',
          },
        ],
        note: 'A face is matched only after that person says yes. Someone who says no is never matched, anywhere in the archive.',
      },
      {
        kind: 'checklist',
        heading: 'Permission, person by person (sample)',
        items: [
          {
            text: 'Person B agreed on 3 March. Matching is on.',
            state: 'on',
          },
          {
            text: 'Person A has not been asked. Matching is off.',
            state: 'off',
          },
        ],
      },
    ],
  },
  {
    no: 137,
    name: 'Family tree file',
    shows: 'The tree as a standard family-tree file, with living people leaving only as “Living”.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        heading: 'The first lines of the file (sample)',
        lines: [
          {
            text: '0 HEAD',
          },
          {
            text: '1 SOUR ACTIGEN-ROOTS',
          },
          {
            text: '0 @I1@ INDI',
          },
          {
            text: '1 NAME James /Walsh/',
          },
          {
            text: '1 BIRT, 2 DATE 1878',
          },
          {
            text: '0 @I4@ INDI',
          },
          {
            text: '1 NAME Living /Person/',
          },
        ],
        summary: 'Any family-tree program can open this file. Living people keep their place in the tree, but nothing about them leaves.',
      },
    ],
  },
  {
    no: 138,
    name: 'One-click source',
    shows: 'One statement with its sources, so a click goes to the exact line, face or second.',
    ai: false,
    blocks: [
      {
        kind: 'report',
        heading: 'A statement and where it came from (sample)',
        sections: [
          {
            heading: 'Nora came to America in 1899.',
            body: 'Two sources agree. The older one is the stronger.',
            cites: ['Passenger list, 1899, line 31', 'Edward’s tape, 1987, at 4:20'],
          },
          {
            heading: 'Nora ran the counter at the store.',
            body: 'Told by her son, not written down at the time.',
            cites: ['Edward’s tape, 1987, at 9:10'],
          },
        ],
      },
    ],
  },
  {
    no: 139,
    name: 'Audio postcard',
    shows: 'A short clip with captions to send to family.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 45,
        seed: 139,
        marks: [
          {
            at: 0,
            label: '“We kept hens”',
          },
          {
            at: 7,
            label: '“behind the house”',
          },
          {
            at: 15,
            label: '“and one cross goose”',
          },
        ],
      },
      {
        kind: 'text',
        summary: 'Sample 20-second clip with captions, ready to download when sound is connected.',
      },
    ],
  },
  {
    no: 140,
    name: 'Privacy blur',
    shows: 'Blurs living people before a film is shared publicly.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'picnic1946',
        after: {
          tone: 'clean',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Faces of living people blurred', 'Original never shared'],
        kept: ['The original is always kept as it was'],
        note: 'Living people blurred on the shareable copy.',
      },
    ],
  },
  {
    no: 141,
    name: 'Audio description',
    shows: 'A narrator describes silent films for people who can’t see them.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        frames: ['film_k0', 'film_k1', 'film_k2', 'film_k3', 'film_k4', 'film_k5'],
        lengthSec: 110,
        subtitles: [
          {
            at: 5,
            text: '“A cart passes a shop front”',
          },
          {
            at: 44,
            text: '“Two women laugh”',
          },
          {
            at: 80,
            text: '“The street empties”',
          },
        ],
      },
      {
        kind: 'text',
        summary: '3 sample description lines placed between scenes.',
      },
    ],
  },
  {
    no: 142,
    name: 'Share centre',
    shows: 'Family links, social cards, cloud drives and print, with a privacy check.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'wedding',
        summary: 'Checked: 1 living person would be hidden. Nothing was published.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Hide living people',
            state: 'on',
          },
          {
            text: 'Remove places from photos',
            state: 'on',
          },
          {
            text: 'Allow downloads',
            state: 'off',
          },
        ],
      },
    ],
  },
  {
    no: 143,
    name: '“On this day” email',
    shows: 'A daily family card from dated records.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'ellis',
        summary: 'Preview: “On this day in 1918, a postcard was written.” No mail was sent.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Include birthdays',
            state: 'on',
          },
          {
            text: 'Include anniversaries of deaths',
            state: 'off',
          },
          {
            text: 'Only checked dates',
            state: 'on',
          },
        ],
      },
    ],
  },
];
