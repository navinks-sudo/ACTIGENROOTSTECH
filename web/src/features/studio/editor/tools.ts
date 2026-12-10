/** What each editing tool offers. The numbers marked `auto` are sample values: they are shown only in a labelled sample workspace, never in a real one. */
export interface Step {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** Where the slider rests when nobody has set it. */
  rest: number;
  /** What auto-tune chose in the sample. */
  auto: number;
  show: (n: number) => string;
  /** A step that is drawn on the board but not built; the word says when. */
  later?: string;
}
export interface EditorTool {
  id: 'page' | 'stone';
  /** The feature the settings and the run belong to. */
  feature: number;
  heading: string;
  /** What the person is looking at, in the file's own words. */
  thing: string;
  steps: readonly Step[];
}
const fix = (d: number) => (n: number) => n.toFixed(d);
const sign = (d: number) => (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(d)}`;

export const PAGE_TOOL: EditorTool = {
  id: 'page',
  feature: 14,
  heading: 'Restoration settings',
  thing: 'page',
  steps: [
    { key: 'deskew', label: 'Deskew', min: -5, max: 5, step: 0.1, rest: 0, auto: -1.8, show: (n) => `${n.toFixed(1)}°` },
    { key: 'dewarp', label: 'Dewarp', min: 0, max: 1, step: 0.01, rest: 0, auto: 0, show: fix(2), later: 'not in this release' },
    { key: 'denoise', label: 'Denoise', min: 0, max: 1, step: 0.01, rest: 0.4, auto: 0.4, show: fix(2) },
    { key: 'contrast', label: 'Contrast', min: -50, max: 50, step: 1, rest: 0, auto: 8, show: sign(0) },
    { key: 'stain', label: 'Stain removal', min: 0, max: 1, step: 0.01, rest: 0.5, auto: 0.72, show: fix(2) },
    { key: 'sharpen', label: 'Sharpen', min: 0, max: 1, step: 0.01, rest: 0.3, auto: 0.28, show: fix(2) },
    {
      key: 'colour',
      label: 'Colour balance',
      min: -1,
      max: 1,
      step: 0.05,
      rest: 0,
      auto: 0,
      show: (n) => (n === 0 ? 'neutral' : sign(2)(n)),
    },
    { key: 'upscale', label: 'Upscale', min: 1, max: 4, step: 1, rest: 1, auto: 1, show: (n) => `${n}x`, later: 'not in this release' },
  ],
};

export const STONE_TOOL: EditorTool = {
  id: 'stone',
  feature: 3,
  heading: 'Stone settings',
  thing: 'stone',
  steps: [
    { key: 'raking', label: 'Raking light (virtual)', min: 0, max: 1, step: 0.01, rest: 0.5, auto: 0.58, show: fix(2) },
    { key: 'carving', label: 'Carving contrast', min: -1, max: 1, step: 0.01, rest: 0, auto: 0.72, show: sign(2) },
    { key: 'shadow', label: 'Shadow lift', min: 0, max: 1, step: 0.01, rest: 0.4, auto: 0.4, show: fix(2) },
    { key: 'lichen', label: 'Lichen suppression', min: 0, max: 1, step: 0.01, rest: 0.35, auto: 0.35, show: fix(2) },
    { key: 'denoise', label: 'Denoise', min: 0, max: 1, step: 0.01, rest: 0.3, auto: 0.3, show: fix(2) },
    { key: 'sharpen', label: 'Sharpen', min: 0, max: 1, step: 0.01, rest: 0.55, auto: 0.55, show: fix(2) },
    { key: 'relief', label: 'Invert relief', min: 0, max: 1, step: 1, rest: 0, auto: 0, show: fix(0), later: 'later' },
  ],
};

/** Sample figures for the Quality card of the side-by-side view (shown only in a sample workspace). */
export const SAMPLE_QUALITY: readonly { label: string; before: string; after: string }[] = [
  { label: 'Sharpness', before: '0.52', after: '0.88' },
  { label: 'Contrast', before: '0.44', after: '0.81' },
  { label: 'Skew', before: '1.8°', after: '0.1°' },
  { label: 'Lighting evenness', before: '0.58', after: '0.90' },
  { label: 'Ink visible', before: '0.49', after: '0.77' },
  { label: 'Text height OK', before: 'yes', after: 'yes' },
];
export const SAMPLE_PROBLEMS: readonly string[] = ['Tilted', 'Uneven light', 'Faded ink', 'Dark border'];
export const SAMPLE_STEPS: readonly { n: number; step: string; what: string; time: string; conf: string }[] = [
  { n: 1, step: 'Identify', what: 'Page type', time: '0.04 s', conf: '0.98' },
  { n: 2, step: 'Evaluate', what: '9 problems', time: '0.31 s', conf: 'n/a' },
  { n: 3, step: 'Deskew', what: '-1.8°', time: '0.22 s', conf: '0.96' },
  { n: 4, step: 'Lighting', what: 'Even the light', time: '0.40 s', conf: '0.91' },
  { n: 5, step: 'Ink', what: 'Faded ink', time: '0.35 s', conf: '0.88' },
  { n: 6, step: 'Verify', what: 'Beats original', time: '0.28 s', conf: '0.93' },
];
/** The three variants of the history view in a sample workspace: made on screen with a filter, so they say Sample. */
export const SAMPLE_VARIANTS: readonly { id: string; name: string; v: string; score: string; look: 'plain' | 'tuned' | 'manual' }[] = [
  { id: 'v1', name: 'Original', v: 'v1', score: '0.61', look: 'plain' },
  { id: 'v4', name: 'Auto-tuned', v: 'v4', score: '0.93', look: 'tuned' },
  { id: 'v3', name: 'Manual +25 contrast', v: 'v3', score: '0.84', look: 'manual' },
];

export const AUDIO_TOOL: EditorTool = {
  id: 'page',
  feature: 18,
  heading: 'Noise controls',
  thing: 'recording',
  steps: [
    { key: 'hiss', label: 'Hiss', min: 0, max: 1, step: 0.01, rest: 0.5, auto: 0.64, show: fix(2) },
    { key: 'hum', label: 'Hum (50 Hz)', min: 0, max: 1, step: 0.01, rest: 0.4, auto: 0.4, show: fix(2) },
    { key: 'clicks', label: 'Clicks', min: 0, max: 1, step: 0.01, rest: 0.3, auto: 0.3, show: fix(2) },
    { key: 'voice', label: 'Voice level', min: -12, max: 12, step: 1, rest: 0, auto: 4, show: (n) => `${sign(0)(n)} dB` },
  ],
};
export const FILM_TOOL: EditorTool = {
  id: 'page',
  feature: 19,
  heading: 'Film settings',
  thing: 'film',
  steps: [
    { key: 'scratch', label: 'Scratch removal', min: 0, max: 1, step: 0.01, rest: 0.5, auto: 0.62, show: fix(2) },
    { key: 'flicker', label: 'Flicker', min: 0, max: 1, step: 0.01, rest: 0.5, auto: 0.48, show: fix(2) },
    { key: 'stabilise', label: 'Stabilise', min: 0, max: 1, step: 0.01, rest: 0.3, auto: 0.3, show: fix(2) },
    { key: 'fps', label: 'Frame rate to 24', min: 12, max: 60, step: 1, rest: 24, auto: 24, show: (n) => `${n} fps` },
  ],
};
