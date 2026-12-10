import type { PictureKey } from '../roots/pictures.ts';

/** Prepared example material for Time Lens. The family and the pictures are public-domain examples, not anyone's real relatives. */
export const EDWARD: { name: string; born: number; photoYear: number; pic: PictureKey; caption: string } = {
  name: 'Edward',
  born: 1909,
  photoYear: 1946,
  pic: 'edward',
  caption: 'Example photo · Edward, 1946, age 37',
};

export interface Era {
  id: string;
  year: number;
  pic: PictureKey;
  caption: string;
  label: string;
  /** Age of the main person in the photo, for "same age" and the "in their time" text. */
  age: number;
  who: string;
}
export const ERAS: readonly Era[] = [
  { id: 'wedding', year: 1903, pic: 'wedding', caption: 'Wedding portrait, 1903', label: '1903 wedding', age: 25, who: 'James' },
  { id: 'sisters', year: 1926, pic: 'sisters', caption: 'Margaret and Rose, 1926', label: '1926 at home', age: 13, who: 'Margaret' },
  { id: 'home1946', year: 1946, pic: 'home1946', caption: 'At home, 1946', label: '1946 family', age: 37, who: 'Edward' },
];

export interface FaceStop {
  id: string;
  name: string;
  year: number;
  pic: PictureKey;
  /** Where the face is in the picture, in percent, and how far to zoom in. */
  x: number;
  y: number;
  zoom: number;
}
export const FACE_STOPS: readonly FaceStop[] = [
  { id: 'patrick', name: 'Patrick', year: 1880, pic: 'elder', x: 50, y: 22, zoom: 2.3 },
  { id: 'james', name: 'James', year: 1903, pic: 'wedding', x: 22, y: 25, zoom: 2.6 },
  { id: 'edward', name: 'Edward', year: 1946, pic: 'edward', x: 50, y: 22, zoom: 1.9 },
];

export const FEATURES: readonly (readonly [part: string, percent: number, from: string])[] = [
  ['Eyes', 74, 'james'],
  ['Nose', 58, 'patrick'],
  ['Face shape', 66, 'james'],
  ['Ears', 61, 'patrick'],
];

export const lifeStage = (age: number): string =>
  age <= 0 ? 'not born yet' : age < 18 ? 'as a child' : age < 40 ? 'as a young man' : age < 65 ? 'in middle age' : 'as an old man';

export const promptFor = {
  grandpa: (age: number, year: number): string =>
    `Using the photo “At home, 1946” as the only reference, show this same man at age ${age}, in ${year}. Keep his face, bone structure and expression. Natural ageing only. Black-and-white, same lighting. Do not change identity. Label: AI imagined.`,
  me: (age: number): string => `Show this person at age ${age}. Keep their identity; natural ageing; same expression. Label: AI imagined.`,
  era: (year: number, caption: string): string =>
    `Restyle the person in the photo as a photograph from ${year}: hairstyle, clothing and print style taken from the family photo “${caption}”. Keep their face. Black-and-white. Label: AI imagined.`,
  same: (age: number, caption: string): string =>
    `Show the person in the photo at age ${age}, as in “${caption}”, with the same light and pose. Keep their face. Label: AI imagined.`,
};
