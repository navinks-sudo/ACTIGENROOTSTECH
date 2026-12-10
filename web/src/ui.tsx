import { AlertTriangle, CheckCircle2, Clock, EyeOff, Info, Loader2, Lock, SlidersHorizontal, Eye, X, type LucideIcon } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import type { Level } from '../../shared/schema.ts';
import { ApiError } from './api.ts';
import { t } from './messages.ts';

// ---------- data loading ----------
export interface Data<T> {
  status: 'loading' | 'ready' | 'error';
  data: T | null;
  error: ApiError | null;
  reload: () => void;
  set: (d: T) => void;
}
/** Loads on mount and whenever `key` changes. `load` may change every render; only `key` decides when to load again. */
export function useData<T>(load: () => Promise<T>, key: string | number = ''): Data<T> {
  const [s, setS] = useState<{ status: Data<T>['status']; data: T | null; error: ApiError | null }>({
    status: 'loading',
    data: null,
    error: null,
  });
  const [tick, setTick] = useState(0);
  const ref = useRef(load);
  useEffect(() => {
    ref.current = load;
  });
  useEffect(() => {
    let live = true;
    setS((p) => ({ ...p, status: p.data ? 'ready' : 'loading', error: null }));
    ref.current().then(
      (data) => live && setS({ status: 'ready', data, error: null }),
      (e: unknown) =>
        live &&
        setS({ status: 'error', data: null, error: e instanceof ApiError ? e : new ApiError(0, t('err.generic'), 'unknown', null) }),
    );
    return () => {
      live = false;
    };
  }, [key, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  const set = useCallback((d: T) => setS({ status: 'ready', data: d, error: null }), []);
  return { ...s, reload, set };
}

// ---------- small pieces ----------
export function Button({
  kind = 'secondary',
  size,
  icon: Icon,
  loading,
  children,
  ...rest
}: {
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger';
  size?: 'sm';
  icon?: LucideIcon;
  loading?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>): ReactNode {
  const cls = ['btn', kind === 'primary' && 'p', kind === 'quiet' && 'g', kind === 'danger' && 'dng', size].filter(Boolean).join(' ');
  return (
    <button type="button" {...rest} className={cls} disabled={rest.disabled || loading} aria-busy={loading || undefined}>
      {loading ? (
        <Loader2 size={size ? 15 : 16} strokeWidth={1.75} aria-hidden className="spin" />
      ) : Icon ? (
        <Icon size={size ? 15 : 16} strokeWidth={1.75} aria-hidden />
      ) : null}
      {children}
    </button>
  );
}
export const Card = ({ children, flat, className = '' }: { children: ReactNode; flat?: boolean; className?: string }): ReactNode => (
  <section className={`card${flat ? ' flat' : ''} ${className}`.trim()}>{children}</section>
);

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: (p: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode;
}): ReactNode {
  const id = useId();
  const d = error || hint ? `${id}-d` : undefined;
  return (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      {children({ id, ...(error ? { 'aria-invalid': true as const } : {}), 'aria-describedby': d })}
      {error ? (
        <p id={d} className="err" role="alert">
          <AlertTriangle size={14} aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={d} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
export const TextInput = ({
  label,
  value,
  onChange,
  hint,
  error,
  type = 'text',
  autoComplete,
  maxLength,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  error?: string | null;
  type?: string;
  autoComplete?: string;
  maxLength?: number;
  required?: boolean;
}): ReactNode => (
  <Field label={label} hint={hint} error={error}>
    {(p) => (
      <input
        {...p}
        className="inp"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        maxLength={maxLength}
        required={required}
      />
    )}
  </Field>
);

export function Switch({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}): ReactNode {
  return (
    <label className="sw">
      <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} role="switch" />
      <span className={`tg${on ? ' on' : ''}`} aria-hidden />
      <span>{label}</span>
    </label>
  );
}
export function Segmented({
  options,
  value,
  onChange,
  label,
  disabled,
}: {
  options: string[];
  value: number;
  onChange: (i: number) => void;
  label: string;
  disabled?: boolean;
}): ReactNode {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o, i) => (
        <button key={o} type="button" aria-pressed={i === value} disabled={disabled} onClick={() => onChange(i)}>
          {o}
        </button>
      ))}
    </div>
  );
}
export function Chips({
  options,
  on,
  onChange,
  label,
  disabled,
}: {
  options: string[];
  on: number[];
  onChange: (v: number[]) => void;
  label: string;
  disabled?: boolean;
}): ReactNode {
  return (
    <div className="row" role="group" aria-label={label}>
      {options.map((o, i) => (
        <button
          key={o}
          type="button"
          className="chipf"
          aria-pressed={on.includes(i)}
          disabled={disabled}
          onClick={() => onChange(on.includes(i) ? on.filter((x) => x !== i) : [...on, i])}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

const LEVEL: Record<Level, { cls: string; icon: LucideIcon; text: () => string }> = {
  Full: { cls: 'Full', icon: CheckCircle2, text: () => t('level.full') },
  Limited: { cls: 'Limited', icon: SlidersHorizontal, text: () => t('level.limited') },
  'View only': { cls: 'View', icon: Eye, text: () => t('level.view') },
  'Request approval': { cls: 'Request', icon: Clock, text: () => t('level.request') },
  Hidden: { cls: 'Hidden', icon: EyeOff, text: () => t('level.hidden') },
};
/** Icon, word and colour together: colour is never the only signal. */
export function LevelPill({ level, locked }: { level: Level; locked?: boolean }): ReactNode {
  const l = LEVEL[level];
  return (
    <span className={`pc ${l.cls}${locked ? ' lock' : ''}`}>
      <l.icon size={13} strokeWidth={1.75} aria-hidden />
      {l.text()}
      {locked ? <Lock size={11} aria-label={t('level.locked')} /> : null}
    </span>
  );
}
export const RoleChip = ({ label, on }: { label: string; on?: boolean }): ReactNode => (
  <span className={`rl${on ? ' on' : ''}`}>
    <i aria-hidden>{label.slice(0, 1).toUpperCase()}</i>
    {label}
  </span>
);
const PILL: Record<string, string> = { ok: 'ok', warn: 'warn', bad: 'err', info: 'info', teal: 'ai', mut: '' };
export const Pill = ({
  tone = 'mut',
  children,
}: {
  tone?: 'ok' | 'warn' | 'bad' | 'info' | 'teal' | 'mut';
  children: ReactNode;
}): ReactNode => <span className={`badge ${PILL[tone] ?? ''}`.trim()}>{children}</span>;

const BANNER_ICON = { warn: AlertTriangle, info: Info, bad: AlertTriangle, ok: CheckCircle2, teal: Info };
const BANNER_CLS = { warn: 'warn', info: 'info', bad: 'err', ok: 'ok', teal: 'rq' };
export function Banner({
  tone = 'info',
  children,
  live,
}: {
  tone?: keyof typeof BANNER_ICON;
  children: ReactNode;
  live?: 'polite' | 'assertive';
}): ReactNode {
  const I = BANNER_ICON[tone];
  return (
    <div className={`ban ${BANNER_CLS[tone]}`} role={live === 'assertive' ? 'alert' : live ? 'status' : undefined}>
      <I size={17} strokeWidth={1.75} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

// ---------- page frame ----------
export function PageHead({
  title,
  sub,
  crumbs,
  actions,
}: {
  title: string;
  sub?: string;
  crumbs?: ReactNode;
  actions?: ReactNode;
}): ReactNode {
  return (
    <header className="pagehead">
      <div className="col" style={{ gap: 3 }}>
        {crumbs ? <div className="crumbs">{crumbs}</div> : null}
        <h1 className="d3" tabIndex={-1} id="page-title">
          {title}
        </h1>
        {sub ? <span className="sub">{sub}</span> : null}
      </div>
      <span className="sp" />
      {actions ? <div className="row rs-actions">{actions}</div> : null}
    </header>
  );
}

// ---------- the five states ----------
export function Skeleton({ rows = 4 }: { rows?: number }): ReactNode {
  return (
    <div className="stack" role="status" aria-label={t('state.loading')}>
      {Array.from({ length: rows }, (_v, i) => (
        <div key={i} className="skeleton" style={{ width: `${92 - ((i * 13) % 40)}%` }} />
      ))}
    </div>
  );
}
export function Empty({ icon: Icon = Info, text, action }: { icon?: LucideIcon; text: string; action?: ReactNode }): ReactNode {
  return (
    <div className="state">
      <Icon size={22} aria-hidden />
      <p>{text}</p>
      {action}
    </div>
  );
}
export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }): ReactNode {
  return (
    <div className="state" role="alert">
      <AlertTriangle size={22} aria-hidden />
      <p>{error.message}</p>
      {onRetry ? <Button onClick={onRetry}>{t('state.retry')}</Button> : null}
    </div>
  );
}
/** One wrapper so loading, empty, error, denied and ready look the same everywhere. A refusal about access becomes the ask-for-access card. */
export function StateView<T>({
  q,
  empty,
  emptyText,
  emptyAction,
  denied,
  children,
  rows,
}: {
  q: Data<T>;
  empty?: (d: T) => boolean;
  emptyText?: string;
  emptyAction?: ReactNode;
  denied?: (e: ApiError) => ReactNode;
  children: (d: T) => ReactNode;
  rows?: number;
}): ReactNode {
  if (q.status === 'loading' && !q.data) return <Skeleton rows={rows} />;
  if (q.status === 'error' && q.error) {
    if (q.error.status === 403 && denied) return denied(q.error);
    return <ErrorState error={q.error} onRetry={q.reload} />;
  }
  if (q.data === null) return <Skeleton rows={rows} />;
  if (empty?.(q.data)) return <Empty text={emptyText ?? t('state.empty')} action={emptyAction} />;
  return <>{children(q.data)}</>;
}

// ---------- dialog ----------
export function Blade({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(document.activeElement);
  useEffect(() => {
    const prev = back.current;
    ref.current?.focus();
    return () => {
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, []);
  const key = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') return onClose();
    if (e.key !== 'Tab' || !ref.current) return;
    const items = [
      ...ref.current.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select,textarea,[tabindex="0"]'),
    ];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const wrap = e.shiftKey ? document.activeElement === first : document.activeElement === last;
    if (!wrap) return;
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  };
  return (
    <div className="blade-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="blade" role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1} onKeyDown={key}>
        <header>
          <h2>{title}</h2>
          <Button kind="quiet" size="sm" icon={X} onClick={onClose} aria-label={t('common.close')} />
        </header>
        <div className="body">{children}</div>
      </div>
    </div>
  );
}

// ---------- toasts ----------
const ToastCtx = createContext<(text: string) => void>(() => undefined);
export const useToast = (): ((text: string) => void) => useContext(ToastCtx);
export function ToastHost({ children }: { children: ReactNode }): ReactNode {
  const [items, setItems] = useState<{ id: number; text: string }[]>([]);
  const push = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setItems((p) => [...p.slice(-3), { id, text }]);
    window.setTimeout(() => setItems((p) => p.filter((x) => x.id !== id)), 5000);
  }, []);
  const v = useMemo(() => push, [push]);
  return (
    <ToastCtx.Provider value={v}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className="toast">
            {i.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const when = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '-';
export const msg = (e: unknown): string => (e instanceof ApiError ? e.message : t('err.generic'));
