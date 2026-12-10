// What the browser can do with a camera, a microphone and the person's place, and what to say when it cannot. Plain functions, so they can be tested without a device.

export type DeviceKind = 'camera' | 'microphone';

/** True where the browser has the feature at all. Browsers only offer a camera or microphone on a secure page (https or this computer). */
export function mediaSupported(): boolean {
  return (
    typeof navigator !== 'undefined' && typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia
  );
}
export const recorderSupported = (): boolean => mediaSupported() && typeof MediaRecorder !== 'undefined';

export type DeviceTrouble = 'blocked' | 'missing' | 'busy' | 'failed';
/** Which kind of trouble a failed request for a device was. The browser reports it as a DOMException name. */
export function troubleOf(e: unknown): DeviceTrouble {
  const name = e instanceof Error ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'blocked';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'missing';
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy';
  return 'failed';
}

/** The sentence for a person: what happened, and the way on that always works. */
export function troubleWords(kind: DeviceKind, t: DeviceTrouble | 'unsupported'): string {
  const way =
    kind === 'camera'
      ? 'You can still take a photo with your camera app or choose one.'
      : 'You can still choose a recording you already have, from Add anything.';
  switch (t) {
    case 'unsupported':
      return `This browser does not give pages a ${kind} here (it needs a secure page and a browser that has one). ${way}`;
    case 'blocked':
      return `The ${kind} is blocked for this page. Allow it in the address bar or the browser settings, then try again. ${way}`;
    case 'missing':
      return `No ${kind} was found on this device. ${way}`;
    case 'busy':
      return `The ${kind} could not be started. Another app may be using it. Close that app and try again. ${way}`;
    default:
      return `The ${kind} could not be started. Try again. ${way}`;
  }
}

/** How loud a stretch of sound is, 0 to 1, from the browser's analyser bytes (128 is silence). */
export function levelOf(bytes: ArrayLike<number>): number {
  if (bytes.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    const v = ((bytes[i] ?? 128) - 128) / 128;
    sum += v * v;
  }
  // The square root of the average square, lifted a little so speech at a normal distance fills the bars.
  return Math.min(1, Math.sqrt(sum / bytes.length) * 3);
}

/** The recording types to ask the browser for, best first. The first one it knows is used; if none, the browser picks. */
export const RECORDING_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'] as const;
export function pickRecordingType(known: (t: string) => boolean): string | undefined {
  return RECORDING_TYPES.find((t) => known(t));
}

/** 0:07, 12:03, 1:02:09. */
export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A name for something made now, from the device's own clock: "Scan 10 Dec 2026 14.32". Colons are not allowed in file names. */
export function stamped(prefix: string, at: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${prefix} ${at.getDate()} ${MONTHS[at.getMonth()] ?? ''} ${at.getFullYear()} ${p(at.getHours())}.${p(at.getMinutes())}`;
}

/** What to write in a file's note for a place the phone gave. Seven decimals is about a centimetre, far more than a phone knows. */
export function placeNote(lat: number, lon: number, accuracyM: number | null): string {
  const acc = accuracyM !== null && Number.isFinite(accuracyM) ? `, to within about ${Math.max(1, Math.round(accuracyM))} metres` : '';
  return `Place saved from the phone: ${lat.toFixed(5)}, ${lon.toFixed(5)}${acc}.`;
}
