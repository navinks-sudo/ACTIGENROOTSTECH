import { useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { usePrefersReducedMotion } from '../../motion/preference.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import s from './Tree.module.css';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Cam {
  x: number;
  y: number;
  k: number;
}
/** What the tree screen can ask the canvas to do. */
export interface CanvasApi {
  fit: () => void;
  /** Moves the given point of the drawing to the middle of the window. Smooth unless the person asked for less motion. */
  centre: (x: number, y: number) => void;
  /** Moves only if the point is outside the window or near its edge. */
  reveal: (r: Rect) => void;
  zoom: (factor: number) => void;
}
const MIN = 0.2;
const MAX = 2.5;
const clamp = (k: number): number => Math.min(MAX, Math.max(MIN, k));

/**
 * The drawing area: drag to move, the wheel or two fingers to zoom, buttons for zoom, fit and back to the person in focus, and a small map of
 * the whole tree. `children` gets the part of the drawing that is in sight, so only that part is drawn.
 */
export function Canvas({
  width,
  height,
  fitKey,
  label,
  map,
  focusAt,
  api,
  onKey,
  children,
}: {
  width: number;
  height: number;
  /** The drawing is fitted into the window again whenever this changes (another view, more generations). */
  fitKey: string;
  label: string;
  /** The cards as small rectangles for the map; `focus` marks the person in focus. */
  map: readonly (Rect & { focus: boolean })[];
  /** Where the person in focus is, for "Back to …". */
  focusAt: Rect | null;
  api: Ref<CanvasApi>;
  onKey?: (e: KeyboardEvent<HTMLDivElement>) => void;
  children: (view: Rect) => ReactNode;
}): ReactNode {
  const port = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [cam, setCam] = useState<Cam>({ x: 0, y: 0, k: 1 });
  const [smooth, setSmooth] = useState(false);
  const [dragging, setDragging] = useState(false);
  const camRef = useRef(cam);
  camRef.current = cam;
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const go = useCallback(
    (next: Cam, animate: boolean): void => {
      setSmooth(animate && !reduced);
      setCam(next);
    },
    [reduced],
  );
  const fitTo = useCallback(
    (animate: boolean): void => {
      const { w, h } = sizeRef.current;
      if (!width || !height) return;
      const k = clamp(Math.min((w - 48) / width, (h - 48) / height, 1.1));
      go({ k, x: (w - width * k) / 2, y: (h - height * k) / 2 }, animate);
    },
    [width, height, go],
  );
  const centre = useCallback(
    (x: number, y: number): void => {
      const { w, h } = sizeRef.current;
      const k = Math.max(camRef.current.k, 0.6);
      go({ k, x: w / 2 - x * k, y: h / 2 - y * k }, true);
    },
    [go],
  );
  const zoomAt = useCallback(
    (factor: number, px: number, py: number, animate: boolean): void => {
      const c = camRef.current;
      const k = clamp(c.k * factor);
      go({ k, x: px - ((px - c.x) * k) / c.k, y: py - ((py - c.y) * k) / c.k }, animate);
    },
    [go],
  );
  useImperativeHandle(
    api,
    () => ({
      fit: () => fitTo(true),
      centre,
      reveal: (r) => {
        const c = camRef.current;
        const { w, h } = sizeRef.current;
        const left = r.x * c.k + c.x;
        const top = r.y * c.k + c.y;
        if (left < 40 || top < 40 || left + r.w * c.k > w - 40 || top + r.h * c.k > h - 40) centre(r.x + r.w / 2, r.y + r.h / 2);
      },
      zoom: (f) => zoomAt(f, sizeRef.current.w / 2, sizeRef.current.h / 2, true),
    }),
    [fitTo, centre, zoomAt],
  );

  // The window size, and a first fit once it is known.
  useEffect(() => {
    const el = port.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // The wheel zooms the drawing, not the page (a listener that may cancel the page's own scrolling).
  useEffect(() => {
    const el = port.current;
    if (!el) return;
    const wheel = (e: WheelEvent): void => {
      e.preventDefault();
      const b = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - b.left, e.clientY - b.top, false);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  // Dragging with one pointer moves; two pointers pinch to zoom. A drag that started on a card does not also press it.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; cam: Cam; dist: number; mid: { x: number; y: number } } | null>(null);
  const moved = useRef(false);
  const local = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const b = port.current?.getBoundingClientRect();
    return { x: e.clientX - (b?.left ?? 0), y: e.clientY - (b?.top ?? 0) };
  };
  const begin = (): void => {
    const pts = [...pointers.current.values()];
    const a = pts[0] ?? { x: 0, y: 0 };
    const b = pts[1] ?? a;
    start.current = {
      x: a.x,
      y: a.y,
      cam: camRef.current,
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  };

  const view: Rect = { x: -cam.x / cam.k, y: -cam.y / cam.k, w: size.w / cam.k, h: size.h / cam.k };
  const fromMap = (e: { clientX: number; clientY: number; currentTarget: Element }): void => {
    const b = e.currentTarget.getBoundingClientRect();
    const sx = (e.clientX - b.left) / b.width;
    const sy = (e.clientY - b.top) / b.height;
    const c = camRef.current;
    const { w, h } = sizeRef.current;
    go({ k: c.k, x: w / 2 - sx * Math.max(width, 1) * c.k, y: h / 2 - sy * Math.max(height, 1) * c.k }, false);
  };

  // First arrival, and another view or number of generations: fit it in.
  const fitted = useRef('');
  useEffect(() => {
    if (fitted.current === fitKey || size.w < 10 || !width) return;
    const first = fitted.current === '';
    fitted.current = fitKey;
    fitTo(!first);
  }, [fitKey, size.w, width, fitTo]);

  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const target = e.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) return;
    if (e.key === '+' || e.key === '=') zoomAt(1.25, size.w / 2, size.h / 2, true);
    else if (e.key === '-' || e.key === '_') zoomAt(0.8, size.w / 2, size.h / 2, true);
    else if (e.key === '0') fitTo(true);
    else {
      onKey?.(e);
      return;
    }
    e.preventDefault();
  };

  return (
    <div className={s.stageMain}>
      <div
        ref={port}
        className={s.viewport}
        data-dragging={dragging}
        role="group"
        aria-label={label}
        aria-roledescription="drawing you can move and zoom"
        onKeyDown={key}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          pointers.current.set(e.pointerId, local(e));
          moved.current = false;
          begin();
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId) || !start.current) return;
          pointers.current.set(e.pointerId, local(e));
          const pts = [...pointers.current.values()];
          const st = start.current;
          const a = pts[0] ?? { x: 0, y: 0 };
          if (pts.length >= 2) {
            const b = pts[1] ?? a;
            const k = clamp((st.cam.k * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, st.dist));
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            moved.current = true;
            go({ k, x: mid.x - ((st.mid.x - st.cam.x) * k) / st.cam.k, y: mid.y - ((st.mid.y - st.cam.y) * k) / st.cam.k }, false);
            return;
          }
          if (!moved.current && Math.hypot(a.x - st.x, a.y - st.y) < 5) return;
          if (!moved.current) {
            moved.current = true;
            setDragging(true);
            port.current?.setPointerCapture(e.pointerId);
          }
          go({ k: st.cam.k, x: st.cam.x + a.x - st.x, y: st.cam.y + a.y - st.y }, false);
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          setDragging(false);
          if (pointers.current.size > 0) begin();
          else start.current = null;
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          setDragging(false);
          start.current = null;
        }}
        onClickCapture={(e) => {
          // The click that ends a drag is not a press.
          if (moved.current) {
            e.stopPropagation();
            e.preventDefault();
            moved.current = false;
          }
        }}
      >
        <div
          className={s.content}
          data-smooth={smooth}
          style={cssVars({ '--x': `${cam.x}px`, '--y': `${cam.y}px`, '--k': cam.k, '--w': `${width}px`, '--h': `${height}px` })}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget) setSmooth(false);
          }}
        >
          {children(view)}
        </div>
      </div>
      <div className={s.tools} role="group" aria-label="Zoom">
        <button
          type="button"
          className={s.tool}
          aria-label="Zoom in"
          title="Zoom in (+)"
          onClick={() => zoomAt(1.25, size.w / 2, size.h / 2, true)}
        >
          +
        </button>
        <button
          type="button"
          className={s.tool}
          aria-label="Zoom out"
          title="Zoom out (-)"
          onClick={() => zoomAt(0.8, size.w / 2, size.h / 2, true)}
        >
          −
        </button>
        <button type="button" className={s.tool} aria-label="Fit the whole tree in the window" title="Fit (0)" onClick={() => fitTo(true)}>
          <FitIcon />
        </button>
        <button
          type="button"
          className={s.tool}
          aria-label="Back to the person in focus"
          title="Back to the person in focus"
          disabled={!focusAt}
          onClick={() => focusAt && centre(focusAt.x + focusAt.w / 2, focusAt.y + focusAt.h / 2)}
        >
          <TargetIcon />
        </button>
      </div>
      <span className={s.zoomWord} aria-live="polite">
        {Math.round(cam.k * 100)}%
      </span>
      <svg
        className={s.minimap}
        viewBox={`0 0 ${Math.max(width, 1)} ${Math.max(height, 1)}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Small map of the whole tree. Press or drag on it to move there."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fromMap(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) fromMap(e);
        }}
      >
        {map.map((m, i) => (
          <rect key={i} data-box="" data-focus={m.focus} x={m.x} y={m.y} width={m.w} height={m.h} rx={8} />
        ))}
        <rect data-view="" x={view.x} y={view.y} width={view.w} height={view.h} />
      </svg>
    </div>
  );
}

const FitIcon = (): ReactNode => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);
const TargetIcon = (): ReactNode => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="2" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </svg>
);
