import { useEffect, useState } from 'react';
import { measure, type Measures } from '../../../../shared/audioText.ts';

export interface Sound {
  peaks: number[];
  durationMs: number;
  channels: number;
  rate: number;
  measures: Measures;
}
/**
 * Decodes the recording in this browser (Web Audio): its real shape as 400 slices, its length, and the same measures the server takes from a
 * WAV. A film gives its sound track. null while it works; false when this browser cannot read the file.
 * shortcut: the whole file is decoded at once in memory; a recording of several hours may be slow here. Decode in pieces to change this.
 */
export function useSound(url: string, slices = 400): Sound | null | false {
  const [sound, setSound] = useState<Sound | null | false>(null);
  useEffect(() => {
    let live = true;
    setSound(null);
    const ctx = new AudioContext();
    void fetch(url, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no file'))))
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => {
        const ch = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(ch.length / slices));
        const raw = Array.from({ length: Math.min(slices, ch.length) }, (_x, i) => {
          let m = 0;
          for (let k = i * step; k < Math.min(ch.length, (i + 1) * step); k += 4) m = Math.max(m, Math.abs(ch[k] ?? 0));
          return m;
        });
        const top = Math.max(...raw, 0.0001);
        if (live)
          setSound({
            peaks: raw.map((p) => p / top),
            durationMs: Math.round(buf.duration * 1000),
            channels: buf.numberOfChannels,
            rate: buf.sampleRate,
            measures: measure(ch, buf.sampleRate),
          });
      })
      .catch(() => live && setSound(false))
      .finally(() => void ctx.close());
    return () => {
      live = false;
    };
  }, [url, slices]);
  return sound;
}
