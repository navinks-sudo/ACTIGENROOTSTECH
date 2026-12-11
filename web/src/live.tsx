// Live parts for a canvas board: real fields and buttons placed where the board draws sample ones. The board stays as it is drawn;
// only the field, or the words on a button, is real.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { hasCls, isEl, kids, Node, parseStyle, textOf, Tree, type El, type Patch } from './canvasView.tsx';
import { BRAND_BY_LETTER, BrandMark } from './brandMarks.tsx';
import { Icon } from './Icon.tsx';
import { Link } from './router.tsx';

export interface LiveField {
  value: string;
  set: (v: string) => void;
  type?: 'text' | 'email' | 'password';
  auto?: string;
  /** the cursor starts in this field (the boards draw the first field this way) */
  focus?: boolean;
  /** shown and copied but not typed into (the address of an account that is being joined) */
  readOnly?: boolean;
  /** the words shown under the field when something is wrong */
  error?: string;
  /** a number that goes up each time the field must shake and take the cursor back (a wrong password) */
  shake?: number;
}
export interface LiveAct {
  /** an address inside the app: the thing is a link */
  to?: string;
  onClick?: () => void;
  /** a button that sends the form of this board */
  submit?: boolean;
  disabled?: boolean;
  /** the address shown if the link is opened in a new tab */
  href?: string;
}
export interface Live {
  /** the id of the form the fields and the submit button belong to */
  form?: string;
  /** real fields, by the label the board prints above them */
  fields?: Record<string, LiveField>;
  /** real buttons and links, by the words printed on them */
  act?: Record<string, LiveAct>;
}
/** A page may take over a tag first; `patch` is the full patch, for drawing the children. */
export type Extra = (el: El, path: string, patch: Patch) => ReactNode | undefined;

