// Keep it safe: prepared examples, one for each feature number (144 to 151). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const KEEP_IT_SAFE: readonly SampleData[] = [
  {
    no: 144,
    name: 'Change history',
    shows: 'Every change with who made it and when, and a way to undo it.',
    ai: false,
    blocks: [
      {
        kind: 'table',
        heading: 'Recent changes (sample)',
        columns: ['When', 'Who', 'What changed', 'Undo'],
        rows: [
          ['Today, 10:12', 'Owner', 'Corrected a date on the 1910 census, from 1911 to 1910', 'Can be undone'],
          ['Today, 09:40', 'Family editor', 'Named Person B in the sisters photo', 'Can be undone'],
          ['Yesterday', 'Checker', 'Chose “Hart” for an unsure word', 'Can be undone'],
        ],
        caption: 'Nothing is overwritten. Each earlier version stays in the history.',
      },
    ],
  },
  {
    no: 145,
    name: 'Archive-safe copies',
    shows: 'Long-lasting copies libraries and archives accept.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'archive',
        summary: 'Sample check passed for 3 of 3 copies.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Keep an untouched master',
            state: 'on',
          },
          {
            text: 'Record a fingerprint for each file',
            state: 'on',
          },
          {
            text: 'Check fingerprints monthly',
            state: 'on',
          },
        ],
      },
    ],
  },
  {
    no: 146,
    name: 'Research diary',
    shows: 'Remembers what you searched and what you found.',
    ai: false,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'census',
        items: [
          {
            title: 'Searched “Hartley, 1911”',
            reason: 'Found 2, kept 1',
            sure: 'medium',
          },
          {
            title: 'Searched a townland spelling',
            reason: 'Found nothing: noted so you do not repeat it',
            sure: 'medium',
          },
          {
            title: 'Asked about a marriage',
            reason: '1 lead still open',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 147,
    name: 'Original always kept',
    shows: 'The untouched original beside the repaired copy, both kept.',
    ai: false,
    blocks: [
      {
        kind: 'sideBySide',
        heading: 'Original and copy',
        left: {
          title: 'Original, never changed',
          picture: 'lady_dust',
          caption: 'Kept exactly as it arrived.',
        },
        right: {
          title: 'Repaired copy',
          picture: 'lady_fixed',
          caption: 'Spots removed. It says so on the copy.',
        },
        label: 'Prepared example',
      },
      {
        kind: 'checklist',
        heading: 'What is kept',
        items: [
          {
            text: 'The original, untouched',
            state: 'done',
          },
          {
            text: 'The repaired copy, labelled as a copy',
            state: 'done',
          },
          {
            text: 'A note of what was done and when',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 148,
    name: 'Voice kept safe',
    shows: 'Real voices are kept. Voice copies can never be downloaded.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'elder',
        summary: 'Real recordings are kept; imitated voices cannot be downloaded.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Keep the original recording',
            state: 'on',
          },
          {
            text: 'Need permission for each voice',
            state: 'on',
          },
          {
            text: 'Block downloads of voice copies',
            state: 'on',
          },
        ],
      },
    ],
  },
  {
    no: 149,
    name: 'AI-fake detector',
    shows: 'Flags photos that look AI-made or edited.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'lady',
        items: [
          {
            title: 'Edges around one face look pasted',
            reason: 'A flag, not a verdict',
            sure: 'medium',
          },
          {
            title: 'Lighting differs across the picture',
            reason: 'Worth a closer look',
            sure: 'medium',
          },
          {
            title: 'No sign found',
            reason: 'This does not prove it is untouched',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 150,
    name: 'Memory Fun guardrails',
    shows: 'Labels, consent and blocked prompts on every animation.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'sisters',
        summary: 'Blocked: the sample request would put words in a real person’s mouth.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Label every animation as AI',
            state: 'on',
          },
          {
            text: 'Ask consent for living people',
            state: 'on',
          },
          {
            text: 'Block misleading or demeaning prompts',
            state: 'on',
          },
        ],
      },
    ],
  },
  {
    no: 151,
    name: 'Export everything',
    shows: 'GEDCOM 7, PDF/A, Word, Excel, MP4, MP3, IIIF or a full ZIP.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'archive',
        summary: 'Sample list: originals, records, readings with sources, and a tree file. Use Batches and exports for the real downloads.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Original files',
            state: 'on',
          },
          {
            text: 'Checked readings',
            state: 'on',
          },
          {
            text: 'People and tree',
            state: 'on',
          },
          {
            text: 'History of changes',
            state: 'off',
          },
        ],
      },
    ],
  },
];
