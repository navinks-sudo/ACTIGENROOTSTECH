import type { IconName } from '../../ui/Icon.tsx';

/** The headings of the All tools screen. The server groups tools by a class key; this says which heading each key goes under. */
export const GROUPS = [
  { id: 'bring', label: 'Bring it in', keys: ['capture', 'bulk', 'copies', 'volunteers'] },
  { id: 'clear', label: 'Make it clear', keys: ['restore', 'detect'] },
  { id: 'read', label: 'Read and listen', keys: ['read', 'audio_read', 'voice_edit'] },
  { id: 'understand', label: 'Understand', keys: ['clues', 'ask_relative'] },
  { id: 'connect', label: 'Connect', keys: ['tree', 'dna', 'connect', 'project'] },
  { id: 'discover', label: 'Discover', keys: ['search', 'biometric', 'browse'] },
  { id: 'story', label: 'Tell the story', keys: ['generate', 'persona', 'diary'] },
  { id: 'share', label: 'Share', keys: ['share', 'export'] },
  { id: 'safe', label: 'Keep it safe', keys: ['guard', 'history', 'original', 'space', 'queue'] },
] as const;
export type GroupId = (typeof GROUPS)[number]['id'];

export const groupOfKey = (classKey: string): GroupId | null => GROUPS.find((g) => g.keys.some((k) => k === classKey))?.id ?? null;

export const AREA_ICON: Record<string, IconName> = {
  documents: 'file',
  photos: 'image',
  videos: 'video',
  audio: 'mic',
  tree: 'tree',
  timelines: 'clock',
  tools: 'grid',
};
