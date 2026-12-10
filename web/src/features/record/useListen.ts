import { useCallback, useEffect, useRef, useState } from 'react';
import { wordEnd } from './leftovers.ts';

/** The word being spoken: which line, and from which character to which, counted in the text that was spoken. */
export interface Spoken {
  line: number;
  start: number;
  end: number;
}

/** Reads lines aloud with the browser's own speech feature (no outside service). `speaking` is the place of the line being read; `word` is the word being said, for a voice that reports words (others give the line only). Not offered where the browser has no speech. */
export function useListen(lines: readonly string[]): {
  available: boolean;
  speaking: number | null;
  word: Spoken | null;
  toggle: () => void;
} {
  const available = typeof window !== 'undefined' && 'speechSynthesis' in window && lines.length > 0;
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [word, setWord] = useState<Spoken | null>(null);
  // Each reading takes a number; events from an older reading (the browser reports a cancelled one a moment late) are ignored.
  const run = useRef(0);
  const stop = useCallback((): void => {
    run.current++;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(null);
    setWord(null);
  }, []);
  // A different page or file is a different text: stop reading the old one.
  const key = lines.join('\n');
  useEffect(() => stop, [key, stop]);
  const toggle = useCallback((): void => {
    if (speaking !== null) return stop();
    const synth = window.speechSynthesis;
    const mine = ++run.current;
    synth.cancel();
    lines.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en';
      u.onstart = () => {
        if (run.current === mine) {
          setSpeaking(i);
          setWord(null);
        }
      };
      u.onboundary = (e) => {
        if (run.current === mine && e.name === 'word')
          setWord({ line: i, start: e.charIndex, end: wordEnd(text, e.charIndex, e.charLength) });
      };
      u.onend = () => {
        if (run.current === mine && i === lines.length - 1) {
          setSpeaking(null);
          setWord(null);
        }
      };
      u.onerror = () => {
        if (run.current === mine) {
          setSpeaking(null);
          setWord(null);
        }
      };
      synth.speak(u);
    });
    setSpeaking(0);
  }, [lines, speaking, stop]);
  return { available, speaking, word, toggle };
}
