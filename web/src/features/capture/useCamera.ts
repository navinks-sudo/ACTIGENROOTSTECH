import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { mediaSupported, troubleOf, troubleWords } from './media.ts';

/** off: not asked yet. asking: waiting for the person to allow it. live: the picture is showing. unavailable: it cannot be used (the words say why). */
export type CameraState = 'off' | 'asking' | 'live' | 'unavailable';

export interface Camera {
  state: CameraState;
  /** The plain reason when the state is unavailable. */
  why: string;
  video: RefObject<HTMLVideoElement | null>;
  start: () => Promise<void>;
  stop: () => void;
  /** The picture on screen right now, as a JPEG at the camera's own size. */
  grab: () => Promise<Blob>;
}

/** The phone or computer camera through the browser's own camera feature. It is switched off whenever the person leaves the page. */
export function useCamera(): Camera {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const alive = useRef(true);
  const [state, setState] = useState<CameraState>('off');
  const [why, setWhy] = useState('');

  const release = useCallback((): void => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      release();
    };
  }, [release]);

  const start = useCallback(async (): Promise<void> => {
    if (stream.current || !alive.current) return;
    if (!mediaSupported()) {
      setWhy(troubleWords('camera', 'unsupported'));
      setState('unavailable');
      return;
    }
    setState('asking');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      if (!alive.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const v = video.current;
      if (v) {
        v.srcObject = s;
        await v.play().catch(() => undefined);
      }
      setState('live');
    } catch (e) {
      if (!alive.current) return;
      setWhy(troubleWords('camera', troubleOf(e)));
      setState('unavailable');
    }
  }, []);

  const stop = useCallback((): void => {
    release();
    setState((s) => (s === 'unavailable' ? s : 'off'));
  }, [release]);

  const grab = useCallback(async (): Promise<Blob> => {
    const v = video.current;
    if (!v || v.videoWidth === 0 || v.videoHeight === 0) throw new Error('The camera has no picture yet.');
    const cv = document.createElement('canvas');
    cv.width = v.videoWidth;
    cv.height = v.videoHeight;
    const ctx = cv.getContext('2d');
    if (!ctx) throw new Error('This browser cannot keep the picture.');
    ctx.drawImage(v, 0, 0);
    return new Promise<Blob>((ok, no) =>
      cv.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be saved.'))), 'image/jpeg', 0.92),
    );
  }, []);

  return { state, why, video, start, stop, grab };
}
