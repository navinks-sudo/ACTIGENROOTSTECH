import { useEffect, useState } from 'react';

export interface Wave {
  peaks: readonly number[];
  seconds: number;
  channels: number;
  rate: number;
}
/** Draws the shape of a recording from the file itself: the browser decodes it and the loudest point of each slice is kept. null while it works, false when this browser cannot read the file. */
export function useWaveform(url: string, slices = 64): Wave | null | false {
  const [wave, setWave] = useState<Wave | null | false>(null);
  useEffect(() => {
    let live = true;
    const ctx = new AudioContext();
    void fetch(url, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no file'))))
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => {
        const ch = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(ch.length / slices));
        const raw = Array.from({ length: slices }, (_x, i) => {
          let m = 0;
          for (let k = i * step; k < Math.min(ch.length, (i + 1) * step); k += 8) m = Math.max(m, Math.abs(ch[k] ?? 0));
          return m;
        });
        const top = Math.max(...raw, 0.0001);
        if (live)
          setWave({
            peaks: raw.map((p) => Math.max(0.04, p / top)),
            seconds: buf.duration,
            channels: buf.numberOfChannels,
            rate: buf.sampleRate,
          });
      })
      .catch(() => live && setWave(false))
      .finally(() => void ctx.close());
    return () => {
      live = false;
    };
  }, [url, slices]);
  return wave;
}
