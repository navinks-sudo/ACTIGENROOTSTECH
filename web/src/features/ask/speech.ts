// Reading answers out loud in the most natural voice the browser has. Edge's "Natural"/"Online" voices and Chrome's Google voices are
// neural and sound close to a person; the old built-in desktop voices sound robotic, so they come last. The choice is kept on this device.
import { useEffect, useState } from 'react';

export interface VoiceLike {
  name: string;
  lang: string;
  localService: boolean;
  voiceURI: string;
}
const KEY = 'actigen:ask-voice';

/** Higher is more natural. Same language first, then neural voices, then the browser's own online voices. */
export function rankVoice(v: VoiceLike, lang: string): number {
  const want = lang.toLowerCase();
  const l = v.lang.toLowerCase().replace('_', '-');
  let s = 0;
  if (l === want) s += 40;
  else if (l.split('-')[0] === want.split('-')[0]) s += 30;
  else return 0; // other languages would read English badly
  if (/natural|neural|wavenet|premium|enhanced/i.test(v.name)) s += 50;
  if (/online/i.test(v.name)) s += 20;
  if (/^google/i.test(v.name)) s += 25;
  if (/siri|samantha|daniel|serena|ava/i.test(v.name)) s += 15;
  if (!v.localService) s += 5;
  if (/desktop|espeak|zira|david|hazel|mark/i.test(v.name) && !/natural/i.test(v.name)) s -= 10;
  return s;
}

/** The voices worth offering, best first. */
export const rankedVoices = <V extends VoiceLike>(all: readonly V[], lang: string): V[] =>
  all
    .map((v) => ({ v, s: rankVoice(v, lang) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.v);

/** Cut an answer into sentences: short pieces sound natural, and Chrome cuts off long single utterances after about 15 seconds. */
export function sentences(text: string): string[] {
  const parts = text.match(/[^.!?;:]+[.!?;:]*(\s|$)/g) ?? [text];
  const out: string[] = [];
  for (const p of parts.map((x) => x.trim()).filter(Boolean)) {
    const last = out.at(-1);
    if (last !== undefined && last.length < 40) out[out.length - 1] = `${last} ${p}`;
    else out.push(p);
  }
  return out;
}

const lang = (): string => document.documentElement.lang || navigator.language || 'en-GB';

/** The browser's voices, best first, with the chosen one (kept on this device). */
export function useVoices(): { voices: SpeechSynthesisVoice[]; chosen: string; choose: (uri: string) => void } {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [chosen, setChosen] = useState(() => localStorage.getItem(KEY) ?? '');
  useEffect(() => {
    const s = window.speechSynthesis;
    if (!s) return;
    const load = (): void => setVoices(rankedVoices(s.getVoices(), lang()));
    load();
    s.addEventListener('voiceschanged', load);
    return () => s.removeEventListener('voiceschanged', load);
  }, []);
  const choose = (uri: string): void => {
    localStorage.setItem(KEY, uri);
    setChosen(uri);
  };
  return { voices, chosen: voices.some((v) => v.voiceURI === chosen) ? chosen : (voices[0]?.voiceURI ?? ''), choose };
}

/** Read text out, sentence by sentence, in the chosen voice (or the most natural one). `onEnd` runs once, after the last sentence. */
export function say(text: string, onEnd?: () => void): void {
  const s = window.speechSynthesis;
  if (!s) return onEnd?.();
  s.cancel();
  const best = rankedVoices(s.getVoices(), lang());
  const saved = localStorage.getItem(KEY);
  const voice = best.find((v) => v.voiceURI === saved) ?? best[0];
  const parts = sentences(text);
  if (!parts.length) return onEnd?.();
  parts.forEach((t, i) => {
    const u = new SpeechSynthesisUtterance(t);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.rate = 1;
    u.pitch = 1;
    if (i === parts.length - 1) u.onend = (): void => onEnd?.();
    s.speak(u);
  });
}
