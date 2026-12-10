// All the prepared examples, one for each of the 161 features, grouped in the order of the portal's ten steps.
import type { SampleData } from '../types.ts';
import { BRING_IT_IN } from './bringItIn.ts';
import { CONNECT } from './connect.ts';
import { DISCOVER } from './discover.ts';
import { KEEP_IT_SAFE } from './keepItSafe.ts';
import { MAKE_IT_CLEAR } from './makeItClear.ts';
import { READ_LISTEN } from './readListen.ts';
import { SHARE } from './share.ts';
import { TEAMS_ARCHIVES } from './teamsArchives.ts';
import { TELL_THE_STORY } from './tellTheStory.ts';
import { UNDERSTAND } from './understand.ts';

export interface Category {
  id: string;
  name: string;
  items: readonly SampleData[];
}

export const CATEGORIES: readonly Category[] = [
  { id: 'bring', name: 'Bring it in', items: BRING_IT_IN },
  { id: 'clear', name: 'Make it clear', items: MAKE_IT_CLEAR },
  { id: 'read', name: 'Read & listen', items: READ_LISTEN },
  { id: 'understand', name: 'Understand', items: UNDERSTAND },
  { id: 'connect', name: 'Connect', items: CONNECT },
  { id: 'discover', name: 'Discover', items: DISCOVER },
  { id: 'story', name: 'Tell the story', items: TELL_THE_STORY },
  { id: 'share', name: 'Share', items: SHARE },
  { id: 'safe', name: 'Keep it safe', items: KEEP_IT_SAFE },
  { id: 'teams', name: 'Teams & archives', items: TEAMS_ARCHIVES },
];

const BY_NUMBER: ReadonlyMap<number, SampleData> = new Map(CATEGORIES.flatMap((c) => c.items.map((s): [number, SampleData] => [s.no, s])));

/** The prepared example for a feature number, or undefined when the number is not one of the 161. */
export const sampleFor = (no: number): SampleData | undefined => BY_NUMBER.get(no);
export const SAMPLE_COUNT = BY_NUMBER.size;
