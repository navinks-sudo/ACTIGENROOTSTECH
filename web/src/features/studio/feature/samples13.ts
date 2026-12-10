// Made by scripts/make-studio-samples.ts from the design boards. Do not edit by hand.
// Sample words and pictures for the S13 pages. Every number in it is an example.
import type { FeatureSample } from './sample.ts';

export const S13: Record<number, FeatureSample> = {
  '14': {
    no: 14,
    title: 'Clean up a page',
    sub: 'Take away stains and fading. The writing is not touched, and your original is kept.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · stains and fading; not show-through',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'compare',
            before: {
              src: 'census.webp',
              pos: '',
              filter: 'sepia(.9) saturate(1.8) brightness(.78) contrast(.92)',
              overlay:
                'radial-gradient(circle at 22% 30%,rgba(110,60,15,.6) 0 7%,transparent 15%),radial-gradient(circle at 72% 64%,rgba(100,55,12,.55) 0 9%,transparent 17%),radial-gradient(circle at 48% 12%,rgba(125,75,22,.45) 0 5%,transparent 11%),radial-gradient(circle at 86% 22%,rgba(110,60,15,.4) 0 4%,transparent 10%)',
            },
            after: { src: 'census.webp', pos: '', filter: '', overlay: '' },
            beforeLabel: 'Before',
            afterLabel: 'After',
          },
          {
            t: 'text',
            text: 'Sample: a public-domain census page (1900). The stained side is made on screen to show the idea; the result is an example.',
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
                kids: [{ t: 'slider', label: 'How much to clean', mode: 'Manual', value: 'Medium', pct: 60, off: true }],
              },
              { t: 'toggle', label: 'Take away stains', on: true, off: true },
              { t: 'toggle', label: 'Lift faded patches', on: true, off: true },
              { t: 'toggle', label: 'Writing that shows through from the back (not ready yet)', on: false, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Stains cleaned', value: '4 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Faded patches lifted', value: '2 (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Stains and fading work today. Writing that shows through from the back is not ready yet.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept this version', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep the clean page', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '16': {
    no: 16,
    title: 'Fix tears, scratches and fading',
    sub: 'We clean up the damage and make a new copy. Your original is never touched.',
    module: 'Module 3 Restoration',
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
              { t: 'seg', options: ['Gentle', 'Medium', 'Strong'], on: 1, off: false },
              { t: 'toggle', label: 'Keep faces exactly as they are', on: true, off: true },
              { t: 'toggle', label: 'Keep the old-photo look', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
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
              { t: 'text', text: 'Numbers on this screen are examples, not real results.', small: true, strong: false },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept or reject this repair', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep this repair', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '17': {
    no: 17,
    title: 'Add colour to an old photo',
    sub: 'We make a colour copy and mark it clearly as AI-made. Your black and white photo stays as it is.',
    module: 'Module 3 Restoration',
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
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Your black and white original is kept', small: false, strong: false }],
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
                kids: [{ t: 'slider', label: 'How strong the colour is', mode: 'Manual', value: 'Medium', pct: 55, off: true }],
              },
              { t: 'toggle', label: 'Put the label on the picture', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept or reject the copy', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make a colour copy', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '20': {
    no: 20,
    title: 'Compare before and after',
    sub: 'Slide to see what changed. Your original is never touched.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Full · both images returned; screen by frontend team',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          {
            t: 'compare',
            before: { src: 'lady_dust.webp', pos: '', filter: '', overlay: '' },
            after: { src: 'lady_fixed.webp', pos: '', filter: '', overlay: '' },
            beforeLabel: 'Original',
            afterLabel: 'Repaired',
          },
          {
            t: 'text',
            text: 'Sample: a public-domain portrait with dust spots, and a repaired copy. The repair is an example.',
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
              { t: 'seg', options: ['Slider', 'Side by side', 'Blink'], on: 0, off: true },
              { t: 'toggle', label: 'Mark what changed', on: true, off: true },
              { t: 'toggle', label: 'Show at full size', on: false, off: true },
            ],
          },
          { t: 'note', text: 'You can look but not change. Slides to compare; no Studio scores', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Spots cleaned', value: '14 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Original kept', value: 'Yes, always', tag: '', tone: 'plain' },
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
                      { t: 'text', text: 'Saved 9 Dec, version 2', small: true, strong: false },
                    ],
                  },
                ],
              },
              { t: 'text', text: 'Numbers on this screen are examples, not real results.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep this version', primary: false, off: true },
              { t: 'note', text: 'You can look but not change. Ask the Owner if something needs fixing.', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Viewer',
      level: 'View only',
      label: 'Full screen as Viewer',
      banner: 'You are signed in as Viewer. You can look but not change or take copies.',
      tone: 'info',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 3, note: 'Showing Peg Walsh as Viewer.' },
  },
  '26': {
    no: 26,
    title: 'Bring back pale ink',
    sub: 'Faint writing is made darker so you can read it. The words are never changed.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · tone curve only',
    item: [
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
              { t: 'chips', options: ['Ink', 'Pencil', 'Both'], on: [2], off: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'How much to darken', mode: 'Manual', value: '65%', pct: 65, off: true }],
              },
              { t: 'toggle', label: 'Mark places too faint to be sure', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Faint places darkened', value: '9 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Letters changed or added', value: '0', tag: '', tone: 'plain' },
              { t: 'text', text: 'We only change how dark the ink looks. We never change or add a letter.', small: true, strong: false },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept this version', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep this version', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '27': {
    no: 27,
    title: 'Remove stains and yellowing',
    sub: 'Take out brown spots and the yellow tint from old paper. The ink is not touched.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · even lighting and colour cast',
    item: [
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
              filter: 'sepia(1) saturate(2.4) brightness(.8) hue-rotate(-12deg)',
              overlay:
                'radial-gradient(circle at 12% 18%,rgba(120,62,18,.8) 0 1.2%,transparent 2.5%),radial-gradient(circle at 30% 40%,rgba(120,62,18,.8) 0 1.8%,transparent 3.1%),radial-gradient(circle at 58% 14%,rgba(120,62,18,.8) 0 1.0%,transparent 2.3%),radial-gradient(circle at 74% 36%,rgba(120,62,18,.8) 0 2.0%,transparent 3.3%),radial-gradient(circle at 86% 62%,rgba(120,62,18,.8) 0 1.4%,transparent 2.7%),radial-gradient(circle at 22% 70%,rgba(120,62,18,.8) 0 1.6%,transparent 2.9000000000000004%),radial-gradient(circle at 48% 82%,rgba(120,62,18,.8) 0 1.1%,transparent 2.4000000000000004%),radial-gradient(circle at 66% 74%,rgba(120,62,18,.8) 0 1.7%,transparent 3.0%),radial-gradient(circle at 92% 20%,rgba(120,62,18,.8) 0 1.0%,transparent 2.3%),radial-gradient(circle at 40% 58%,rgba(120,62,18,.8) 0 1.0%,transparent 2.3%),radial-gradient(circle at 8% 50%,rgba(120,62,18,.8) 0 1.3%,transparent 2.6%),radial-gradient(circle at 80% 88%,rgba(120,62,18,.8) 0 1.2%,transparent 2.5%)',
            },
            after: { src: 'postcard.webp', pos: '', filter: '', overlay: '' },
            beforeLabel: 'Yellowed',
            afterLabel: 'Cleaned',
          },
          {
            t: 'text',
            text: 'Sample: a public-domain postcard (1912). The yellowed side is made on screen; the result is an example.',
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
              { t: 'chips', options: ['Spots', 'Yellow tint', 'Both'], on: [2], off: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'How much to clean', mode: 'Manual', value: 'Medium', pct: 70, off: true }],
              },
              { t: 'toggle', label: 'Keep a little of the paper’s age', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Brown spots cleaned', value: '23 (example)', tag: '', tone: 'plain' },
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
                      { t: 'text', text: 'Paper colour', small: false, strong: true },
                      { t: 'text', text: 'Orange-brown tint reduced (example)', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'text',
                text: 'Today we even out the light and the colour tint. A few stubborn spots can remain.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept this version', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep this version', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '28': {
    no: 28,
    title: 'Straighten a photographed page',
    sub: 'A page photographed at an angle is squared up, so it reads like a scan.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · four-corner perspective only; curved pages later',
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
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Your photo', small: true, strong: true },
                      { t: 'text', text: 'Drag a corner', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'census.webp', pos: '', filter: '', overlay: '' } },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Straightened', small: true, strong: true },
                      { t: 'text', text: 'Preview', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'text',
            text: 'Sample: a public-domain census page, tilted on screen to look like a phone photo. The straight page is an example.',
            small: true,
            strong: false,
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['Four corners', 'Curved page (later)'], on: 0, off: false },
              { t: 'toggle', label: 'Find the corners for me', on: true, off: true },
              { t: 'toggle', label: 'Trim to the edge of the page', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Tilt corrected', value: '22 degrees (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Flat pages photographed at an angle work today. Curved book pages are coming later.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept the straight page', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Straighten this page', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '29': {
    no: 29,
    title: 'Remove shadows and glare',
    sub: 'A hand shadow is evened out. Flash glare hides the writing, so we mark it and ask for a new photo of that part.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · shadows evened; glare flagged',
    item: [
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
                kids: [{ t: 'slider', label: 'How much to even out', mode: 'Manual', value: '70%', pct: 70, off: true }],
              },
              { t: 'toggle', label: 'Even out shadows', on: true, off: true },
              { t: 'toggle', label: 'Mark places hidden by glare', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Shadows evened', value: 'Yes (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Places hidden by glare', value: '1, marked', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Glare covers the writing, so it cannot be brought back. Retake that part with the flash off.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept this version', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep the evened page', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '30': {
    no: 30,
    title: 'Mend a folded or torn page',
    sub: 'We find folds and tears and mark them. Missing words are never made up.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Partly · folds and tears flagged, never filled',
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
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Before', small: true, strong: true },
                      { t: 'text', text: 'Folds and a tear', small: true, strong: false, tone: 'warn', badge: true },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'postcard.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: 'Words missing', small: true, strong: false, tone: 'warn', badge: true },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'After', small: true, strong: true },
                      { t: 'text', text: 'Marked', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'text',
            text: 'Sample: a public-domain postcard (1912). The folds and the tear are made on screen. Today we find and mark them; the smoothed result is a sample.',
            small: true,
            strong: false,
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['Side by side', 'Blink'], on: 0, off: false },
              { t: 'toggle', label: 'Mark folds and tears', on: true, off: true },
              { t: 'toggle', label: 'Soften the fold lines', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Folds found', value: '2 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Places with words missing', value: '1, marked', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Missing words are marked, never guessed. The page is a copy; your original is kept.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Accept this version', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Keep the marked page', primary: false, off: true },
              { t: 'note', text: 'Accept, reject or ask for another try; can suggest settings, cannot run or tune', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Accept, reject or ask for another try; can suggest settings, cannot run or tune',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '77': {
    no: 77,
    title: 'Find the same person across photos and films',
    sub: 'We look for faces that match, but only for people who said yes. You confirm every match.',
    module: 'Module 5 Image albums',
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
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Photos and films', 'Photos only', 'Films only'], on: [0], off: false },
              { t: 'toggle', label: 'Only look for people who said yes', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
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
                  { t: 'button', label: 'Yes, it is Peg', primary: false, off: true },
                  { t: 'button', label: 'Not this person', primary: false, off: true },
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
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'film_k0.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'image', pic: { src: 'film_k2.webp', pos: '', filter: '', overlay: '' } },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Person B', small: false, strong: true },
                      { t: 'text', text: 'seen in 3 film scenes (example)', small: true, strong: false },
                    ],
                  },
                ],
              },
              { t: 'text', text: 'Might be Tom Walsh. Only you can say.', small: true, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Yes, it is Tom', primary: false, off: true },
                  { t: 'button', label: 'Not this person', primary: false, off: true },
                ],
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Tag a face by hand', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the matches I confirmed', primary: false, off: true },
              { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Find face boxes and tag by hand; matching stays off until the gate is open',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '84': {
    no: 84,
    title: 'Voice finder',
    sub: "Recognises the same voice on other tapes. Only with that person's own yes.",
    module: 'Module 4 Audio',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Later · biometric: consent gate, as faces',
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
                      { t: 'text', text: 'Peg Walsh', small: false, strong: true },
                      { t: 'text', text: 'Said yes on 3 Dec 2026', small: true, strong: false },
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
                kids: [
                  { t: 'text', text: 'Peg Walsh may be the voice on the Wedding 1971 tape, 04:20 to 06:50', small: false, strong: true },
                ],
              },
              { t: 'text', text: 'Maybe', small: true, strong: false, tone: 'plain', badge: true },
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
                  {
                    t: 'text',
                    text: 'Peg Walsh may be the voice on the Christmas 1983 cassette, 00:10 to 01:40',
                    small: false,
                    strong: true,
                  },
                ],
              },
              { t: 'text', text: 'Maybe', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Suggested', 'Confirmed', 'Rejected'], on: [0], off: false },
              { t: 'toggle', label: 'Peg has said yes to voice matching', on: true, off: true },
              { t: 'toggle', label: 'Look for her voice on my other tapes', on: true, off: true },
              { t: 'toggle', label: 'Keep her voice pattern after the search', on: false, off: true },
            ],
          },
          { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Her yes', value: '3 Dec 2026, in her own words', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Nothing is joined until a person has listened and said yes. Peg can take her yes back at any time, and her voice pattern is deleted. Sample matches.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Confirm or reject a match', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Find this voice', primary: false, off: true },
              { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Find face boxes and tag by hand; matching stays off until the gate is open',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '91': {
    no: 91,
    title: 'Does this face belong to a branch?',
    sub: 'For a face with no name, we suggest which branch it may belong to. A hint only.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · biometric inference: not planned',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Unknown', small: false, strong: false },
          { t: 'text', text: 'Sample photo of an unnamed girl. The hints are examples.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Only compare with people who said yes', on: true, off: false },
              { t: 'chips', options: ['All branches', 'Walsh only'], on: [0], off: true },
            ],
          },
          { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'note', text: 'A hint only. Looking alike is not proof of family. Nobody is added to your tree from this.', tone: 'warn' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'THIS FACE MAY BE LIKE PEOPLE IN', small: true, strong: true },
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
                      { t: 'text', text: 'Walsh branch, Galway', small: false, strong: true },
                      { t: 'text', text: 'Margaret and Peg Walsh', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'A little', small: true, strong: true },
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
                      { t: 'text', text: 'Byrne branch, Boston', small: false, strong: true },
                      { t: 'text', text: 'Nora Byrne', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Slightly', small: true, strong: true },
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
                      { t: 'text', text: 'Cullen branch', small: false, strong: true },
                      { t: 'text', text: 'Mary Cullen', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Not much', small: true, strong: true },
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
                text: 'Ask a relative to look. Only a person or a record can confirm a family link.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Tag a face by hand', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Ask a relative to look', primary: false, off: true },
              { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Find face boxes and tag by hand; matching stays off until the gate is open',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '98': {
    no: 98,
    title: 'Find a person in every photo',
    sub: 'Pick a face and see every photo and film moment with that person. Only people who agreed.',
    module: 'Module 5 Image albums',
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
          {
            t: 'note',
            text: 'Face gate. We only search for people who have said yes. Faces are never shared outside your space.',
            tone: 'info',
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
              { t: 'image', pic: { src: 'mother.webp', pos: '', filter: '', overlay: '' } },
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
              { t: 'image', pic: { src: 'picnic1946.webp', pos: '', filter: '', overlay: '' } },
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
              { t: 'image', pic: { src: 'home1946.webp', pos: '', filter: '', overlay: '' } },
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
              { t: 'toggle', label: 'Only people who agreed', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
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
              { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Find face boxes and tag by hand; matching stays off until the gate is open',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '107': {
    no: 107,
    title: 'Story reel',
    sub: "We string together a person's photos, letters and recordings into a short film with captions and a voice. You look at it first.",
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · pictures, text and sound come through the orchestrator',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'AI-made. Not a real film.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'The story reel appears here', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real film is shown.', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Margaret Walsh passed away in 1998. The Owner agrees to a reel.', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Tom Walsh is alive and has not agreed yet. He will be blurred.', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The voice-over and music are marked AI-made.', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'STORYBOARD: Margaret Walsh, 1921 to 1998', small: true, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'wedding.webp', pos: '50% 50%', filter: '', overlay: '' } },
                  { t: 'text', text: 'Married John Walsh, 1946', small: true, strong: true },
                  { t: 'text', text: 'Marriage record, 1946', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'home1946.webp', pos: '50% 50%', filter: '', overlay: '' } },
                  { t: 'text', text: 'At home, 1946', small: true, strong: true },
                  { t: 'text', text: 'Photo, 1946', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'picnic1946.webp', pos: '50% 50%', filter: '', overlay: '' } },
                  { t: 'text', text: 'Picnic on the hill, 1946', small: true, strong: true },
                  { t: 'text', text: 'Photo, 1946', small: true, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'mother.webp', pos: '50% 50%', filter: '', overlay: '' } },
                  { t: 'text', text: 'In the garden with the girls', small: true, strong: true },
                  { t: 'text', text: 'Photo, about 1953', small: true, strong: false },
                ],
              },
            ],
          },
          {
            t: 'text',
            text: 'Sample: the person, records and consent notes are examples made for this design.',
            small: true,
            strong: false,
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['30 seconds', '1 minute', '2 minutes'], on: [1], off: false },
              { t: 'select', label: 'Voice-over', value: 'Calm voice (AI-made)', off: true },
              { t: 'toggle', label: 'Add soft music', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Makes a draft reel; sharing waits for the Owner', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Only pictures and words from your own records are used. Nothing new is invented.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make a draft reel', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the story reel', primary: false, off: true },
              { t: 'note', text: 'Makes a draft reel; sharing waits for the Owner', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Makes a draft reel; sharing waits for the Owner',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '108': {
    no: 108,
    title: 'Family book',
    sub: 'Turn a life story into a book you can print. You read it through first.',
    module: 'Platform teams',
    buildNote: 'Build note: Platform teams · 28 Dec Later · export layout; data from Modules 1 and 2',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'wedding.webp', pos: '50% 25%', filter: '', overlay: '' } },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'FAMILY BOOK', small: true, strong: true },
              { t: 'text', text: 'The Walsh Family', small: false, strong: false },
              { t: 'text', text: 'Galway to Boston, 1921 to 1998', small: true, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Pages', small: false, strong: false },
                  { t: 'text', text: '44 (example)', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Pictures', small: false, strong: false },
                  { t: 'text', text: '31 (example)', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'CHAPTERS', small: true, strong: true },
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
                      { t: 'text', text: '1. Galway, 1921 to 1927', small: false, strong: true },
                      { t: 'text', text: 'Pages 3 to 14 · 10 pictures', small: true, strong: false },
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
                    kids: [
                      { t: 'text', text: '2. The crossing, 1927', small: false, strong: true },
                      { t: 'text', text: 'Pages 15 to 20 · 4 pictures', small: true, strong: false },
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
                    kids: [
                      { t: 'text', text: '3. Boston, from 1927', small: false, strong: true },
                      { t: 'text', text: 'Pages 21 to 40 · 15 pictures', small: true, strong: false },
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
                    kids: [
                      { t: 'text', text: '4. Who is who', small: false, strong: true },
                      { t: 'text', text: 'Pages 41 to 44 · family tree', small: true, strong: false },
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
              { t: 'seg', options: ['A5 book', 'A4 book', 'PDF only'], on: 0, off: true },
              { t: 'toggle', label: 'Leave out living people and anyone under 18', on: true, off: true },
              { t: 'toggle', label: 'Put the sources at the back', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Who can see the book', value: 'Only you, until you share it', tag: '', tone: 'plain' },
              { t: 'text', text: 'A draft made from your records. Read every page before you print it.', small: true, strong: false },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Draft only; printing needs the Owner', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Family book" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Draft only; printing needs the Owner',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '110': {
    no: 110,
    title: 'Memory page',
    sub: 'A page about one ancestor that you can share with family. You choose what goes on it.',
    module: 'Platform teams',
    buildNote: 'Build note: Platform teams · 28 Dec Later · sharing page; data from person pages (76)',
    item: [
      { t: 'image', pic: { src: 'wedding.webp', pos: '50% 25%', filter: '', overlay: '' } },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'MEMORY PAGE', small: true, strong: true },
          { t: 'text', text: 'Margaret Walsh', small: false, strong: false },
          { t: 'text', text: '1921 to 1998 · Galway and Boston', small: true, strong: false },
          { t: 'text', text: 'Born in Galway. Married John Walsh in 1946 and moved to Boston a year later.', small: false, strong: false },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Photos', small: false, strong: false },
              { t: 'text', text: '6', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Stories', small: false, strong: false },
              { t: 'text', text: '2', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Tape', small: false, strong: false },
              { t: 'text', text: '1, from 1978', small: false, strong: false },
            ],
          },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'WHO CAN OPEN IT', small: true, strong: true },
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
                  { t: 'text', text: 'Family link', small: false, strong: true },
                  { t: 'text', text: 'Only people you send it to. Ends in 30 days.', small: true, strong: false },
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
                  { t: 'text', text: 'Named relatives', small: false, strong: true },
                  { t: 'text', text: 'Tom Walsh and Nora Byrne', small: true, strong: false },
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
                  { t: 'text', text: 'Public page', small: false, strong: true },
                  { t: 'text', text: "Anyone on the web. Needs the Owner's yes.", small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Off', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Hide living relatives on the page', on: true, off: false },
              { t: 'toggle', label: 'Add the tape from 1978', on: true, off: true },
              { t: 'toggle', label: 'Add the stories I wrote', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Family links only; a public page waits for the Owner', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'What leaves', value: '6 photos, 2 stories, the tape, dates', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Hidden', value: '4 living relatives, 1 child (example)', tag: '', tone: 'plain' },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make a family link', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Share this page', primary: false, off: true },
              { t: 'note', text: 'Family links only; a public page waits for the Owner', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Family links only; a public page waits for the Owner',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '111': {
    no: 111,
    title: 'Make an old photo blink and smile',
    sub: 'A few gentle seconds of life. It is always marked as AI-made.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'lady_fixed.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Eyes blink twice, then a small smile', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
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
              { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'About 4 seconds', small: false, strong: false }] },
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
              { t: 'seg', options: ['Blink', 'Smile', 'Blink and smile'], on: 2, off: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'How much it moves', mode: 'Manual', value: 'A little', pct: 30, off: true }],
              },
              { t: 'select', label: 'Length', value: '4 seconds', off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '12 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Make an old photo blink and smile" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '112': {
    no: 112,
    title: 'Let them speak in their own voice',
    sub: 'A photo talks, using a real recording of that person.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Speaks', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Her lips move with her real recording', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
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
                      { t: 'text', text: 'Mum on the Galway trip', small: false, strong: true },
                      { t: 'text', text: 'Family tape, 1978, side A. Part used: 0:12 to 0:31 of 11:40', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Real recording', small: true, strong: false, tone: 'ok', badge: true },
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
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:12', small: true, strong: false },
                  {
                    t: 'text',
                    text: '&ldquo;I remember the day we left Galway. It rained all morning.&rdquo;',
                    small: false,
                    strong: false,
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
                kids: [{ t: 'text', text: 'Her real recording is used, not a copy of her voice', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'She has passed away and the family has agreed', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Use the whole clip', 'Choose a part'], on: [1], off: true },
              { t: 'select', label: 'Part to use', value: '0:12 to 0:31 (19 seconds)', off: true },
              { t: 'toggle', label: 'Show the words under the picture', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '15 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Let them speak in their own voice" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '113': {
    no: 113,
    title: 'Let a photo read their letter',
    sub: 'The photo reads a letter that person wrote, word for word.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'elder.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'John Walsh reads his own letter', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'WHAT IT WILL DO', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Reads the highlighted part', small: false, strong: false }],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'A narrator voice', small: false, strong: false }] },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'Words shown as captions', small: false, strong: false }] },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'About 20 seconds', small: false, strong: false }] },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'LETTER FROM JOHN WALSH TO HIS SON TOM, 3 JUNE 1952 (INVENTED SAMPLE)', small: true, strong: true },
              { t: 'text', text: 'Dear Tom, the hay is in and the weather has held.', small: false, strong: false },
              {
                t: 'text',
                text: 'Your mother says you are to eat properly and write on Sundays. We walked down to the shore last evening and thought of you.',
                small: false,
                strong: false,
              },
              { t: 'text', text: 'Your loving father, John.', small: false, strong: false },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Highlighted part is read word for word. Nothing is added.', small: false, strong: false }],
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
                kids: [{ t: 'text', text: 'Only the words he wrote are read', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The voice is a narrator, not his real voice', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Narrator voice', 'A voice I pick'], on: [0], off: true },
              { t: 'select', label: 'Part to read', value: 'Second sentence to the end', off: true },
              { t: 'toggle', label: 'Show the words as captions', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '15 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Let a photo read their letter" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '114': {
    no: 114,
    title: 'Talk with Grandpa',
    sub: 'Ask a question. Answers use only his own words, with the source shown.',
    module: 'Module 2 Family tree',
    buildNote: "Build note: Module 2 Family tree · 28 Dec Later · answers only from the person's own words, with sources",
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
              { t: 'image', pic: { src: 'elder.webp', pos: '', filter: '', overlay: '' } },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Grandpa John Walsh', small: false, strong: true },
                  { t: 'text', text: 'Built only from his 14 recordings and 22 letters (example)', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Stand-in, not him', small: true, strong: false, tone: 'plain', badge: true },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'You asked', small: true, strong: false },
              { t: 'text', text: 'What was the farm like when you were a boy?', small: false, strong: false },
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
                kids: [{ t: 'text', text: 'Made only from his own words. Not him.', small: false, strong: false }],
              },
              {
                t: 'text',
                text: '&ldquo;We had four cows and one horse, and the horse was the boss of us all.&rdquo; [1]',
                small: false,
                strong: false,
              },
              {
                t: 'text',
                text: '&ldquo;Your grandmother kept the hens, and I kept out of her way.&rdquo; [2]',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: true,
                kids: [
                  { t: 'text', text: '[1] Tape 1978, side A', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'text', text: '[2] Letter to Tom, 3 June 1952', small: true, strong: false, tone: 'plain', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'You asked', small: true, strong: false },
              { t: 'text', text: 'What did you think of Boston?', small: false, strong: false },
            ],
          },
          { t: 'note', text: 'He never spoke about Boston in the tapes and letters we have. We will not guess.', tone: 'warn' },
          { t: 'text', text: 'Ask Grandpa another question', small: false, strong: false },
          { t: 'text', text: 'WHERE EACH LINE CAME FROM', small: true, strong: true },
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
                  { t: 'text', text: 'Tape 1978, side A', small: false, strong: true },
                  { t: 'text', text: '00:12 to 00:31', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Tape', small: true, strong: false, tone: 'plain', badge: true },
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
                  { t: 'text', text: 'Letter to Tom, 3 June 1952', small: false, strong: true },
                  { t: 'text', text: 'second paragraph', small: true, strong: false },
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
              { t: 'toggle', label: 'Only use his own words', on: true, off: false },
              { t: 'chips', options: ['Type a question', 'Ask out loud'], on: [0], off: true },
            ],
          },
          { t: 'note', text: "Only if the Owner has shared that person's page", tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Invented sample words, written for this design. Nothing here is a real recording.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Read his own words', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Ask another question', primary: false, off: true },
              { t: 'note', text: "Only if the Owner has shared that person's page", tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Viewer',
      level: 'Limited',
      label: 'Full screen as Viewer',
      banner: "You can do part of this. Only if the Owner has shared that person's page",
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 3, note: 'Showing Peg Walsh as Viewer.' },
  },
  '115': {
    no: 115,
    title: 'Put them in a new scene',
    sub: 'See an ancestor somewhere new. Clearly marked as AI art.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Later · labelled AI art; uses the edit model',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'ellis.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'The family on a ship deck at sunrise', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'WHAT IT WILL DO', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Your real photo is never changed', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The scene around them is AI art', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Marked AI art in the corner', small: false, strong: false }],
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
                kids: [{ t: 'text', text: 'Faces stay as they are in the real photo', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The new scene is marked AI art', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Describe the scene', value: 'The family on a ship deck at sunrise', off: true },
              { t: 'chips', options: ['Old photo look', 'Painting', 'Colour'], on: [0], off: true },
              { t: 'toggle', label: 'Keep their faces from the real photo', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '20 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Put them in a new scene" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '116': {
    no: 116,
    title: 'Best-of film',
    sub: 'We pick the clearest, brightest moments from a long film and join them into one short film.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · needs film understanding (60 to 62)',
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
              { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: '03:25 / 11:40', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Sample reel: one film frame stands in for the best-of. Times are examples.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Parts chosen', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:12', small: true, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Children round the table', small: false, strong: true },
                      { t: 'text', text: '8 seconds', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '03:25', small: true, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Faces in the garden', small: false, strong: true },
                      { t: 'text', text: '8 seconds', small: true, strong: false },
                    ],
                  },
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
                      { t: 'text', text: 'Girl and the red wagon', small: false, strong: true },
                      { t: 'text', text: '7 seconds', small: true, strong: false },
                    ],
                  },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '09:30', small: true, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Cake and cups', small: false, strong: true },
                      { t: 'text', text: '7 seconds', small: true, strong: false },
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
                  { t: 'text', text: 'Whole film', small: true, strong: false },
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
                  { t: 'text', text: 'Best of, 0:30', small: true, strong: false },
                  { t: 'text', text: '1', small: false, strong: false },
                  { t: 'text', text: '2', small: false, strong: false },
                  { t: 'text', text: '3', small: false, strong: false },
                  { t: 'text', text: '4', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['30 seconds', '1 minute', '2 minutes'], on: [0], off: true },
              { t: 'toggle', label: 'Keep the original sound', on: true, off: true },
              { t: 'toggle', label: 'Add a title with the year', on: true, off: true },
            ],
          },
          { t: 'note', text: 'You can look but not change.', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Parts chosen', value: '4 (example)', tag: '', tone: 'plain' },
              { t: 'kv', label: 'Total length', value: '0:30', tag: '', tone: 'plain' },
              { t: 'text', text: 'Move, swap or remove any part before you keep it.', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the 30-second film', primary: false, off: true },
              { t: 'note', text: 'You can look but not change. Ask the Owner if something needs fixing.', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'View only',
      label: 'Full screen as Checker',
      banner: 'You are signed in as Checker. You can look but not change or take copies.',
      tone: 'info',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '117': {
    no: 117,
    title: 'Family podcast',
    sub: 'A narrated episode made from your tapes and records. You read and change it before anyone hears it.',
    module: 'Module 4 Audio',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: '00:00 / 04:40', small: true, strong: false }] },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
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
              { t: 'text', text: 'Narrator', small: true, strong: false },
              { t: 'text', text: 'AI voice', small: false, strong: false },
              { t: 'text', text: 'AI voice', small: false, strong: false },
              { t: 'text', text: 'AI voice', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Real tape', small: true, strong: false },
              { t: 'text', text: 'Margaret, 1978', small: false, strong: false },
              { t: 'text', text: 'Margaret, 1978', small: false, strong: false },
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
                  { t: 'text', text: '00:00', small: true, strong: false },
                  { t: 'text', text: 'Narrator', small: true, strong: true },
                  {
                    t: 'text',
                    text: 'In 1927 the Walsh family reached Boston after nine days at sea. [Ship list; Letter, 12 March 1947]',
                    small: false,
                    strong: false,
                  },
                  { t: 'text', text: 'AI voice', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '00:45', small: true, strong: false },
                  { t: 'text', text: 'Margaret', small: true, strong: true },
                  { t: 'text', text: 'I remember the day we left Galway. It rained all morning.', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '01:52', small: true, strong: false },
                  { t: 'text', text: 'Narrator', small: true, strong: true },
                  { t: 'text', text: 'The ship list shows the family arriving in 1927. [Ship list]', small: false, strong: false },
                  { t: 'text', text: 'AI voice', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '02:30', small: true, strong: false },
                  { t: 'text', text: 'Margaret', small: true, strong: true },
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
              { t: 'select', label: 'Episode length', value: 'About 5 minutes', off: false },
              { t: 'toggle', label: 'Add a narrator voice (always marked AI)', on: true, off: true },
              { t: 'select', label: 'Tone of the narration', value: 'Warm', off: true },
            ],
          },
          { t: 'note', text: 'Makes a draft episode; sharing waits for the Owner', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Length', value: '4 min 40 s (example)', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'The narrator is an AI voice and says so at the start. Real voices come only from your own tapes, and only where the person has said yes. Sample script.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make a draft episode', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the episode', primary: false, off: true },
              { t: 'note', text: 'Makes a draft episode; sharing waits for the Owner', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Makes a draft episode; sharing waits for the Owner',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '118': {
    no: 118,
    title: 'Letter film',
    sub: 'A letter read aloud over pictures of the places it mentions. The film says it is made by AI.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · text Module 1, voice Module 4 (106), photos Module 5',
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
              { t: 'text', text: 'Letter of 12 March 1947, Margaret Walsh to her sister Nora', small: false, strong: true, head: true },
              { t: 'text', text: 'Made by AI', small: true, strong: false, tone: 'plain', badge: true },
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
                  { t: 'image', pic: { src: 'donegal.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '1', small: false, strong: false },
                  { t: 'image', pic: { src: 'ellis.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '2', small: false, strong: false },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'image', pic: { src: 'store.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: '3', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Voice', small: true, strong: false },
                  { t: 'text', text: 'The letter, read aloud (AI voice)', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'Pictures', small: true, strong: false },
                  { t: 'text', text: 'Galway', small: false, strong: false },
                  { t: 'text', text: 'The crossing', small: false, strong: false },
                  { t: 'text', text: 'Boston', small: false, strong: false },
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
                    kids: [{ t: 'text', text: "Galway: the letter's first lines, over the cottage picture", small: false, strong: true }],
                  },
                  { t: 'text', text: '0:00', small: false, strong: false },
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
                    kids: [{ t: 'text', text: 'The crossing: "nine days at sea", over the arrival picture', small: false, strong: true }],
                  },
                  { t: 'text', text: '0:14', small: false, strong: false },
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
                    kids: [{ t: 'text', text: "Boston: the family's new street, over the town picture", small: false, strong: true }],
                  },
                  { t: 'text', text: '0:28', small: false, strong: false },
                ],
              },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'chips', options: ['Calm voice', 'Warm voice'], on: [1], off: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [{ t: 'slider', label: 'Time on each picture', mode: 'Manual', value: '9 s', pct: 40, off: true }],
                  },
                  { t: 'toggle', label: 'Show the words as captions', on: true, off: true },
                ],
              },
              { t: 'note', text: 'Makes a draft film; sharing waits for the Owner', tone: 'plain' },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  {
                    t: 'text',
                    text: 'Before it is made: the letter is from Margaret Walsh (1921 to 1998). No living person appears, so no yes is needed.',
                    small: true,
                    strong: false,
                  },
                  {
                    t: 'text',
                    text: 'The film is marked AI-made. Your original letter and pictures are not changed.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make a draft film', primary: true, off: false }] },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Make the film', primary: false, off: true },
                  { t: 'note', text: 'Makes a draft film; sharing waits for the Owner', tone: 'plain' },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Makes a draft film; sharing waits for the Owner',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '121': {
    no: 121,
    title: 'Make a photo talk',
    sub: 'A real recording, or words you write that a narrator reads.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'home1946.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Speaks', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'The woman on the left says your words', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: true,
            wrap: true,
            kids: [
              { t: 'text', text: 'WHAT IT WILL DO', small: true, strong: true },
              { t: 'text', text: 'Real recording or your words', small: true, strong: false, tone: 'plain', badge: true },
              { t: 'text', text: 'A narrator voice for written words', small: true, strong: false, tone: 'plain', badge: true },
              { t: 'text', text: 'Words shown as captions', small: true, strong: false, tone: 'plain', badge: true },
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
                kids: [{ t: 'text', text: 'A real recording, or words you wrote yourself', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'A narrator voice is never passed off as hers', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['A real recording', 'Words I write'], on: 1, off: true },
              { t: 'select', label: 'What she says', value: 'Hello, this is us on a Sunday. Come and sit down.', off: true },
              { t: 'select', label: 'Narrator voice', value: 'Warm and slow', off: true },
              { t: 'toggle', label: 'Show the words as captions', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '15 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Make a photo talk" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '122': {
    no: 122,
    title: 'Make a photo sing',
    sub: 'Pick a song that is free to use and the photo sings it.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Sings', small: false, strong: false },
          { t: 'text', text: 'Sings', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Both girls sing the first verse', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'SONGS THAT ARE FREE TO USE', small: true, strong: true },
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
                      { t: 'text', text: 'Danny Boy', small: false, strong: true },
                      { t: 'text', text: 'Traditional tune, no copyright', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: '0:40', small: true, strong: false },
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
                      { t: 'text', text: 'Auld Lang Syne', small: false, strong: true },
                      { t: 'text', text: 'Traditional tune, no copyright', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: '0:35', small: true, strong: false },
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
                      { t: 'text', text: 'Silent Night', small: false, strong: true },
                      { t: 'text', text: 'Traditional carol, no copyright', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: '0:45', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Your own recording works too if you have the right to use it.', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Only songs that are free to use', small: false, strong: false }],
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
              { t: 'seg', options: ['Both sing', 'Left girl', 'Right girl'], on: 0, off: true },
              { t: 'chips', options: ['Low voice', 'Middle', 'High voice'], on: [1], off: true },
              { t: 'toggle', label: 'Show the words as captions', on: false, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '15 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Make a photo sing" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '123': {
    no: 123,
    title: 'Make a photo dance',
    sub: 'Pick a dance clip and the photo copies the moves.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'mother.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Both dance', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Both girls copy the twirl', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'DANCE TO COPY', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k2.webp', pos: '', filter: '', overlay: '' } },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Party twirl', small: false, strong: true },
                      { t: 'text', text: 'Sample clip: a child twirling at a party, about 6 seconds.', small: true, strong: false },
                      {
                        t: 'text',
                        text: 'Only the moves are copied. Faces and clothes stay as in your photo.',
                        small: true,
                        strong: false,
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
              { t: 'text', text: 'BEFORE IT IS MADE', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The dance clip is yours, or free to use', small: false, strong: false }],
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
              { t: 'chips', options: ['Left girl', 'Right girl', 'Both'], on: [2], off: true },
              { t: 'toggle', label: 'Keep the clothes from the photo', on: true, off: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'Speed of the dance', mode: 'Manual', value: 'As in the clip', pct: 50, off: true }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '25 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Make a photo dance" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '124': {
    no: 124,
    title: 'Tell a photo what to do',
    sub: 'Describe an action in your own words and the photo moves.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'donegal.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Waves', small: false, strong: false },
          { t: 'text', text: 'Walks', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'The horse walks forward and the woman waves', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'IDEAS TO START FROM', small: true, strong: true },
              { t: 'chips', options: ['Wave hello', 'Laugh', 'Walk forward', 'Turn and smile'], on: [2], off: false },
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
                kids: [{ t: 'text', text: 'No living person is in the photo, or they have agreed', small: false, strong: false }],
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
              { t: 'select', label: 'What should happen', value: 'The horse walks slowly forward and the woman waves', off: true },
              { t: 'chips', options: ['Gentle', 'Lively'], on: [0], off: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'Length', mode: 'Manual', value: '5 seconds', pct: 40, off: true }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '20 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Tell a photo what to do" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '125': {
    no: 125,
    title: 'Make a whole group move',
    sub: 'Everyone in a group photo moves together.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'picnic1946.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: '', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'All five wave and smile together', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'WHO MOVES', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: true,
                kids: [
                  { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'Woman', small: false, strong: false }] },
                  { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'Man', small: false, strong: false }] },
                  { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'Baby', small: false, strong: false }] },
                  { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'Girl, left', small: false, strong: false }] },
                  { t: 'group', row: true, wrap: false, kids: [{ t: 'text', text: 'Girl, front', small: false, strong: false }] },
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
                kids: [{ t: 'text', text: 'Everyone who is alive has agreed', small: false, strong: false }],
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
              { t: 'chips', options: ['Everyone smiles', 'Everyone waves', 'Look at each other'], on: [1], off: true },
              { t: 'toggle', label: 'Everyone moves, not just one', on: true, off: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [{ t: 'slider', label: 'Length', mode: 'Manual', value: '6 seconds', pct: 50, off: true }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '30 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Make a whole group move" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '126': {
    no: 126,
    title: 'Animated greeting card',
    sub: 'A photo waves with your birthday or holiday message.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · labelled AI; consent; guardrails (150)',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Waves', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'Tom waves at the camera', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          { t: 'text', text: 'Happy birthday, Tom!', small: false, strong: true },
          {
            t: 'group',
            row: true,
            wrap: true,
            kids: [
              { t: 'text', text: 'WHAT IT WILL DO', small: true, strong: true },
              { t: 'text', text: 'Sends as a link or a file', small: true, strong: false, tone: 'plain', badge: true },
              { t: 'text', text: 'Your message under the photo', small: true, strong: false, tone: 'plain', badge: true },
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
                kids: [{ t: 'text', text: 'The person pictured, or a parent, agrees', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The card is marked AI-made', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Birthday', 'Holiday', 'Thank you', 'Anniversary'], on: [0], off: true },
              { t: 'select', label: 'Your message', value: 'Happy birthday, Tom! Love, Maeve', off: true },
              { t: 'select', label: 'What the photo does', value: 'Waves', off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '10 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
          { t: 'text', text: 'Motion and sound are described here, not shown.', small: false, strong: false },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Animated greeting card" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '127': {
    no: 127,
    title: 'Grandpa through the years',
    sub: 'See an ancestor at any age. Imagined ages are marked clearly.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Later · labelled AI imagined',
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
              { t: 'text', text: 'John Walsh', small: false, strong: true },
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
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 20', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 40', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 60', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'elder.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Age 70', small: false, strong: true },
                      { t: 'text', text: 'Real photo', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 90', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'text',
            text: 'Real photos are public-domain samples. Imagined ages are placeholders: no real result is shown.',
            small: true,
            strong: false,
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
                kids: [{ t: 'slider', label: 'Pick an age', mode: 'Manual', value: '40', pct: 40, off: true }],
              },
              { t: 'chips', options: ['Younger', 'The age in my photo', 'Older'], on: [0], off: true },
              { t: 'toggle', label: 'Put "AI imagined" on every picture', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Only the age 70 picture is a real photo. The others are a guess, never a record.',
                small: true,
                strong: false,
              },
              { t: 'kv', label: 'Cost', value: '10 credits for each age (example)', tag: '', tone: 'plain' },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Grandpa through the years" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '128': {
    no: 128,
    title: 'Me through the years',
    sub: 'See your own photo at any age, even years from now.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Later · labelled AI imagined',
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
              { t: 'text', text: 'You', small: false, strong: true },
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
                      { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Age 8', small: false, strong: true },
                      { t: 'text', text: 'Real photo', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 30', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 50', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 70', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'In 2080', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'text',
            text: 'Real photos are public-domain samples. Imagined ages are placeholders: no real result is shown.',
            small: true,
            strong: false,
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
                kids: [{ t: 'slider', label: 'Pick an age or a year', mode: 'Manual', value: '2080', pct: 88, off: true }],
              },
              { t: 'toggle', label: 'Only use photos of me', on: true, off: true },
              { t: 'toggle', label: 'Put "AI imagined" on every picture', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'The age 8 picture is a sample photo. The others are a guess about the future, not a prediction.',
                small: true,
                strong: false,
              },
              { t: 'kv', label: 'Cost', value: '10 credits for each age (example)', tag: '', tone: 'plain' },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Me through the years" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '129': {
    no: 129,
    title: 'Me in their time',
    sub: "See yourself in your ancestor's era, styled from the family's real photos.",
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Later · labelled AI imagined',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
          { t: 'text', text: 'Your photo', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'You', small: false, strong: false },
          { t: 'text', text: 'AI-made. Not a real photo.', small: true, strong: false, tone: 'plain', badge: true },
          { t: 'text', text: 'You in a 1946 living room, in clothes of the time', small: false, strong: true },
          { t: 'text', text: 'Design placeholder: no real result is shown.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'REAL FAMILY PHOTOS USED FOR THE LOOK', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'home1946.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'image', pic: { src: 'picnic1946.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                ],
              },
              {
                t: 'text',
                text: 'Clothes, hair and rooms are copied from these. Your face is not changed into anyone else.',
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
              { t: 'text', text: 'BEFORE IT IS MADE', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Only photos of you are used for the face', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'The picture is marked AI-made', small: false, strong: false }],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['1910s', '1930s', '1946', '1960s'], on: [2], off: true },
              { t: 'select', label: 'Look from', value: 'Walsh family photos, 1946', off: true },
              { t: 'toggle', label: 'Add a worn, old-photo look', on: true, off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'kv', label: 'Cost', value: '20 credits (example)', tag: '', tone: 'plain' }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Me in their time" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '130': {
    no: 130,
    title: 'Same age, side by side',
    sub: 'You and an ancestor at the same age, from real photos where we have them.',
    module: 'Module 3 Restoration',
    buildNote: 'Build note: Module 3 Restoration · 28 Dec Later · labelled AI imagined; layout by frontend team',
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
              { t: 'text', text: 'You', small: false, strong: true },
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
                      { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Age 8', small: false, strong: true },
                      { t: 'text', text: 'Real photo', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'No photo yet', small: true, strong: false },
                      { t: 'text', text: 'Age 20', small: false, strong: true },
                      { t: 'text', text: 'Not made', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 40', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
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
              { t: 'text', text: 'Margaret Walsh', small: false, strong: true },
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
                      { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Age 8', small: false, strong: true },
                      { t: 'text', text: 'Real photo', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Age 20', small: false, strong: true },
                      { t: 'text', text: 'Real photo', small: true, strong: false, tone: 'ok', badge: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'AI imagined', small: false, strong: false },
                      { t: 'text', text: 'Age 40', small: false, strong: true },
                      { t: 'text', text: 'AI imagined', small: true, strong: false, tone: 'plain', badge: true },
                    ],
                  },
                ],
              },
            ],
          },
          {
            t: 'text',
            text: 'Real photos are public-domain samples. Imagined ages are placeholders: no real result is shown.',
            small: true,
            strong: false,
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
                kids: [{ t: 'slider', label: 'Pick an age', mode: 'Manual', value: '8', pct: 12, off: true }],
              },
              { t: 'toggle', label: 'Fill the gaps with AI imagined pictures', on: true, off: true },
              { t: 'chips', options: ['Face only', 'Whole picture'], on: [0], off: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Where we have no photo at that age, the gap is shown. An imagined one is marked AI imagined.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; the person must have agreed if alive', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Same age, side by side" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; the person must have agreed if alive',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '131': {
    no: 131,
    title: 'The family face through the generations',
    sub: 'Real photos only, from the oldest to the youngest.',
    module: 'Module 5 Image albums',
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
                      { t: 'text', text: 'Patrick Walsh', small: false, strong: true },
                      { t: 'text', text: 'about 1890', small: true, strong: false },
                      { t: 'text', text: '1st generation', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Michael Walsh', small: false, strong: true },
                      { t: 'text', text: 'about 1912', small: true, strong: false },
                      { t: 'text', text: '2nd generation', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Annie Walsh', small: false, strong: true },
                      { t: 'text', text: 'about 1912', small: true, strong: false },
                      { t: 'text', text: '2nd generation', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Margaret Walsh', small: false, strong: true },
                      { t: 'text', text: 'about 1930', small: true, strong: false },
                      { t: 'text', text: '3rd generation', small: true, strong: false },
                    ],
                  },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                      { t: 'text', text: 'Peg Walsh', small: false, strong: true },
                      { t: 'text', text: '1956', small: true, strong: false },
                      { t: 'text', text: '4th generation', small: true, strong: false },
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
              { t: 'chips', options: ['By generation', 'By year'], on: [0], off: true },
              { t: 'toggle', label: 'Only people who agreed', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'text', text: 'Only real photos are used. Nothing here is AI-made.', small: true, strong: false }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Look at the timeline', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the timeline', primary: false, off: true },
              { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Find face boxes and tag by hand; matching stays off until the gate is open',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '132': {
    no: 132,
    title: 'Whose features do you have?',
    sub: 'Which features you share with which ancestor. Just for fun.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Later · biometric inference: behind the face gate',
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
                row: false,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'film_k1.webp', pos: '', filter: '', overlay: '' } },
                  { t: 'text', text: 'You at 8 (sample photo)', small: true, strong: true },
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
                      { t: 'text', text: 'Eyes', small: false, strong: true },
                      { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Like Margaret Walsh', small: false, strong: false },
                          { t: 'text', text: '', small: false, strong: false },
                        ],
                      },
                      { t: 'text', text: 'A lot', small: true, strong: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Smile', small: false, strong: true },
                      { t: 'image', pic: { src: 'wedding.webp', pos: '', filter: '', overlay: '' } },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Like Annie Walsh', small: false, strong: false },
                          { t: 'text', text: '', small: false, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Some', small: true, strong: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Nose', small: false, strong: true },
                      { t: 'image', pic: { src: 'elder.webp', pos: '', filter: '', overlay: '' } },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Like Patrick Walsh', small: false, strong: false },
                          { t: 'text', text: '', small: false, strong: false },
                        ],
                      },
                      { t: 'text', text: 'Some', small: true, strong: true },
                    ],
                  },
                  {
                    t: 'group',
                    row: true,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Hair', small: false, strong: true },
                      { t: 'image', pic: { src: 'sisters.webp', pos: '', filter: '', overlay: '' } },
                      {
                        t: 'group',
                        row: false,
                        wrap: false,
                        kids: [
                          { t: 'text', text: 'Like Margaret Walsh', small: false, strong: false },
                          { t: 'text', text: '', small: false, strong: false },
                        ],
                      },
                      { t: 'text', text: 'A little', small: true, strong: true },
                    ],
                  },
                ],
              },
            ],
          },
          { t: 'text', text: 'Real public-domain photos used as samples. The comparisons are examples.', small: true, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Eyes', 'Smile', 'Nose', 'Hair'], on: [0], off: false },
              { t: 'toggle', label: 'Only compare with people who agreed', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [{ t: 'text', text: 'Just for fun. Looking alike is not proof that people are related.', small: true, strong: false }],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'See my own comparison', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Compare me', primary: false, off: true },
              { t: 'note', text: 'Find face boxes and tag by hand; matching stays off until the gate is open', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Find face boxes and tag by hand; matching stays off until the gate is open',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '133': {
    no: 133,
    title: 'Family space',
    sub: 'Invite relatives to look, name faces and fix words. You decide what each person can do.',
    module: 'Platform teams',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'Person', small: false, strong: false },
          { t: 'text', text: 'Role', small: false, strong: false },
          { t: 'text', text: 'What they can do', small: false, strong: false },
          { t: 'text', text: 'Until', small: false, strong: false },
          { t: 'text', text: 'Maeve Walsh', small: false, strong: false },
          { t: 'text', text: 'Owner', small: false, strong: false },
          { t: 'text', text: 'Everything', small: false, strong: false },
          { t: 'text', text: 'Always', small: false, strong: false },
          { t: 'text', text: 'Tom Walsh', small: false, strong: false },
          { t: 'text', text: 'Member', small: false, strong: false },
          { t: 'text', text: 'Add, name faces, fix words', small: false, strong: false },
          { t: 'text', text: 'No end', small: false, strong: false },
          { t: 'text', text: 'Nora Byrne', small: false, strong: false },
          { t: 'text', text: 'Checker', small: false, strong: false },
          { t: 'text', text: 'Check readings only', small: false, strong: false },
          { t: 'text', text: 'No end', small: false, strong: false },
          { t: 'text', text: 'Peg Walsh', small: false, strong: false },
          { t: 'text', text: 'Viewer', small: false, strong: false },
          { t: 'text', text: 'Look only', small: false, strong: false },
          { t: 'text', text: '90 days', small: false, strong: false },
          { t: 'text', text: 'cousin@example.org', small: false, strong: false },
          { t: 'text', text: 'Viewer (invited)', small: false, strong: false },
          { t: 'text', text: 'Waiting for an answer', small: false, strong: false },
          { t: 'text', text: '30 days', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Invite by e-mail', value: 'cousin@example.org', off: true },
              { t: 'chips', options: ['Look only', 'Add and fix', 'Check readings only'], on: [0], off: true },
              { t: 'toggle', label: 'Let them see living people', on: false, off: true },
            ],
          },
          { t: 'note', text: 'You can look but not change. Sees who has access; cannot change it', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Someone who only looks sees living people and children as "Living person". Switching someone off takes effect at once.',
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
              { t: 'button', label: 'Send the invite', primary: false, off: true },
              { t: 'note', text: 'You can look but not change. Ask the Owner if something needs fixing.', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'View only',
      label: 'Full screen as Member',
      banner: 'You are signed in as Member. You can look but not change or take copies.',
      tone: 'info',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '134': {
    no: 134,
    title: 'Ask a relative',
    sub: 'Send "who is this?" to a relative by text or e-mail. They answer without making an account.',
    module: 'Platform teams',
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
              { t: 'image', pic: { src: 'mother.webp', pos: '', filter: '', overlay: '' } },
              { t: 'text', text: 'Sample photo. The answers below are examples.', small: true, strong: false },
            ],
          },
          { t: 'text', text: 'Relative', small: false, strong: false },
          { t: 'text', text: 'Answer', small: false, strong: false },
          { t: 'text', text: 'Sent', small: false, strong: false },
          { t: 'text', text: 'Nora Byrne', small: false, strong: false },
          { t: 'text', text: 'Bridie?', small: false, strong: false },
          { t: 'text', text: 'Text, today', small: false, strong: false },
          { t: 'text', text: 'Peg Walsh', small: false, strong: false },
          { t: 'text', text: 'Waiting', small: false, strong: false },
          { t: 'text', text: 'E-mail, 2 days ago', small: false, strong: false },
          { t: 'text', text: 'A cousin', small: false, strong: false },
          { t: 'text', text: 'Not sure', small: false, strong: false },
          { t: 'text', text: 'Text, yesterday', small: false, strong: false },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'select', label: 'Your question', value: 'Who is the girl on the left?', off: false },
              { t: 'chips', options: ['Text message', 'E-mail'], on: [0], off: true },
              { t: 'select', label: 'Send to', value: 'Nora Byrne, Peg Walsh and a cousin', off: true },
            ],
          },
          { t: 'note', text: 'Can answer a question that was sent to them, without an account', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: "An answer is only a hint. Nothing goes on your tree until you say yes. Nobody sees a relative's phone number or e-mail.",
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Answer the question', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Send the question', primary: false, off: true },
              { t: 'note', text: 'Can answer a question that was sent to them, without an account', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Viewer',
      level: 'Limited',
      label: 'Full screen as Viewer',
      banner: 'You can do part of this. Can answer a question that was sent to them, without an account',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 3, note: 'Showing Peg Walsh as Viewer.' },
  },
  '135': {
    no: 135,
    title: 'Hide living people',
    sub: 'Anyone who may still be alive, and every child, stays hidden from relatives and from anything you share.',
    module: 'Module 2 Family tree',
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
              { t: 'toggle', label: 'Hide living people from relatives and from anything I share', on: true, off: true },
              { t: 'toggle', label: 'Always hide anyone under 18', on: true, off: true },
              { t: 'select', label: 'Count someone as living if born in the last', value: '100 years', off: true },
              { t: 'toggle', label: 'Ask "is this person alive?" when I add someone', on: true, off: true },
            ],
          },
          { t: 'note', text: 'You can look but not change. Sees that living people are hidden; cannot switch it off', tone: 'plain' },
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
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the privacy setting', primary: false, off: true },
              { t: 'note', text: 'You can look but not change. Ask the Owner if something needs fixing.', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'View only',
      label: 'Full screen as Member',
      banner: 'You are signed in as Member. You can look but not change or take copies.',
      tone: 'info',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '136': {
    no: 136,
    title: 'Who agrees to face matching?',
    sub: 'Each person decides if their face may be matched. No answer means no matching.',
    module: 'Module 5 Image albums',
    buildNote: 'Build note: Module 5 Image albums · 28 Dec Partly · consent switches; matching stays off',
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
              { t: 'text', text: '3', small: false, strong: false },
              { t: 'text', text: 'said yes', small: false, strong: false },
              { t: 'text', text: '1', small: false, strong: false },
              { t: 'text', text: 'said no', small: false, strong: false },
              { t: 'text', text: '1', small: false, strong: false },
              { t: 'text', text: 'waiting', small: false, strong: false },
              { t: 'text', text: '(example)', small: false, strong: false },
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
                  { t: 'text', text: '', small: false, strong: false },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Maeve Walsh', small: false, strong: true },
                      { t: 'text', text: 'Account owner. Said yes on 3 Dec (example)', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Said yes', small: true, strong: false, tone: 'ok', badge: true },
                  { t: 'seg', options: ['Yes', 'No'], on: 0, off: false },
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
                      { t: 'text', text: 'Said yes on 3 Dec (example)', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Said yes', small: true, strong: false, tone: 'ok', badge: true },
                  { t: 'seg', options: ['Yes', 'No'], on: 0, off: false },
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
                      { t: 'text', text: 'Said yes on 3 Dec (example)', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Said yes', small: true, strong: false, tone: 'ok', badge: true },
                  { t: 'seg', options: ['Yes', 'No'], on: 0, off: false },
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
                      { t: 'text', text: 'Nora Byrne', small: false, strong: true },
                      { t: 'text', text: 'Said no on 4 Dec (example). Her face is never matched.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Said no', small: true, strong: false, tone: 'plain', badge: true },
                  { t: 'seg', options: ['Yes', 'No'], on: 1, off: false },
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
                      { t: 'text', text: 'Cian Walsh, age 9', small: false, strong: true },
                      { t: 'text', text: 'Under 18: a parent says yes or no.', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'A parent decides', small: true, strong: false, tone: 'warn', badge: true },
                  { t: 'seg', options: ['Yes', 'No'], on: 0, off: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['Everyone', 'Said yes', 'Said no', 'Waiting'], on: [0], off: false },
              { t: 'toggle', label: 'Ask people again once a year', on: true, off: true },
            ],
          },
          { t: 'note', text: "Record a person's yes or no with their say-so", tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'A person can change their answer at any time. A no stops matching straight away.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Record a yes or no', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Ask the people still waiting', primary: false, off: true },
              { t: 'note', text: "Record a person's yes or no with their say-so", tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: "You can do part of this. Record a person's yes or no with their say-so",
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '137': {
    no: 137,
    title: 'Family tree file',
    sub: 'Make a file of your people to open in another family tree app. Living people and children are left out.',
    module: 'Module 2 Family tree',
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
                  { t: 'chips', options: ['Everyone I may share', 'One branch', 'Ancestors only'], on: [0], off: true },
                  { t: 'toggle', label: 'Add the source for each fact', on: true, off: true },
                  { t: 'toggle', label: 'Add my notes', on: true, off: true },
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
                  { t: 'toggle', label: 'Leave out living people and anyone under 18', on: true, off: true },
                  { t: 'toggle', label: 'Leave out photos, faces and DNA, always', on: true, off: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'The file', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'File type', value: 'Standard family tree file', off: true },
                  { t: 'select', label: 'Download link ends', value: 'After 48 hours', off: true },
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
              { t: 'kv', label: 'Facts with a source', value: '212 of 230 (example)', tag: '', tone: 'plain' },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; large exports wait for approval', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Family tree file" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; large exports wait for approval',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '139': {
    no: 139,
    title: 'Audio postcard',
    sub: 'Pick up to 30 seconds from a tape, add captions, and send it to family.',
    module: 'Module 4 Audio',
    buildNote: 'Build note: Module 4 Audio · 28 Dec Later',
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
                  { t: 'text', text: 'Margaret, 1978 cassette, zoomed in to 12:00 to 14:00', small: true, strong: true },
                  { t: 'text', text: '', small: false, strong: false },
                  { t: 'text', text: 'Clip: 12:40 to 13:10 (30 seconds)', small: true, strong: false },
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
              { t: 'text', text: 'WHAT THEY WILL SEE AND HEAR', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'image', pic: { src: 'home1946.webp', pos: '50% 30%', filter: '', overlay: '' } },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'We sang all the way down to the boat.', small: false, strong: false },
                      { t: 'text', text: 'It rained all morning, but nobody minded.', small: false, strong: false },
                      { t: 'text', text: 'Captions (sample)', small: true, strong: false },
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
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Nora Byrne', small: false, strong: true },
                      { t: 'text', text: 'By e-mail, with captions', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Ready', small: true, strong: false, tone: 'ok', badge: true },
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
                      { t: 'text', text: 'Tom Walsh', small: false, strong: true },
                      { t: 'text', text: 'By text message, with a link', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Ready', small: true, strong: false, tone: 'ok', badge: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'BEFORE IT IS SENT', small: true, strong: true },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [{ t: 'text', text: 'Only Margaret Walsh (1921 to 1998) is heard in this clip', small: false, strong: false }],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: 'If a living person is heard, they must say yes before it is sent', small: false, strong: false },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'chips', options: ['15 seconds', '30 seconds', '1 minute'], on: [1], off: false },
              { t: 'toggle', label: 'Show captions on the clip', on: true, off: true },
              { t: 'toggle', label: 'Add a cover picture', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Makes a clip; sending waits for the Owner', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              {
                t: 'text',
                text: 'Public-domain cover photo, used as a sample. Captions are written from the words on the tape and you can change them.',
                small: true,
                strong: false,
              },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make the clip', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Send the postcard', primary: false, off: true },
              { t: 'note', text: 'Makes a clip; sending waits for the Owner', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Makes a clip; sending waits for the Owner',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '140': {
    no: 140,
    title: 'Blur living people before you share',
    sub: 'People who may still be alive are blurred in the shared copy. Your original film is never changed.',
    module: 'Module 5 Image albums',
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
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'toggle', label: 'Blur anyone who may be living', on: true, off: false },
              { t: 'chips', options: ['Soft blur', 'Strong blur', 'Black box'], on: [0], off: true },
              { t: 'toggle', label: 'Blur faces I have not named', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Apply a blur; cannot remove one', tone: 'plain' },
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
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Add a blur', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the blurred copy', primary: false, off: true },
              { t: 'note', text: 'Apply a blur; cannot remove one', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Apply a blur; cannot remove one',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '142': {
    no: 142,
    title: 'Share centre',
    sub: 'Send pictures and stories to family. Every way out passes the same privacy check first.',
    module: 'Platform teams',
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
                      { t: 'text', text: 'Family link', small: false, strong: true },
                      { t: 'text', text: 'Only people you send it to. Ends after 30 days.', small: true, strong: false },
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
                      { t: 'text', text: 'Send by e-mail', small: false, strong: true },
                      { t: 'text', text: 'Picked relatives get the pictures and a short note.', small: true, strong: false },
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
                      { t: 'text', text: 'Social card', small: false, strong: true },
                      { t: 'text', text: 'One picture and a caption. No names of living people.', small: true, strong: false },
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
                      { t: 'text', text: 'Cloud drive', small: false, strong: true },
                      { t: 'text', text: 'Copy the pictures into your own folder.', small: true, strong: false },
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
                      { t: 'text', text: 'Print', small: false, strong: true },
                      { t: 'text', text: 'A print-ready page for the post.', small: true, strong: false },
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
                text: '"Walsh family in Galway": 6 pictures and 2 stories. Hidden: 4 living people and 1 child under 18. Original files do not leave.',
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
              { t: 'toggle', label: 'Run the privacy check before anything leaves', on: true, off: false },
              { t: 'toggle', label: 'Hide living people and children', on: true, off: true },
              { t: 'select', label: 'Link ends', value: 'After 30 days', off: true },
            ],
          },
          { t: 'note', text: 'Family links only; public sharing waits for the Owner', tone: 'plain' },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Make a family link', primary: true, off: false }] },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Share', primary: false, off: true },
              { t: 'note', text: 'Family links only; public sharing waits for the Owner', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Family links only; public sharing waits for the Owner',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '143': {
    no: 143,
    title: '"On this day" e-mail',
    sub: 'A daily card for the family, made from the dated records in your archive.',
    module: 'Platform teams',
    buildNote: 'Build note: Platform teams · 28 Dec Later',
    item: [
      { t: 'image', pic: { src: 'ellis.webp', pos: '50% 40%', filter: '', overlay: '' } },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'ON THIS DAY · 12 MARCH', small: true, strong: true },
          { t: 'text', text: "Margaret's letter reached Boston", small: false, strong: false },
          { t: 'text', text: '12 March 1947', small: true, strong: false },
          { t: 'text', text: 'Nine days at sea, and then Boston. Read the whole letter in the archive.', small: false, strong: false },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'From', small: false, strong: false },
              { t: 'text', text: 'Walsh family papers', small: false, strong: false },
            ],
          },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: 'Source', small: false, strong: false },
              { t: 'text', text: 'Letter, 12 March 1947', small: false, strong: false },
            ],
          },
          { t: 'text', text: 'You can turn this card off at any time.', small: true, strong: false },
        ],
      },
      {
        t: 'group',
        row: false,
        wrap: false,
        kids: [
          { t: 'text', text: 'WHO GETS IT', small: true, strong: true },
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
                  { t: 'text', text: 'Tom Walsh', small: false, strong: true },
                  { t: 'text', text: 'Every morning', small: true, strong: false },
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
                  { t: 'text', text: 'Nora Byrne', small: false, strong: true },
                  { t: 'text', text: 'Every week', small: true, strong: false },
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
                  { t: 'text', text: 'Peg Walsh', small: false, strong: true },
                  { t: 'text', text: 'Every morning', small: true, strong: false },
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
                  { t: 'text', text: 'Declan Walsh', small: false, strong: true },
                  { t: 'text', text: 'Under 18: a parent must say yes', small: true, strong: false },
                ],
              },
              { t: 'text', text: 'Held', small: true, strong: false, tone: 'warn', badge: true },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'seg', options: ['Every morning', 'Every week', 'Big days only'], on: 0, off: true },
              { t: 'toggle', label: 'Only dates with a record behind them', on: true, off: true },
              { t: 'toggle', label: 'Leave out living people', on: true, off: true },
            ],
          },
          { t: 'note', text: 'You can look but not change. Sees what will be sent', tone: 'plain' },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'kv', label: 'Next card', value: 'Tomorrow at 8:00', tag: '', tone: 'plain' },
              {
                t: 'text',
                text: 'Sample card. Each real card comes from your own records and names its source.',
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
              { t: 'button', label: 'Turn on the daily card', primary: false, off: true },
              { t: 'note', text: 'You can look but not change. Ask the Owner if something needs fixing.', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'View only',
      label: 'Full screen as Member',
      banner: 'You are signed in as Member. You can look but not change or take copies.',
      tone: 'info',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '144': {
    no: 144,
    title: 'Change history',
    sub: 'Every change by the AI and every fix by a person is kept, with who did it. You can go back.',
    module: 'Platform teams',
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
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '09:40', small: false, strong: true },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Link removed: Peg Walsh to Margaret Walsh', small: false, strong: false },
                      { t: 'text', text: 'Maeve Walsh', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Undone', small: true, strong: false, tone: 'warn', badge: true },
                ],
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'text', text: '9 Dec', small: false, strong: true },
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Original file added: Wedding portrait, 1946', small: false, strong: false },
                      { t: 'text', text: 'Maeve Walsh · never changed', small: true, strong: false },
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
                  { t: 'toggle', label: 'Show the earlier version beside each change', on: true, off: true },
                ],
              },
              { t: 'note', text: 'Own changes and changes to files they own', tone: 'plain' },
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
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Undo my own change', primary: true, off: false }] },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Go back to this version', primary: false, off: true },
                  { t: 'note', text: 'Own changes and changes to files they own', tone: 'plain' },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Own changes and changes to files they own',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '145': {
    no: 145,
    title: 'Copies built to last',
    sub: 'Make files that libraries and archives accept, so your papers still open in fifty years.',
    module: 'Module 1 Documents',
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
                      { t: 'text', text: 'One tidy folder', small: false, strong: true },
                      { t: 'text', text: 'Every file named the same clear way', small: true, strong: false },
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
                text: 'What you may copy: 11 of the 14 pages and 2 of the 3 photos. Pages with living people are left out, and the Owner has allowed copies (example).',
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
              { t: 'toggle', label: 'Add a contents list', on: true, off: true },
              { t: 'toggle', label: 'Leave out pages with living people', on: true, off: true },
            ],
          },
          { t: 'note', text: 'Only if the Owner allows it ("if allowed")', tone: 'plain' },
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [{ t: 'button', label: 'Make a copy of what I can see', primary: true, off: false }],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Make the copies', primary: false, off: true },
              { t: 'note', text: 'Only if the Owner allows it ("if allowed")', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Viewer',
      level: 'Limited',
      label: 'Full screen as Viewer',
      banner: 'You can do part of this. Only if the Owner allows it ("if allowed")',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 3, note: 'Showing Peg Walsh as Viewer.' },
  },
  '150': {
    no: 150,
    title: 'Memory Fun guardrails',
    sub: 'The rules every animated photo follows: it is labelled, the person has said yes, and some requests are stopped.',
    module: 'Platform teams',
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
                  { t: 'toggle', label: 'Put "AI-made" on every animated photo', on: true, off: true },
                  { t: 'toggle', label: 'Keep the label when it is shared', on: true, off: true },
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
                  { t: 'toggle', label: 'A living person must have said yes first', on: true, off: true },
                  { t: 'toggle', label: 'Anyone under 18: a parent must say yes', on: true, off: true },
                ],
              },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'text', text: 'Requests we stop', small: false, strong: true },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'toggle', label: 'Make someone say what they never said', on: true, off: true },
                  { t: 'toggle', label: 'Anything meant to hurt or mock a person', on: true, off: true },
                ],
              },
            ],
          },
          { t: 'note', text: 'You can look but not change. Sees the rules that stopped a request', tone: 'plain' },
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
              { t: 'text', text: 'Examples of requests stopped this month (example).', small: true, strong: false },
            ],
          },
          {
            t: 'group',
            row: false,
            wrap: false,
            kids: [
              { t: 'button', label: 'Save the rules', primary: false, off: true },
              { t: 'note', text: 'You can look but not change. Ask the Owner if something needs fixing.', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'View only',
      label: 'Full screen as Member',
      banner: 'You are signed in as Member. You can look but not change or take copies.',
      tone: 'info',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '151': {
    no: 151,
    title: 'Export everything',
    sub: 'Take your whole archive with you: your people, papers, pictures and sound. You can leave at any time.',
    module: 'Platform teams',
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
                      { t: 'text', text: 'Films', small: false, strong: true },
                      { t: 'text', text: 'MP4, 1.8 GB', small: true, strong: false },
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
                      { t: 'text', text: 'Sound', small: false, strong: true },
                      { t: 'text', text: 'MP3, 420 MB', small: true, strong: false },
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
                      { t: 'text', text: 'Pictures for archives', small: false, strong: true },
                      { t: 'text', text: 'The format libraries use, 1.1 GB', small: true, strong: false },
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
                      { t: 'text', text: 'Everything', small: false, strong: true },
                      { t: 'text', text: 'One full ZIP, 3.6 GB', small: true, strong: false },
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
              { t: 'toggle', label: 'Leave out living people and children', on: true, off: true },
              { t: 'select', label: 'Download link ends', value: 'After 48 hours', off: true },
              { t: 'select', label: 'Send the link to', value: 'Only me', off: true },
            ],
          },
          { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
          { t: 'note', text: 'Asks the Owner; large exports wait for approval', tone: 'plain' },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Export everything" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner; large exports wait for approval',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '152': {
    no: 152,
    title: 'Bulk processing',
    sub: 'Read a whole box of pages in one go. We split it into parts so one problem does not stop the rest.',
    module: 'Module 1 Documents',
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
                row: true,
                wrap: false,
                kids: [
                  {
                    t: 'group',
                    row: false,
                    wrap: false,
                    kids: [
                      { t: 'text', text: 'Page 17', small: false, strong: true },
                      { t: 'text', text: 'Torn corner, may read badly', small: true, strong: false },
                    ],
                  },
                  { t: 'text', text: 'Needs a look', small: true, strong: false, tone: 'warn', badge: true },
                  { t: 'text', text: 'Before start', small: true, strong: false },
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
                      { t: 'slider', label: 'Credits to hold while it runs', mode: 'Manual', value: '120 of 186', pct: 65, off: true },
                    ],
                  },
                  { t: 'chips', options: ['Read everything', 'Only pages not read yet'], on: [0], off: true },
                  { t: 'toggle', label: 'Stop and tell me if something looks wrong', on: true, off: true },
                ],
              },
              { t: 'note', text: 'Start up to the size the Owner sets; bigger batches wait for approval', tone: 'plain' },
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
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Start a small batch', primary: true, off: false }] },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Start the batch', primary: false, off: true },
                  { t: 'note', text: 'Start up to the size the Owner sets; bigger batches wait for approval', tone: 'plain' },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Limited',
      label: 'Full screen as Member',
      banner: 'You can do part of this. Start up to the size the Owner sets; bigger batches wait for approval',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '153': {
    no: 153,
    title: 'Check queue',
    sub: 'Everything that needs a person to look, in one list. Open an item and the page is beside it.',
    module: 'Module 1 Documents',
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
                  { t: 'toggle', label: 'Only items given to me', on: false, off: true },
                ],
              },
              { t: 'note', text: 'Only items given to them or open to all checkers', tone: 'plain' },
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
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Check my next item', primary: true, off: false }] },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Check the next one', primary: false, off: true },
                  { t: 'note', text: 'Only items given to them or open to all checkers', tone: 'plain' },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Only items given to them or open to all checkers',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
  '154': {
    no: 154,
    title: 'Volunteers',
    sub: 'Invite people to help check readings. Each helper sees only the items you give them.',
    module: 'Platform teams',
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
                  { t: 'select', label: 'Invite by e-mail', value: 'helper@example.org', off: true },
                  { t: 'chips', options: ['Names', 'Dates', 'Places', 'Handwriting'], on: [0], off: true },
                  { t: 'select', label: 'Items to give out', value: '50 at a time', off: true },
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
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Ask the Owner to approve', primary: true, off: false }] },
              { t: 'note', text: 'Asks the Owner to invite someone', tone: 'plain' },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'Waiting for Maeve Walsh',
        blocks: [
          {
            t: 'group',
            row: true,
            wrap: false,
            kids: [
              { t: 'text', text: '', small: false, strong: false },
              { t: 'text', text: 'Approval pending', small: true, strong: false },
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
                kids: [{ t: 'text', text: 'Waiting for Maeve Walsh', small: false, strong: true, head: true }],
              },
              {
                t: 'text',
                text: 'You asked for access to "Volunteers" 20 minutes ago. You will get a message when they answer. Until then you can keep using what you already have.',
                small: false,
                strong: false,
              },
              {
                t: 'group',
                row: true,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Remind Maeve', primary: false, off: false },
                  { t: 'button', label: 'Cancel my request', primary: false, off: false },
                ],
              },
            ],
          },
          {
            t: 'note',
            text: 'Approved by Maeve Walsh at 14:02. Member can now go ahead. The approval is written to the audit log.',
            tone: 'ok',
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Member',
      level: 'Request approval',
      label: 'Full screen as Member',
      banner: 'You can ask. Asks the Owner to invite someone',
      tone: 'plain',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 1, note: 'Showing Tom Walsh as Member.' },
  },
  '155': {
    no: 155,
    title: 'Client projects',
    sub: 'Keep a case for someone you are researching for: its tasks, its files and one report.',
    module: 'Platform teams',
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
              { t: 'text', text: '1 of 2 of your tasks done', small: true, strong: false, tone: 'plain', badge: true },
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
                row: false,
                wrap: false,
                kids: [
                  { t: 'select', label: 'Case', value: 'Byrne family of Galway (example)', off: false },
                  { t: 'chips', options: ['Tasks', 'Files', 'Report'], on: [0], off: true },
                  { t: 'toggle', label: 'Hide living people in the report', on: true, off: true },
                  { t: 'select', label: 'Who may read the report', value: 'Only me, until I share it', off: true },
                ],
              },
              { t: 'note', text: 'Only the tasks given to them', tone: 'plain' },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'kv', label: 'Your tasks done', value: '1 of 2', tag: '', tone: 'plain' },
                  {
                    t: 'text',
                    text: 'Example case. You see only the tasks given to you. The rest of the case stays with the people running it.',
                    small: true,
                    strong: false,
                  },
                ],
              },
              { t: 'group', row: true, wrap: false, kids: [{ t: 'button', label: 'Finish my task', primary: true, off: false }] },
              {
                t: 'group',
                row: false,
                wrap: false,
                kids: [
                  { t: 'button', label: 'Add a task', primary: false, off: true },
                  { t: 'note', text: 'Only the tasks given to them', tone: 'plain' },
                ],
              },
            ],
          },
        ],
      },
    ],
    more: [
      {
        title: 'If something goes wrong',
        blocks: [
          { t: 'note', text: 'Every change here can be undone from the history. The original is never touched.', tone: 'ok' },
          {
            t: 'text',
            text: 'Nothing here needs a second person. Every change keeps the earlier version in the history (feature 147).',
            small: true,
            strong: false,
          },
        ],
      },
    ],
    settings: [],
    scores: null,
    steps: [],
    roleView: {
      role: 'Checker',
      level: 'Limited',
      label: 'Full screen as Checker',
      banner: 'You can do part of this. Only the tasks given to them',
      tone: 'warn',
    },
    viewing: { labels: ['Owner', 'Member', 'Checker', 'Viewer'], on: 2, note: 'Showing Nora Byrne as Checker.' },
  },
};
