import type { IconName } from '../../ui/Icon.tsx';
import type { PictureKey } from '../roots/pictures.ts';

export interface FunPhoto {
  id: PictureKey;
  label: string;
  /** More than one person, so "Group comes alive" can use it. */
  group: boolean;
}
export const FUN_PHOTOS: readonly FunPhoto[] = [
  { id: 'edward', label: 'Edward, 1946', group: false },
  { id: 'lady', label: 'Ellen, about 1878', group: false },
  { id: 'elder', label: 'Patrick, about 1880', group: false },
  { id: 'wedding', label: 'James and Nora, 1903', group: true },
  { id: 'sisters', label: 'Margaret and Rose, 1926', group: true },
  { id: 'home1946', label: 'The family, 1946', group: true },
];

export type EffectId = 'live' | 'talk' | 'sing' | 'dance' | 'action' | 'group' | 'card';
export interface Effect {
  id: EffectId;
  name: string;
  icon: IconName;
  about: string;
  /** Tools that turn it on for a role. */
  tools: readonly number[];
}
export const EFFECTS: readonly Effect[] = [
  { id: 'live', name: 'Make it live', icon: 'face', about: 'Blinks, smiles and turns a little.', tools: [121, 122, 123, 124, 125, 126] },
  {
    id: 'talk',
    name: 'Talk',
    icon: 'sound',
    about: 'Speaks a recording you give it, or a narrator script. Never a cloned voice.',
    tools: [121],
  },
  { id: 'sing', name: 'Sing', icon: 'mic', about: 'Sings a public-domain song in a narrator voice.', tools: [122] },
  { id: 'dance', name: 'Dance', icon: 'wave', about: 'Copies the moves of a dance you pick.', tools: [123] },
  { id: 'action', name: 'Any action', icon: 'wand', about: 'Describe it, for example “raise a glass and laugh”.', tools: [124] },
  { id: 'group', name: 'Group comes alive', icon: 'users', about: 'Everyone in a group photo waves together.', tools: [125] },
  {
    id: 'card',
    name: 'Animated greeting card',
    icon: 'mail',
    about: 'Puts a short message on the photo, like a moving card.',
    tools: [126],
  },
];

export const SONGS: readonly string[] = ['Happy Birthday (public domain)', 'The Rose of Tralee (traditional)'];
export const DANCES: readonly string[] = ['Waltz', 'Irish jig', 'Swing'];

/** Words Memory Fun will not make a picture or clip about. A person is told so, plainly. */
export const BLOCKED = /(kiss|naked|nude|sexy|drunk|politic|vote|hate|fight|gun|blood|mock|humiliat|romantic)/i;

export function promptFor(e: EffectId, who: string, extra: { song: string; dance: string; text: string }): string {
  switch (e) {
    case 'live':
      return `Make the person in the photo “${who}” blink, smile and turn their head a little. Keep the face exactly. Label: AI imagined.`;
    case 'talk':
      return `Make the person in the photo “${who}” speak a recording the family provides. Do not clone or invent a voice. Label: AI imagined.`;
    case 'sing':
      return `Make the person in the photo “${who}” sing “${extra.song}” in a narrator voice, not a cloned voice. Label: AI imagined.`;
    case 'dance':
      return `Move the person in the photo “${who}” as in a ${extra.dance.toLowerCase()}. Keep the face exactly. Label: AI imagined.`;
    case 'action':
      return `Show the person in the photo “${who}”: ${extra.text}. Keep the face exactly. Label: AI imagined.`;
    case 'group':
      return `Make everyone in the group photo “${who}” wave together. Keep every face exactly. Label: AI imagined.`;
    case 'card':
      return `Put the message “${extra.text}” on the photo “${who}” as a short animated greeting card. Label: AI imagined.`;
  }
}
