// The logo film: plays once, muted, inline, and stays on its last frame. Under "reduce motion", and before it loads, the poster (the last frame) shows.
import { useEffect, useRef, type ReactNode } from 'react';

export function LogoFilm(): ReactNode {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (!v || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    v.muted = true;
    void v.play().catch(() => undefined);
  }, []);
  return (
    <div className="as-stage" aria-hidden="true">
      <video ref={video} muted playsInline preload="none" poster="/landing/hero-poster.jpg">
        <source src="/landing/ACTIGEN_logo_animation.mp4" type="video/mp4" />
      </video>
    </div>
  );
}

/** The panel on the left of every sign-in screen: the film, and three short lines of trust. */
export function FilmPanel(): ReactNode {
  return (
    <aside className="as-art">
      <LogoFilm />
      <ul className="as-trust">
        <li>Your originals are never changed</li>
        <li>AI work is always labelled</li>
        <li>Living people are private by default</li>
      </ul>
    </aside>
  );
}
