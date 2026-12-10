/** Sample figures for the two measurement boards (S5-30, S5-31). They are shown only in a labelled sample workspace. */
export const RESTORE_TOOLS: readonly number[] = [27, 29, 31, 33, 34, 35, 36];
export const SAMPLE_TOOL: Readonly<Record<number, { settings: string; measured: string; before: string; after: string }>> = {
  27: { settings: 'Strength 0.72, keep ink on', measured: 'Colour cast', before: '0.31', after: '0.08' },
  29: { settings: 'Shadow lift 0.80, glare: flag only', measured: 'Lighting evenness', before: '0.58', after: '0.90' },
  31: { settings: 'Scale 2 times, sharpen 0.66', measured: 'Words readable (estimate)', before: '212', after: '640' },
  33: { settings: 'Spot size 55 px, faces protected', measured: 'Spots found', before: '11', after: '0' },
  34: { settings: 'Colour from records only', measured: 'Items coloured by a record', before: '0 of 7', after: '2 of 7' },
  35: { settings: 'Flip tintypes auto, negatives auto', measured: 'Type found', before: 'unknown', after: 'tintype 0.94' },
  36: { settings: '4 times, AI-enlarged tag on', measured: 'Sharpness', before: '0.41', after: '0.58' },
};
export const AUTOTUNE: readonly { round: number; what: string; score: string }[] = [
  { round: 1, what: 'spot size 40, stain 0.60', score: '0.74' },
  { round: 2, what: 'spot size 55, stain 0.72', score: '0.86' },
  { round: 3, what: 'spot size 70, stain 0.80 (face touched, rejected)', score: '0.82' },
];

/** The tape and film board: four tools, each with its sample measurements. */
export const MEASURE_TOOLS: readonly number[] = [21, 24, 22, 25];
export const DAMAGE: readonly { scene: string; scratches: number; dust: number; flicker: number; damage: number; fix: string }[] = [
  { scene: 'Scene 1, 0:00', scratches: 24, dust: 212, flicker: 0, damage: 12, fix: 'Dust only' },
  { scene: 'Scene 2, 0:55', scratches: 31, dust: 388, flicker: 2, damage: 38, fix: 'Scratch fix' },
  { scene: 'Scene 3, 1:14', scratches: 58, dust: 290, flicker: 1, damage: 82, fix: 'Fix first' },
  { scene: 'Scene 4, 2:10', scratches: 9, dust: 97, flicker: 3, damage: 30, fix: 'Smooth flicker' },
  { scene: 'Scene 5, 3:05', scratches: 6, dust: 55, flicker: 0, damage: 10, fix: 'Dust only' },
];
export const CRACKLE: readonly { at: string; kind: string; length: string; action: string; result: 'Kept' | 'Needs review' }[] = [
  { at: '00:41', kind: 'Click', length: '3 ms', action: 'Removed', result: 'Kept' },
  { at: '12:41', kind: 'Gap', length: '0.4 s', action: 'Filled from nearby sound', result: 'Kept' },
  { at: '28:09', kind: 'Gap', length: '0.2 s', action: 'Filled from nearby sound', result: 'Kept' },
  { at: '35:30', kind: 'Gap', length: '2.6 s', action: 'Marked, not filled', result: 'Needs review' },
];
