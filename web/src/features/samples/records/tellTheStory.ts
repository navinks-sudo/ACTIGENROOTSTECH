// Tell the story: prepared examples, one for each feature number (106 to 132). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const TELL_THE_STORY: readonly SampleData[] = [
  {
    no: 106,
    name: 'Read aloud',
    shows: 'Hear a letter read, word by word.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 37,
        seed: 106,
        marks: [
          {
            at: 0,
            label: '“Dear Mil,”',
          },
          {
            at: 3,
            label: '“This is another one of the many”',
          },
          {
            at: 7,
            label: '“pretty places in France.”',
          },
        ],
      },
      {
        kind: 'text',
        summary: 'Sample: words light up as they would be read. No voice is connected.',
      },
    ],
  },
  {
    no: 107,
    name: 'Story reel',
    shows: 'A short film made from a person’s records.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'wedding',
        summary: 'Preview: 4 sample records in order, about one minute.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Opening: a name and years',
            state: 'done',
          },
          {
            text: 'Two photographs with dates',
            state: 'done',
          },
          {
            text: 'One letter line',
            state: 'done',
          },
          {
            text: 'Sources listed at the end',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 108,
    name: 'Family book',
    shows: 'A book of the life story, ready to print.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'mother',
        summary: 'Preview: cover and 3 sample chapters.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Chapter 1: early years, with sources',
            state: 'done',
          },
          {
            text: 'Chapter 2: work and marriage',
            state: 'done',
          },
          {
            text: 'Chapter 3: later life',
            state: 'done',
          },
          {
            text: 'A page of sources',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 109,
    name: 'Family at a glance',
    shows: 'One picture of people, places and years.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'ellis',
        summary: 'Preview: people, places and years on one sheet.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: '3 generations',
            state: 'done',
          },
          {
            text: '2 places',
            state: 'done',
          },
          {
            text: 'Years from 1878 to 1946',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 110,
    name: 'Memory page',
    shows: 'A page for one ancestor to share with family.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'lady',
        summary: 'Preview of a private page for one ancestor.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'A portrait and dates',
            state: 'done',
          },
          {
            text: 'Three memories, each with who said it',
            state: 'done',
          },
          {
            text: 'Living people hidden',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 111,
    name: 'Living portrait',
    shows: 'An old photo gently blinks and smiles. Labelled as AI.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'lady',
        summary: 'Preview labelled “AI animation”. A still picture stands in here.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'A gentle blink',
            state: 'done',
          },
          {
            text: 'A small smile',
            state: 'done',
          },
          {
            text: 'The label stays on every copy',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 112,
    name: 'In their own voice',
    shows: 'A photo speaks a real recording of that person.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'elder',
        summary: 'Preview labelled AI. Only a real recording of that person is used.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Choose the photo',
            state: 'done',
          },
          {
            text: 'Choose their own recording',
            state: 'done',
          },
          {
            text: 'Consent of the family is recorded',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 113,
    name: 'Reads their letter',
    shows: 'A photo reads a letter that person wrote.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'lady',
        summary: 'Preview labelled AI. The words are only the letter’s.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'The letter: sample lines',
            state: 'done',
          },
          {
            text: 'A narrator voice, not an imitation',
            state: 'done',
          },
          {
            text: 'Source shown on screen',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 114,
    name: 'Talk with Grandpa',
    shows: 'Ask questions. Answers use only their own words, with sources.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'elder',
        summary:
          'Sample answer, from their own words only: “We kept hens behind the house.” Source: tape 2, 04:12. If nothing was said, it says so.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Answers only from recordings and letters',
            state: 'done',
          },
          {
            text: 'Each answer names its source',
            state: 'done',
          },
          {
            text: 'Never invents a memory',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 115,
    name: 'Memory scenes',
    shows: 'Show an ancestor in a new scene, clearly marked as AI art.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'soldier',
        summary: 'Preview marked “AI art, not a photograph”.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Based on one real photo',
            state: 'done',
          },
          {
            text: 'The mark cannot be removed',
            state: 'done',
          },
          {
            text: 'Blocked: scenes that mislead or demean',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 116,
    name: 'Highlights',
    shows: 'A 30-second best-of from long films.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        frames: ['film_k0', 'film_k1', 'film_k2', 'film_k3', 'film_k4', 'film_k5'],
        lengthSec: 585,
        subtitles: [
          {
            at: 20,
            text: 'Children run in',
          },
          {
            at: 242,
            text: 'A toast',
          },
          {
            at: 555,
            text: 'Waving goodbye',
          },
        ],
      },
      {
        kind: 'text',
        summary: 'Sample cut of 3 moments, 30 seconds.',
      },
    ],
  },
  {
    no: 117,
    name: 'Family podcast',
    shows: 'A narrated episode made from tapes and records.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'picnic1946',
        summary: 'Preview: a script with 3 parts, each with sources.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Opening by a narrator',
            state: 'done',
          },
          {
            text: 'Two clips from sample tapes',
            state: 'done',
          },
          {
            text: 'Closing with the sources',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 118,
    name: 'Letter film',
    shows: 'A letter read aloud over photos of the places it mentions.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'donegal',
        summary: 'Preview: the letter’s lines over pictures of the places.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Place 1: a sample village',
            state: 'done',
          },
          {
            text: 'Place 2: the harbour',
            state: 'done',
          },
          {
            text: 'Narrator reads only the letter',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 119,
    name: 'Then and now',
    shows: 'A photographed place beside today’s view.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'store',
        after: {
          tone: 'clean',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Same viewpoint to be matched', 'Today’s picture to be supplied by you'],
        kept: ['The original is always kept as it was'],
        note: 'Old photo beside a sample stand-in for today’s view.',
      },
    ],
  },
  {
    no: 120,
    name: 'Profile cut-out',
    shows: 'A face cut out cleanly for a person page.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'mother',
        after: {
          tone: 'flat',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Hair edge kept', 'Original kept'],
        kept: ['The original is always kept as it was'],
        note: 'Profile picture made from a copy.',
      },
    ],
  },
  {
    no: 121,
    name: 'Memory Fun: talk',
    shows: 'A photo speaks a real recording or a narrator script.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'lady',
        summary: 'Preview labelled “for fun, AI”.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Real recording or a narrator script',
            state: 'done',
          },
          {
            text: 'Consent checked first',
            state: 'done',
          },
          {
            text: 'Label on every frame',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 122,
    name: 'Memory Fun: sing',
    shows: 'A photo sings a public-domain song.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'sisters',
        summary: 'Preview labelled “for fun, AI”.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'A public-domain song only',
            state: 'done',
          },
          {
            text: 'Label on every frame',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 123,
    name: 'Memory Fun: dance',
    shows: 'A photo dances, copying a dance video.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'soldier',
        summary: 'Preview labelled “for fun, AI”.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Moves copied from a dance clip you choose',
            state: 'done',
          },
          {
            text: 'Label on every frame',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 124,
    name: 'Memory Fun: any action', // scan-ok: a feature name from seed/features.json, not a type
    shows: 'Describe the action and the photo comes alive.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'mother',
        summary: 'Preview labelled “for fun, AI”.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Unsafe or demeaning actions are blocked',
            state: 'done',
          },
          {
            text: 'Label on every frame',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 125,
    name: 'Memory Fun: group',
    shows: 'Everyone in a group photo moves together.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'picnic1946',
        summary: 'Preview labelled “for fun, AI”.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Everyone moves gently',
            state: 'done',
          },
          {
            text: 'Living people need consent',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 126,
    name: 'Animated greeting card',
    shows: 'A photo waves with a holiday or birthday message.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'wedding',
        summary: 'Preview of a moving card with your message.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Photo you choose',
            state: 'done',
          },
          {
            text: 'Your own message',
            state: 'done',
          },
          {
            text: 'AI label on the card',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 127,
    name: 'Grandpa through the years',
    shows: 'An ancestor’s photo shown at any age or year. Labelled AI imagined.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'elder',
        summary: 'Preview labelled “AI imagined”. Not a real photograph.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Never saved as a record',
            state: 'done',
          },
          {
            text: 'Label cannot be removed',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 128,
    name: 'Me through the years',
    shows: 'Your own photo at any age, like you in 2080.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'wac',
        summary: 'A sample age preview, labelled “AI imagined”. Your photo is not kept.',
      },
      {
        kind: 'checklist',
        heading: 'Steps',
        items: [
          {
            text: 'Use only your own photo',
            state: 'next',
          },
          {
            text: 'Agree to how it is used',
            state: 'next',
          },
          {
            text: 'Choose the year, such as 2080',
            state: 'next',
          },
          {
            text: 'Delete it whenever you like',
            state: 'next',
          },
        ],
      },
    ],
  },
  {
    no: 129,
    name: 'Me in their time',
    shows: 'You in your ancestor’s era, styled from the family’s real photos.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'ellis',
        summary: 'Preview labelled “AI imagined”.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Clothes styled from the family’s real photos',
            state: 'done',
          },
          {
            text: 'Your own picture only',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 130,
    name: 'Same age, side by side',
    shows: 'You and an ancestor at the same age, side by side.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'soldier',
        after: {
          tone: 'clean',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Ages matched from dates', 'No picture is altered'],
        kept: ['The original is always kept as it was'],
        note: 'Two portraits at about the same age.',
      },
    ],
  },
  {
    no: 131,
    name: 'Family face timeline',
    shows: 'The family face across generations, from real photos.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'mother',
        summary: 'Preview: real portraits from oldest to newest.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Only real photos',
            state: 'done',
          },
          {
            text: 'Missing generations left empty',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 132,
    name: 'Whose features?',
    shows: 'Which features you share with which ancestor. For fun.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'sisters',
        items: [
          {
            title: 'Eyes: like a sample great-aunt',
            reason: 'For fun, not science',
            sure: 'medium',
          },
          {
            title: 'Chin: like a sample grandfather',
            reason: 'For fun, not science',
            sure: 'medium',
          },
          {
            title: 'Smile: cannot tell',
            reason: 'Too few photos',
            sure: 'medium',
          },
        ],
      },
    ],
  },
];
