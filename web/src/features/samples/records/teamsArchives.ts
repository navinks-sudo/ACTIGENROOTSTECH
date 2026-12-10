// Teams and archives: prepared examples, one for each feature number (152 to 161). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const TEAMS_ARCHIVES: readonly SampleData[] = [
  {
    no: 152,
    name: 'Bulk processing',
    shows: 'Thousands of pages or hours of sound in one go.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'microfilm',
        summary: 'Sample plan: 3 reels, run overnight, failures listed in the morning. Real bulk reading is under Batches and exports.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Pages are counted before a price',
            state: 'done',
          },
          {
            text: 'One failed page does not stop the rest',
            state: 'done',
          },
          {
            text: 'Hours of sound are split into parts',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 153,
    name: 'Check queue',
    shows: 'One list of everything that needs a human look.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'census',
        items: [
          {
            title: 'Unsure surname on a census sheet',
            reason: 'Sureness low',
            sure: 'medium',
          },
          {
            title: 'Two dates disagree',
            reason: 'Sureness medium',
            sure: 'medium',
          },
          {
            title: 'A face with no name',
            reason: 'Needs permission first',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 154,
    name: 'Volunteers',
    shows: 'Invite volunteers to check readings.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'ellis',
        summary: 'Draft ready. Real checker invitations are under People with access.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Volunteers see only their batch',
            state: 'on',
          },
          {
            text: 'Hide personal details',
            state: 'on',
          },
          {
            text: 'A second person checks',
            state: 'off',
          },
        ],
      },
    ],
  },
  {
    no: 155,
    name: 'Client projects',
    shows: 'Cases, tasks and reports for researchers.',
    ai: false,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'census',
        items: [
          {
            title: 'Case: a sample family line',
            reason: 'Next: find a marriage entry',
            sure: 'medium',
          },
          {
            title: 'Report due for a client',
            reason: '2 statements still without proof',
            sure: 'medium',
          },
          {
            title: 'Archive visit',
            reason: '3 references to request',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 156,
    name: 'Big collection view',
    shows: 'Browse huge collections as picture walls.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'store',
        summary: 'Preview wall of sample pictures.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Zoom from the whole collection to one item',
            state: 'done',
          },
          {
            text: 'Filter by year or series',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 157,
    name: 'Connect your systems',
    shows: 'Link your catalogue or website to your archive.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'archive',
        summary: 'Sample test only: no outside system was contacted.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Send catalogue records',
            state: 'on',
          },
          {
            text: 'Receive image links',
            state: 'off',
          },
          {
            text: 'Only checked records',
            state: 'on',
          },
        ],
      },
    ],
  },
  {
    no: 158,
    name: 'Your own brand',
    shows: 'Your collection on your own website, under your name.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'archive',
        summary: 'Preview of a collection page under your own name.',
      },
      {
        kind: 'checklist',
        heading: 'What goes into it',
        items: [
          {
            text: 'Your name and colour',
            state: 'done',
          },
          {
            text: 'Only items marked public',
            state: 'done',
          },
          {
            text: 'Sources on every item',
            state: 'done',
          },
        ],
      },
    ],
  },
  {
    no: 159,
    name: 'Catalogue record',
    shows: 'Fills in archive catalogue fields for each film.',
    ai: true,
    blocks: [
      {
        kind: 'suggestions',
        picture: 'film_k0',
        items: [
          {
            title: 'Title: a street scene',
            reason: 'Draft from the film’s own signs',
            sure: 'medium',
          },
          {
            title: 'Date: a range of years',
            reason: 'From edge codes and clothing',
            sure: 'medium',
          },
          {
            title: 'Rights: unknown',
            reason: 'Left for the cataloguer',
            sure: 'medium',
          },
        ],
      },
    ],
  },
  {
    no: 160,
    name: 'Connect your AI',
    shows: 'Use an assistant you already have to answer from your checked records, with sources. Nothing is connected in this example.',
    ai: true,
    blocks: [
      {
        kind: 'text',
        picture: 'archive',
        summary: 'Sample answer with its source: “The 1911 sheet lists five people (sheet 4).” No assistant is connected.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Share only checked records',
            state: 'on',
          },
          {
            text: 'Every answer names its source',
            state: 'on',
          },
          {
            text: 'Read only',
            state: 'on',
          },
        ],
      },
    ],
  },
  {
    no: 161,
    name: 'Bring your own AI key',
    shows: 'Heavy AI use billed to your own AI account.',
    ai: false,
    blocks: [
      {
        kind: 'text',
        picture: 'microfilm',
        summary: 'Nothing was stored. A real key would be entered once, kept encrypted and never shown again.',
      },
      {
        kind: 'checklist',
        heading: 'Sample settings',
        items: [
          {
            text: 'Bill heavy AI use to our account',
            state: 'off',
          },
          {
            text: 'Stop at a monthly ceiling',
            state: 'on',
          },
        ],
      },
    ],
  },
];
