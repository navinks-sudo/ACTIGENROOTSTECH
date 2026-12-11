/** Sample bars of the video board. Shown only in a labelled sample workspace. */
/** Bars for the four tracks under the film: start and end as a share of the length. */
export const TRACKS: readonly { name: string; tone: 'teal' | 'violet' | 'amber' | 'grey'; bars: readonly [number, number][] }[] = [
  {
    name: 'Chapters',
    tone: 'teal',
    bars: [
      [0, 22],
      [24, 54],
      [57, 94],
    ],
  },
  {
    name: 'Speech',
    tone: 'teal',
    bars: [
      [4, 18],
      [30, 50],
      [64, 88],
    ],
  },
  {
    name: 'Scenes',
    tone: 'grey',
    bars: [
      [0, 12],
      [13, 31],
      [33, 58],
      [59, 94],
    ],
  },
  { name: 'Signs seen', tone: 'amber', bars: [[40, 46]] },
];
