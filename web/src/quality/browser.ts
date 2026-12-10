// The browser side of the quality check: draw a picture or a camera frame small, measure it, and a basic restore at full size.
// The restore only straightens, crops a plain border and evens the tones. It is not the AI restoring engine.
import { levels, measure, toGray, type Quality } from './quality.ts';

export const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error('This picture could not be opened in the browser.'));
    img.src = src;
  });

function context(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('This browser cannot draw pictures, so nothing can be measured.');
  return g;
}

/** Measures a picture or a video frame, drawn at most `max` pixels on its long side so it is quick. */
export function measureSource(src: CanvasImageSource, w: number, h: number, max = 900): Quality {
  if (!w || !h) throw new Error('The picture has no size yet.');
  const s = Math.min(1, max / Math.max(w, h));
  const [sw, sh] = [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
  const c = document.createElement('canvas');
  [c.width, c.height] = [sw, sh];
  const g = context(c);
  g.drawImage(src, 0, 0, sw, sh);
  return measure(toGray(g.getImageData(0, 0, sw, sh).data, sw, sh));
}
export const measureImage = (img: HTMLImageElement): Quality => measureSource(img, img.naturalWidth, img.naturalHeight);

const toJpeg = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((ok, fail) => c.toBlob((x) => (x ? ok(x) : fail(new Error('The picture could not be saved.'))), 'image/jpeg', 0.92));

/** A full-size still of a video frame as a JPEG. */
export function grabFrame(v: HTMLVideoElement): Promise<Blob> {
  const c = document.createElement('canvas');
  [c.width, c.height] = [v.videoWidth, v.videoHeight];
  context(c).drawImage(v, 0, 0);
  return toJpeg(c);
}

export const STRENGTH = { light: 0.005, normal: 0.01, strong: 0.03 } as const;
export type Strength = keyof typeof STRENGTH;

/** Straighten, crop the plain border and stretch the tones of each colour, at full size. */
export function restore(img: HTMLImageElement, q: Quality, strength: Strength): Promise<Blob> {
  const [W, H] = [img.naturalWidth, img.naturalHeight];
  const b = q.border;
  const crop = {
    x: Math.round(b.left * W),
    y: Math.round(b.top * H),
    w: Math.max(1, Math.round(W * (1 - b.left - b.right))),
    h: Math.max(1, Math.round(H * (1 - b.top - b.bottom))),
  };
  const c = document.createElement('canvas');
  [c.width, c.height] = [crop.w, crop.h];
  const g = context(c);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, crop.w, crop.h);
  g.translate(crop.w / 2, crop.h / 2);
  g.rotate((-q.tilt * Math.PI) / 180);
  g.drawImage(img, -crop.x - crop.w / 2, -crop.y - crop.h / 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, crop.w, crop.h);
  for (let ch = 0; ch < 3; ch++) {
    const [lo, hi] = levels(d.data, ch, STRENGTH[strength]);
    for (let i = ch; i < d.data.length; i += 4) d.data[i] = (((d.data[i] ?? 0) - lo) * 255) / (hi - lo);
  }
  g.putImageData(d, 0, 0);
  return toJpeg(c);
}
