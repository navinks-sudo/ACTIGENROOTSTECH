import type { IconName } from '../../ui/Icon.tsx';

export interface RootsPage {
  id: string;
  path: string;
  title: string;
  icon: IconName;
  /** The tool numbers (seed/features.json) the page is about. The page opens for a role that may open at least one of them. */
  tools: readonly number[];
}

/** The seven pages of the Roots set, in the order the demonstration portal lists them. */
export const ROOTS_PAGES: readonly RootsPage[] = [
  { id: 'profiles', path: '/app/profiles', title: 'Profiles', icon: 'face', tools: [71, 73, 74, 75, 90] },
  { id: 'time-lens', path: '/app/time-lens', title: 'Time Lens', icon: 'history', tools: [127, 128, 129, 130, 131, 132] },
  { id: 'stories', path: '/app/stories', title: 'Story studio', icon: 'book', tools: [107, 108, 109, 110, 116, 117, 118, 119] },
  { id: 'memory-fun', path: '/app/memory-fun', title: 'Memory Fun', icon: 'sparkle', tools: [121, 122, 123, 124, 125, 126, 150] },
  { id: 'research', path: '/app/research', title: 'Research desk', icon: 'search', tools: [86, 88, 89, 90, 104, 105, 146] },
  { id: 'phone-capture', path: '/app/phone-capture', title: 'Phone capture', icon: 'upload', tools: [2, 3, 6, 9] },
  { id: 'connect', path: '/app/connect', title: 'Connect and share', icon: 'share', tools: [137, 142, 151, 160] },
];
