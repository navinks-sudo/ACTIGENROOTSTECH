// Make it clear: prepared examples, one for each feature number (14 to 36). All content is made up or taken from public-domain sample pictures.
import type { SampleData } from '../types.ts';

export const MAKE_IT_CLEAR: readonly SampleData[] = [
  {
    no: 14,
    name: 'Page cleaner',
    shows: 'Removes stains, fading and show-through.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        heading: 'Cleaned page',
        before: 'postcard',
        after: 'postcard_reveal',
        beforeLabel: 'Page as scanned',
        afterLabel: 'Cleaned copy',
        changes: ['Stains and yellowing reduced', 'Ink left exactly as written'],
        kept: ['The original scan is kept untouched'],
      },
    ],
  },
  {
    no: 15,
    name: 'Microfilm rescue',
    shows: 'Brings faded, scratched film frames back to life.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'microfilm',
        after: {
          tone: 'clean',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Fading lifted', 'Scratch lines reduced', 'Frame edges kept', 'Original frame kept'],
        kept: ['The original is always kept as it was'],
        note: 'Scratches and fading reduced on the copy.',
      },
    ],
  },
  {
    no: 16,
    name: 'Photo repair',
    shows: 'Fixes tears, scratches and fading.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'lady',
        after: 'lady_fixed',
        beforeLabel: 'Before',
        afterLabel: 'After',
        note: 'Spots removed. Prepared earlier on this sample picture with ordinary image processing.',
      },
    ],
  },
  {
    no: 17,
    name: 'Photo colour',
    shows: 'Adds colour to old photos, clearly marked as AI.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'wedding',
        after: {
          tone: 'colour',
        },
        beforeLabel: 'Original',
        afterLabel: 'Colour added',
        note: 'Illustration of colouring made with a screen tint. Marked as added colour.',
      },
    ],
  },
  {
    no: 18,
    name: 'Sound clean-up',
    shows: 'Removes hiss and hum from old tapes.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Hiss and hum',
        lengthSec: 240,
        seed: 18,
        cleaned: {
          fault: 'hiss',
          before: 'Steady hiss and hum under every word',
          after: 'Hiss lowered, the voices kept as they were',
        },
      },
    ],
  },
  {
    no: 19,
    name: 'Film clean-up',
    shows: 'Steadies shaky, flickering home movies.',
    ai: true,
    blocks: [
      {
        kind: 'scenes',
        heading: 'Steadier, less flicker',
        frames: ['film_k0', 'film_k1', 'film_k2', 'film_k3', 'film_k4', 'film_k5'],
        lengthSec: 30,
        steadied: true,
      },
    ],
  },
  {
    no: 20,
    name: 'Before & after',
    shows: 'Slide to compare the original and the repair.',
    ai: false,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'lady_dust',
        after: 'lady_fixed',
        beforeLabel: 'Before',
        afterLabel: 'After',
        note: 'Drag to compare. Marked spots on one side, removed on the other.',
      },
    ],
  },
  {
    no: 21,
    name: 'Speed & pitch fix',
    shows: 'Fixes tapes that ran too fast, too slow or wobbled.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 110,
        seed: 21,
        marks: [
          {
            at: 5,
            label: 'Voice sounds high: tape ran fast',
          },
          {
            at: 48,
            label: 'Pitch wobbles',
          },
          {
            at: 80,
            label: 'Steady again',
          },
        ],
      },
      {
        kind: 'text',
        summary: 'Sample copy made at the corrected speed.',
      },
    ],
  },
  {
    no: 22,
    name: 'Crackle & dropout repair',
    shows: 'Fills gaps and removes clicks on worn tapes and records.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        heading: 'Clicks and gaps',
        lengthSec: 240,
        seed: 22,
        cleaned: {
          fault: 'clicks',
          before: 'Clicks and short gaps in the sound',
          after: 'Clicks filled, gaps left honest',
        },
      },
    ],
  },
  {
    no: 23,
    name: 'Voices from music',
    shows: 'Turns down the TV or music behind a voice.',
    ai: true,
    blocks: [
      {
        kind: 'sound',
        lengthSec: 87,
        seed: 23,
        marks: [
          {
            at: 3,
            label: 'Radio playing behind',
          },
          {
            at: 22,
            label: 'A woman speaks over it',
          },
          {
            at: 57,
            label: 'A door closes',
          },
        ],
      },
      {
        kind: 'text',
        summary: 'Sample copy made with the music lower.',
      },
    ],
  },
  {
    no: 24,
    name: 'Damage map',
    shows: 'Shows scratches, dust and flicker in a film, then fixes them.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'film_k1',
        after: {
          tone: 'clean',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['2 long scratches', '14 specks of dust', 'Flicker across 3 seconds'],
        kept: ['The original is always kept as it was'],
        note: 'Marked scratches and dust repaired on the copy.',
      },
    ],
  },
  {
    no: 25,
    name: 'Sharper film',
    shows: 'Sharper picture and smoother motion for old film.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'film_k2',
        after: {
          tone: 'sharp',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Edges firmer', 'Motion smoother', 'Grain kept'],
        kept: ['The original is always kept as it was'],
        note: 'Sharper copy made. Detail is not invented.',
      },
    ],
  },
  {
    no: 26,
    name: 'Faded ink revealer',
    shows: 'Brings back pale ink and pencil. The words are never changed.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'census',
        after: 'census_reveal',
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Pencil notes darker', 'Pale columns readable', 'Words unchanged'],
        kept: ['The original is always kept as it was'],
        note: 'Pale strokes darkened. No word was changed.',
      },
    ],
  },
  {
    no: 27,
    name: 'Stain and yellowing removal',
    shows: 'Cleans stains, foxing and yellowing without touching the ink.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'postcard',
        after: {
          tone: 'clean',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Foxing spots reduced', 'Paper tone evened', 'Ink untouched'],
        kept: ['The original is always kept as it was'],
        note: 'Yellowing and spots reduced; ink untouched.',
      },
    ],
  },
  {
    no: 28,
    name: 'Page flattening',
    shows: 'Straightens curved pages from phone photos of books.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'census',
        after: {
          tone: 'flat',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Lines made level', 'Inner margin opened'],
        kept: ['The original is always kept as it was'],
        note: 'Curve straightened on the copy.',
      },
    ],
  },
  {
    no: 29,
    name: 'Shadow and glare removal',
    shows: 'Removes hand shadows and flash glare from phone shots.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'postcard',
        after: {
          tone: 'brighter',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Shadow along the lower edge', 'Glare spot near the stamp'],
        kept: ['The original is always kept as it was'],
        note: 'Hand shadow and glare reduced.',
      },
    ],
  },
  {
    no: 30,
    name: 'Fold and tear repair',
    shows: 'Flattens folds; missing text is marked, never guessed.',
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
        changes: ['2 folds flattened', '1 tear marked as missing'],
        kept: ['The original is always kept as it was'],
        note: 'Folds flattened. A torn corner is marked missing, not filled.',
      },
    ],
  },
  {
    no: 31,
    name: 'Small-print sharpening',
    shows: 'Makes tiny directory and census writing legible.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'census',
        after: {
          tone: 'sharp',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Narrow columns firmer', 'Doubtful letters stay doubtful'],
        kept: ['The original is always kept as it was'],
        note: 'Small writing is easier to see on the copy.',
      },
    ],
  },
  {
    no: 32,
    name: 'Edit by prompt',
    shows: 'Type what to fix; a labelled copy is made and the original kept.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'lady_dust',
        after: 'lady_fixed',
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Your words are kept with the copy', 'The label cannot be removed'],
        kept: ['The original is always kept as it was'],
        note: 'A copy labelled “edited by request” was made. The original is kept.',
      },
    ],
  },
  {
    no: 33,
    name: 'Spot and foxing removal',
    shows: 'Spots removed from photos; faces are protected.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'lady_dust',
        after: 'lady_fixed',
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Spots in the background removed', 'Face area protected'],
        kept: ['The original is always kept as it was'],
        note: 'Spots removed away from the face. Face left as it was.',
      },
    ],
  },
  {
    no: 34,
    name: 'Colour from records',
    shows: 'Colours taken from what records describe, not guessed.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'sisters',
        after: {
          tone: 'colour',
        },
        beforeLabel: 'Original',
        afterLabel: 'Copy',
        changes: ['Dress: “blue”, from a sample letter', 'Everything else left grey', 'Labelled as coloured'],
        kept: ['The original is always kept as it was'],
        note: 'Only colours named in a record were applied; the rest stays grey.',
      },
    ],
  },
  {
    no: 35,
    name: 'Tintype and plate correction',
    shows: 'A tintype that reads back to front, shown the right way round on a copy.',
    ai: true,
    blocks: [
      {
        kind: 'sideBySide',
        heading: 'Mirror reversal corrected',
        left: {
          title: 'As scanned',
          picture: 'soldier',
          caption: 'A tintype is a mirror image: the buttons and the writing run the wrong way.',
        },
        right: {
          title: 'Corrected copy',
          picture: 'soldier',
          tone: 'mirror',
          caption: 'Flipped to read the right way round. The original scan is kept.',
        },
        label: 'Copy',
      },
      {
        kind: 'checklist',
        heading: 'What the copy did',
        items: [
          {
            text: 'Mirror reversal corrected',
            state: 'done',
          },
          {
            text: 'Negative turned positive (glass plates only)',
            state: 'off',
          },
        ],
      },
    ],
  },
  {
    no: 36,
    name: 'Photo upscale',
    shows: 'Small snapshots enlarged for printing.',
    ai: true,
    blocks: [
      {
        kind: 'beforeAfter',
        before: 'elder',
        after: {
          tone: 'sharp',
        },
        beforeLabel: 'Original',
        afterLabel: 'Enlarged',
        note: 'Illustration of enlargement: a screen zoom, not a real upscale.',
      },
    ],
  },
];
