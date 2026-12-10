// Understand: prepared examples, one for each feature number (52 to 75). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const UNDERSTAND: readonly SampleData[] = [
  {
    no: 52,
    name: 'Record type',
    shows: 'Knows a census page from a deed or a letter.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'What kind of record',
        picture: 'postcard',
        facts: [
          {
            label: 'Type',
            value: 'Personal letter',
            sure: 'high',
          },
          {
            label: 'Form',
            value: 'Postcard, handwritten',
            sure: 'high',
          },
          {
            label: 'Also possible',
            value: 'Telegram draft',
            sure: 'low',
          },
        ],
      },
    ],
  },
  {
    no: 53,
    name: 'Facts finder',
    shows: 'Pulls out names, dates, places and relatives.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'Facts found',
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
        facts: [
          {
            label: 'Person',
            value: 'Mary',
            sure: 'high',
          },
          {
            label: 'Person',
            value: 'Thomas',
            sure: 'high',
          },
          {
            label: 'Person',
            value: 'Mrs. Hale',
            sure: 'medium',
          },
          {
            label: 'Day',
            value: 'Tuesday',
            sure: 'high',
          },
          {
            label: 'Money',
            value: 'Ten shillings',
            sure: 'medium',
          },
          {
            label: 'Relation',
            value: "Thomas is the writer's husband",
            sure: 'low',
          },
        ],
      },
    ],
  },
  {
    no: 54,
    name: 'Old dates',
    shows: 'Old calendar words and double years turned into plain dates by fixed rules, with the doubtful one marked.',
    ai: false,
    blocks: [
      {
        kind: 'table',
        heading: 'Old dates in plain words',
        columns: ['As written', 'In plain words', 'How it was worked out'],
        rows: [
          ['Lady Day 1721', '25 March 1721', 'Lady Day is 25 March'],
          ['Michaelmas 1832', '29 September 1832', 'Michaelmas is 29 September'],
          ['9ber 1700', 'November 1700', '"9ber" meant the ninth month of the old year'],
          ['1721/2', '1722 for dates before 25 March', 'A double year: the old and the new way of counting'],
        ],
        unsure: [[3, 1]],
        caption: 'These are fixed rules, not guesses. The double year is marked because it depends on the month, which you should check.',
      },
    ],
  },
  {
    no: 55,
    name: 'Translation',
    shows: 'Side by side with the original.',
    ai: true,
    blocks: [
      {
        kind: 'sideBySide',
        heading: 'Side by side',
        left: {
          title: 'First reading',
          picture: 'postcard',
          lines: ['Dear Mary,', 'we came into the harbour on Tuesday', 'and the children are well, thank God.'],
        },
        right: {
          title: 'In Irish (example)',
          lines: ['A Mháire dhil,', 'tháinig muid sa chuan Dé Máirt', 'agus tá na páistí go maith.'],
        },
      },
    ],
  },
  {
    no: 56,
    name: 'Short summary',
    shows: 'A few lines on what a record says.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'In a few lines',
        picture: 'postcard',
        summary: 'A family writes home after arriving by sea. The children are well, Thomas has work, and money is enclosed.',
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
    no: 57,
    name: 'Unsure words',
    shows: 'Highlights words the AI wasn’t sure about.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'Words to check',
        picture: 'postcard',
        lines: [
          {
            text: 'Dear Mary,',
          },
          {
            text: 'we came into the harbour on Tuesday',
            unsure: ['harbour', 'harness'],
          },
          {
            text: 'and the children are well, thank God.',
          },
          {
            text: 'Thomas has found work at the mill',
            unsure: ['mill', 'mall', 'hill'],
          },
          {
            text: 'and sends you ten shillings.',
          },
          {
            text: 'Write to us care of Mrs. Hale.',
            unsure: ['Hale', 'Kale'],
          },
        ],
      },
    ],
  },
  {
    no: 58,
    name: 'Old place names',
    shows: 'Kingstown becomes Dún Laoghaire, Bytown becomes Ottawa.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'Places then and now',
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
        notes: [
          {
            term: 'Kingstown',
            meaning: 'now Dún Laoghaire',
          },
          {
            term: 'Queenstown',
            meaning: 'now Cobh',
          },
          {
            term: 'Bytown',
            meaning: 'now Ottawa',
          },
        ],
      },
    ],
  },
  {
    no: 59,
    name: 'Checked twice',
    shows: 'Two AIs read every page and compare answers.',
    ai: true,
    blocks: [
      {
        kind: 'sideBySide',
        heading: 'Two readings compared',
        left: {
          title: 'First reading',
          picture: 'postcard',
          lines: [
            'Dear Mary,',
            'we came into the harbour on Tuesday',
            'and the children are well, thank God.',
            'Thomas has found work at the mill',
            'and sends you ten shillings.',
            'Write to us care of Mrs. Hale.',
          ],
        },
        right: {
          title: 'Second reading',
          lines: [
            'Dear Mary,',
            'we came into the harbour on Tuesday',
            'and the children are well, thank God.',
            'Thomas has found work at the hill',
            'and sends you ten shillings.',
            'Write to us care of Mrs. Hale.',
          ],
        },
        differs: [3],
      },
    ],
  },
  {
    no: 60,
    name: 'Film timeline',
    shows: 'Scenes, people, writing and objects on one timeline.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        heading: 'One timeline',
        frames: ['film_k0', 'film_k1', 'film_k2', 'film_k3', 'film_k4', 'film_k5'],
        lengthSec: 30,
        tracks: [
          {
            name: 'Scenes',
            items: [
              {
                at: 0,
                len: 10,
                label: 'Table',
              },
              {
                at: 10,
                len: 8,
                label: 'Garden',
              },
              {
                at: 18,
                len: 12,
                label: 'Cake',
              },
            ],
          },
          {
            name: 'People',
            items: [
              {
                at: 2,
                len: 14,
                label: 'Girl in blue',
              },
              {
                at: 16,
                len: 12,
                label: 'Two boys',
              },
            ],
          },
          {
            name: 'Things',
            items: [
              {
                at: 1,
                len: 6,
                label: 'Cups',
              },
              {
                at: 11,
                len: 5,
                label: 'Red wagon',
              },
              {
                at: 20,
                len: 8,
                label: 'Cake',
              },
            ],
          },
        ],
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
      },
    ],
  },
  {
    no: 61,
    name: 'Scene descriptions',
    shows: 'Each scene described in plain words.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 100,
        seed: 61,
        marks: [
          {
            at: 0,
            label: 'A family sits on a sofa by a window',
          },
          {
            at: 35,
            label: 'A child holds up a card',
          },
          {
            at: 70,
            label: 'People stand in a garden',
          },
        ],
      },
      {
        kind: 'text',
        summary: '3 sample descriptions added as drafts.',
      },
    ],
  },
  {
    no: 62,
    name: 'Things in films',
    shows: 'Finds objects and events, like weddings, cars and Christmas trees.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        heading: 'Things in the film',
        frames: ['film_k0', 'film_k1', 'film_k2', 'film_k3', 'film_k4', 'film_k5'],
        lengthSec: 30,
        tracks: [
          {
            name: 'Things',
            items: [
              {
                at: 1,
                len: 6,
                label: 'Cups',
              },
              {
                at: 11,
                len: 5,
                label: 'Red wagon',
              },
              {
                at: 20,
                len: 8,
                label: 'Cake',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    no: 63,
    name: 'Place clues',
    shows: 'Signs and landmarks that hint where a film was made.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'gweedore',
        items: [
          {
            title: 'Stone cottage with a turf roof',
            reason: 'A rural building style; not proof of a place',
            sure: 'medium',
          },
          {
            title: 'Hills and water behind',
            reason: 'Could match several coasts',
            sure: 'medium',
          },
          {
            title: 'A painted shop name',
            reason: 'Worth checking in a directory',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 64,
    name: 'Film dating',
    shows: 'Reads codes on the film edge and other clues to date a reel.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'film_k0',
        items: [
          {
            title: 'Edge code symbols',
            reason: 'Suggests a range of years for the film stock',
            sure: 'medium',
          },
          {
            title: 'Car shapes in frame',
            reason: 'Not earlier than that model',
            sure: 'medium',
          },
          {
            title: 'Clothing',
            reason: 'A weak clue on its own',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 65,
    name: 'Names & places heard',
    shows: 'Spoken names and places link to people and the map.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Names and places heard',
        lengthSec: 240,
        seed: 65,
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
        tags: [
          {
            at: 40,
            label: 'ash tree',
            type: 'place',
          },
          {
            at: 130,
            label: 'Patrick',
            type: 'person',
          },
          {
            at: 130,
            label: 'Boston',
            type: 'place',
          },
        ],
      },
    ],
  },
  {
    no: 66,
    name: 'Sound moments',
    shows: 'Finds laughter, singing, bells and clocks.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 138,
        seed: 66,
        marks: [
          {
            at: 12,
            label: 'Laughter',
          },
          {
            at: 40,
            label: 'Singing',
          },
          {
            at: 65,
            label: 'A bell',
          },
          {
            at: 108,
            label: 'A clock striking',
          },
        ],
      },
      {
        kind: 'text',
        summary: '4 sample moments marked.',
      },
    ],
  },
  {
    no: 67,
    name: 'Song finder',
    shows: 'Names songs and hymns that are sung or hummed.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Songs and hymns',
        lengthSec: 240,
        seed: 67,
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
        tags: [
          {
            at: 196,
            label: 'A hymn (title example)',
            type: 'song',
          },
        ],
        lanes: true,
      },
    ],
  },
  {
    no: 68,
    name: 'Old words explained',
    shows: 'Archaic words, abbreviations and phrases explained.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'Old words explained',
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
        notes: [
          {
            term: 'care of',
            meaning: 'deliver through this person',
          },
          {
            term: 'shilling',
            meaning: 'one twentieth of a pound',
          },
          {
            term: 'inst.',
            meaning: 'of this month',
          },
        ],
      },
    ],
  },
  {
    no: 69,
    name: 'Will and deed explainer',
    shows: 'Who inherits what, with the relationships added.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        heading: 'Who inherits what',
        picture: 'census',
        lines: [
          {
            text: 'I leave to my wife Ellen the house,',
          },
          {
            text: 'to my son Patrick the two fields,',
          },
          {
            text: 'and to my daughter Bridget five pounds.',
          },
        ],
        facts: [
          {
            label: 'Wife',
            value: 'Ellen: the house',
            sure: 'high',
          },
          {
            label: 'Son',
            value: 'Patrick: two fields',
            sure: 'high',
          },
          {
            label: 'Daughter',
            value: 'Bridget: five pounds',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 70,
    name: 'Place time machine',
    shows: 'A place’s name and boundary at the time of the record.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'donegal',
        items: [
          {
            title: 'Name at the time of the record',
            reason: 'A sample townland, as then spelled',
            sure: 'medium',
          },
          {
            title: 'Boundary then',
            reason: 'Part of a sample parish',
            sure: 'medium',
          },
          {
            title: 'Name today',
            reason: 'Same place, new spelling',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 71,
    name: 'Photo dating with reasons',
    shows: 'A date range from format, studio, clothing and objects.',
    ai: true,
    blocks: [
      {
        kind: 'faces',
        picture: 'home1946',
        marks: [
          {
            x: 73,
            y: 36,
            label: 'Radio',
            state: 'clue',
            detail: 'A cabinet radio of the 1930s or 1940s',
          },
          {
            x: 26,
            y: 46,
            label: 'Dress',
            state: 'clue',
            detail: 'Shoulder line typical of the 1940s',
          },
          {
            x: 40,
            y: 20,
            label: 'Wallpaper',
            state: 'clue',
            detail: 'Large floral paper',
          },
        ],
        range: {
          min: 1900,
          max: 1980,
          from: 1940,
          to: 1950,
        },
      },
    ],
  },
  {
    no: 72,
    name: 'Studio and photographer finder',
    shows: 'The studio stamp gives the town and years it was active.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'lady',
        items: [
          {
            title: 'Stamp: a sample studio name',
            reason: 'Listed in a sample town',
            sure: 'medium',
          },
          {
            title: 'Years the studio was active',
            reason: 'A range, to be confirmed in a directory',
            sure: 'medium',
          },
          {
            title: 'Card mount style',
            reason: 'Fits the same years',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 73,
    name: 'Photo format identifier',
    shows: 'Daguerreotype, tintype, carte de visite, cabinet card or snapshot.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'soldier',
        facts: [
          {
            label: 'Format',
            value: 'Tintype',
            sure: 'medium',
          },
          {
            label: 'Not likely',
            value: 'Daguerreotype',
            sure: 'low',
          },
          {
            label: 'Period',
            value: '1860 to 1890',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 74,
    name: 'Objects as clues',
    shows: 'Cars, radios and shop signs help date a photo.',
    ai: true,
    blocks: [
      {
        kind: 'faces',
        picture: 'donegal',
        marks: [
          {
            x: 60,
            y: 52,
            label: 'Cart',
            state: 'clue',
            detail: 'Horse-drawn outside car',
          },
          {
            x: 16,
            y: 60,
            label: 'Clothing',
            state: 'clue',
            detail: 'Long skirts and shawl',
          },
          {
            x: 30,
            y: 26,
            label: 'Thatch',
            state: 'clue',
            detail: 'Roped thatch roof',
          },
        ],
        range: {
          min: 1850,
          max: 1950,
          from: 1880,
          to: 1914,
        },
      },
    ],
  },
  {
    no: 75,
    name: 'Uniforms and insignia',
    shows: 'Military branch, rank and era recognised.',
    ai: true,
    blocks: [
      {
        kind: 'faces',
        picture: 'wac',
        marks: [
          {
            x: 30,
            y: 36,
            label: 'Cap',
            state: 'clue',
            detail: 'Garrison cap',
          },
          {
            x: 52,
            y: 54,
            label: 'Jacket',
            state: 'clue',
            detail: 'Service uniform with patch',
          },
        ],
      },
      {
        kind: 'text',
        facts: [
          {
            label: 'Service',
            value: 'Army, 1940s',
            sure: 'medium',
          },
          {
            label: 'Rank',
            value: 'Not readable at this size',
            sure: 'low',
          },
        ],
      },
    ],
  },
];
