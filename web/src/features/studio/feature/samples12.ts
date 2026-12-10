// Made by scripts/make-studio-samples.ts from the design boards. Do not edit by hand.
// Sample words and pictures for the S12 pages. Every number in it is an example.
import type { FeatureSample } from './sample.ts';

export const S12: Record<number, FeatureSample> = {
  '4': {
    no: 4,
    title: 'Turn a microfilm reel into pages',
    sub: 'Studio view: settings, scores and steps. How frames are found on the reel and which ones were skipped.',
    module: '',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'microfilm.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'FRAMES CUT FROM THE REEL', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: '1', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: '2', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: '3', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Blank', small: false, strong: false },
                      { t: 'text', text: '4', small: true, strong: false },
                      { t: 'text', text: 'Skipped', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                ],
              },
              {
                t: 'text',
                text: 'Sample: a public-domain photo of a reader, and frames made on screen from sample pages. Numbers are examples.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Reel', value: 'Reel 7: parish records (example)', off: false },
                  { t: 'toggle', label: 'Skip blank frames', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Frames found', small: true, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '412', small: true, strong: false },
                    ],
                  },
                  { t: 'kv', label: 'Blank frames skipped', value: '9 (example)', tag: '', tone: 'plain' },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Turn this reel into pages', primary: true, off: false },
                  { t: 'button', label: 'Pause', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Treat a frame as blank below', mode: 'Manual', value: '0.08', pct: 8, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'slider', label: 'Tell frames apart when the gap is darker than', mode: 'Manual', value: '0.35', pct: 35, off: false },
            ],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Straighten every frame', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Reading style', value: 'Standard', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Frames found', '0', '412'], tag: 'better', tone: 'ok' },
        { cells: ['Blank frames skipped', '0', '9'], tag: 'better', tone: 'ok' },
        { cells: ['Frames straightened', '0', '403'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the reel scan', detail: '412 frames', secs: '45 s', state: 'done' },
      { label: 'Cut it into frames', detail: '412 cut', secs: '30 s', state: 'done' },
      { label: 'Skip blank frames', detail: '9 skipped', secs: '2 s', state: 'done' },
      { label: 'Straighten every frame', detail: '403 straightened', secs: '60 s', state: 'done' },
      { label: 'Make the pages', detail: '403 pages', secs: '20 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '10': {
    no: 10,
    title: 'Sort a shoebox of mixed scans',
    sub: 'Studio view: settings, scores and steps. How each file was given a type and which ones were left for a person.',
    module: 'All 8',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Partly · sorts a batch by record type',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: '8 files dropped in (example)', small: true, strong: true },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'census.webp', pos: '50% 20%', filter: '', overlay: '' } },
              { t: 'text', text: 'Census page', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'postcard.webp', pos: '50% 50%', filter: '', overlay: '' } },
              { t: 'text', text: 'Letter or card', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'soldier.webp', pos: '50% 14%', filter: '', overlay: '' } },
              { t: 'text', text: 'Photo', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'wedding.webp', pos: '50% 25%', filter: '', overlay: '' } },
              { t: 'text', text: 'Photo', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          { t: 'chips', options: ['All 8', 'Photos 5', 'Letters and cards 1', 'Census pages 1', 'Not sure 1'], on: [0], off: false },
          {
            t: 'text',
            text: 'Sample files: public-domain pictures. The types shown are examples of what the sorter does.',
            small: true,
            strong: false,
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Put each type in its own folder', on: true, off: false },
              { t: 'select', label: 'Add the sorted files to', value: 'Shoebox from the attic', off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'The sorting is a suggestion. Drag any file to another group and we remember your choice. Nothing is deleted.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Sort these 8 files', primary: true, off: false },
              { t: 'button', label: 'Undo the sorting', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Ask a person when we are less sure than', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Types to choose from', value: 'Photo, letter, census page, certificate, other', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Keep pages of one document together', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Reading style', value: 'Standard', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Files with a type', '0', '7'], tag: 'better', tone: 'ok' },
        { cells: ['Files left for a person', '8', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Folders made', '0', '4'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Look at each file', detail: '8 files', secs: '4 s', state: 'done' },
      { label: 'Guess the type', detail: '7 sure, 1 not sure', secs: '3 s', state: 'warn' },
      { label: 'Keep pages together', detail: 'No multi-page items', secs: '1 s', state: 'done' },
      { label: 'Make the folders', detail: '4 folders', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '12': {
    no: 12,
    title: 'Split an album page into photos',
    sub: 'Studio view: settings, scores and steps. How photos on a page are found and straightened.',
    module: 'Find the photos for me',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Partly · simple rectangular photos',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
          { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
          { t: 'image', pic: { src: 'picnic1946.webp', pos: '', filter: '', overlay: '' } },
          { t: 'image', pic: { src: 'home1946.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '1', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '2', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '3', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '4', small: false, strong: false },
          { t: 'text', text: 'ALBUM PAGE 4 (SAMPLE)', small: false, strong: false },
          { t: 'text', text: 'Sample: an album page made on screen from four public-domain pictures.', small: true, strong: false },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'sisters.webp', pos: '50% 50%', filter: '', overlay: '' } },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Photo 1: two girls', small: false, strong: true },
                      { t: 'text', text: 'Straightened a little (example)', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Found', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'wedding.webp', pos: '50% 50%', filter: '', overlay: '' } },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Photo 2: a couple', small: false, strong: true },
                      { t: 'text', text: 'Straightened a little (example)', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Found', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'picnic1946.webp', pos: '50% 50%', filter: '', overlay: '' } },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Photo 3: a family on a hill', small: false, strong: true },
                      { t: 'text', text: 'Already straight', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Found', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Find the photos for me', 'I will draw the boxes'], on: [0], off: false },
              { t: 'toggle', label: 'Straighten tilted photos', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Photos found', value: '4 (example)', tag: '', tone: 'plain' },
              { t: 'text', text: 'Check the boxes. Drag a corner if one is wrong, or add a box we missed.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save 4 separate photos', primary: true, off: false },
              { t: 'button', label: 'Add a box', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Smallest photo to find', mode: 'Manual', value: '12% of the page', pct: 12, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Straighten only if tilted more than', mode: 'Manual', value: '1 degree', pct: 40, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Shape of a photo', value: 'Any four-sided shape', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Join two photos that touch', on: false, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Photos found', '0', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Boxes that overlap', '2', '0'], tag: 'better', tone: 'ok' },
        { cells: ['Photos straightened', '0', '3'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Clean the page', detail: 'Page edge shadow lowered', secs: '2 s', state: 'done' },
      { label: 'Find photo edges', detail: '4 photos', secs: '3 s', state: 'done' },
      { label: 'Straighten each photo', detail: '3 straightened', secs: '2 s', state: 'done' },
      { label: 'Save each photo', detail: '4 files, page kept', secs: '2 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '16': {
    no: 16,
    title: 'Fix tears, scratches and fading',
    sub: 'Studio view: settings, scores and steps. Strength, protected areas and the steps for one repair.',
    module: '',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · needs the image GPU',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'compare',
            before: {
              src: 'wedding.webp',
              pos: '50% 30%',
              filter: 'sepia(.9) saturate(1.8) brightness(.78) contrast(.92)',
              overlay:
                'radial-gradient(circle at 22% 30%,rgba(110,60,15,.6) 0 7%,transparent 15%),radial-gradient(circle at 72% 64%,rgba(100,55,12,.55) 0 9%,transparent 17%),radial-gradient(circle at 48% 12%,rgba(125,75,22,.45) 0 5%,transparent 11%),radial-gradient(circle at 86% 22%,rgba(110,60,15,.4) 0 4%,transparent 10%)',
            },
            after: { src: 'wedding.webp', pos: '50% 30%', filter: '', overlay: '' },
            beforeLabel: 'Damaged',
            afterLabel: 'Repaired',
          },
          {
            t: 'text',
            text: 'Sample: a public-domain portrait, with damage added on screen for the before side. The repair is an example.',
            small: true,
            strong: false,
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'seg', options: ['Gentle', 'Medium', 'Strong'], on: 1, off: false },
                  { t: 'toggle', label: 'Keep faces exactly as they are', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Marks found and fixed', value: '23 (example)', tag: '', tone: 'plain' },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Repaired copy', small: false, strong: true },
                          { t: 'text', text: 'Marked "Repaired by the app". Original kept.', small: true, strong: false },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Keep this repair', primary: true, off: false },
                  { t: 'button', label: 'Try a different strength', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Repair mode', value: 'Careful', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Smallest mark to fix', mode: 'Manual', value: '3 px', pct: 30, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Fill strength', mode: 'Manual', value: 'Medium', pct: 55, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Do not touch faces', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Marks found', '0', '23'], tag: 'better', tone: 'ok' },
        { cells: ['Scratches left', '9', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Face area changed', '0%', '0%'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the damage', detail: '23 marks', secs: '4 s', state: 'done' },
      { label: 'Fill the gaps', detail: '23 filled', secs: '21 s', state: 'done' },
      { label: 'Check faces are unchanged', detail: 'Faces unchanged', secs: '2 s', state: 'done' },
      { label: 'Save as a new copy', detail: 'Version 2', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '17': {
    no: 17,
    title: 'Add colour to an old photo',
    sub: 'Studio view: settings, scores and steps. Colour style and strength; the AI-made label is always on.',
    module: '',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · only when asked, needs the GPU',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'sisters.webp', pos: '50% 40%', filter: '', overlay: '' } },
              { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'A colour copy appears here', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'BEFORE IT IS MADE', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The picture is marked "AI-made" on it and in its details', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Colours are a guess, not how it really looked', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['Natural', 'Warm', 'Soft'], on: 0, off: false },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'How strong the colour is', mode: 'Manual', value: 'Medium', pct: 55, off: false }],
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make a colour copy', primary: true, off: false },
              { t: 'button', label: 'Try warmer colours', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Colour style', value: 'Natural', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Colour strength', mode: 'Manual', value: '0.55', pct: 55, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Skin tones', mode: 'Manual', value: 'Gentle', pct: 35, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Always add the AI-made label', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Colour copies made', '0', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Label present', 'No', 'Yes'], tag: 'better', tone: 'ok' },
        { cells: ['Original changed', 'No', 'No'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Prepare the photo', detail: 'Black and white confirmed', secs: '2 s', state: 'done' },
      { label: 'Add colour', detail: 'Placeholder only here', secs: '18 s', state: 'done' },
      { label: 'Add the label', detail: 'Label added', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '18': {
    no: 18,
    title: 'Sound clean-up',
    sub: 'Studio view: settings, scores and steps. How much hiss and hum was taken out, and what was checked.',
    module: '',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Partly · basic filters inside the pipeline',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: '00:31 / 03:12', small: true, strong: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Before', small: true, strong: true },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: 'Hiss and a low hum', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'After', small: true, strong: true },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: 'Quieter between words', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['Before', 'After', 'Take turns'], on: 1, off: false },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'Hiss', mode: 'Auto', value: '70%', pct: 70, off: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Hiss turned down', value: 'by about two thirds (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'The waves are drawings, not a real recording. Your original tape file is kept.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep the cleaned sound', primary: true, off: false },
              { t: 'button', label: 'Try again', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Hiss: how much to take out', mode: 'Manual', value: '70%', pct: 70, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Hum pitch', value: '50 Hz', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Clean-up style', value: 'Careful', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Protect the voice from over-cleaning', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Background noise (example)', '38 dB', '19 dB'], tag: 'better', tone: 'ok' },
        { cells: ['Voice loudness (example)', '-18 dB', '-18 dB'], tag: 'same', tone: 'plain' },
        { cells: ['Words found afterwards', '388', '412'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Listen for hiss and hum', detail: 'Hiss found, hum at 50 Hz', secs: '5 s', state: 'done' },
      { label: 'Take the hiss out', detail: 'Lowered by 19 dB', secs: '12 s', state: 'done' },
      { label: 'Take the hum out', detail: 'Gone', secs: '3 s', state: 'done' },
      { label: 'Check the voice', detail: 'Voice not changed', secs: '2 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '22': {
    no: 22,
    title: 'Repair clicks and gaps',
    sub: 'Studio view: settings, scores and steps. What counts as a click or a gap, and what was filled or marked.',
    module: '',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: '12:41 / 46:10', small: true, strong: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Margaret 1978 cassette', small: true, strong: true },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: 'After repair', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: 'Click removed', small: false, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: 'Gap', small: false, strong: false },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['Before', 'After', 'Take turns'], on: 1, off: false },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'Click removal strength', mode: 'Auto', value: '70%', pct: 70, off: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Gap at 12:41, 0.4 seconds', small: false, strong: true },
                      { t: 'text', text: 'Filled from the sound around it', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Filled', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Gap at 28:09, 0.2 seconds', small: false, strong: true },
                      { t: 'text', text: 'Filled from the sound around it', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Filled', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Repair this tape', primary: true, off: false },
              { t: 'button', label: 'Undo', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Click removal strength', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Longest gap to fill', value: '0.5 s', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Repair style', value: 'Careful', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Mark gaps that are too long', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Clicks left in the sound', '412', '0'], tag: 'better', tone: 'ok' },
        { cells: ['Gaps filled', '0', '2'], tag: 'better', tone: 'ok' },
        { cells: ['Gaps marked', '0', '1'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find clicks and gaps', detail: '412 clicks, 3 gaps', secs: '11 s', state: 'done' },
      { label: 'Remove the clicks', detail: '412 removed', secs: '8 s', state: 'done' },
      { label: 'Fill short gaps', detail: '2 filled', secs: '2 s', state: 'done' },
      { label: 'Mark long gaps', detail: '1 marked', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '24': {
    no: 24,
    title: 'Damage map',
    sub: 'Studio view: settings, scores and steps. What counts as damage, and how many marks each setting catches.',
    module: 'Everything',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k2.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: 'Dust', small: false, strong: false },
                  { t: 'text', text: 'Scratch', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '06:41 / 11:40', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'text',
                    text: 'Sample: the dust and scratch marks are drawn on screen over a clean frame. Counts are examples.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Worst moments', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '02:10', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'A long scratch down the picture', small: false, strong: true },
                          { t: 'text', text: '12 frames', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Scratch', small: true, strong: false, tone: 'bad', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '06:41', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Dust spots on the grass', small: false, strong: true },
                          { t: 'text', text: '40 frames', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Dust', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '09:05', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'The light flickers', small: false, strong: true },
                          { t: 'text', text: '90 frames', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Flicker', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Scratches', small: true, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Everything', 'Scratches', 'Dust', 'Flicker'], on: [0], off: false },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'How much to fix', mode: 'Manual', value: 'Medium', pct: 55, off: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Marks found', value: '1,240 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Frames with damage', value: '18% (example)', tag: '', tone: 'plain' },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Fix everything marked', primary: true, off: false },
              { t: 'button', label: 'Pick what to fix', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark a scratch when it runs longer than', mode: 'Manual', value: '30%', pct: 30, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark dust bigger than', mode: 'Manual', value: '3 pixels', pct: 18, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Look at every frame (slower)', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Fix style', value: 'Careful', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Scratch marks', '86', '2'], tag: 'better', tone: 'ok' },
        { cells: ['Dust marks', '1,020', '41'], tag: 'better', tone: 'ok' },
        { cells: ['Flicker moments', '134', '9'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Look at every frame', detail: '16,800 frames', secs: '48 s', state: 'done' },
      { label: 'Mark scratches', detail: '86 marks', secs: '6 s', state: 'done' },
      { label: 'Mark dust', detail: '1,020 marks', secs: '8 s', state: 'done' },
      { label: 'Mark flicker', detail: '134 moments', secs: '3 s', state: 'done' },
      { label: 'Fix and check', detail: '2 left to check', secs: '70 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '26': {
    no: 26,
    title: 'Bring back pale ink',
    sub: 'Studio view: settings, scores and steps. The brightness curve used and the checks that no letter changed.',
    module: 'Ink',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · tone curve only',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'compare',
                before: { src: 'census.webp', pos: '', filter: 'contrast(.3) brightness(1.6)', overlay: '' },
                after: { src: 'census.webp', pos: '', filter: '', overlay: '' },
                beforeLabel: 'Faint',
                afterLabel: 'Darker',
              },
              {
                t: 'text',
                text: 'Sample: a public-domain census page (1900), enlarged. The faint side is made on screen; the result is an example.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'seg', options: ['Slider', 'Side by side'], on: 0, off: false },
                  { t: 'chips', options: ['Ink', 'Pencil', 'Both'], on: [2], off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Faint places darkened', value: '9 (example)', tag: '', tone: 'plain' },
                  { t: 'kv', label: 'Letters changed or added', value: '0', tag: '', tone: 'plain' },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Keep this version', primary: true, off: false },
                  { t: 'button', label: 'Try again', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Darken the faint ink', mode: 'Manual', value: '0.65', pct: 65, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Keep the paper colour', mode: 'Manual', value: '0.90', pct: 90, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Style', value: 'Standard', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Pencil mode', on: false, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Ink readable at a glance', '38 %', '81 %'], tag: 'better', tone: 'ok' },
        { cells: ['Letters changed', '0', '0'], tag: 'same', tone: 'plain' },
        { cells: ['Pale places found', '3', '3'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the page edges', detail: 'Page found', secs: '1 s', state: 'done' },
      { label: 'Measure how pale the ink is', detail: 'Pale in 3 areas', secs: '2 s', state: 'done' },
      { label: 'Apply the brightness curve', detail: 'Set at 0.65', secs: '1 s', state: 'done' },
      { label: 'Check no letter changed', detail: 'Shapes match', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '29': {
    no: 29,
    title: 'Remove shadows and glare',
    sub: 'Studio view: settings, scores and steps. How the light was measured and which spots were too bright to save.',
    module: '',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · shadows evened; glare flagged',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'compare',
                before: {
                  src: 'postcard.webp',
                  pos: '',
                  filter: '',
                  overlay:
                    'radial-gradient(ellipse 46% 60% at 8% 78%,rgba(0,0,0,.7),transparent 72%),linear-gradient(105deg,rgba(0,0,0,.5) 0,rgba(0,0,0,.2) 30%,transparent 55%),radial-gradient(circle at 76% 26%,rgba(255,255,255,.96) 0 6%,rgba(255,255,255,.6) 15%,transparent 30%)',
                },
                after: { src: 'postcard.webp', pos: '', filter: '', overlay: '' },
                beforeLabel: 'Photo',
                afterLabel: 'Evened',
              },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Glare here: retake', small: true, strong: false, tone: 'warn', badge: true },
              {
                t: 'text',
                text: 'Sample: a public-domain postcard (1912). The shadow and glare are made on screen; the result is an example.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'seg', options: ['Slider', 'Side by side'], on: 0, off: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [{ t: 'slider', label: 'How much to even out', mode: 'Manual', value: '70%', pct: 70, off: false }],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Shadows evened', value: 'Yes (example)', tag: '', tone: 'plain' },
                  { t: 'kv', label: 'Places hidden by glare', value: '1, marked', tag: '', tone: 'plain' },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Keep the evened page', primary: true, off: false },
                  { t: 'button', label: 'Take a new photo', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'How strongly to even out shadows', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark glare above brightness', mode: 'Manual', value: '0.92', pct: 92, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Mark glare areas on the page', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Style', value: 'Standard', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Light difference across the page', '62', '14'], tag: 'better', tone: 'ok' },
        { cells: ['Glare areas found', '1', '1'], tag: 'same', tone: 'plain' },
        { cells: ['Glare areas saved', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Measure the light across the page', detail: 'Dark band on the left', secs: '2 s', state: 'done' },
      { label: 'Even out the light', detail: 'Shadow lifted', secs: '2 s', state: 'done' },
      { label: 'Find spots that are too bright', detail: '1 spot cannot be saved', secs: '1 s', state: 'warn' },
      { label: 'Mark it for a new photo', detail: '1 mark added', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '36': {
    no: 36,
    title: 'Make a small photo bigger for printing',
    sub: 'Studio view: settings, scores and steps. Size, sharpness and how much detail is guessed.',
    module: '',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'compare',
            before: { src: 'ellis.webp', pos: '50% 12%', filter: 'blur(2.6px) contrast(.8)', overlay: '' },
            after: { src: 'ellis.webp', pos: '50% 12%', filter: '', overlay: '' },
            beforeLabel: 'Small original',
            afterLabel: 'Enlarged',
          },
          {
            t: 'text',
            text: 'Sample: the small side is made on screen by softening a clean picture. The enlarged side is an example.',
            small: true,
            strong: false,
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'seg', options: ['2 times', '3 times', '4 times'], on: 1, off: false },
                  { t: 'select', label: 'Print size', value: 'Postcard, 10 x 15 cm', off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Size now', value: '640 x 480 (example)', tag: '', tone: 'plain' },
                  { t: 'kv', label: 'Size after', value: '1920 x 1440 (example)', tag: '', tone: 'plain' },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Make a bigger copy', primary: true, off: false },
                  { t: 'button', label: 'Try a different size', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Enlarge by', value: '3 times', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Sharpness', mode: 'Manual', value: 'Medium', pct: 45, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Detail guessed', mode: 'Manual', value: 'Low', pct: 30, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Protect faces', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Width', '640', '1920'], tag: 'better', tone: 'ok' },
        { cells: ['Height', '480', '1440'], tag: 'better', tone: 'ok' },
        { cells: ['Edge sharpness', '31', '74'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Check the size', detail: '640 x 480', secs: '1 s', state: 'done' },
      { label: 'Enlarge', detail: '1920 x 1440', secs: '14 s', state: 'done' },
      { label: 'Sharpen edges', detail: 'Medium', secs: '3 s', state: 'done' },
      { label: 'Save as a new copy', detail: 'Version 2', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '37': {
    no: 37,
    title: 'Read the handwriting',
    sub: 'Studio view: settings, scores and steps. Which kind of writing was found, and how sure each line is.',
    module: 'Joined-up',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Partly · unsure words marked',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Unsure', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              {
                t: 'text',
                text: 'Public-domain postcard. Lines and readings are examples of what the tool shows.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Line 1', small: true, strong: false },
                  { t: 'text', text: 'Dear Mil (or Mal?)', small: false, strong: false },
                  { t: 'text', text: 'MED', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Line 2', small: true, strong: false },
                  { t: 'text', text: 'This is another one', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Line 3', small: true, strong: false },
                  { t: 'text', text: 'of the many pretty places in', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Line 4', small: true, strong: false },
                  { t: 'text', text: 'France. I am thinking of buying a', small: false, strong: false },
                  { t: 'text', text: 'MED', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['Joined-up', 'Copperplate', 'Printed', 'Let the app choose'], on: [0], off: false },
                  { t: 'toggle', label: 'Mark the words I may have wrong', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Writing found', value: 'Joined-up, one hand (example)', tag: '', tone: 'plain' },
                  {
                    t: 'text',
                    text: 'Handwriting is hard to read. Check each line against the page before you keep it.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Save the reading', primary: true, off: false },
                  { t: 'button', label: 'Read it again', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Reading style', value: 'Careful', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark a word unsure below', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Writing styles to try', value: 'Joined-up, copperplate, print', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Use the date of the page as a hint', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Words marked unsure', '11', '6'], tag: 'better', tone: 'ok' },
        { cells: ['Lines read', '4', '4'], tag: 'same', tone: 'plain' },
        { cells: ['Words fixed by a person', '0', '2'], tag: 'changed', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the lines', detail: '4 lines found', secs: '1 s', state: 'done' },
      { label: 'Pick the writing style', detail: 'Joined-up', secs: '1 s', state: 'done' },
      { label: 'Read each line', detail: '4 lines read', secs: '5 s', state: 'done' },
      { label: 'Mark unsure words', detail: '2 lines marked', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '38': {
    no: 38,
    title: 'Read pages in other languages',
    sub: 'Studio view: settings, scores and steps. How each language on the page was found and how sure the app is.',
    module: 'Choose for me',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'French', small: false, strong: false },
              { t: 'text', text: 'English handwriting', small: false, strong: false },
              { t: 'text', text: 'English address', small: false, strong: false },
              {
                t: 'text',
                text: 'Public-domain postcard (1912). The readings are examples of what the tool shows.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Printed words', small: true, strong: false },
                  { t: 'text', text: 'French', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Handwriting', small: true, strong: false },
                  { t: 'text', text: 'English', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Letters used', small: true, strong: false },
                  { t: 'text', text: 'Latin alphabet', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Also on the card', small: true, strong: false },
                  { t: 'text', text: 'A stamp in English', small: false, strong: false },
                  { t: 'text', text: 'MED', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['Choose for me', 'French', 'English', 'German', 'Irish', '90 more'], on: [0], off: false },
                  { t: 'toggle', label: 'Also show an English translation', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'A translation is a help, not a replacement. The original words are always kept.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Read this page', primary: true, off: false }] },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Ask me to pick a language below', mode: 'Manual', value: '0.80', pct: 80, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Pages with more than one language', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Reading style', value: 'Standard', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Translate into', value: 'English', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['French (printed words)', '0.93', '0.97'], tag: 'better', tone: 'ok' },
        { cells: ['English (handwriting)', '0.88', '0.94'], tag: 'better', tone: 'ok' },
        { cells: ['Other languages', '0.04', '0.01'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Look at the letters', detail: 'Latin alphabet', secs: '1 s', state: 'done' },
      { label: 'Find each language', detail: 'French and English', secs: '2 s', state: 'done' },
      { label: 'Read each part', detail: '2 parts', secs: '6 s', state: 'done' },
      { label: 'Translate', detail: 'Into English', secs: '3 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '40': {
    no: 40,
    title: 'Turn a register into a table',
    sub: 'Studio view: settings, scores and steps. How the columns and rows were found, and how sure each cell is.',
    module: 'Every row',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Partly · clear ruled tables only',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
              {
                t: 'text',
                text: 'Public-domain 1900 census page, Manhattan. The rows below are examples, not read from this page.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [{ t: 'text', text: 'becomes a spreadsheet, one row for each person', small: false, strong: false }],
          },
          { t: 'text', text: 'Line', small: false, strong: false },
          { t: 'text', text: 'Name', small: false, strong: false },
          { t: 'text', text: 'Relation', small: false, strong: false },
          { t: 'text', text: 'Age', small: false, strong: false },
          { t: 'text', text: '3', small: true, strong: false },
          { t: 'text', text: 'John Cullen', small: true, strong: false },
          { t: 'text', text: 'Head', small: true, strong: false },
          { t: 'text', text: '38', small: true, strong: false },
          { t: 'text', text: '4', small: true, strong: false },
          { t: 'text', text: 'Bridget Cullen', small: true, strong: false },
          { t: 'text', text: 'Wife', small: true, strong: false },
          { t: 'text', text: '34', small: true, strong: false },
          { t: 'text', text: '5', small: true, strong: false },
          { t: 'text', text: 'Mary Cullen', small: true, strong: false },
          { t: 'text', text: 'Daughter', small: true, strong: false },
          { t: 'text', text: '10', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Every row', 'Only the rows I pick'], on: [0], off: false },
              { t: 'select', label: 'Save as', value: 'Spreadsheet (.xlsx)', off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Rows found', value: '5 (example)', tag: '', tone: 'plain' },
              { t: 'text', text: 'A row with an age we are not sure of is highlighted, so you can check it.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the spreadsheet', primary: true, off: false },
              { t: 'button', label: 'Choose the columns', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark a cell unsure below', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Column lines', value: 'Found on the page', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Join cells that run over two lines', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Save as', value: 'Spreadsheet (.xlsx)', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Rows found', '4', '5'], tag: 'better', tone: 'ok' },
        { cells: ['Cells marked unsure', '3', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Columns found', '11', '12'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the table', detail: '1 table, 12 columns', secs: '1 s', state: 'done' },
      { label: 'Find the rows', detail: '5 rows', secs: '2 s', state: 'done' },
      { label: 'Read each cell', detail: '60 cells', secs: '6 s', state: 'done' },
      { label: 'Mark unsure cells', detail: '1 marked', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '43': {
    no: 43,
    title: 'Write down what was said',
    sub: 'Studio view: settings, scores and steps. Speech engine settings, confidence and corrections for one tape.',
    module: '',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Full',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: '00:31 / 03:12', small: true, strong: false }] },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Voices', small: true, strong: false },
              { t: 'text', text: 'Mum', small: false, strong: false },
              { t: 'text', text: 'Dad', small: false, strong: false },
              { t: 'text', text: 'Mum', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Unsure', small: true, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:12', small: true, strong: false },
                  { t: 'text', text: 'Mum', small: true, strong: true },
                  { t: 'text', text: 'I remember the day we left Galway. It rained all morning.', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:31', small: true, strong: false },
                  { t: 'text', text: 'Dad', small: true, strong: true },
                  { t: 'text', text: 'And your father carried the trunk himself.', small: false, strong: false },
                  { t: 'text', text: 'Unsure: trunk', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:47', small: true, strong: false },
                  { t: 'text', text: 'Mum', small: true, strong: true },
                  { t: 'text', text: 'We sang all the way down to the boat.', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Language spoken', value: 'English', off: false },
              { t: 'toggle', label: 'Mark words I am unsure of', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Words written', value: '412 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Unsure words', value: '9 (example)', tag: '', tone: 'plain' },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Save the words', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark a word unsure below', mode: 'Manual', value: '0.68', pct: 68, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Speech model size', value: 'Standard', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Separate speakers', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Pause length that starts a new line', value: '1.2 s', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Words per minute', '131', '131'], tag: 'same', tone: 'plain' },
        { cells: ['Unsure words', '14', '9'], tag: 'better', tone: 'ok' },
        { cells: ['Lines', '31', '36'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Clean the sound', detail: 'Hiss lowered', secs: '4 s', state: 'done' },
      { label: 'Find speech', detail: '3 voices found', secs: '9 s', state: 'done' },
      { label: 'Write words', detail: '412 words', secs: '31 s', state: 'done' },
      { label: 'Mark unsure words', detail: '9 marked', secs: '2 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '44': {
    no: 44,
    title: 'Who is speaking',
    sub: 'Studio view: settings, scores and steps. How voices were told apart on one tape. Names always come from you.',
    module: '',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Partly · speakers as 1, 2, 3',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: '00:41 / 03:12', small: true, strong: false }] },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Voices', small: true, strong: false },
              { t: 'text', text: 'Margaret', small: false, strong: false },
              { t: 'text', text: 'Peg', small: false, strong: false },
              { t: 'text', text: 'Margaret', small: false, strong: false },
              { t: 'text', text: 'Voice 3', small: false, strong: false },
              { t: 'text', text: 'Margaret', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:12', small: true, strong: false },
                  { t: 'text', text: 'Margaret', small: true, strong: true },
                  { t: 'text', text: 'We left Galway in the spring, on the boat to Boston.', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:41', small: true, strong: false },
                  { t: 'text', text: 'Peg', small: true, strong: true },
                  { t: 'text', text: 'And who met you at the dock?', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:55', small: true, strong: false },
                  { t: 'text', text: 'Margaret', small: true, strong: true },
                  { t: 'text', text: 'Your Uncle Pat, with the old green Ford.', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Voice 1 is', value: 'Margaret Walsh', off: false },
              { t: 'select', label: 'Voice 2 is', value: 'Peg Walsh', off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Voices found', value: '3 (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Voices are told apart by how they sound. The names are yours to give: we never guess who a voice belongs to.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Save the names', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Count as the same voice above', mode: 'Manual', value: '0.72', pct: 72, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Voice separation', value: 'Careful', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Ask me before joining two voices', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Most voices on one tape', value: '8', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Voices found', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Lines with a voice', '28 of 36', '36 of 36'], tag: 'better', tone: 'ok' },
        { cells: ['Voices with a name', '0', '2'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find speech', detail: '36 lines', secs: '9 s', state: 'done' },
      { label: 'Tell voices apart', detail: '3 voices', secs: '14 s', state: 'done' },
      { label: 'Apply your names', detail: '2 of 3 named', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '46': {
    no: 46,
    title: 'Chapters for a long film',
    sub: 'Studio view: settings, scores and steps. How a long film is cut into chapters.',
    module: 'Choose for me',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Partly · split by pauses and speaker',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k0.webp', pos: '', filter: '', overlay: '' } },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '00:00 / 11:40', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'text',
                    text: 'Sample reel: one film frame stands in for a whole film. Times and readings are examples.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Chapters', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '00:00', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'At the party table', small: false, strong: true },
                          { t: 'text', text: '3 min 10 s', small: true, strong: false },
                        ],
                      },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '03:10', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Faces in the garden', small: false, strong: true },
                          { t: 'text', text: '3 min 30 s', small: true, strong: false },
                        ],
                      },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '06:40', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Playing by the red wagon', small: false, strong: true },
                          { t: 'text', text: '2 min 40 s', small: true, strong: false },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Chapters', small: true, strong: false },
                  { t: 'text', text: 'Party table', small: false, strong: false },
                  { t: 'text', text: 'Garden', small: false, strong: false },
                  { t: 'text', text: 'Red wagon', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Choose for me', 'Every 2 minutes', 'Every scene'], on: [0], off: false },
              { t: 'toggle', label: 'Give each chapter a name', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Chapters found', value: '4 (example)', tag: '', tone: 'plain' },
              { t: 'text', text: 'Rename, move or remove any chapter. Chapters never change the film itself.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the chapters', primary: true, off: false },
              { t: 'button', label: 'Add a chapter by hand', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'slider', label: 'Start a new chapter when the picture changes by', mode: 'Manual', value: '55%', pct: 55, off: false },
            ],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Shortest chapter', mode: 'Manual', value: '30 s', pct: 20, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Chapter names', value: 'Standard', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Use spoken words to help name chapters', on: true, off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Cuts found', '9', '9'], tag: 'same', tone: 'plain' },
        { cells: ['Chapters', '6', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Chapters under 30 s', '2', '0'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Look for cuts', detail: '9 cuts', secs: '12 s', state: 'done' },
      { label: 'Group into scenes', detail: '4 groups', secs: '2 s', state: 'done' },
      { label: 'Name each group', detail: '4 names', secs: '3 s', state: 'done' },
      { label: 'Check the length rule', detail: 'All 4 are long enough', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '47': {
    no: 47,
    title: 'Subtitles for a film or tape',
    sub: 'Studio view: settings, scores and steps. How the words were timed, split into lines and translated.',
    module: 'English',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Partly · SRT/VTT in the spoken language',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k0.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '¡Sopla las velas, Peg! ¡De un solo soplo!', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '01:05 / 11:40', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'text',
                    text: 'Sample reel: one film frame stands in for a film with a spoken soundtrack. The words and translations are examples.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'What is said, in English', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '00:42', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Come on, everyone, sit down.', small: false, strong: true },
                          { t: 'text', text: 'Spanish: Vamos, todos, sentaos.', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Checked', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '01:05', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Blow them out, Peg! All in one go!', small: false, strong: true },
                          { t: 'text', text: 'Spanish: ¡Sopla las velas, Peg! ¡De un solo soplo!', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Unsure', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '01:19', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Who wants the first slice?', small: false, strong: true },
                          { t: 'text', text: 'Spanish: ¿Quién quiere el primer trozo?', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Checked', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['English', 'Spanish', 'French', 'Irish'], on: [1], off: false },
              { t: 'toggle', label: 'Show both languages on the film', on: false, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Lines written', value: '38 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Languages ready', value: 'English and Spanish (example)', tag: '', tone: 'plain' },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the subtitles', primary: true, off: false },
              { t: 'button', label: 'Save as a subtitle file', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Longest line', mode: 'Manual', value: '42 letters', pct: 42, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Show each line for at least', mode: 'Manual', value: '1.5 s', pct: 50, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Writing style', value: 'Careful', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Start a new line at a pause', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Languages to make', value: 'Spanish, French', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Lines', '38', '38'], tag: 'same', tone: 'plain' },
        { cells: ['Lines marked unsure', '9', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Lines too long to read', '7', '0'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Listen to the sound', detail: 'Speech found', secs: '14 s', state: 'done' },
      { label: 'Write the words', detail: '38 lines', secs: '31 s', state: 'done' },
      { label: 'Time each line', detail: 'All lines timed', secs: '3 s', state: 'done' },
      { label: 'Translate', detail: '2 languages', secs: '9 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '52': {
    no: 52,
    title: 'What kind of record is this?',
    sub: 'Studio view: settings, scores and steps. How the type was decided and how sure the app is.',
    module: 'Census',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Full',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Title', small: false, strong: false },
              { t: 'text', text: 'Table of people', small: false, strong: false },
              { t: 'text', text: 'Sample page. The readings are examples, not real results.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Looks like', small: true, strong: false },
              { t: 'text', text: 'Census page', small: false, strong: false },
              { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Year printed', small: true, strong: false },
              { t: 'text', text: '1900', small: false, strong: false },
              { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Place printed', small: true, strong: false },
              { t: 'text', text: 'New York, Manhattan', small: false, strong: false },
              { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Other likely types', small: true, strong: false },
              { t: 'text', text: 'Directory (low)', small: false, strong: false },
              { t: 'text', text: 'LOW', small: true, strong: false, tone: 'bad', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Census', 'Deed', 'Letter', 'Birth record', 'Will'], on: [0], off: false },
              { t: 'toggle', label: 'Put records of this type in their own folder', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'The type is a suggestion. Choose another if it is wrong, and the choice is remembered.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Keep this type', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Ask a person when below', mode: 'Manual', value: '0.72', pct: 72, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Types to choose from', value: 'Census, deed, letter, will, birth record', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Use the folder as a hint', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Census', '0.91', '0.97'], tag: 'better', tone: 'ok' },
        { cells: ['Directory', '0.06', '0.02'], tag: 'better', tone: 'ok' },
        { cells: ['Letter', '0.01', '0.00'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Look at the page layout', detail: 'Table with ruled columns', secs: '1 s', state: 'done' },
      { label: 'Read the title', detail: 'Population schedule', secs: '2 s', state: 'done' },
      { label: 'Pick the type', detail: 'Census page', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '53': {
    no: 53,
    title: 'Names, dates and places',
    sub: 'Studio view: settings, scores and steps. Which facts were found, by which rule, and how sure.',
    module: 'People',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Full',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Name', small: false, strong: false },
              { t: 'text', text: 'Street', small: false, strong: false },
              { t: 'text', text: 'Place', small: false, strong: false },
              { t: 'text', text: 'Date', small: false, strong: false },
              { t: 'text', text: 'Public-domain postcard. The readings are examples of what the tool shows.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Written to', small: true, strong: false },
                  { t: 'text', text: "Miss M. O'Toole", small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Street', small: true, strong: false },
                  { t: 'text', text: '1912 Dodier St', small: false, strong: false },
                  { t: 'text', text: 'MED', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Place', small: true, strong: false },
                  { t: 'text', text: 'St. Louis, Missouri, USA', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Date at the top', small: true, strong: false },
                  { t: 'text', text: 'October 28, 1918', small: false, strong: false },
                  { t: 'text', text: 'LOW', small: true, strong: false, tone: 'bad', badge: true },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['People', 'Places', 'Dates', 'Relatives'], on: [0], off: false },
                  { t: 'toggle', label: 'Link places to the map', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'The date at the top is hard to read, so it is marked Low. Check it against the card.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Save these facts', primary: true, off: false }] },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Only keep facts above', mode: 'Manual', value: '0.60', pct: 60, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Find relatives', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Date style', value: 'Day, month, year', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Names', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Places', '2', '2'], tag: 'same', tone: 'plain' },
        { cells: ['Dates', '1', '1'], tag: 'same', tone: 'plain' },
        { cells: ['Low-confidence facts', '2', '1'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the card', detail: 'Handwriting and print', secs: '6 s', state: 'done' },
      { label: 'Find names', detail: '1 found', secs: '1 s', state: 'done' },
      { label: 'Find places', detail: '2 found', secs: '1 s', state: 'done' },
      { label: 'Find dates', detail: '1 found, unsure', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '55': {
    no: 55,
    title: 'Translate a page',
    sub: 'Studio view: settings, scores and steps. Which languages were found, and what was kept as written.',
    module: 'Side by side',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Partly · a few languages',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Printed French', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              {
                t: 'text',
                text: 'Public-domain postcard. The printed French is real; the translations are examples of what the tool shows.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Carte postale', small: true, strong: false },
                  { t: 'text', text: 'Postcard', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Correspondance', small: true, strong: false },
                  { t: 'text', text: 'Message (the space to write in)', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Adresse', small: true, strong: false },
                  { t: 'text', text: 'Address', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Handwriting', small: true, strong: false },
                  { t: 'text', text: 'Already English, nothing to translate', small: false, strong: false },
                  { t: 'text', text: 'HIGH', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Translate into', value: 'English', off: false },
                  { t: 'chips', options: ['Side by side', 'Translation only', 'Original only'], on: [0], off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'text',
                        text: 'Computer translation. Ask someone who knows the language to check anything important.',
                        small: false,
                        strong: false,
                      },
                    ],
                  },
                  { t: 'text', text: 'The translation helps you read. The original page stays beside it.', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Save the translation', primary: true, off: false },
                  { t: 'button', label: 'Choose another language', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'seg', options: ['Fast', 'Standard', 'Careful'], on: 1, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Languages found', value: 'French, English', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Translate into', value: 'English', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Keep proper names as written', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Printed words translated', '0', '3'], tag: 'changed', tone: 'plain' },
        { cells: ['Words left as written', '0', '0'], tag: 'same', tone: 'plain' },
        { cells: ['Phrases a person should check', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the languages', detail: 'French and English found', secs: '1 s', state: 'done' },
      { label: 'Translate the printed words', detail: '3 words', secs: '1 s', state: 'done' },
      { label: 'Keep the handwriting as it is', detail: 'Already English', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '56': {
    no: 56,
    title: 'A short summary',
    sub: 'Studio view: settings, scores and steps. Length, grounding checks and the lines each sentence used.',
    module: '',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Full',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'AI draft. Check it before you keep or share it.', small: false, strong: false }],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'In short', small: false, strong: true },
                  {
                    t: 'text',
                    text: 'A letter from Margaret Walsh to her sister Nora, dated 12 March 1947 [1]. Margaret says the family reached Boston after nine days at sea [2] and asks Nora to send the Galway photographs [3].',
                    small: false,
                    strong: false,
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: true,
                    kids: [
                      { t: 'text', text: 'Line 1', small: true, strong: false, tone: 'plain', badge: true },
                      { t: 'text', text: 'Line 3', small: true, strong: false, tone: 'plain', badge: true },
                      { t: 'text', text: 'Line 6', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'People and places', small: false, strong: true },
                  { t: 'text', text: 'Margaret Walsh, Nora; Boston, Galway.', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: true,
                    kids: [{ t: 'text', text: 'Lines 1 to 6', small: true, strong: false, tone: 'plain', badge: true }],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['2 lines', '4 lines', 'Bullet points'], on: 1, off: false },
              { t: 'toggle', label: 'Add the sources', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Sample record: an invented letter, written for this design. The summary only uses words from it.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Keep this summary', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'seg', options: ['2 lines', '4 lines', 'Bullets'], on: 1, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Only use words found in the record', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Language of the summary', value: 'English', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Sentences', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Sentences with a source line', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Words not in the record', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the record', detail: '9 lines', secs: '1 s', state: 'done' },
      { label: 'Write the summary', detail: '3 sentences', secs: '3 s', state: 'done' },
      { label: 'Check every sentence has a source', detail: 'All 3 do', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '57': {
    no: 57,
    title: 'Words we were not sure about',
    sub: 'Studio view: settings, scores and steps. The threshold that marks a word, and how many words it catches.',
    module: 'Lowest first',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Full',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Unsure', small: false, strong: false },
              { t: 'text', text: 'Unsure', small: false, strong: false },
              { t: 'text', text: 'Unsure', small: false, strong: false },
              { t: 'text', text: 'Public-domain postcard. Markers and readings are examples.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Word 1', small: true, strong: false },
                  { t: 'text', text: 'Dear Mat (or Mac?)', small: false, strong: false },
                  { t: 'text', text: 'LOW', small: true, strong: false, tone: 'bad', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Word 2', small: true, strong: false },
                  { t: 'text', text: 'pretty (or pretty?)', small: false, strong: false },
                  { t: 'text', text: 'MED', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Word 3', small: true, strong: false },
                  { t: 'text', text: 'place (or plain?)', small: false, strong: false },
                  { t: 'text', text: 'MED', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Words left to check', small: true, strong: false },
                  { t: 'text', text: '3 of 3', small: false, strong: false },
                  { t: 'text', text: 'LOW', small: true, strong: false, tone: 'bad', badge: true },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'toggle', label: 'Show only the unsure words', on: true, off: false },
                  { t: 'chips', options: ['Lowest first', 'In reading order'], on: [0], off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'Red is least sure, amber is a little unsure. Nothing is hidden: every word stays in the reading.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Mark all as checked', primary: true, off: false }] },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark a word below', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark in red below', mode: 'Manual', value: '0.40', pct: 40, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Compare with a second reading', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Words in the reading', '96', '96'], tag: 'same', tone: 'plain' },
        { cells: ['Marked amber', '0', '5'], tag: 'changed', tone: 'plain' },
        { cells: ['Marked red', '0', '1'], tag: 'changed', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the card', detail: '96 words', secs: '6 s', state: 'done' },
      { label: 'Score each word', detail: '96 scored', secs: '2 s', state: 'done' },
      { label: 'Mark the shaky ones', detail: '6 marked', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '59': {
    no: 59,
    title: 'Check every page twice',
    sub: 'Studio view: settings, scores and steps. How the two readings are made and when a person is asked.',
    module: 'Ask me when they differ',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Public-domain postcard. Both readings are examples.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [{ t: 'text', text: 'the same four lines, read two times', small: false, strong: false }],
          },
          { t: 'text', text: 'Line', small: false, strong: false },
          { t: 'text', text: 'First reading', small: false, strong: false },
          { t: 'text', text: 'Second reading', small: false, strong: false },
          { t: 'text', text: 'Result', small: false, strong: false },
          { t: 'text', text: '1', small: true, strong: false },
          { t: 'text', text: 'Dear Mil,', small: true, strong: false },
          { t: 'text', text: 'Dear Mal,', small: true, strong: false },
          { t: 'text', text: 'Differ', small: true, strong: false, tone: 'warn', badge: true },
          { t: 'text', text: '2', small: true, strong: false },
          { t: 'text', text: 'This is another one', small: true, strong: false },
          { t: 'text', text: 'This is another one', small: true, strong: false },
          { t: 'text', text: 'Same', small: true, strong: false, tone: 'ok', badge: true },
          { t: 'text', text: '3', small: true, strong: false },
          { t: 'text', text: 'of the many pretty places in', small: true, strong: false },
          { t: 'text', text: 'of the many pretty places in', small: true, strong: false },
          { t: 'text', text: 'Same', small: true, strong: false, tone: 'ok', badge: true },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Read every page twice', on: true, off: false },
              { t: 'chips', options: ['Ask me when they differ', 'Use the first reading', 'Use the second reading'], on: [0], off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Lines that agree', value: '3 of 4 (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Lines where the readings differ are marked for a person. Nothing is changed for you.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Choose the right reading', primary: true, off: false },
              { t: 'button', label: 'Read the page again', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Check every page twice', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'First reading', value: 'Standard', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Second reading', value: 'Careful', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Ask a person when they agree less than', mode: 'Manual', value: '80%', pct: 80, off: false }],
          },
        ],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Lines that agree', '0', '3'], tag: 'changed', tone: 'plain' },
        { cells: ['Lines that differ', '0', '1'], tag: 'changed', tone: 'plain' },
        { cells: ['Lines sent to a person', '0', '1'], tag: 'changed', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'First reading', detail: '4 lines', secs: '5 s', state: 'done' },
      { label: 'Second reading', detail: '4 lines', secs: '8 s', state: 'done' },
      { label: 'Compare the two', detail: '1 line differs', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '62': {
    no: 62,
    title: 'Find things in a film',
    sub: 'Studio view: settings, scores and steps. What the finder looks for, and how sure it must be before it lists something.',
    module: 'Everything',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Look for', value: 'red wagon', off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k2.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: 'Wagon', small: false, strong: false },
                  { t: 'text', text: 'Cup', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '06:41 / 11:40', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'text',
                    text: 'Sample reel: one film frame stands in for a whole film. Times and readings are examples.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Found in this film', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '06:41', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Red wagon', small: false, strong: true },
                          { t: 'text', text: 'Seen 3 times, 12 seconds in all', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Sure', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '03:12', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Paper cups', small: false, strong: true },
                          { t: 'text', text: 'Seen 6 times', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Sure', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '00:00', small: true, strong: false },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Birthday party', small: false, strong: true },
                          { t: 'text', text: 'An event: most of the film', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Check', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'chips', options: ['Everything', 'Objects', 'Events'], on: [0], off: false }],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'text', text: 'We only list what we can see. Missing something? Add it by hand.', small: true, strong: false }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Save what was found', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'slider', label: 'List a thing when we are at least this sure', mode: 'Manual', value: '60%', pct: 60, off: false },
            ],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'What to look for', value: 'Everyday objects and events', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Join sightings closer than', mode: 'Manual', value: '2 s', pct: 25, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Look at every 5th frame', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Sightings listed', '31', '18'], tag: 'better', tone: 'ok' },
        { cells: ['Marked check', '9', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Things named', '11', '11'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Pick frames to look at', detail: '3,360 frames', secs: '4 s', state: 'done' },
      { label: 'Find objects', detail: '11 kinds', secs: '38 s', state: 'done' },
      { label: 'Find events', detail: '2 events', secs: '9 s', state: 'done' },
      { label: 'Join nearby sightings', detail: '18 sightings', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '64': {
    no: 64,
    title: 'Guess when a reel was filmed',
    sub: 'Studio view: settings, scores and steps. How each clue is weighed and how wide the date range is.',
    module: '',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k0.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: 'Edge mark', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '00:00 / 11:40', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'text',
                    text: 'Sample: the film edge is drawn on screen over a film frame. Clues and years are examples.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Clues', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Marks on the film edge', small: false, strong: true },
                          { t: 'text', text: 'Fit two years: 1953 or 1973', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Two years', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Colour film, 8 mm', small: false, strong: true },
                          { t: 'text', text: 'Common from the 1950s', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Helps', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Clothes and a toy wagon', small: false, strong: true },
                          { t: 'text', text: 'Look like the 1950s', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Helps', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Edge mark', small: true, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Best guess', value: 'About 1953 (1952 to 1955)', off: false },
              { t: 'toggle', label: 'Tell me when clues disagree', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Most likely year', value: '1953 (example)', tag: '', tone: 'plain' },
              { t: 'text', text: 'This is a guess. Your own knowledge always wins.', small: true, strong: false },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Use this date', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Weight of the film edge marks', mode: 'Manual', value: '70%', pct: 70, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Weight of people and their ages', mode: 'Manual', value: '60%', pct: 60, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Edge mark tables', value: 'Standard', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Warn when two clues disagree', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Edge marks', '2 years', '2 years'], tag: 'same', tone: 'plain' },
        { cells: ['Film type', '1950 to 1980', '1950 to 1980'], tag: 'same', tone: 'plain' },
        { cells: ['People and ages', 'none', '1953'], tag: 'better', tone: 'ok' },
        { cells: ['Best range', '1950 to 1980', '1952 to 1955'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the film edge', detail: 'Square and circle', secs: '3 s', state: 'done' },
      { label: 'Look at film type', detail: 'Colour 8 mm', secs: '1 s', state: 'done' },
      { label: 'Look at clothes and toys', detail: '1950s', secs: '5 s', state: 'done' },
      { label: 'Join the clues', detail: '1953, two clues agree', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '66': {
    no: 66,
    title: 'Sound moments',
    sub: 'Studio view: settings, scores and steps. Which sounds were looked for, and how clear each one had to be.',
    module: 'All sounds',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: '00:19 / 03:12', small: true, strong: false }] },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Laughter', small: true, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Singing', small: true, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:19', small: true, strong: false },
                  { t: 'text', text: 'Laughter', small: true, strong: true },
                  { t: 'text', text: 'Margaret and Peg laugh about the trunk.', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:42', small: true, strong: false },
                  { t: 'text', text: 'Singing', small: true, strong: true },
                  { t: 'text', text: 'A few lines of a song, about 10 seconds.', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:58', small: true, strong: false },
                  { t: 'text', text: 'Bell', small: true, strong: true },
                  { t: 'text', text: 'A church bell rings twice.', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['All sounds', 'Laughter', 'Singing', 'Bells and clocks'], on: [0], off: false },
              { t: 'toggle', label: 'Show the moments on the tape', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Moments found', value: '8 (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'The app can mix up a laugh and a cough. Play a moment and correct it if it is wrong.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Save these moments', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Mark a sound when it is this clear', mode: 'Manual', value: '0.60', pct: 60, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Sounds to look for', value: 'Laughter, singing, bells, clocks', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Shortest sound', value: '0.5 s', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Join sounds that are less than 2 s apart', on: true, off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Laughter', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Singing', '2', '2'], tag: 'same', tone: 'plain' },
        { cells: ['Bells', '1', '1'], tag: 'same', tone: 'plain' },
        { cells: ['Clocks', '2', '2'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Listen to the tape', detail: '46 minutes', secs: '40 s', state: 'done' },
      { label: 'Find sounds', detail: '8 found', secs: '6 s', state: 'done' },
      { label: 'Drop unclear ones', detail: '2 dropped', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '67': {
    no: 67,
    title: 'Song finder',
    sub: 'Studio view: settings, scores and steps. How close a tune has to be before it is named.',
    module: '',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: '00:42 / 46:10', small: true, strong: false }] },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Singing', small: true, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:42', small: true, strong: false },
                  { t: 'text', text: 'Singing', small: true, strong: true },
                  { t: 'text', text: 'A few lines of a song. It sounds close to "Danny Boy". Check by ear.', small: false, strong: false },
                  { t: 'text', text: 'Maybe', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '31:12', small: true, strong: false },
                  { t: 'text', text: 'Singing', small: true, strong: true },
                  { t: 'text', text: 'A hymn, hard to hear. No clear match.', small: false, strong: false },
                  { t: 'text', text: 'No match', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Only name well-known songs', on: true, off: false },
              { t: 'toggle', label: 'Also try tunes that are only hummed', on: false, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Songs named', value: '1 maybe, 1 not found (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Examples only. A song is never named unless it is well known, and a maybe always says so.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Keep these names', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Name a song when it sounds this close', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Only well-known songs', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Song list', value: 'Public-domain songs and hymns', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Singing found', '2', '2'], tag: 'same', tone: 'plain' },
        { cells: ['Named, maybe', '1', '1'], tag: 'same', tone: 'plain' },
        { cells: ['No match', '1', '1'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the singing', detail: '2 parts', secs: '4 s', state: 'done' },
      { label: 'Compare with known songs', detail: '1 close, 1 none', secs: '7 s', state: 'done' },
      { label: 'Mark how sure', detail: '1 maybe', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '71': {
    no: 71,
    title: 'When was this photo taken?',
    sub: 'Studio view: settings, scores and steps. Clues, their weight and how the range was worked out.',
    module: 'All clues',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'elder.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: '1', small: false, strong: false },
          { t: 'text', text: '2', small: false, strong: false },
          { t: 'text', text: '3', small: false, strong: false },
          { t: 'text', text: 'Public-domain portrait. The clues and years are examples.', small: true, strong: false },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'BEST GUESS', small: true, strong: true },
              { t: 'text', text: '1875 to 1884 (example)', small: false, strong: false },
              { t: 'text', text: 'Likely from before October 1884', small: true, strong: false },
            ],
          },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '1840', small: true, strong: false },
          { t: 'text', text: '1860', small: true, strong: false },
          { t: 'text', text: '1880', small: true, strong: false },
          { t: 'text', text: '1900', small: true, strong: false },
          { t: 'text', text: '1920', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '1 Handwriting', small: true, strong: true },
                      { t: 'text', text: 'Strong clue', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  { t: 'text', text: 'A note says he died on 16 October 1884, so the photo is older.', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '2 Photo type', small: true, strong: true },
                      { t: 'text', text: 'Some help', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                  { t: 'text', text: 'A photo glued on thick card (cabinet card), common from 1870.', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '3 Collar and tie', small: true, strong: true },
                      { t: 'text', text: 'Some help', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                  { t: 'text', text: 'Soft white collar and narrow dark tie, 1870s and 1880s.', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['All clues', 'Strong only'], on: [0], off: false },
              { t: 'toggle', label: 'Show the reason for each clue', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'text', text: 'A range, not one date. Add a clue of your own if you know one.', small: true, strong: false }],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save this range', primary: true, off: false },
              { t: 'button', label: 'Add a clue', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Weight of a written date', mode: 'Manual', value: 'Very high', pct: 90, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Weight of clothing', mode: 'Manual', value: 'Medium', pct: 45, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Narrowest range to show', mode: 'Manual', value: '5 years', pct: 5, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Show weak clues', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Clues found', '0', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Years in the range', '80', '9'], tag: 'better', tone: 'ok' },
        { cells: ['Clues you confirmed', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the writing on the photo', detail: 'Found 1884', secs: '3 s', state: 'done' },
      { label: 'Name the photo type', detail: 'Cabinet card', secs: '1 s', state: 'done' },
      { label: 'Look at clothes and objects', detail: '2 clues', secs: '4 s', state: 'done' },
      { label: 'Work out the range', detail: '1875 to 1884', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '77': {
    no: 77,
    title: 'Find the same person across photos and films',
    sub: 'Studio view: settings, scores and steps. How close two faces must be, and who is allowed to be matched.',
    module: 'Photos and films',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Partly · finding only; matching is behind the face gate',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Person A', small: false, strong: false },
          { t: 'text', text: 'Person B', small: false, strong: false },
          { t: 'text', text: 'Sample frame from a home film. Boxes and matches are examples.', small: true, strong: false },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'film_k0.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Person A', small: false, strong: true },
                      { t: 'text', text: 'seen in 2 film scenes (example)', small: true, strong: false },
                    ],
                  },
                ],
              },
              { t: 'text', text: 'Might be Peg Walsh. Only you can say.', small: true, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Yes, it is Peg', primary: false, off: false },
                  { t: 'button', label: 'Not this person', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Photos and films', 'Photos only', 'Films only'], on: [0], off: false },
              { t: 'toggle', label: 'Only look for people who said yes', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Nothing is saved until you say yes. People who said no are never matched (see Face permission).',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the matches I confirmed', primary: true, off: false },
              { t: 'button', label: 'Skip for now', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Suggest a match above', mode: 'Manual', value: '0.82', pct: 82, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Look in', value: 'Photos and films', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Only people with permission', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Speed', value: 'Careful', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Faces found', '0', '9'], tag: 'better', tone: 'ok' },
        { cells: ['Suggested matches', '0', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Skipped: no permission', '0', '3'], tag: 'changed', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find faces in each frame', detail: '9 faces', secs: '12 s', state: 'done' },
      { label: 'Check permission for each person', detail: '3 skipped', secs: '1 s', state: 'done' },
      { label: 'Compare the rest', detail: '4 suggestions', secs: '6 s', state: 'done' },
      { label: 'Wait for your yes', detail: '4 waiting', secs: '', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '78': {
    no: 78,
    title: 'Different spellings, one person',
    sub: 'Studio view: settings, scores and steps. How close a spelling must be to count, and which sound rules were used.',
    module: 'Walsh 5',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Partly · spelling rules for suggestions',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'Margaret Walsh', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'SEARCHED TOGETHER, WITH HOW MANY RECORDS EACH', small: true, strong: true },
              { t: 'chips', options: ['Walsh 5', 'Welsh 2', 'Walshe 1', 'Walch 1'], on: [0, 1, 2, 3], off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Spelling found', small: false, strong: false },
              { t: 'text', text: 'Where we saw it', small: false, strong: false },
              { t: 'text', text: 'Same person?', small: false, strong: false },
              { t: 'text', text: 'Walsh, Margaret', small: false, strong: false },
              { t: 'text', text: 'Baptism entry, Galway, 1921', small: false, strong: false },
              { t: 'text', text: 'Yes, you confirmed', small: true, strong: false, tone: 'ok', badge: true },
              { t: 'text', text: 'Welsh, Margaret', small: false, strong: false },
              { t: 'text', text: 'Passenger list, 1927', small: false, strong: false },
              { t: 'text', text: 'Looks like her', small: true, strong: false, tone: 'info', badge: true },
              { t: 'text', text: 'Walshe, Maggie', small: false, strong: false },
              { t: 'text', text: 'Marriage entry, 1946', small: false, strong: false },
              { t: 'text', text: 'Looks like her', small: true, strong: false, tone: 'info', badge: true },
              { t: 'text', text: 'Walch, M.', small: false, strong: false },
              { t: 'text', text: 'Funeral notice, 1998', small: false, strong: false },
              { t: 'text', text: 'Check this one', small: true, strong: false, tone: 'warn', badge: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'seg', options: ['Same spelling', 'Similar spelling', 'Sounds alike'], on: 1, off: false },
                  { t: 'toggle', label: 'Treat nicknames like Maggie as the same name', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Spellings searched together', value: '4 (example)', tag: '', tone: 'plain' },
                  {
                    t: 'text',
                    text: 'Nothing is joined until you say so. Every record keeps the spelling it was written with.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Search all four spellings', primary: true, off: false },
                  { t: 'button', label: 'Add a spelling', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Count as the same name above', mode: 'Manual', value: '0.78', pct: 78, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Sound rules', value: 'Irish and English', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Treat Maggie as Margaret', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Matching style', value: 'Standard', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Spellings found for Walsh', '1', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Wrong matches in a sample check', '2', '0'], tag: 'better', tone: 'ok' },
        { cells: ['Records found', '7', '11'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Break the name into sounds', detail: 'Walsh sounds like Welsh', secs: '1 s', state: 'done' },
      { label: 'Find close spellings', detail: '4 found', secs: '1 s', state: 'done' },
      { label: 'Check each against the tree', detail: '3 yes, 1 maybe', secs: '2 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '80': {
    no: 80,
    title: 'Who is linked to whom',
    sub: 'Studio view: settings, scores and steps. Link evidence and how sure each link is.',
    module: 'All links',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Full',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Margaret Walsh', small: false, strong: true },
                      { t: 'text', text: '1921 to 1998', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Peg Walsh', small: false, strong: true },
                      { t: 'text', text: 'born 1948', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Tom Walsh', small: false, strong: true },
                      { t: 'text', text: 'born 1950', small: true, strong: false },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'text', text: 'Margaret Walsh is the mother of Peg Walsh', small: false, strong: true }],
              },
              { t: 'text', text: 'Baptism 1948', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'text', text: 'Margaret Walsh is the mother of Tom Walsh', small: false, strong: true }],
              },
              { t: 'text', text: 'Baptism 1950', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'text', text: 'Peg Walsh is the sister of Tom Walsh', small: false, strong: true }],
              },
              { t: 'text', text: 'Both baptisms', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['All links', 'Parents', 'Partners', 'Siblings'], on: [0], off: false },
              { t: 'toggle', label: 'Show the record for each link', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'text', text: 'People and records here are invented for this design.', small: true, strong: false }],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Add a link', primary: true, off: false },
              { t: 'button', label: 'Remove a link', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Suggest a link above', mode: 'Manual', value: '0.65', pct: 65, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Require two records for a parent link', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'When two records disagree', value: 'Show both', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Links with one record', '2', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Links with two or more', '2', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Conflicts', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the records', detail: '4 records', secs: '3 s', state: 'done' },
      { label: 'Find relationships', detail: '4 links', secs: '1 s', state: 'done' },
      { label: 'Check for conflicts', detail: 'None found', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '83': {
    no: 83,
    title: 'People from your records',
    sub: 'Studio view: settings, scores and steps. How each suggested person and link was decided.',
    module: 'Suggested',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Full',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'John Cullen', small: false, strong: true },
                      { t: 'text', text: 'about 1862', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Bridget Cullen', small: false, strong: true },
                      { t: 'text', text: 'about 1866', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Mary Cullen', small: false, strong: true },
                      { t: 'text', text: 'about 1890', small: true, strong: false },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'text', text: 'John Cullen may be the husband of Bridget Cullen', small: false, strong: true }],
              },
              { t: 'text', text: 'Census 1900, lines 3 and 4', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'text', text: 'Mary Cullen may be the daughter of John Cullen', small: false, strong: true }],
              },
              { t: 'text', text: 'Census 1900, line 5', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Suggested', 'Accepted', 'Rejected'], on: [0], off: false },
              { t: 'toggle', label: 'Only suggest people with a source', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Names and ages are examples for this design, not read from a page.', small: true, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Suggestions only. Nothing joins your tree until you accept it.', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Accept all suggested', primary: true, off: false },
              { t: 'button', label: 'Review one by one', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Suggest above', mode: 'Manual', value: '0.62', pct: 62, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Merge with a person already in the tree', on: true, off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'If a name has several spellings', value: 'Ask me', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['People found', '0', '3'], tag: 'changed', tone: 'plain' },
        { cells: ['Links suggested', '0', '2'], tag: 'changed', tone: 'plain' },
        { cells: ['Matches to existing people', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the page', detail: '3 people', secs: '8 s', state: 'done' },
      { label: 'Group by household', detail: '1 household', secs: '1 s', state: 'done' },
      { label: 'Suggest links', detail: '2 links', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '85': {
    no: 85,
    title: 'Spot the same person twice',
    sub: 'Studio view: settings, scores and steps. How pairs are found and how close they must be.',
    module: 'People',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Partly · suggestions only',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: '', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Margaret Walsh', small: false, strong: true },
              { t: 'text', text: 'From a baptism entry', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Maggie Walsh', small: false, strong: true },
              { t: 'text', text: 'From a letter', small: true, strong: false },
            ],
          },
          { t: 'text', text: '', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Name', small: true, strong: false },
              { t: 'text', text: 'Margaret Walsh', small: false, strong: false },
              { t: 'text', text: 'Maggie Walsh', small: false, strong: false },
              { t: 'text', text: 'Close', small: true, strong: false, tone: 'info', badge: true },
              { t: 'text', text: 'Born', small: true, strong: false },
              { t: 'text', text: '1921, Galway', small: false, strong: false },
              { t: 'text', text: '1921, Galway', small: false, strong: false },
              { t: 'text', text: 'Same', small: true, strong: false, tone: 'ok', badge: true },
              { t: 'text', text: 'Husband', small: true, strong: false },
              { t: 'text', text: 'John Walsh', small: false, strong: false },
              { t: 'text', text: 'John Walsh', small: false, strong: false },
              { t: 'text', text: 'Same', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          { t: 'note', text: 'Very likely the same person. 3 details match, 1 is close, and none disagree.', tone: 'ok' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['People', 'Records'], on: [0], off: false },
              { t: 'toggle', label: 'Look again when I add something new', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Joining keeps every source and can be undone. Sample people, made up for this design.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Join these two', primary: true, off: false },
              { t: 'button', label: 'Keep both', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Suggest a pair above', mode: 'Manual', value: '0.80', pct: 80, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Compare names that sound alike', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Also compare dates and places', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Matching style', value: 'Careful', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Pairs to look at', '0', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Exact copies found', '0', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Pairs joined by mistake in a sample check', '2', '0'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Compare names', detail: '4 close pairs', secs: '1 s', state: 'done' },
      { label: 'Compare dates and places', detail: '2 pairs kept', secs: '1 s', state: 'done' },
      { label: 'Compare files', detail: '1 exact copy', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '86': {
    no: 86,
    title: 'Memory against records',
    sub: 'Studio view: settings, scores and steps. Each claim from the tape, the record it was checked against, and how they compare.',
    module: 'All',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'On the tape', small: false, strong: false },
          { t: 'text', text: 'Your records', small: false, strong: false },
          { t: 'text', text: 'Result', small: false, strong: false },
          { t: 'text', text: '00:31  "We came over in the spring of 1927."', small: false, strong: false },
          { t: 'text', text: 'Ship list: arrived Boston, March 1927', small: false, strong: false },
          { t: 'text', text: 'Matches', small: true, strong: false, tone: 'ok', badge: true },
          { t: 'text', text: '04:08  "Tom was born in the winter."', small: false, strong: false },
          { t: 'text', text: 'Baptism: Tom Walsh, February 1950', small: false, strong: false },
          { t: 'text', text: 'Matches', small: true, strong: false, tone: 'ok', badge: true },
          { t: 'text', text: '07:42  "We were married in 1945."', small: false, strong: false },
          { t: 'text', text: 'Marriage record: 1946', small: false, strong: false },
          { t: 'text', text: 'Differs', small: true, strong: false, tone: 'warn', badge: true },
          { t: 'text', text: '12:15  "Dad\'s brother carried the trunk."', small: false, strong: false },
          { t: 'text', text: 'No record found', small: false, strong: false },
          { t: 'text', text: 'No record', small: true, strong: false, tone: 'plain', badge: true },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['All', 'Matches', 'Differs', 'No record'], on: [0], off: false },
              { t: 'toggle', label: 'Count a year out by one as a match', on: false, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Memories checked', value: '4 (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'A different record does not mean the memory is wrong. Both are kept side by side and you decide. Sample memories and records.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep these checks', primary: true, off: false },
              { t: 'button', label: 'Add a note to a line', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Count a date as the same within', value: '1 year', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Count a place as the same above', mode: 'Manual', value: '0.80', pct: 80, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Only use records marked as checked', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Memories found', '9', '9'], tag: 'same', tone: 'plain' },
        { cells: ['Match', '4', '4'], tag: 'same', tone: 'plain' },
        { cells: ['Differ', '2', '2'], tag: 'same', tone: 'plain' },
        { cells: ['No record found', '3', '3'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the memories on the tape', detail: '9 found', secs: '12 s', state: 'done' },
      { label: 'Find records about them', detail: '6 records', secs: '4 s', state: 'done' },
      { label: 'Compare dates and places', detail: '2 differ', secs: '1 s', state: 'warn' },
      { label: 'Write the result', detail: 'Each line has its source', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '87': {
    no: 87,
    title: 'Census page to people',
    sub: 'Studio view: settings, scores and steps. How lines were read and which people may already be in the tree.',
    module: 'One household',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: 'One household', small: false, strong: false },
                  {
                    t: 'text',
                    text: 'Sample page. The people listed are examples for this design, not read from the page.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'PEOPLE ON THIS PAGE', small: true, strong: true },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: true,
                        wrap: false,
                        kids: [
                          {
                            t: 'group',
                            row: false,
                            wrap: false,
                            kids: [
                              { t: 'text', text: 'John Cullen', small: false, strong: true },
                              { t: 'text', text: 'Head of household, about 1862', small: true, strong: false },
                              { t: 'text', text: 'Line 1 of the page', small: true, strong: false },
                            ],
                          },
                          { t: 'text', text: 'New', small: true, strong: false, tone: 'plain', badge: true },
                        ],
                      },
                      {
                        t: 'group',
                        row: true,
                        wrap: false,
                        kids: [
                          { t: 'text', text: '', small: false, strong: false },
                          {
                            t: 'group',
                            row: false,
                            wrap: false,
                            kids: [
                              { t: 'text', text: 'Bridget Cullen', small: false, strong: true },
                              { t: 'text', text: 'Wife, about 1866', small: true, strong: false },
                              { t: 'text', text: 'Line 2. A Bridget Cullen is already in your tree.', small: true, strong: false },
                            ],
                          },
                          { t: 'text', text: 'Maybe the same', small: true, strong: false, tone: 'warn', badge: true },
                        ],
                      },
                      {
                        t: 'group',
                        row: true,
                        wrap: false,
                        kids: [
                          {
                            t: 'group',
                            row: false,
                            wrap: false,
                            kids: [
                              { t: 'text', text: 'Mary Cullen', small: false, strong: true },
                              { t: 'text', text: 'Daughter, about 1890', small: true, strong: false },
                              { t: 'text', text: 'Line 3 of the page', small: true, strong: false },
                            ],
                          },
                          { t: 'text', text: 'New', small: true, strong: false, tone: 'plain', badge: true },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Join people who are already in my tree', on: true, off: false },
              { t: 'chips', options: ['One household', 'The whole page'], on: [0], off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Each person keeps a link to their line, so you can check the page yourself.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Add 3 people to my tree', primary: true, off: false },
              { t: 'button', label: 'Choose one by one', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Ask me when unsure below', mode: 'Manual', value: '0.70', pct: 70, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Join people already in the tree', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Reading style', value: 'Careful', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Handwriting', value: 'Include', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Lines read', '0', '4'], tag: 'better', tone: 'ok' },
        { cells: ['People suggested', '0', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Lines marked unsure', '0', '1'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the household', detail: 'Lines 1 to 4', secs: '2 s', state: 'done' },
      { label: 'Read each line', detail: '4 lines', secs: '5 s', state: 'done' },
      { label: 'Compare with the tree', detail: '1 may be the same', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '88': {
    no: 88,
    title: 'When records disagree',
    sub: 'Studio view: settings, scores and steps. Rules for what counts as a disagreement and how a choice is saved.',
    module: 'All 3',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'What', small: false, strong: false },
          { t: 'text', text: 'One record says', small: false, strong: false },
          { t: 'text', text: 'Another says', small: false, strong: false },
          { t: 'text', text: 'Your choice', small: false, strong: false },
          { t: 'text', text: 'Born', small: false, strong: false },
          { t: 'text', text: '1921', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'Baptism entry', small: true, strong: false },
          { t: 'text', text: '1920', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'Funeral notice, 1998', small: true, strong: false },
          { t: 'seg', options: ['1921', '1920', 'Both'], on: 0, off: false },
          { t: 'text', text: 'Married', small: false, strong: false },
          { t: 'text', text: '1946', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'Marriage entry', small: true, strong: false },
          { t: 'text', text: '1945', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'Peg remembers, tape 2', small: true, strong: false },
          { t: 'seg', options: ['1946', '1945', 'Both'], on: 2, off: false },
          { t: 'text', text: 'Born in', small: false, strong: false },
          { t: 'text', text: 'Galway', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'Baptism entry', small: true, strong: false },
          { t: 'text', text: 'Galway city', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'Letter, 1947', small: true, strong: false },
          { t: 'text', text: 'Same place', small: true, strong: false, tone: 'ok', badge: true },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['All 3', 'Not decided', 'Decided'], on: [0], off: false },
              { t: 'toggle', label: 'Show family memories as well as records', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Records come first. Both sides are always kept, whatever you choose. Sample facts, made up for this design.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save my choices', primary: true, off: false },
              { t: 'button', label: 'Keep both for all', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Prefer records over memories', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'slider',
                label: 'Years count as different when apart by more than',
                mode: 'Manual',
                value: '1 year',
                pct: 15,
                off: false,
              },
            ],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Same place, different spelling', value: 'Treat as the same', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Ask the Owner when a link is affected', on: true, off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Disagreements found', '0', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Same place, different spelling', '0', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Chosen by you', '0', '2'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Collect each fact', detail: '14 facts', secs: '1 s', state: 'done' },
      { label: 'Compare across records', detail: '3 disagree', secs: '1 s', state: 'done' },
      { label: 'Group them for you', detail: '3 rows', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '95': {
    no: 95,
    title: 'Photos from the same day',
    sub: 'Studio view: settings, scores and steps. How photos were grouped and how close the times and pictures had to be.',
    module: '',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: "Children's party", small: false, strong: true },
                      { t: 'text', text: 'Probably one afternoon', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Same event', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              { t: 'image', pic: { src: 'film_k0.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: '2:10 pm', small: false, strong: false },
              { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: '2:14 pm', small: false, strong: false },
              { t: 'image', pic: { src: 'film_k2.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: '2:19 pm', small: false, strong: false },
              {
                t: 'group',
                row: true,
                wrap: true,
                kids: [
                  { t: 'text', text: 'Same table', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'text', text: 'Same clothes', small: true, strong: false, tone: 'plain', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Summer 1946', small: false, strong: true },
                      { t: 'text', text: 'Two places, maybe two days', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Please check', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              { t: 'image', pic: { src: 'picnic1946.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Marked 1946', small: false, strong: false },
              { t: 'image', pic: { src: 'home1946.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Marked 1946', small: false, strong: false },
              { t: 'text', text: 'Add a photo', small: false, strong: false },
              {
                t: 'group',
                row: true,
                wrap: true,
                kids: [
                  { t: 'text', text: 'Both marked 1946', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'text', text: 'Different places', small: true, strong: false, tone: 'plain', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'slider', label: 'Count as the same day when taken within', mode: 'Manual', value: '3 hours', pct: 45, off: false },
                ],
              },
              { t: 'toggle', label: 'Use the date saved in the file', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Groups found', value: '3 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Photos left alone', value: '2 (example)', tag: '', tone: 'plain' },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep these groups', primary: true, off: false },
              { t: 'button', label: 'Split a group', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Same day when closer than', mode: 'Manual', value: '3 h', pct: 45, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Use the date saved in the file', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Compare the pictures themselves', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Speed', value: 'Standard', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Groups found', '0', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Photos left alone', '7', '2'], tag: 'better', tone: 'ok' },
        { cells: ['Groups that need a look', '1', '1'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the dates in the files', detail: '5 of 7 photos have one', secs: '1 s', state: 'done' },
      { label: 'Compare the pictures', detail: 'Clothes and room match in 3', secs: '4 s', state: 'done' },
      { label: 'Make groups', detail: '3 groups', secs: '1 s', state: 'done' },
      { label: 'Mark the unsure group', detail: '1 group needs a look', secs: '1 s', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '97': {
    no: 97,
    title: 'Search by meaning',
    sub: 'Studio view: settings, scores and steps. How strict the meaning match is, and which items were checked.',
    module: 'Everything',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'when the family left Ireland', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Tape, 1978: Mum talks about leaving', small: false, strong: true },
                      { t: 'text', text: '"I remember the day we', small: false, strong: false },
                      { t: 'text', text: 'left Galway', small: false, strong: false },
                      { t: 'text', text: '. It rained all morning." at 00:12', small: false, strong: false },
                      { t: 'text', text: 'Why: leaving Galway means leaving Ireland.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Strong', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Letter, 12 March 1947', small: false, strong: true },
                      { t: 'text', text: '"We', small: false, strong: false },
                      { t: 'text', text: 'reached Boston after nine days at sea', small: false, strong: false },
                      { t: 'text', text: '."', small: false, strong: false },
                      { t: 'text', text: 'Why: a sea crossing after leaving home.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Good', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['By meaning', 'Exact words'], on: 0, off: false },
              { t: 'chips', options: ['Everything', 'Documents', 'Photos', 'Tapes'], on: [0], off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Matches are by meaning, so they can be wrong. Open the source to check. Sample items, made up for this design.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Search', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Show matches above', mode: 'Manual', value: '0.55', pct: 55, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Add words that mean the same', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Also search the exact words', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Search style', value: 'Standard', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Results by exact words', '1', '1'], tag: 'same', tone: 'plain' },
        { cells: ['Results by meaning', '0', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Wrong results in a sample check', '2', '1'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read the question', detail: 'Leaving home overseas', secs: '1 s', state: 'done' },
      { label: 'Find items that mean the same', detail: '3 found', secs: '2 s', state: 'done' },
      { label: 'Drop items you may not open', detail: '0 dropped', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '98': {
    no: 98,
    title: 'Find a person in every photo',
    sub: 'Studio view: settings, scores and steps. How strict the match is, and who is left out because they did not agree.',
    module: '',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · behind the face gate',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Peg Walsh', small: false, strong: true },
                  { t: 'text', text: 'Chosen from a home film. Agreed on 12 Nov (example)', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Agreed', small: true, strong: false, tone: 'ok', badge: true },
            ],
          },
          { t: 'text', text: 'MATCHES, BEST FIRST', small: true, strong: true },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'film_k0.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Film, 0:41', small: false, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Very likely', small: true, strong: false, tone: 'ok', badge: true }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Yes, her', small: false, strong: false },
                  { t: 'text', text: 'Not her', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'film_k2.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Film, 1:02', small: false, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Very likely', small: true, strong: false, tone: 'ok', badge: true }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Yes, her', small: false, strong: false },
                  { t: 'text', text: 'Not her', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Photo', small: false, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Maybe', small: true, strong: false, tone: 'warn', badge: true }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Yes, her', small: false, strong: false },
                  { t: 'text', text: 'Not her', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Look for', value: 'Peg Walsh', off: false },
              { t: 'seg', options: ['Photos and film', 'Photos only', 'Film only'], on: 0, off: true },
            ],
          },
          { t: 'note', text: "Behind the face gate, with each person's agreement", tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Searched', value: '212 photos, 14 films (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Example results. A match is only a suggestion. You say yes or no to each one.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Confirm a match', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Find this person', primary: false, off: true },
              { t: 'note', text: "Behind the face gate, with each person's agreement", tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Say "very likely" above', mode: 'Manual', value: '0.82', pct: 82, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Say "maybe" above', mode: 'Manual', value: '0.60', pct: 60, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Search speed', value: 'Careful', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Only people who agreed', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Pictures searched', '0', '226'], tag: 'better', tone: 'ok' },
        { cells: ['Very likely', '0', '2'], tag: 'better', tone: 'ok' },
        { cells: ['Maybe, a person must check', '0', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Skipped, no agreement', '31', '31'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Check who agreed', detail: '3 of 4 people agreed', secs: '1 s', state: 'done' },
      { label: 'Find the faces', detail: '226 pictures', secs: '38 s', state: 'done' },
      { label: 'Compare with the chosen face', detail: '6 possible matches', secs: '6 s', state: 'done' },
      { label: 'Leave out people who did not agree', detail: '31 skipped', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '105': {
    no: 105,
    title: 'Stuck? Try this next',
    sub: 'Studio view: settings, scores and steps. How ideas are chosen and ranked for one stuck person.',
    module: '',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'I am stuck on', value: 'John Cullen, born about 1862', off: false },
              { t: 'toggle', label: 'Remember what I already tried', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '1. Look for a ship passenger list', small: false, strong: true },
                      { t: 'text', text: 'Around 1882, the year the census says he arrived.', small: true, strong: false },
                      { t: 'text', text: 'Why: it may name his home town and who travelled with him.', small: true, strong: false },
                      {
                        t: 'group',
                        row: true,
                        wrap: false,
                        kids: [
                          { t: 'button', label: 'Add to my to-do list', primary: true, off: false },
                          { t: 'button', label: 'Tried it', primary: false, off: false },
                        ],
                      },
                    ],
                  },
                  { t: 'text', text: 'Best next step', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '2. Look for his marriage entry', small: false, strong: true },
                      { t: 'text', text: 'Before 1890, when his daughter Mary was born.', small: true, strong: false },
                      { t: 'text', text: 'Why: marriage entries often name both fathers.', small: true, strong: false },
                      {
                        t: 'group',
                        row: true,
                        wrap: false,
                        kids: [
                          { t: 'button', label: 'Add to my to-do list', primary: true, off: false },
                          { t: 'button', label: 'Tried it', primary: false, off: false },
                        ],
                      },
                    ],
                  },
                  { t: 'text', text: 'Good idea', small: true, strong: false, tone: 'plain', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'These are ideas, not facts. Sample person and records, made up for this design.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Add all three to my list', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Show an idea above', mode: 'Manual', value: '0.60', pct: 60, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Skip ideas I already tried', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Rank by', value: 'Most likely to help first', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Only records I can reach', on: false, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Ideas suggested', '0', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Ideas skipped as already tried', '2', '0'], tag: 'better', tone: 'ok' },
        { cells: ['Ideas with a reason shown', '0', '3'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read what we know about John', detail: '5 facts', secs: '1 s', state: 'done' },
      { label: 'Find what is missing', detail: '3 gaps', secs: '1 s', state: 'done' },
      { label: 'Pick the next records', detail: '3 ideas', secs: '2 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '111': {
    no: 111,
    title: 'Make an old photo blink and smile',
    sub: 'Studio view: settings, scores and steps. Movement strength, length and the checks run before a clip is made.',
    module: '',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'lady_fixed.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
              { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
              { t: 'text', text: 'Eyes blink twice, then a small smile', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'WHAT IT WILL DO', small: true, strong: true },
                  { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'Blinks twice', small: false, strong: false }] },
                  { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'A small, gentle smile', small: false, strong: false }] },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [{ t: 'text', text: 'Head and clothes stay still', small: false, strong: false }],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'BEFORE IT IS MADE', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The person pictured has passed away, or has agreed', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The clip is marked AI-made', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['Blink', 'Smile', 'Blink and smile'], on: 2, off: false },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'How much it moves', mode: 'Manual', value: 'A little', pct: 30, off: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '12 credits (example)', tag: '', tone: 'plain' }],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make it', primary: true, off: false },
              { t: 'button', label: 'See a sample', primary: false, off: false },
            ],
          },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'seg', options: ['Gentle', 'Normal'], on: 0, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Movement strength', mode: 'Manual', value: '0.30', pct: 30, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Length', value: '4 seconds', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Quality', value: 'Standard', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Stamp "AI-made" on the clip', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Length (seconds)', '0', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Face matches the photo (example)', '0.00', '0.93'], tag: 'better', tone: 'ok' },
        { cells: ['Frames made', '0', '96'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Check consent', detail: 'Passed away; family agreed', secs: '1 s', state: 'done' },
      { label: 'Find the face', detail: '1 face', secs: '2 s', state: 'done' },
      { label: 'Add a blink and a smile', detail: '96 frames', secs: '41 s', state: 'done' },
      { label: 'Stamp the AI-made label', detail: 'On every frame', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '131': {
    no: 131,
    title: 'The family face through the generations',
    sub: 'Studio view: settings, scores and steps. Which photos were used and which faces were left out.',
    module: 'By generation',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · real photos; behind the face gate for matching',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'OLDEST', small: false, strong: false },
                  { t: 'text', text: 'YOUNGEST', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'elder.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Patrick', small: false, strong: true },
                      { t: 'text', text: 'about 1890', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Michael', small: false, strong: true },
                      { t: 'text', text: 'about 1912', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Annie', small: false, strong: true },
                      { t: 'text', text: 'about 1912', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Margaret', small: false, strong: true },
                      { t: 'text', text: 'about 1930', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Peg', small: false, strong: true },
                      { t: 'text', text: '1956', small: true, strong: false },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'text',
            text: 'Real public-domain photos used as samples. Names and years are examples. No AI-made faces.',
            small: true,
            strong: false,
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Family line', value: "Walsh, father's side", off: false },
              { t: 'chips', options: ['By generation', 'By year'], on: [0], off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'text', text: 'Only real photos are used. Nothing here is AI-made.', small: true, strong: false }],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the timeline', primary: true, off: false },
              { t: 'button', label: 'Save as a picture', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Use faces larger than', mode: 'Manual', value: '60 px', pct: 35, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Pick one face per person', value: 'The clearest', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Only people who agreed', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Leave out living people under 18', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Faces found', '0', '14'], tag: 'better', tone: 'ok' },
        { cells: ['Faces used', '0', '5'], tag: 'better', tone: 'ok' },
        { cells: ['Left out: too small or blurred', '6', '6'], tag: 'same', tone: 'plain' },
        { cells: ['Left out: no agreement', '3', '3'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find the faces', detail: '14 faces in 9 photos', secs: '12 s', state: 'done' },
      { label: 'Match faces to people', detail: '5 people', secs: '3 s', state: 'done' },
      { label: 'Pick the clearest face for each', detail: '5 chosen', secs: '1 s', state: 'done' },
      { label: 'Order by year', detail: '1890 to 1956', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '135': {
    no: 135,
    title: 'Hide living people',
    sub: 'Studio view: settings, scores and steps. The rules that decide who counts as living, and the checks run before anything leaves.',
    module: '',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Partly · living flag hides from shared output',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'Person', small: false, strong: false },
          { t: 'text', text: 'Why hidden', small: false, strong: false },
          { t: 'text', text: 'Others see', small: false, strong: false },
          { t: 'text', text: 'Aoife Walsh, born 1984', small: false, strong: false },
          { t: 'text', text: 'Alive', small: false, strong: false },
          { t: 'text', text: 'Living person', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Declan Walsh, born 2009', small: false, strong: false },
          { t: 'text', text: 'Under 18', small: false, strong: false },
          { t: 'text', text: 'Living person', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Unknown woman, glass negative 0412', small: false, strong: false },
          { t: 'text', text: 'No record of death', small: false, strong: false },
          { t: 'text', text: 'Living person', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Margaret Walsh, 1921 to 1998', small: false, strong: false },
          { t: 'text', text: 'Death record found', small: false, strong: false },
          { t: 'text', text: 'Shown by name', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Hide living people from relatives and from anything I share', on: true, off: false },
              { t: 'toggle', label: 'Always hide anyone under 18', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Hidden right now', value: '3 of 9 people (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Only the Owner can show a living person, one person at a time. Each time is written to the history.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the privacy setting', primary: true, off: false },
              { t: 'button', label: 'Show one person', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Count as living if born within', mode: 'Manual', value: '100 years', pct: 77, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Age that counts as a child', value: '18', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Birth year not known', value: 'Treat as living', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Apply to search answers', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Apply to every share link, file and print', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Let a Member switch hiding off', on: false, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['People shown by name to a Viewer', '9', '6'], tag: 'better', tone: 'ok' },
        { cells: ['Living names found in a share or file', '0', '0'], tag: 'same', tone: 'plain' },
        { cells: ['People held back: birth year not known', '1', '1'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Read birth and death years', detail: '9 people', secs: '1 s', state: 'done' },
      { label: 'Mark living and children', detail: '3 marked hidden', secs: '1 s', state: 'done' },
      { label: 'Scan shares and files for names', detail: 'No living names found', secs: '2 s', state: 'done' },
      { label: 'Write to the history', detail: 'Recorded', secs: '0 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '137': {
    no: 137,
    title: 'Family tree file',
    sub: 'Studio view: settings, scores and steps. How the file is written, checked and approved before the link is made.',
    module: 'Everyone I may share',
    buildNote: 'Build note: Module 2 Family tree · 28 Dec Partly · people and families, export only',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'What goes in', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['Everyone I may share', 'One branch', 'Ancestors only'], on: [0], off: false },
                  { t: 'toggle', label: 'Add the source for each fact', on: true, off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Who stays out', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'toggle', label: 'Leave out living people and anyone under 18', on: true, off: false },
                  { t: 'toggle', label: 'Leave out photos, faces and DNA, always', on: true, off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'People in the file', value: '46 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Left out: living or under 18', value: '11 (example)', tag: '', tone: 'plain' },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the file', primary: true, off: false },
              { t: 'button', label: 'Preview the first 10 people', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'File format', value: 'GEDCOM 7.0', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Text encoding', value: 'UTF-8', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Write each source as a citation', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Include links to pictures', on: false, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Private facts', value: 'Leave out', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Files above this size need approval', value: '50 MB', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['People', '46', '46'], tag: 'same', tone: 'plain' },
        { cells: ['Facts with a source', '188', '212'], tag: 'better', tone: 'ok' },
        { cells: ['Living or under-18 people in the file', '11', '0'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Collect the people you chose', detail: '57 people', secs: '1 s', state: 'done' },
      { label: 'Take out living people and children', detail: '11 left out', secs: '1 s', state: 'done' },
      { label: 'Write the file', detail: '46 people, 230 facts', secs: '2 s', state: 'done' },
      { label: 'Open it in a test reader', detail: 'Opens, no errors', secs: '3 s', state: 'done' },
      { label: 'Make the download link', detail: 'Ends in 48 hours', secs: '0 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '140': {
    no: 140,
    title: 'Blur living people before you share',
    sub: 'Studio view: settings, scores and steps. How faces are found and how strong the blur is. Faces are never matched to a person.',
    module: 'Soft blur',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: 'Blurred', small: false, strong: false },
                  { t: 'text', text: 'Shown', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '', small: false, strong: false },
                      { t: 'text', text: '03:25 / 11:40', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'text',
                    text: 'Sample reel: one film frame stands in for a scene. The blur is drawn on screen as an example.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Faces in this scene', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Peg Walsh, living', small: false, strong: true },
                          { t: 'text', text: 'Not yet agreed to be shown', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Blurred', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Tom Walsh, living', small: false, strong: true },
                          { t: 'text', text: 'Agreed on 2 December', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Shown', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Anyone not named', small: false, strong: true },
                          { t: 'text', text: 'Blurred until you name them', small: true, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Blurred', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Blur anyone who may be living', on: true, off: false },
              { t: 'chips', options: ['Soft blur', 'Strong blur', 'Black box'], on: [0], off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'The blur is added to the shared copy only. You tag faces by hand; we never match a face for you.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make the blurred copy', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Find faces when we are at least this sure', mode: 'Manual', value: '55%', pct: 55, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Blur strength', mode: 'Manual', value: '14 pixels', pct: 70, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Keep the blur after a face leaves for', mode: 'Manual', value: '2 s', pct: 30, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Check every 5th frame', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Faces found', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Faces named by hand', '0', '2'], tag: 'better', tone: 'ok' },
        { cells: ['Blurred in the shared copy', '1', '2'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Find face boxes', detail: '3 boxes', secs: '22 s', state: 'done' },
      { label: 'Follow each box through the film', detail: '3 tracks', secs: '14 s', state: 'done' },
      { label: 'Apply your choices', detail: '2 blurred, 1 shown', secs: '3 s', state: 'done' },
      { label: 'Check the shared copy', detail: 'No blur missing', secs: '5 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '144': {
    no: 144,
    title: 'Change history',
    sub: 'Studio view: settings, scores and steps. How long changes are kept, how they are grouped and who may undo them.',
    module: 'Everything',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Today in the Walsh family archive', small: false, strong: true, head: true },
              { t: 'text', text: '5 changes', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '10:11', small: false, strong: true },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Colour added to the Wedding portrait, 1946 (marked AI)', small: false, strong: false },
                      { t: 'text', text: 'Tom Walsh · you can go back', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '10:05', small: false, strong: true },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Dust spots cleaned on the Wedding portrait (AI, checked by Tom)', small: false, strong: false },
                      { t: 'text', text: 'Automatic · you can go back', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '09:58', small: false, strong: true },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Name on the postcard changed from "Mat" to "Mary"', small: false, strong: false },
                      { t: 'text', text: 'Tom Walsh · the old text is kept', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['Everything', 'AI changes', "People's fixes", 'Mine'], on: [0], off: false },
                  { t: 'toggle', label: 'Show the earlier version beside each change', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'Your original is never changed. A change can be undone, and the undo is kept too.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Go back to this version', primary: true, off: false }] },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Keep the history for', value: 'For ever', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Group quick changes made within', value: '5 minutes', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Keep the settings the AI used for each change', on: true, off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: "Only the Owner can undo other people's changes", on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Export the log as', value: 'Table (CSV)', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Changes kept', '236', '236'], tag: 'same', tone: 'plain' },
        { cells: ['Changes undone', '6', '6'], tag: 'same', tone: 'plain' },
        { cells: ['Changes with no name on them', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Record the change', detail: 'Who, what, when', secs: '0 s', state: 'done' },
      { label: 'Keep the earlier version', detail: 'Stored beside it', secs: '1 s', state: 'done' },
      { label: 'Add to the log', detail: 'Entry 236', secs: '0 s', state: 'done' },
      { label: 'Check the log has no gaps', detail: 'None missing', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '145': {
    no: 145,
    title: 'Copies built to last',
    sub: 'Studio view: settings, scores and steps. Formats, picture quality and checks for long-term copies.',
    module: 'Letters',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Long-lasting pages', small: false, strong: true },
                      { t: 'text', text: 'For letters, registers and certificates', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'On', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Full-quality pictures', small: false, strong: true },
                      { t: 'text', text: 'Photos kept at their best, never squeezed', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'On', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Proof nothing changed', small: false, strong: true },
                      { t: 'text', text: 'A check code for every file, so an archive can test it', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'On', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'PREVIEW OF WHAT LEAVES', small: true, strong: true },
              {
                t: 'text',
                text: 'Walsh letters 1946 to 1950: 14 pages and 3 photos. Pages with living people are left out for Viewers. A contents list comes with the copy.',
                small: false,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Letters', 'Photos', 'Everything'], on: [0], off: false },
              { t: 'toggle', label: 'Add a contents list', on: true, off: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the copies', primary: true, off: false },
              { t: 'button', label: 'Download', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Document format', value: 'PDF/A-2b', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Picture format', value: 'TIFF, not squeezed', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Scan quality', value: '400 dpi', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Keep the fonts inside the file', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Write a check code for every file', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Files made', '0', '17'], tag: 'changed', tone: 'plain' },
        { cells: ['Files that pass the archive check', '0', '17'], tag: 'better', tone: 'ok' },
        { cells: ['Files over 50 MB', '0', '1'], tag: 'changed', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Make long-lasting pages', detail: '14 pages', secs: '12 s', state: 'done' },
      { label: 'Make full-quality pictures', detail: '3 pictures', secs: '8 s', state: 'done' },
      { label: 'Check every file', detail: '17 of 17 pass', secs: '4 s', state: 'done' },
      { label: 'Write the contents list', detail: '1 list', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '149': {
    no: 149,
    title: 'Does this photo look AI-made?',
    sub: 'Studio view: settings, scores and steps. What each sign scored and how strict the check is.',
    module: 'This photo',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · needs a detector model; paid APIs off',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'mother.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Number', small: false, strong: false },
              { t: 'text', text: 'Edge', small: false, strong: false },
              {
                t: 'text',
                text: 'Public-domain photo, which is real. The marks are drawn as an example of what the tool shows.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Overall', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'A few places to look at (example)', small: false, strong: false },
                      { t: 'text', text: 'Look closer', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Bottom right', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'A number that looks added later', small: false, strong: false },
                      { t: 'text', text: 'Look closer', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Left girl', small: true, strong: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'The edge looks cut out', small: false, strong: false },
                      { t: 'text', text: 'Looks edited', small: true, strong: false, tone: 'bad', badge: true },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['This photo', 'The whole album'], on: [0], off: false },
                  { t: 'toggle', label: 'Check every new photo when it is added', on: true, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'A flag is a hint, not a verdict. A person decides, and the original is never changed.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Mark as checked', primary: true, off: false },
                  { t: 'button', label: 'Add a note', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Flag a photo above', mode: 'Manual', value: '0.55', pct: 55, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Check', value: 'Careful', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Check every new upload', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Ignore scanner and catalogue marks', on: false, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Marks found', '0', '2'], tag: 'better', tone: 'ok' },
        { cells: ['Edges flagged', '0', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Photos checked', '0', '1'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Look at the whole picture', detail: 'No AI-made pattern', secs: '3 s', state: 'done' },
      { label: 'Look at the edges', detail: '1 edge looks cut out', secs: '2 s', state: 'warn' },
      { label: 'Look at added marks', detail: '1 number looks added', secs: '1 s', state: 'warn' },
      { label: 'Write the result', detail: 'Flagged as a hint', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '150': {
    no: 150,
    title: 'Memory Fun guardrails',
    sub: 'Studio view: settings, scores and steps. Platform limits that a space can tighten but never loosen.',
    module: '',
    buildNote:
      'Build note: Platform teams · 28 Dec Later · one rule set for labels, consent, blocked prompts; each generator stamps its output',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Labels', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'toggle', label: 'Put "AI-made" on every animated photo', on: true, off: false },
                  { t: 'toggle', label: 'Keep the label when it is shared', on: true, off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Who must say yes', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'toggle', label: 'A living person must have said yes first', on: true, off: false },
                  { t: 'toggle', label: 'Anyone under 18: a parent must say yes', on: true, off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '"Make Grandad give a speech"', small: false, strong: true },
                      { t: 'text', text: 'Stopped: he never said it and no recording of it exists.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Stopped', small: true, strong: false, tone: 'bad', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: '"Animate Declan\'s photo"', small: false, strong: true },
                      { t: 'text', text: "Held: Declan is under 18 and needs a parent's yes.", small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Held', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Save the rules', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Label style', value: 'Corner label and file note', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: "A person's yes lasts", value: '1 year', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'slider',
                label: 'Stop a request when it matches a blocked phrase above',
                mode: 'Manual',
                value: '0.80',
                pct: 80,
                off: false,
              },
            ],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: "Youngest age without a parent's yes", value: '18', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Keep a copy of every stopped request', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Blocked phrases for every space', value: 'Edited by platform staff', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Requests stopped this month', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Animations with the label', '12', '12'], tag: 'same', tone: 'plain' },
        { cells: ['Animations shared without a recorded yes', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Check who is in the photo', detail: '2 people', secs: '1 s', state: 'done' },
      { label: "Check each person's yes", detail: '1 yes, 1 held', secs: '0 s', state: 'done' },
      { label: 'Check the request wording', detail: 'Passed', secs: '1 s', state: 'done' },
      { label: 'Stamp the label', detail: 'Waiting for the held yes', secs: '', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '151': {
    no: 151,
    title: 'Export everything',
    sub: 'Studio view: settings, scores and steps. Formats, size limits and approval rules for exports.',
    module: '',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Family tree', small: false, strong: true },
                      { t: 'text', text: 'Opens in other family tree programs, 0.4 MB', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'On', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Documents', small: false, strong: true },
                      { t: 'text', text: 'Long-lasting PDF and Word, 312 MB', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'On', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Tables', small: false, strong: true },
                      { t: 'text', text: 'Excel, 4 MB', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Off', small: true, strong: false, tone: 'plain', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'PREVIEW OF WHAT LEAVES', small: true, strong: true },
              {
                t: 'text',
                text: 'Your people, papers and pictures with the facts and sources. 11 living people and 2 children are left out. Faces, voices and DNA are never included. Sizes are examples.',
                small: false,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Leave out living people and children', on: true, off: false },
              { t: 'select', label: 'Download link ends', value: 'After 48 hours', off: false },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Prepare my export', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Family tree file version', value: 'GEDCOM 7.0', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Document format', value: 'PDF/A-2b and Word', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Pictures for archives', value: 'IIIF with the original files', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Split a big ZIP at', value: '4 GB', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Add a checksum list', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Leave out living and unknown people', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Exports above this size need approval', value: '5 GB', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['People in the export', '46', '46'], tag: 'same', tone: 'plain' },
        { cells: ['Files in the export', '214', '214'], tag: 'same', tone: 'plain' },
        { cells: ['Living names found in the export', '11', '0'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Collect what you chose', detail: '214 files, 46 people', secs: '4 s', state: 'done' },
      { label: 'Hide living people and children', detail: '11 left out', secs: '1 s', state: 'done' },
      { label: 'Remove face and DNA data', detail: 'Never included', secs: '0 s', state: 'done' },
      { label: 'Pack and check', detail: '1.2 of 1.8 GB', secs: '1 m 30 s', state: 'done' },
      { label: 'Make the download link', detail: 'After the check', secs: '', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '152': {
    no: 152,
    title: 'Bulk processing',
    sub: 'Studio view: settings, scores and steps. How a large batch is split, run side by side and kept safe.',
    module: '',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Partly · batch queue',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'The plan: 104 pages in 3 parts', small: false, strong: true, head: true },
              { t: 'text', text: '120 credits', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Pages 1 to 40', small: false, strong: true },
                      { t: 'text', text: '40 printed pages · 40 credits', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Ready', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'text', text: '2 min', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Pages 41 to 80', small: false, strong: true },
                      { t: 'text', text: '38 printed, 2 handwritten · 48 credits', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Ready', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'text', text: '3 min', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Pages 81 to 104', small: false, strong: true },
                      { t: 'text', text: '22 printed, 2 handwritten · 32 credits', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Ready', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'text', text: '2 min', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Folder to read', value: 'Walsh letters 1946 (104 pages)', off: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'slider', label: 'Credits to hold while it runs', mode: 'Manual', value: '120 of 186', pct: 65, off: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Credits held', value: '120 of your 186', tag: '', tone: 'plain' },
                  {
                    t: 'text',
                    text: 'Printed page 1 credit, handwritten page 5. Credits not used come back when the batch ends.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Start the batch', primary: true, off: false },
                  { t: 'button', label: 'Cancel', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Part size', value: '40 pages', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Parts read at the same time', value: '4', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'If a page fails', value: 'Try twice, then ask a person', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Pause the batch if 3 parts in a row fail', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Run big batches at night', on: false, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Members may start up to', value: '250 pages', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Pages read per minute', '22', '31'], tag: 'better', tone: 'ok' },
        { cells: ['Pages that needed a second try', '9', '4'], tag: 'better', tone: 'ok' },
        { cells: ['Credits held and not used', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Count the pages', detail: '104 pages, 4 handwritten', secs: '1 s', state: 'done' },
      { label: 'Plan the parts', detail: '3 parts of up to 40 pages', secs: '1 s', state: 'done' },
      { label: 'Check the credits', detail: '120 needed, 186 available', secs: '0 s', state: 'done' },
      { label: 'Check every page opens', detail: 'Page 17: torn corner', secs: '2 s', state: 'warn' },
      { label: 'Start the batch', detail: 'Waiting for you', secs: '', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '153': {
    no: 153,
    title: 'Check queue',
    sub: 'Studio view: settings, scores and steps. What puts an item on the queue, and how items are given out.',
    module: 'All',
    buildNote: 'Build note: Module 1 Documents · 28 Dec Partly · documents only',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Waiting for a look', small: false, strong: true, head: true },
              { t: 'text', text: '3 items (example)', small: true, strong: false, tone: 'warn', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Handwritten name on the 1946 letter, page 3', small: false, strong: true },
                      { t: 'text', text: 'Name · from the Walsh letters', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Needs a look', small: true, strong: false, tone: 'warn', badge: true },
                  { t: 'text', text: 'Today', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Two dates disagree: baptism 1948 or 1949', small: false, strong: true },
                      { t: 'text', text: 'Date · Peg Walsh', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Needs a look', small: true, strong: false, tone: 'warn', badge: true },
                  { t: 'text', text: 'Today', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'A line we could not read, page 17', small: false, strong: true },
                      { t: 'text', text: 'Unreadable line · 3 days waiting', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Late', small: true, strong: false, tone: 'warn', badge: true },
                  { t: 'text', text: '3 days', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['All', 'Names', 'Dates', 'Places', 'Unreadable'], on: [0], off: false },
                  { t: 'toggle', label: 'Only items given to me', on: false, off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'A checker sees only the items given to them or left open to every checker.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Check the next one', primary: true, off: false },
                  { t: 'button', label: 'Give items out', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'slider',
                label: 'Put a reading on the queue when sureness is below',
                mode: 'Manual',
                value: '0.72',
                pct: 72,
                off: false,
              },
            ],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Add two readings that disagree', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Add a date that cannot be right', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Give items out', value: 'One each, in turn', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'An item goes back to the pool after', value: '3 days', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Names need a second check', on: false, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Items waiting', '9', '3'], tag: 'better', tone: 'ok' },
        { cells: ['Items older than 3 days', '6', '1'], tag: 'better', tone: 'ok' },
        { cells: ['Items checked per helper per day', '9', '12'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Collect doubtful items', detail: '9 found', secs: '2 s', state: 'done' },
      { label: 'Group by kind', detail: '3 kinds', secs: '1 s', state: 'done' },
      { label: 'Give items out', detail: '3 given to 3 helpers', secs: '1 s', state: 'done' },
      { label: 'Remind helpers', detail: '1 helper has not opened theirs', secs: '', state: 'warn' },
    ],
    roleView: null,
    viewing: null,
  },
  '154': {
    no: 154,
    title: 'Volunteers',
    sub: 'Studio view: settings, scores and steps. What a helper may see, how much they get at a time and how their work is double-checked.',
    module: 'Names',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Your helpers', small: false, strong: true, head: true },
              { t: 'text', text: '3 people (example numbers)', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Helper', small: false, strong: false },
              { t: 'text', text: 'Checks', small: false, strong: false },
              { t: 'text', text: 'Done', small: false, strong: false },
              { t: 'text', text: 'State', small: false, strong: false },
              { t: 'text', text: 'Nora Byrne', small: false, strong: false },
              { t: 'text', text: 'Names', small: false, strong: false },
              { t: 'text', text: '212', small: false, strong: false },
              { t: 'text', text: 'Active', small: true, strong: false, tone: 'ok', badge: true },
              { t: 'text', text: 'Aoife Walsh', small: false, strong: false },
              { t: 'text', text: 'Dates', small: false, strong: false },
              { t: 'text', text: '88', small: false, strong: false },
              { t: 'text', text: 'Active', small: true, strong: false, tone: 'ok', badge: true },
              { t: 'text', text: 'A cousin (invited)', small: false, strong: false },
              { t: 'text', text: 'Places', small: false, strong: false },
              { t: 'text', text: '0', small: false, strong: false },
              { t: 'text', text: 'Invited', small: true, strong: false, tone: 'warn', badge: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Invite by e-mail', value: 'helper@example.org', off: false },
                  { t: 'chips', options: ['Names', 'Dates', 'Places', 'Handwriting'], on: [0], off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'A helper sees only what you give them, nothing else. Every change they make is kept in the history.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Invite the helper', primary: true, off: false }] },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Items given out at a time', value: '50', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'A helper can check until', value: '60 days', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Items a second helper checks again', mode: 'Manual', value: '20 %', pct: 20, off: false }],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'A helper sees only items given to them', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Helpers can add comments', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Agreement shown first', value: 'Helper agreement (short)', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Items waiting for a helper', '120', '74'], tag: 'better', tone: 'ok' },
        { cells: ['Items checked this week', '88', '212'], tag: 'better', tone: 'ok' },
        { cells: ['Disagreements between two helpers', '3', '3'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Invite sent', detail: 'helper@example.org', secs: '0 s', state: 'done' },
      { label: 'Helper accepted the agreement', detail: 'Signed in', secs: '', state: 'done' },
      { label: 'Items given out', detail: '50 names', secs: '1 s', state: 'done' },
      { label: 'Second look on a sample', detail: '4 of 10 done', secs: '', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '155': {
    no: 155,
    title: 'Client projects',
    sub: 'Studio view: settings, scores and steps. How a case is set up, who can read its report and how long it is kept.',
    module: 'Tasks',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Byrne family of Galway (example case)', small: false, strong: true, head: true },
              { t: 'text', text: '1 of 3 tasks done', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Find the Byrne household in the 1901 census', small: false, strong: true },
                      { t: 'text', text: 'Nora Byrne', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Done', small: true, strong: false, tone: 'ok', badge: true },
                  { t: 'text', text: 'Mon 7 Dec', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Match the baptism to Margaret Walsh', small: false, strong: true },
                      { t: 'text', text: 'Nora Byrne', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Needs a look', small: true, strong: false, tone: 'warn', badge: true },
                  { t: 'text', text: 'Today', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Write up what we found', small: false, strong: true },
                      { t: 'text', text: 'Maeve Walsh', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Waiting', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'text', text: 'Mon 14 Dec', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Case', value: 'Byrne family of Galway (example)', off: false },
                  { t: 'chips', options: ['Tasks', 'Files', 'Report'], on: [0], off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Tasks done', value: '1 of 3', tag: '', tone: 'plain' },
                  {
                    t: 'text',
                    text: 'Example case. A case is shut off from every other case, and the person you research for sees only the finished report.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Add a task', primary: true, off: false },
                  { t: 'button', label: 'Make the report', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Report layout', value: 'Research report', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'The client can read the finished report online', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Client access ends', value: 'After 30 days', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Every task needs a second look', on: false, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Keep a finished case for', value: '2 years', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Hide living people in the report', on: true, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Tasks done', '1', '1'], tag: 'same', tone: 'plain' },
        { cells: ['Tasks with a second look', '1', '1'], tag: 'same', tone: 'plain' },
        { cells: ['Living names in the report', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Make the case', detail: 'Byrne family of Galway', secs: '0 s', state: 'done' },
      { label: 'Add tasks', detail: '3 tasks', secs: '1 s', state: 'done' },
      { label: 'Check the sources', detail: '2 of 3 sourced', secs: '', state: 'done' },
      { label: 'Make the report', detail: 'After the tasks', secs: '', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '156': {
    no: 156,
    title: 'Big collection view',
    sub: 'Studio view: settings, scores and steps. How the wall loads so a collection of many thousands stays fast.',
    module: 'Everything',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '1 to 18 of 12,480 items (example)', small: false, strong: true },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Sample pictures', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
              { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
              { t: 'image', pic: { src: 'picnic1946.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Living', small: true, strong: false, tone: 'warn', badge: true },
              { t: 'image', pic: { src: 'store.webp', pos: '', filter: '', overlay: '' } },
              { t: 'image', pic: { src: 'mother.webp', pos: '', filter: '', overlay: '' } },
              { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Living', small: true, strong: false, tone: 'warn', badge: true },
              { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
              { t: 'image', pic: { src: 'soldier.webp', pos: '', filter: '', overlay: '' } },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'Picture size', mode: 'Manual', value: 'Medium', pct: 45, off: false }],
              },
              { t: 'chips', options: ['Everything', 'Photos', 'Papers', 'Tapes', 'Films'], on: [0], off: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Pictures with living people are hidden for relatives who only look. Sample pictures.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Open the selected', primary: true, off: false },
              { t: 'button', label: 'Select this page', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'slider', label: 'Pictures loaded at a time', mode: 'Manual', value: '200', pct: 40, off: false }],
          },
        ],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Small pictures', value: 'Fast to load', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Load the next page before you reach it', on: true, off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Hide items with living people from Viewers', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Jump rail', value: 'By year', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['First screen shows in', '2.8 s', '0.9 s'], tag: 'better', tone: 'ok' },
        { cells: ['Items you can scroll through', '12,480', '12,480'], tag: 'same', tone: 'plain' },
        { cells: ['Pictures loaded but never seen', '60 %', '18 %'], tag: 'better', tone: 'ok' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Make small pictures', detail: '12,480 ready', secs: '4 m', state: 'done' },
      { label: 'Build the year rail', detail: '1880 to 2020', secs: '2 s', state: 'done' },
      { label: 'Hide living people for Viewers', detail: '412 items hidden', secs: '1 s', state: 'done' },
      { label: 'Load the first screen', detail: '18 pictures', secs: '0.9 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '157': {
    no: 157,
    title: 'Connect your systems',
    sub: 'Studio view: settings, scores and steps. A key lets another system use your archive. It can never do more than the Admin who makes it.',
    module: '',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Family website', small: false, strong: true },
                      { t: 'text', text: 'Shows the pages you choose to publish.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Off', small: true, strong: false, tone: 'plain', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Catalogue list', small: false, strong: true },
                      { t: 'text', text: 'Sends finished records out so your own list stays up to date.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'On', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Another app', small: false, strong: true },
                      { t: 'text', text: 'Another app reads your archive with a key.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Off', small: true, strong: false, tone: 'plain', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'PREVIEW OF WHAT LEAVES', small: true, strong: true },
              {
                t: 'text',
                text: 'Only items you have published, with their facts and sources. Living people, faces and original files never leave. A key is shown once.',
                small: false,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Only items I have published', on: true, off: false },
              { t: 'select', label: 'The link ends', value: 'After 90 days', off: false },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make a key for this link', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Key name', value: 'Catalogue link', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Can read files', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Can read people', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Can write files', on: false, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Ends', value: 'After 90 days', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Speed limit', value: '60 a minute', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Only from these addresses (optional)', value: '203.0.113.0/24', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Show the secret once, then never again', on: true, off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Calls this week', '412', '412'], tag: 'same', tone: 'plain' },
        { cells: ['Calls refused: wrong scope', '3', '3'], tag: 'same', tone: 'plain' },
        { cells: ['Keys in use', '3', '3'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Make the key', detail: 'Catalogue link', secs: '0 s', state: 'done' },
      { label: 'Check its limits', detail: 'Read only, 60 a minute', secs: '0 s', state: 'done' },
      { label: 'Show the secret once', detail: 'Shown, now hidden', secs: '', state: 'done' },
      { label: 'First call from the other system', detail: 'Waiting', secs: '', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '158': {
    no: 158,
    title: 'Your own brand',
    sub: 'Studio view: settings, scores and steps. The address, the certificate and what the site is allowed to show.',
    module: '',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'walsh-archive.example.org', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'W', small: false, strong: false },
              { t: 'text', text: 'Walsh Family Archive', small: false, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Photos', small: true, strong: false },
                  { t: 'text', text: 'Letters', small: true, strong: false },
                  { t: 'text', text: 'People', small: true, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'image', pic: { src: 'picnic1946.webp', pos: '50% 45%', filter: '', overlay: '' } },
              { t: 'text', text: 'The Walsh family', small: false, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'image', pic: { src: 'donegal.webp', pos: '', filter: '', overlay: '' } },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Name shown at the top', value: 'Walsh Family Archive', off: false },
                  { t: 'select', label: 'Web address', value: 'walsh-archive.example.org', off: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Who sees it', value: 'Anyone with the web address', tag: '', tone: 'plain' },
                  {
                    t: 'text',
                    text: 'Living people, children, faces and original files are never on the site. A sample site.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Publish my site', primary: true, off: false },
                  { t: 'button', label: 'Preview first', primary: false, off: false },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Web address', value: 'walsh-archive.example.org', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Security certificate', value: 'Automatic, renews itself', off: false }],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Address records to add at your host', value: '2 records', off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Show only published items', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Keep pages for', value: '10 minutes', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Remove our name from the page', on: false, off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Pages on the site', '24', '24'], tag: 'same', tone: 'plain' },
        { cells: ['Items held back: living people', '7', '7'], tag: 'same', tone: 'plain' },
        { cells: ['Original files on the site', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Check the address points to us', detail: 'Points to us', secs: '2 s', state: 'done' },
      { label: 'Make the security certificate', detail: 'Issued', secs: '8 s', state: 'done' },
      { label: 'Publish the chosen items', detail: '24 pages', secs: '5 s', state: 'done' },
      { label: 'Check the privacy rules', detail: 'No living names', secs: '1 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '160': {
    no: 160,
    title: 'Connect your AI',
    sub: 'Studio view: settings, scores and steps. What an outside AI chat app is allowed to ask, and how every answer is checked and logged.',
    module: 'Read only',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: '"When did Margaret Walsh reach Boston?" (asked in your AI chat app)', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'AI draft from your records. Every line cites a source.', small: false, strong: false }],
              },
              { t: 'text', text: 'In 1927 [1], after nine days at sea [2]. (Example answer.)', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Passenger list, 1927', small: false, strong: true },
                  { t: 'text', text: 'line 14', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Ship list', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Margaret Walsh to her sister Nora, 12 March 1947', small: false, strong: true },
                  { t: 'text', text: 'line 2', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Letter', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Let my AI chat app read my archive', on: true, off: false },
              { t: 'chips', options: ['Read only', 'Read and add notes'], on: [0], off: false },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Connect my AI chat app', primary: true, off: false }] },
        ],
      },
    ],
    more: [],
    settings: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Read only: no changes through this link', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'What it may read', value: 'Shared items only', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Answer only with a source', on: true, off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Questions per minute', value: '30', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'toggle', label: 'Keep a log of every question', on: true, off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'select', label: 'Connection address', value: 'archive.example.org/connect', off: false }],
      },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Questions this week', '86', '86'], tag: 'same', tone: 'plain' },
        { cells: ['Answers with a source', '81', '81'], tag: 'same', tone: 'plain' },
        { cells: ['Questions refused: no source or not allowed', '5', '5'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Check the key and what it may do', detail: 'Read only', secs: '0 s', state: 'done' },
      { label: 'Find sources it may read', detail: '4 found', secs: '1 s', state: 'done' },
      { label: 'Answer from the sources', detail: 'Every line cited', secs: '2 s', state: 'done' },
      { label: 'Write to the log', detail: 'Question 86', secs: '0 s', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
  '161': {
    no: 161,
    title: 'Bring your own AI key',
    sub: 'Studio view: settings, scores and steps. How your key is stored, tested and limited.',
    module: '',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Your AI account', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Service', value: 'Your own AI account', off: false },
                  { t: 'select', label: 'Your key', value: 'Saved. Shown only as dots.', off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'When we use it', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'seg', options: ['Heavy jobs only', 'All AI work'], on: 0, off: false },
                  { t: 'toggle', label: 'Use my key when my credits run out', on: true, off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Credits saved this month', value: '640 (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Your key is kept encrypted and never shown again or sent in a message. Your files go only to the service you chose.',
                small: true,
                strong: false,
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save my key', primary: true, off: false },
              { t: 'button', label: 'Test the key', primary: false, off: false },
            ],
          },
        ],
      },
    ],
    more: [],
    settings: [
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Use my key for', value: 'Heavy jobs only', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'When my key fails', value: 'Wait and tell me', off: false }] },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Monthly stop', value: '2,000 pages', off: false }] },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [{ t: 'toggle', label: 'Remind me to change the key after 90 days', on: true, off: false }],
      },
      { t: 'group', row: false, wrap: false, kids: [{ t: 'select', label: 'Check that the key works', value: 'Every day', off: false }] },
      { t: 'text', text: 'Values are examples; the Admin sets the defaults.', small: true, strong: false },
    ],
    scores: {
      head: ['Measure', 'Before', 'After'],
      rows: [
        { cells: ['Pages billed to my own account', '640', '640'], tag: 'same', tone: 'plain' },
        { cells: ['Credits saved', '640', '640'], tag: 'same', tone: 'plain' },
        { cells: ['Jobs that waited because the key failed', '0', '0'], tag: 'same', tone: 'plain' },
      ],
      note: 'Sample measurements, not real results.',
    },
    steps: [
      { label: 'Check the key works', detail: 'Works', secs: '1 s', state: 'done' },
      { label: 'Send a small test job', detail: 'Passed', secs: '2 s', state: 'done' },
      { label: 'Set the monthly stop', detail: '2,000 pages', secs: '0 s', state: 'done' },
      { label: 'Watch the spending', detail: '640 of 2,000 pages', secs: '', state: 'done' },
    ],
    roleView: null,
    viewing: null,
  },
};
