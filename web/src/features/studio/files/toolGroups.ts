import type { FileOut } from '../../../../../shared/contract/library.ts';

type Kind = FileOut['kind'];
export interface ToolGroup {
  id: string;
  title: string;
  /** The kinds of file these tools work on. Empty: they work on the whole workspace, not one file. */
  kinds: readonly Kind[];
  nos: readonly number[];
}

/** Every tool in plain groups. Each of the 161 features is in exactly one group (web/test/toolGroups.test.ts checks it). */
export const TOOL_GROUPS: readonly ToolGroup[] = [
  {
    id: 'read',
    title: 'Read the words',
    kinds: ['paper', 'text', 'photo'],
    nos: [3, 37, 38, 39, 40, 41, 42, 48, 49, 50, 52, 53, 54, 55, 56, 57, 58, 59, 68, 69, 138],
  },
  { id: 'clean', title: 'Clean and repair pages', kinds: ['paper', 'photo'], nos: [14, 15, 20, 24, 26, 27, 28, 29, 30, 31, 33, 145, 147] },
  { id: 'photo', title: 'Repair photos', kinds: ['photo'], nos: [16, 17, 32, 34, 35, 36, 51] },
  { id: 'clues', title: 'Clues in photos', kinds: ['photo'], nos: [71, 72, 73, 74, 75, 92, 93, 95, 119, 120, 149] },
  { id: 'faces', title: 'Faces and people', kinds: ['photo'], nos: [77, 91, 98, 131, 132, 136, 140] },
  {
    id: 'make',
    title: 'Make something new from a photo',
    kinds: ['photo'],
    nos: [107, 111, 112, 113, 115, 116, 118, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130],
  },
  {
    id: 'tree',
    title: 'People and family tree',
    kinds: ['paper', 'text', 'photo', 'tape'],
    nos: [70, 76, 78, 79, 80, 81, 82, 83, 85, 87, 88, 89, 90, 99, 100, 103, 104, 105, 109, 114, 135, 137],
  },
  {
    id: 'sound',
    title: 'Recordings',
    kinds: ['tape', 'film'],
    nos: [18, 21, 22, 23, 43, 44, 46, 47, 65, 66, 67, 84, 86, 94, 101, 106, 117, 139, 141, 148],
  },
  { id: 'film', title: 'Films', kinds: ['film'], nos: [19, 25, 45, 60, 61, 62, 63, 64, 102] },
  { id: 'catalogue', title: 'Catalogue', kinds: ['paper', 'text', 'photo', 'tape', 'film'], nos: [159] },
  { id: 'add', title: 'Bring files in', kinds: [], nos: [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] },
  { id: 'find', title: 'Search and browse', kinds: [], nos: [96, 97, 156] },
  { id: 'share', title: 'Share and publish', kinds: [], nos: [108, 110, 133, 134, 142, 143] },
  { id: 'project', title: 'Projects, teams and checking', kinds: [], nos: [144, 146, 151, 152, 153, 154, 155] },
  { id: 'connect', title: 'Connections and safety', kinds: [], nos: [150, 157, 158, 160, 161] },
];
