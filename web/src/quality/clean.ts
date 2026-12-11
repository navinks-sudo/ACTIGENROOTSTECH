// The browser side of Module 3's code steps: draw a working copy, run the loop (restore.ts), make the kept copy at full size, and keep it on
// the server beside the original. Nothing here is an AI engine; anything that needs one says Not connected in the report.
import {
  restoration,
  type CopyHeader,
  type Profile,
  type RestoreOptions,
  type StudioResult,
} from '../../../shared/contract/restoration.ts';
import { Refusal } from '../../../shared/schema.ts';
import { ApiError, csrfHeaders } from '../api.ts';
import { loadImage } from './browser.ts';
import { applyPlan, restorePage, type Outcome, type Rgba } from './restore.ts';

/** The loop measures a copy this size; the kept copy is made at full size, up to FULL. */
const WORK = 1000;
// shortcut: a scan over 4,000 px on its long side is kept at 4,000 px (memory in the browser); a server engine would keep full size
const FULL = 4000;

function pixels(img: HTMLImageElement, max: number): Rgba {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const [w, h] = [Math.max(1, Math.round(img.naturalWidth * s)), Math.max(1, Math.round(img.naturalHeight * s))];
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('This browser cannot draw pictures, so nothing can be cleaned.');
  g.drawImage(img, 0, 0, w, h);
  return { data: g.getImageData(0, 0, w, h).data, width: w, height: h };
}
function toPng(p: Rgba): Promise<Blob> {
  const c = document.createElement('canvas');
  [c.width, c.height] = [p.width, p.height];
  const g = c.getContext('2d');
  if (!g) return Promise.reject(new Error('This browser cannot draw pictures.'));
  g.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('The cleaned copy could not be made.'))), 'image/png'));
}

/** Runs the whole loop on a picture. The copy (a PNG) is made only when the decision is "enhanced". */
export async function cleanPicture(
  src: string,
  profile: Profile,
  options: RestoreOptions,
): Promise<{ outcome: Outcome; blob: Blob | null }> {
  const img = await loadImage(src);
  // let the "working" state paint before the sums start
  await new Promise<void>((r) => setTimeout(r, 30));
  const outcome = restorePage(pixels(img, WORK), profile, options, Math.max(img.naturalWidth, img.naturalHeight));
  const blob = outcome.decision === 'enhanced' ? await toPng(applyPlan(pixels(img, FULL), outcome.plan, profile)) : null;
  return { outcome, blob };
}

/** Keeps the result on the server, beside the original (which is never changed). */
export async function keepCopy(
  fileId: string,
  page: number,
  o: { outcome: Outcome; blob: Blob | null; profile: Profile; options: RestoreOptions },
): Promise<StudioResult> {
  const head: CopyHeader = {
    profile: o.profile,
    decision: o.outcome.decision,
    label: o.outcome.label,
    report: o.outcome.report,
    options: o.options,
  };
  const res = await fetch(`/api/restoration/files/${encodeURIComponent(fileId)}/pages/${page}/copies`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { ...csrfHeaders(), 'content-type': 'application/octet-stream', 'x-report': encodeURIComponent(JSON.stringify(head)) },
    body: o.blob ?? undefined,
  }).catch(() => {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.', 'offline', null);
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const r = Refusal.safeParse(body);
    throw new ApiError(
      res.status,
      r.success ? r.data.error : 'The copy could not be kept.',
      r.success ? r.data.code : 'unknown',
      r.success ? r.data : null,
    );
  }
  const ok = restoration.saveCopy.out.safeParse(body);
  if (!ok.success) throw new ApiError(500, 'The server sent something this page cannot read.', 'bad_reply', null);
  return ok.data.result;
}

/** Plain words for what happened, for the simple view: no scores, steps or model names. */
export function plainOutcome(o: Outcome): string {
  if (o.decision === 'enhanced') return 'Cleaned: straightened and evened out. Your original is kept as it was.';
  if (o.decision === 'skipped') return 'This picture is already clear, so nothing was changed.';
  return 'We tried, but the cleaned copy was not better, so your original is kept.';
}
