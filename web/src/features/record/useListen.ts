import { useCallback, useEffect, useState } from 'react';

/** Reads lines aloud with the browser's own speech feature (no outside service). `speaking` is the place of the line being read. Not offered where the browser has no speech. */
export function useListen(lines: readonly string[]): { available: boolean; speaking: number | null; toggle: () => void } {
  const available = typeof window !== 'undefined' && 'speechSynthesis' in window && lines.length > 0;
  const [speaking, setSpeaking] = useState<number | null>(null);
  const stop = useCallback((): void => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(null);
  }, []);
  // A different page or file is a different text: stop reading the old one.
  const key = lines.join('\n');
  useEffect(() => stop, [key, stop]);
  const toggle = useCallback((): void => {
    if (speaking !== null) return stop();
    const synth = window.speechSynthesis;
    synth.cancel();
    lines.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en';
      u.onstart = () => setSpeaking(i);
      u.onend = () => {
        if (i === lines.length - 1) setSpeaking(null);
      };
      u.onerror = () => setSpeaking(null);
      synth.speak(u);
    });
    setSpeaking(0);
  }, [lines, speaking, stop]);
  return { available, speaking, toggle };
}
