import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { features } from '../../../../shared/contract/features.ts';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import type { Level } from '../../../../shared/schema.ts';
import { call } from '../../api.ts';
import { useMe } from '../../session.tsx';
import { useResource } from './hooks.ts';

interface StudioValue {
  /** What this person may do with feature n. "Hidden" until the list has loaded, so nothing is shown that the server would refuse. */
  level: (n: number) => Level;
  /** True once the list of features has arrived. */
  ready: boolean;
  /** Where this page sits: the links above it, then its own name last. */
  crumb: Crumb[];
  setCrumb: (c: Crumb[]) => void;
  /** The file the page is about, for the bar of that file's tools. Null off a file page. */
  file: OpenFile | null;
  setFile: (f: OpenFile | null) => void;
}
export interface OpenFile {
  id: string;
  name: string;
  kind: FileOut['kind'];
}
/** One step of the line at the top. The last one is the page itself and has no link. */
export interface Crumb {
  label: string;
  to?: string;
}
export const PROJECTS: Crumb = { label: 'Projects', to: '/studio/projects' };
const Ctx = createContext<StudioValue | null>(null);

export function StudioProvider({ children }: { children: ReactNode }): ReactNode {
  const me = useMe();
  const list = useResource(() => call(features.list, {}), `studio-levels-${me.id}-${me.spaceId ?? ''}`);
  const [crumb, setCrumb] = useState<Crumb[]>([]);
  const [file, setFile] = useState<OpenFile | null>(null);
  const value = useMemo<StudioValue>(() => {
    const byNo = new Map(list.data?.features.map((f) => [f.no, f.level]) ?? []);
    return { level: (n) => byNo.get(n) ?? 'Hidden', ready: list.status === 'ready', crumb, setCrumb, file, setFile };
  }, [list.data, list.status, crumb, file]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStudio(): StudioValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStudio needs the Studio around it');
  return v;
}
/** A page names where it is, and the pages above it, for the line at the top of the Studio ("Projects / Family photographs / Postcard"). */
export function useCrumb(text: string, parents: Crumb[] = []): void {
  // outside the Studio (a family account's tool page) there is no crumb line, so this does nothing
  const setCrumb = useContext(Ctx)?.setCrumb ?? noCrumb;
  const key = JSON.stringify([...parents, { label: text }]);
  useEffect(() => {
    const trail: unknown = JSON.parse(key);
    setCrumb(Array.isArray(trail) ? trail.filter(isCrumb) : []);
    return () => setCrumb([]);
  }, [key, setCrumb]);
}
const noCrumb = (): void => undefined;
const isCrumb = (c: unknown): c is Crumb => typeof c === 'object' && c !== null && 'label' in c && typeof c.label === 'string';

/** A file page: Projects, then the file's project (when it has one), then the file. */
export function useFileCrumb(file: { id: string; name: string; kind: FileOut['kind']; collectionId: string | null }): void {
  const me = useMe();
  useOpenFile(file);
  const cols = useResource(() => call(library.collections, {}), 'studio-crumb-projects');
  const project = cols.data?.collections.find((c) => c.id === file.collectionId);
  // an archive's projects are its collections, with their own pages
  const top = me.accountType === 'archives' ? { label: 'Collections', to: '/studio/collections' } : PROJECTS;
  useCrumb(
    file.name,
    project ? [top, { label: project.name, to: `${top.to}/${project.id}` }] : [top, { label: 'Files', to: '/studio/files' }],
  );
}

/** Names the file this page works on, so the Studio shows that file's tools above the page. */
export function useOpenFile(file: OpenFile | null): void {
  const { setFile } = useStudio();
  const id = file?.id ?? '';
  const name = file?.name ?? '';
  const kind = file?.kind ?? 'paper';
  useEffect(() => {
    if (!id) return;
    setFile({ id, name, kind });
    return () => setFile(null);
  }, [id, name, kind, setFile]);
}
