// Discover: prepared examples, one for each feature number (96 to 105). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const DISCOVER: readonly SampleData[] = [
  {
    no: 96,
    name: 'Ask your archive',
    shows: 'Ask in your own words. Every answer shows its source.',
    ai: false,
    blocks: [
      {
        kind: 'report',
        heading: 'An answer with its sources',
        sections: [
          {
            heading: 'Question',
            body: 'When did Patrick leave for Boston?',
          },
          {
            heading: 'Answer',
            body: 'The tape says spring 1902; the passenger list shows 14 October 1903. The list is the stronger source.',
            cites: ['Tape 3 at 2:10: “He went in the spring.”', 'Passenger list: 14 October 1903'],
          },
        ],
      },
    ],
  },
  {
    no: 97,
    name: 'Search by meaning',
    shows: 'Finds what you mean, not just the words you type.',
    ai: false,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'archive',
        items: [
          {
            title: 'You typed: “leaving home to find work”',
            reason: 'A letter that says “I am going over to look for a place”',
            sure: 'medium',
          },
          {
            title: 'A ticket stub',
            reason: 'Same journey, no matching words',
            sure: 'medium',
          },
          {
            title: 'A diary line',
            reason: 'Mentions the boat and the job',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 98,
    name: 'Search by face',
    shows: 'Every photo and film moment with one person.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        heading: 'Every moment with one person',
        items: [
          {
            title: 'Person A, portrait',
            reason: 'Only shown for people who agreed.',
            sure: 'medium',
            source: 'Photo',
            picture: 'sisters',
          },
          {
            title: 'Person A, garden',
            reason: 'Possible match, please check.',
            sure: 'medium',
            source: 'Photo',
            picture: 'mother',
          },
          {
            title: 'Person A, film at 0:10',
            reason: 'Possible match, please check.',
            sure: 'medium',
            source: 'Home movie',
            picture: 'film_k1',
          },
        ],
      },
    ],
  },
  {
    no: 99,
    name: 'Life timeline',
    shows: 'One life as a timeline: each event with its record, and how sure it is.',
    ai: false,
    blocks: [
      {
        kind: 'timeline',
        heading: 'Nora Walsh (sample)',
        items: [
          {
            year: 1880,
            label: 'Born in Eastbourne',
            detail: 'About March',
            source: '1900 census',
            sure: 'medium',
          },
          {
            year: 1899,
            label: 'Arrives in New York',
            detail: 'Alone, aged 19',
            source: 'Passenger list, 1899',
            sure: 'medium',
          },
          {
            year: 1903,
            label: 'Marries James',
            detail: 'St. Louis',
            source: 'Wedding portrait',
            sure: 'high',
          },
          {
            year: 1913,
            label: 'Runs the family store',
            detail: 'With James',
            source: 'Store photograph',
            sure: 'medium',
          },
          {
            year: 1918,
            label: 'Keeps a soldier’s postcard',
            detail: 'In her biscuit tin',
            source: 'Postcard from France',
            sure: 'high',
          },
          {
            year: 1960,
            label: 'Dies in St. Louis',
            detail: 'Remembered by Edward on tape',
            source: 'Death certificate',
            sure: 'high',
          },
        ],
      },
    ],
  },
  {
    no: 100,
    name: 'Records on a map',
    shows: 'Places from the records on a sketch map, joined in the order of the journey.',
    ai: false,
    blocks: [
      {
        kind: 'map',
        heading: 'Where the Walsh family lived (sketch, not to scale)',
        points: [
          {
            label: 'Gweedore',
            x: 72,
            y: 20,
            year: '1878',
            detail: 'James is baptised here',
            sure: 'high',
          },
          {
            label: 'Eastbourne',
            x: 84,
            y: 40,
            year: '1880',
            detail: 'Nora is born here',
            sure: 'medium',
          },
          {
            label: 'New York',
            x: 26,
            y: 40,
            year: '1899',
            detail: 'Nora arrives, aged 19',
            sure: 'medium',
          },
          {
            label: 'St. Louis',
            x: 14,
            y: 56,
            year: '1903',
            detail: 'James and Nora marry and run a store',
            sure: 'high',
          },
        ],
        route: ['Eastbourne', 'New York', 'St. Louis'],
      },
    ],
  },
  {
    no: 101,
    name: 'Jump to the moment',
    shows: 'A search result plays from that exact second.',
    ai: false,
    blocks: [
      {
        kind: 'sound',
        heading: 'Jump to the moment',
        lengthSec: 240,
        seed: 101,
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
        heading: 'Found: “Patrick”',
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
        find: 'Patrick',
      },
    ],
  },
  {
    no: 102,
    name: 'Ask this film',
    shows: 'Ask a question and jump to the moment in the film.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        heading: 'Ask this film',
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
        ],
        questions: [
          {
            q: 'When does the cake come out?',
            a: 'Near the end, at 0:20.',
            at: 20,
          },
          {
            q: 'Is there a wagon?',
            a: 'Yes, a red wagon around 0:11.',
            at: 11,
          },
        ],
      },
    ],
  },
  {
    no: 103,
    name: 'Next questions',
    shows: 'Suggests what to ask living relatives next.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'elder',
        items: [
          {
            title: '“Who was the man beside the cart?”',
            reason: 'He appears in two photos with no name',
            sure: 'medium',
          },
          {
            title: '“Did the family move in 1911?”',
            reason: 'Two records give different streets',
            sure: 'medium',
          },
          {
            title: '“What was your grandmother’s maiden name?”',
            reason: 'Not in any record yet',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 104,
    name: 'Timeline gap finder',
    shows: 'Spans of a life with no record, each with a reason and a place to look next.',
    ai: false,
    blocks: [
      {
        kind: 'timeline',
        heading: 'James Walsh, 1878 to 1951: where are the gaps?',
        items: [
          {
            year: 1878,
            label: 'Baptism, Gweedore',
            detail: 'Ireland',
            source: 'Parish entry',
            sure: 'high',
          },
          {
            year: 1896,
            label: 'Passenger list',
            detail: 'Crosses to America',
            source: 'Passenger list, 1896',
            sure: 'medium',
          },
          {
            year: 1903,
            label: 'Marriage, St. Louis',
            detail: 'With Nora',
            source: 'Wedding portrait',
            sure: 'high',
          },
          {
            year: 1910,
            label: '1910 census',
            detail: 'Dodier Street',
            source: '1910 census',
            sure: 'high',
          },
          {
            year: 1913,
            label: 'Store photograph',
            detail: 'The family store',
            source: 'Photograph',
            sure: 'medium',
          },
          {
            year: 1951,
            label: 'Death',
            detail: 'St. Louis',
            source: 'Death entry',
            sure: 'high',
          },
        ],
        gaps: [
          {
            from: 1878,
            to: 1896,
            hint: '18 years with no record. He was in Ireland as a boy. Try the 1901 census of Ireland for his parents’ household, and school registers for Gweedore.',
          },
          {
            from: 1913,
            to: 1951,
            hint: 'After 1913: few records. Try the 1920, 1930 and 1940 U.S. censuses, city directories for Dodier Street, and his draft card (1917 to 1918).',
          },
        ],
      },
    ],
  },
  {
    no: 105,
    name: 'Brick-wall breaker',
    shows: 'Four searches for James Walsh’s parents, each with the reason it is worth doing.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        heading: 'Brick wall: who were James Walsh’s parents?',
        items: [
          {
            title: 'Irish civil birth registers, 1878, County Donegal',
            reason:
              'His baptism is from Gweedore in 1878, and civil birth registration began in Ireland in 1864, so a birth entry naming both parents should exist.',
            sure: 'high',
          },
          {
            title: '1901 census of Ireland, Gweedore area',
            reason:
              'His parents and younger siblings may still be at home. Edward said “the wind could take the roof off a church”, so look for a coastal townland.',
            sure: 'medium',
          },
          {
            title: 'His 1903 marriage record, full copy',
            reason: 'U.S. marriage records often name the parents of the groom. The archive only has the photo, not the record itself.',
            sure: 'high',
          },
          {
            title: 'Ship from Derry, 1896',
            reason: 'Passenger lists sometimes give the nearest relative left behind in Ireland.',
            sure: 'medium',
          },
        ],
      },
    ],
  },
];
