// The toast list and its timers, without React, so tests can drive them with a pretend clock.
import { toastMs } from './motion.ts';

export type ToastTone = 'info' | 'ok' | 'bad';
export interface ToastAction {
  /** A short word on the button, such as "Undo". */
  label: string;
  onAction: () => void;
}
export interface ToastOptions {
  tone?: ToastTone;
  action?: ToastAction;
  /** Runs once when the toast goes without its button being pressed (time up, closed or pushed out). */
  onDone?: () => void;
}
export interface ToastItem {
  id: number;
  text: string;
  tone: ToastTone;
  action: ToastAction | null;
  onDone: (() => void) | null;
  /** How long it stays, in ms. */
  life: number;
  leaving: boolean;
}

/** The most toasts on screen at once; the oldest goes first. */
export const MAX_TOASTS = 3;

let next = 0;
export function makeToast(text: string, opts: ToastOptions = {}): ToastItem {
  next += 1;
  return {
    id: next,
    text,
    tone: opts.tone ?? 'info',
    action: opts.action ?? null,
    onDone: opts.onDone ?? null,
    life: toastMs(text, Boolean(opts.action)),
    leaving: false,
  };
}

/** Adds a toast. The same words twice in a row do not stack: the old one goes and the new one starts its time again. */
export function addToast(list: readonly ToastItem[], t: ToastItem): ToastItem[] {
  const kept = list.filter((x) => x.leaving || x.text !== t.text);
  const shown = kept.filter((x) => !x.leaving);
  const over = shown.length + 1 - MAX_TOASTS;
  const drop = new Set(shown.slice(0, Math.max(0, over)).map((x) => x.id));
  return [...kept.map((x) => (drop.has(x.id) ? { ...x, leaving: true } : x)), t];
}
export const leaveToast = (list: readonly ToastItem[], id: number): ToastItem[] =>
  list.map((x) => (x.id === id ? { ...x, leaving: true } : x));
export const removeToast = (list: readonly ToastItem[], id: number): ToastItem[] => list.filter((x) => x.id !== id);

/** A timer that can be paused (while the pointer rests on a toast) and resumed with the time it had left. */
export class Countdown {
  private left: number;
  private started = 0;
  private handle: ReturnType<typeof setTimeout> | null = null;
  private done = false;
  private readonly onDone: () => void;
  constructor(ms: number, onDone: () => void) {
    this.left = ms;
    this.onDone = onDone;
    this.resume();
  }
  get running(): boolean {
    return this.handle !== null;
  }
  get remaining(): number {
    return this.handle === null ? this.left : Math.max(0, this.left - (Date.now() - this.started));
  }
  pause(): void {
    if (this.handle === null) return;
    clearTimeout(this.handle);
    this.left = this.remaining;
    this.handle = null;
  }
  resume(): void {
    if (this.handle !== null || this.done) return;
    this.started = Date.now();
    this.handle = setTimeout(() => {
      this.handle = null;
      this.done = true;
      this.onDone();
    }, this.left);
  }
  stop(): void {
    this.pause();
    this.done = true;
  }
}