function LiveInput({ label, f, el, form, patch }: { label: string; f: LiveField; el: El; form?: string; patch: Patch }): ReactNode {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);
  const [shaking, setShaking] = useState(false);
  useEffect(() => {
    if (!f.shake) return;
    setShaking(true);
    input.current?.focus();
    const t = window.setTimeout(() => setShaking(false), 300);
    return () => window.clearTimeout(t);
  }, [f.shake]);
  return (
    <div className={el.a?.class}>
      {(el.c ?? []).map((k, i) => {
        if (!isEl(k)) return typeof k === 'string' ? k : null;
        if (k.t === 'label')
          return (
            <label key={i} htmlFor={id}>
              {label}
            </label>
          );
        if (!hasCls(k, 'inp')) return <Node key={i} el={k} patch={patch} />;
        const icons = kids(k).filter((x) => x.t === 'svg');
        const eye = f.type === 'password' && icons.length > 1 ? icons[icons.length - 1] : undefined;
        const rest = (k.a?.class ?? '').split(/\s+/).filter((c) => c && c !== 'f' && c !== 'err');
        const cls = [...rest, focused ? 'f' : '', f.error ? 'err' : '', shaking ? 'shk' : ''].filter(Boolean).join(' ');
        const lead = icons[0];
        // the board draws an example value in the box; a drawn name, address or row of dots reads as already filled in, so the box stays empty (an email box shows the shape of an address)
        const drawn = textOf(kids(k).find((x) => x.t === 'span' && !hasCls(x, 'sp'))).trim();
        const sample = f.readOnly ? drawn : f.type === 'email' ? 'you@example.com' : '';
        return (
          <div key={i}>
            <div className={cls} style={k.a?.style ? parseStyle(k.a.style) : undefined}>
              {lead && lead !== eye ? <Node el={lead} patch={patch} /> : null}
              <input
                ref={input}
                id={id}
                form={form}
                type={f.type === 'password' && show ? 'text' : (f.type ?? 'text')}
                value={f.value}
                placeholder={sample}
                readOnly={f.readOnly}
                onChange={(e) => f.set(e.target.value)}
                autoComplete={f.auto}
                autoFocus={f.focus}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                aria-invalid={f.error ? true : undefined}
                aria-describedby={f.error ? `${id}-err` : undefined}
              />
              {eye ? (
                <button
                  type="button"
                  className="bare eye"
                  aria-label={show ? 'Hide password' : 'Show password'}
                  onClick={() => setShow((v) => !v)}
                >
                  <Icon name={show ? 'eyeoff' : 'eye'} size={18} className="mut" />
                </button>
              ) : null}
            </div>
            {f.error ? (
              <div id={`${id}-err`} className="hint err" role="alert" style={{ marginTop: 6 }}>
                {f.error}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** A patch that puts the live fields and buttons in place and draws everything else as the board has it. */
export function livePatch(l: Live, extra?: Extra): Patch {
  const patch: Patch = (el, path) => {
    const x = extra?.(el, path, patch);
    if (x !== undefined) return x;
    // the real mark in place of the board's letter in a circle on the social buttons
    const brand = el.t === 'span' && hasCls(el, 'avatar') ? BRAND_BY_LETTER[textOf(el).trim()] : undefined;
    if (brand && /width:\s*24px/.test(el.a?.style ?? '')) return <BrandMark name={brand} />;
    if (el.t === 'div' && hasCls(el, 'fld')) {
      const label = textOf(kids(el).find((k) => k.t === 'label')).trim();
      const f = l.fields?.[label];
      if (f) return <LiveInput label={label} f={f} el={el} form={l.form} patch={patch} />;
    }
    if (el.t === 'a') {
      const a = l.act?.[textOf(el).trim()];
      if (a) {
        const p = { className: el.a?.class, style: parseStyle(el.a?.style ?? '') };
        const inner = <Tree nodes={el.c ?? []} patch={patch} />;
        if (a.to)
          return (
            <Link {...p} to={a.to}>
              {inner}
            </Link>
          );
        if (a.submit)
          return (
            <button type="submit" form={l.form} disabled={a.disabled} {...p}>
              {inner}
            </button>
          );
        return (
          <a
            {...p}
            href={a.href ?? '#'}
            aria-disabled={a.disabled || undefined}
            onClick={(e) => {
              e.preventDefault();
              if (!a.disabled) a.onClick?.();
            }}
          >
            {inner}
          </a>
        );
      }
    }
    return undefined;
  };
  return patch;
}

/** The board's before and after picture: the handle can be dragged or moved with the arrow keys. */
export function Compare({ el, patch, sweep }: { el: El; patch: Patch; sweep?: boolean }): ReactNode {
  const hd = kids(el).find((k) => hasCls(k, 'hd'));
  const start = Number(/left:\s*([\d.]+)%/.exec(hd?.a?.style ?? '')?.[1] ?? 50);
  const [p, setP] = useState(start);
  const box = useRef<HTMLDivElement>(null);
  const user = useRef(false);
  const set = (x: number): void => setP(Math.max(0, Math.min(100, x)));
  const at = (cx: number): void => {
    const r = box.current?.getBoundingClientRect();
    if (r && r.width > 0) set(((cx - r.left) / r.width) * 100);
  };
  useEffect(() => {
    // the handle sweeps once, after 1.4 s, to show that it can be dragged
    if (!sweep || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const io = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
    const timer = window.setTimeout(() => {
      const t0 = performance.now();
      const step = (now: number): void => {
        if (user.current) return;
        const t = Math.min(1, (now - t0) / 1200);
        setP(t < 0.5 ? start - (start - 38) * io(t * 2) : 38 + (start - 38) * io((t - 0.5) * 2));
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, 1400);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [sweep, start]);
  const inner: Patch = (k) => {
    if (k.t === 'div' && /clip-path/.test(k.a?.style ?? '')) {
      return (
        <div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${p}%)` }}>
          <Tree nodes={k.c ?? []} patch={patch} />
        </div>
      );
    }
    if (k.t === 'span' && hasCls(k, 'hd')) return <span className="hd" style={{ left: `${p}%` }} />;
    return undefined;
  };
  const style = parseStyle(el.a?.style ?? '');
  return (
    <div
      ref={box}
      className={el.a?.class}
      style={{ ...style, touchAction: 'pan-y', cursor: 'ew-resize' }}
      role="slider"
      tabIndex={0}
      aria-label="Compare before and after"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p)}
      onPointerDown={(e) => {
        user.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        at(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e.clientX);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          user.current = true;
          set(p + (e.key === 'ArrowLeft' ? -5 : 5));
        }
      }}
    >
      <Tree nodes={el.c ?? []} patch={(k, path) => inner(k, path)} />
    </div>
  );
}
