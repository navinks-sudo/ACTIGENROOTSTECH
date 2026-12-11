/** The restoration tools (S5-30) and the sample figures for the tape and film board (S5-31), shown only in a labelled sample workspace. */
export const RESTORE_TOOLS: readonly number[] = [27, 29, 31, 33, 34, 35, 36];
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
