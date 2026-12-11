// Hands-free archive mode (11): the spoken commands, and the browser's own speech recognition where it has one. No outside service is used.
import { useCallback, useEffect, useRef, useState } from 'react';

export const COMMANDS = ['next', 'previous', 'save', 'check', 'newfile'] as const;
export type Command = (typeof COMMANDS)[number];
/** What to say, and the key that does the same. */
export const SAY: Readonly<Record<Command, { words: string; key: string }>> = {
  next: { words: 'next', key: 'Alt + →' },
  previous: { words: 'previous', key: 'Alt + ←' },
  save: { words: 'save', key: 'Alt + S' },
  check: { words: 'mark checked', key: 'Alt + C' },
  newfile: { words: 'new file', key: 'Alt + N' },
};

/** The command in what was heard, or null. The last command named wins, so "no, previous" is previous. */
export function commandOf(heard: string): Command | null {
  const t = heard.toLowerCase().replace(/[^a-z ]/g, ' ');
  const hits: [number, Command][] = [
    [t.lastIndexOf('next'), 'next'],
    [Math.max(t.lastIndexOf('previous'), t.lastIndexOf('back')), 'previous'],
    [t.lastIndexOf('save'), 'save'],
    [Math.max(t.lastIndexOf('mark checked'), t.lastIndexOf('mark as checked'), t.lastIndexOf('checked')), 'check'],
    [t.lastIndexOf('new file'), 'newfile'],
  ];
  const best = hits.filter(([i]) => i >= 0).sort((a, b) => b[0] - a[0])[0];
  return best ? best[1] : null;
}

/** The key that does a command: Alt with an arrow or a letter, so typing in the text box is never taken. */
export function commandOfKey(e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; key: string }): Command | null {
  if (!e.altKey || e.ctrlKey || e.metaKey) return null;
  const k = e.key.toLowerCase();
  if (k === 'arrowright') return 'next';
  if (k === 'arrowleft') return 'previous';
  if (k === 's') return 'save';
  if (k === 'c') return 'check';
  if (k === 'n') return 'newfile';
  return null;
}

export interface Heard {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
export interface Recognizer {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: Heard) => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}
const isMaker = (v: unknown): v is new () => Recognizer => typeof v === 'function';
/** The browser's own speech recognition, or null where it has none. */
export const maker = (): (new () => Recognizer) | null => {
  if (typeof window === 'undefined') return null;
  const v: unknown = Reflect.get(window, 'SpeechRecognition') ?? Reflect.get(window, 'webkitSpeechRecognition');
  return isMaker(v) ? v : null;
};

export type VoiceState = 'off' | 'listening' | 'blocked' | 'none';
/** Listens for commands while switched on. `available` is false where the browser has no speech recognition. */
export function useVoice(onCommand: (c: Command, heard: string) => void): {
  available: boolean;
  state: VoiceState;
  heard: string;
  toggle: () => void;
} {
  const Make = maker();
  const [state, setState] = useState<VoiceState>(Make ? 'off' : 'none');
  const [heard, setHeard] = useState('');
  const rec = useRef<Recognizer | null>(null);
  const wanted = useRef(false);
  const cb = useRef(onCommand);
  useEffect(() => {
    cb.current = onCommand;
  }, [onCommand]);
  const stop = useCallback((): void => {
    wanted.current = false;
    rec.current?.stop();
    rec.current = null;
  }, []);
  useEffect(() => stop, [stop]);
  const toggle = useCallback((): void => {
    if (wanted.current) {
      stop();
      setState('off');
      return;
    }
    const M = maker();
    if (!M) return setState('none');
    const r = new M();
    r.continuous = true;
    r.interimResults = false;
    r.lang = document.documentElement.lang || 'en-GB';
    r.onresult = (ev): void => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const text = res?.[0]?.transcript ?? '';
        if (!res?.isFinal || !text) continue;
        setHeard(text.trim());
        const c = commandOf(text);
        if (c) cb.current(c, text);
      }
    };
    r.onerror = (ev): void => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        wanted.current = false;
        setState('blocked');
      }
    };
    // The browser stops listening after a silence; start again while the person still wants it.
    r.onend = (): void => {
      if (wanted.current) r.start();
    };
    wanted.current = true;
    rec.current = r;
    r.start();
    setState('listening');
  }, [stop]);
  return { available: Make !== null, state, heard, toggle };
}
