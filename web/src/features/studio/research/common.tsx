import { useId, type ReactNode } from 'react';
import { KIND_WORDS, type Kind, type Weight } from '../../../../../shared/contract/research.ts';
import { people } from '../../../../../shared/contract/people.ts';
import { ApiError, call } from '../../../api.ts';
import { useToast } from '../../../ui.tsx';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import { useResource, type Resource } from '../hooks.ts';
import styles from './research.module.css';

/** The plain sentence for a failed call. */
export const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
export const day = (iso: string): string => iso.slice(0, 10);

const KIND_TONE: Record<Kind, ChipTone> = { original: 'ok', derived: 'teal', caption: 'neutral', told: 'amber' };
export function KindChip({ kind }: { kind: Kind }): ReactNode {
  return <Chip tone={KIND_TONE[kind]}>{KIND_WORDS[kind]}</Chip>;
}
const WEIGHT_TONE: Record<Weight, ChipTone> = { Strong: 'ok', Fair: 'teal', Weak: 'amber' };
export function WeightChip({ weight }: { weight: Weight }): ReactNode {
  return <Chip tone={WEIGHT_TONE[weight]}>{weight} source</Chip>;
}

/** A labelled form field. The input gets its id from here, so the label always points at it. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }): ReactNode {
  const id = useId();
  return (
    <div className={styles.f}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

/** Saves a file the server makes (a report). The name comes from the server; the fallback is used only if it sent none. */
export function useSaveFile(): (url: string, fallback: string) => Promise<void> {
  const toast = useToast();
  return async (url, fallback) => {
    try {
      const res = await fetch(url, { credentials: 'same-origin' });
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => null);
        throw new Error(
          typeof body === 'object' && body && 'error' in body && typeof body.error === 'string'
            ? body.error
            : 'The file could not be made. Try again.',
        );
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? fallback;
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = href;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
      toast('Downloaded. Nothing was changed in the workspace.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'The file could not be made. Try again.');
    }
  };
}

/** The people this person may open, for choosing from. Anyone shown only as "Living person" is left out: research on them is closed. */
export interface Who {
  id: string;
  name: string;
  born: string;
}
export function usePeople(): Resource<Who[]> {
  return useResource(async () => {
    const r = await call(people.list, { limit: 200, offset: 0 });
    return r.people.filter((p) => !p.masked).map((p) => ({ id: p.id, name: p.name, born: p.born }));
  }, 'research-people');
}
