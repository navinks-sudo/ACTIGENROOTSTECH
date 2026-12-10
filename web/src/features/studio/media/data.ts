/** Sample words and bars of the audio and video boards. Shown only in a labelled sample workspace. */
export const SAMPLE_LINES: readonly { at: string; who: 1 | 2; text: string; conf: number }[] = [
  { at: '00:04', who: 1, text: 'So we came over on the boat in the spring of nineteen-twenty.', conf: 0.96 },
  { at: '00:19', who: 2, text: 'Do you remember the name of the ship?', conf: 0.95 },
  { at: '00:24', who: 1, text: 'I think it was the Carmania. Your grandfather would know.', conf: 0.78 },
  { at: '00:41', who: 1, text: 'We stayed with cousins in Galway first.', conf: 0.93 },
  { at: '00:55', who: 2, text: 'And then Dublin?', conf: 0.97 },
  { at: '01:02', who: 1, text: 'Yes, my uncle had a shop near the quays.', conf: 0.9 },
  { at: '01:14', who: 1, text: 'He sold tea and candles, mostly.', conf: 0.62 },
  { at: '01:30', who: 2, text: 'Did you ever go back?', conf: 0.94 },
];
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
