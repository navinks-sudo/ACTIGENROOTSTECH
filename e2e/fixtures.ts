// Small files for the browser runs to add, made on the spot so nothing is stored in the repository.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encode } from './png.ts';

/** A real picture, 160 by 120 pixels, a soft gradient. Returns its path. */
export function picture(dir: string, name = 'home-test-picture.png'): string {
  const w = 160;
  const h = 120;
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([40 + x, 90 + y, 150 - (x >> 1), 255], (y * w + x) * 4);
  const file = join(dir, name);
  writeFileSync(file, encode({ w, h, px }));
  return file;
}

/** A file the app must refuse (it says it is a program). Returns its path. */
export function refused(dir: string, name = 'not-allowed.exe'): string {
  const file = join(dir, name);
  writeFileSync(file, 'MZ not a real program');
  return file;
}
