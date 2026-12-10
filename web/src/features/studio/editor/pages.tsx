import type { ReactNode } from 'react';
import type { StudioParams } from '../routes.ts';
import { EditorPage, type EditorView } from './EditorPage.tsx';
import { PAGE_TOOL, STONE_TOOL } from './tools.ts';

const page =
  (view: EditorView) =>
  ({ params }: { params: StudioParams }): ReactNode => <EditorPage params={params} view={view} />;
const stone =
  (view: EditorView) =>
  ({ params }: { params: StudioParams }): ReactNode => <EditorPage params={params} view={view} tool={STONE_TOOL} />;

/** The page editor (S5-04 slider, S5-05 side by side, S5-06 history). */
export const PageSlider = page('slider');
export const PageSide = page('side');
export const PageHistory = page('history');
/** The headstone editor (S5-19): the same screen with the stone's settings. */
export const StoneSlider = stone('slider');
export const StoneSide = stone('side');
export const StoneHistory = stone('history');
export { PAGE_TOOL, STONE_TOOL };
