import { useEffect, useRef, type RefObject } from 'react';
import { usePrefersReducedMotion } from '../../motion/preference.tsx';

interface Speck {
  x: number;
  y: number;
  life: number;
  size: number;
  speed: number;
}
const MAX = 46;
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/** Dust drawn in towards the upload icon while a person hovers the card or drags a file over it. Pure decoration: it runs only while `hot`, stops by itself when the last speck has landed, and never runs with reduced motion. */
export function useSpecks(canvas: RefObject<HTMLCanvasElement | null>, hot: boolean): void {
  const reduced = usePrefersReducedMotion();
  const specks = useRef<Speck[]>([]);
  const raf = useRef(0);
  const live = useRef(hot);
  useEffect(() => {
    live.current = hot;
    const cv = canvas.current;
    if (reduced || !cv || !hot || raf.current) return;
    const ctx = cv.getContext('2d');
    const host = cv.parentElement;
    if (!ctx || !host) return;
    const box = host.getBoundingClientRect();
    cv.width = box.width;
    cv.height = box.height;
    const tx = 60;
    const ty = box.height / 2;
    const newSpeck = (): Speck => {
      const a = rand(0, Math.PI * 2);
      const d = rand(160, 380);
      return {
        x: box.width * 0.12 + Math.cos(a) * d * 1.6,
        y: ty + Math.sin(a) * d * 0.5,
        life: 0,
        size: rand(1, 2.6),
        speed: rand(0.6, 1.7),
      };
    };
    const frame = (): void => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (live.current && specks.current.length < MAX) specks.current.push(newSpeck());
      specks.current = specks.current.filter((p) => {
        p.life += 0.012 * p.speed;
        p.x += (tx - p.x) * 0.035 * p.speed;
        p.y += (ty - p.y) * 0.035 * p.speed;
        const near = Math.hypot(tx - p.x, ty - p.y) <= 14;
        const e = Math.min(p.life * p.life, 1);
        ctx.beginPath();
        ctx.fillStyle = `rgba(${Math.round(190 - 170 * e)},${Math.round(150 + 80 * e)},${Math.round(90 + 150 * e)},${near ? 0 : Math.min(1, p.life * 3) * 0.85})`;
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        return !near && p.life < 2;
      });
      raf.current = specks.current.length || live.current ? requestAnimationFrame(frame) : 0;
      if (!raf.current) ctx.clearRect(0, 0, cv.width, cv.height);
    };
    raf.current = requestAnimationFrame(frame);
  }, [canvas, hot, reduced]);
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    },
    [],
  );
}
