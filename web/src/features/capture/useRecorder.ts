import { useCallback, useEffect, useRef, useState } from 'react';
import { levelOf, mediaSupported, pickRecordingType, recorderSupported, troubleOf, troubleWords } from './media.ts';

export const BARS = 40;
/** A story longer than this is stopped by the page; at the voice quality used here that is still a small file. */
export const MAX_SECONDS = 90 * 60;
/** off: ready. asking: waiting for the person to allow the microphone. recording: listening. paused: on hold, the clock waits. stopped: a take is ready to hear. unavailable: cannot be used. */
export type RecorderState = 'off' | 'asking' | 'recording' | 'paused' | 'stopped' | 'unavailable';

export interface Take {
  blob: Blob;
  url: string;
  seconds: number;
}
export interface Recorder {
  state: RecorderState;
  why: string;
  seconds: number;
  /** The last moments of loudness, oldest first, each 0 to 1. */
  levels: readonly number[];
  take: Take | null;
  start: () => Promise<void>;
  stop: () => void;
  /** Holds the recording and the clock; resume carries on in the same take. Does nothing where the browser cannot pause. */
  pause: () => void;
  resume: () => void;
  /** Throws the take away so another can be made. */
  discard: () => void;
}

/** The microphone through the browser's own recorder (MediaRecorder). Everything stays in the browser until the person saves it. */
export function useRecorder(): Recorder {
  const [state, setState] = useState<RecorderState>('off');
  const [why, setWhy] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<readonly number[]>(() => Array<number>(BARS).fill(0));
  const [take, setTake] = useState<Take | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timers = useRef<number[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const url = useRef<string | null>(null);
  const alive = useRef(true);
  // Seconds kept from the parts before a pause, and when the part being recorded now began (null while paused).
  const kept = useRef(0);
  const since = useRef<number | null>(null);
  const elapsed = (): number => kept.current + (since.current === null ? 0 : (performance.now() - since.current) / 1000);

  const release = useCallback((): void => {
    timers.current.forEach((t) => window.clearInterval(t));
    timers.current = [];
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    void audio.current?.close().catch(() => undefined);
    audio.current = null;
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (rec.current && rec.current.state !== 'inactive') {
        rec.current.onstop = null;
        rec.current.stop();
      }
      release();
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, [release]);

  const start = useCallback(async (): Promise<void> => {
    if (state === 'asking' || state === 'recording' || state === 'paused') return;
    if (!recorderSupported()) {
      setWhy(troubleWords('microphone', 'unsupported'));
      setState('unavailable');
      return;
    }
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    setTake(null);
    setState('asking');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      if (!alive.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const type = pickRecordingType((t) => MediaRecorder.isTypeSupported(t));
      // 32 kbit/s is plenty for a voice and keeps an hour under 15 MB.
      const r = new MediaRecorder(s, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
      const chunks: Blob[] = [];
      kept.current = 0;
      since.current = performance.now();
      r.ondataavailable = (ev): void => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      r.onstop = (): void => {
        const took = elapsed();
        since.current = null;
        release();
        if (!alive.current) return;
        const blob = new Blob(chunks, { type: r.mimeType || type || 'audio/webm' });
        if (blob.size === 0) {
          setWhy('Nothing was recorded. Try again.');
          setState('unavailable');
          return;
        }
        url.current = URL.createObjectURL(blob);
        setTake({ blob, url: url.current, seconds: took });
        setState('stopped');
      };
      r.start(1000);
      rec.current = r;
      setSeconds(0);
      setLevels(Array<number>(BARS).fill(0));
      setState('recording');
      timers.current.push(
        window.setInterval(() => {
          const sec = elapsed();
          setSeconds(sec);
          if (sec >= MAX_SECONDS && r.state !== 'inactive') r.stop();
        }, 250),
      );
      try {
        const ctx = new AudioContext();
        audio.current = ctx;
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(an);
        const buf = new Uint8Array(an.fftSize);
        timers.current.push(
          window.setInterval(() => {
            an.getByteTimeDomainData(buf);
            const v = levelOf(buf);
            setLevels((old) => [...old.slice(1), v]);
          }, 90),
        );
      } catch {
        // No level bars where the browser has no audio analysis; the recording itself is not affected.
      }
    } catch (e) {
      if (!alive.current) return;
      release();
      setWhy(troubleWords('microphone', mediaSupported() ? troubleOf(e) : 'unsupported'));
      setState('unavailable');
    }
  }, [state, release]);

  const stop = useCallback((): void => {
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
  }, []);
  const pause = useCallback((): void => {
    const r = rec.current;
    if (!r || r.state !== 'recording' || typeof r.pause !== 'function') return;
    r.pause();
    kept.current = elapsed();
    since.current = null;
    setState('paused');
  }, []);
  const resume = useCallback((): void => {
    const r = rec.current;
    if (!r || r.state !== 'paused') return;
    r.resume();
    since.current = performance.now();
    setState('recording');
  }, []);
  const discard = useCallback((): void => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    setTake(null);
    setSeconds(0);
    setState('off');
  }, []);

  return { state, why, seconds, levels, take, start, stop, pause, resume, discard };
}
