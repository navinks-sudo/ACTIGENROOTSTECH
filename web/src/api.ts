import type { z } from 'zod';
import { fill, type Endpoint } from '../../shared/api.ts';
import { library, type FileOut } from '../../shared/contract/library.ts';
import { Refusal } from '../../shared/schema.ts';

/** What the server said when it said no: the plain sentence, and (for a refusal about access) who decides and how to ask. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly refusal: Refusal | null;
  constructor(status: number, message: string, code: string, refusal: Refusal | null) {
    super(message);
    this.status = status;
    this.code = code;
    this.refusal = refusal;
  }
}

let csrf = '';
let space: string | null = null;
export const setCsrf = (v: string): void => void (csrf = v);
/** Only a platform support person picks a space; the server still needs an open pass for it. */
export const setSpace = (v: string | null): void => void (space = v);
export const SESSION_ENDED = 'actigen:session-ended';

/** The headers every write needs (the form key, and the space for platform support). */
export const csrfHeaders = (): Record<string, string> => ({
  ...(csrf ? { 'x-csrf-token': csrf } : {}),
  ...(space ? { 'x-space-id': space } : {}),
});

async function failure(res: Response): Promise<ApiError> {
  const body: unknown = await res.json().catch(() => null);
  const r = Refusal.safeParse(body);
  // A wrong password (sign-in, or the current password when changing it) or a wrong two-step code is not an ended session.
  if (res.status === 401 && !(r.success && (r.data.code === 'bad_login' || r.data.code === 'bad_code')))
    window.dispatchEvent(new Event(SESSION_ENDED));
  return new ApiError(
    res.status,
    r.success ? r.data.error : 'Something went wrong. Try again.',
    r.success ? r.data.code : 'unknown',
    r.success ? r.data : null,
  );
}

/** One call to the server. The answer is checked against the same shape the server promises; anything else is an error. */
export async function call<I extends z.ZodType, O extends z.ZodType>(
  e: Endpoint<I, O>,
  input?: z.input<I>,
  params?: Record<string, string | number>,
): Promise<z.output<O>> {
  const path = fill(e.path, params);
  const isQuery = e.method === 'GET' || e.method === 'DELETE';
  const query = new URLSearchParams();
  if (isQuery && input && typeof input === 'object')
    for (const [k, v] of Object.entries(input)) if (v !== undefined && v !== null) query.set(k, String(v));
  const url = query.size ? `${path}?${query.toString()}` : path;
  const res = await fetch(url, {
    method: e.method,
    credentials: 'same-origin',
    headers: { ...csrfHeaders(), ...(isQuery ? {} : { 'content-type': 'application/json' }) },
    body: isQuery ? undefined : JSON.stringify(input ?? {}),
  }).catch(() => {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.', 'offline', null);
  });
  if (!res.ok) throw await failure(res);
  const json: unknown = await res.json().catch(() => null);
  const out = e.out.safeParse(json);
  if (!out.success) throw new ApiError(500, 'The server sent something this page cannot read.', 'bad_reply', null);
  return out.data;
}

export const contentUrl = (id: string, inline = true): string => `/api/files/${id}/content?inline=${inline ? '1' : '0'}`;

/** Sends one file with a progress bar. Uses XMLHttpRequest because fetch cannot report upload progress. */
export function upload(
  feature: number,
  file: File,
  o: { living: 'yes' | 'no' | 'unsure'; collection?: string; kind?: 'paper' },
  onProgress: (pct: number) => void,
): Promise<FileOut> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/features/${feature}/upload`);
    for (const [k, v] of Object.entries(csrfHeaders())) x.setRequestHeader(k, v);
    x.setRequestHeader('x-file-name', encodeURIComponent(file.name));
    x.setRequestHeader('x-living', o.living);
    if (o.collection) x.setRequestHeader('x-collection', o.collection);
    if (o.kind) x.setRequestHeader('x-kind', o.kind);
    x.upload.onprogress = (ev): void => {
      if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100));
    };
    x.onerror = (): void => reject(new ApiError(0, 'Cannot reach the server. Check your connection and try again.', 'offline', null));
    x.onload = (): void => {
      let body: unknown = null;
      try {
        body = JSON.parse(x.responseText);
      } catch {
        // an empty or broken reply is handled below
      }
      if (x.status >= 200 && x.status < 300) {
        const ok = library.upload.out.safeParse(body);
        if (ok.success) return resolve(ok.data.file);
        return reject(new ApiError(500, 'The server sent something this page cannot read.', 'bad_reply', null));
      }
      if (x.status === 401) window.dispatchEvent(new Event(SESSION_ENDED));
      const r = Refusal.safeParse(body);
      reject(
        new ApiError(
          x.status,
          r.success ? r.data.error : 'The file could not be added.',
          r.success ? r.data.code : 'unknown',
          r.success ? r.data : null,
        ),
      );
    };
    x.send(file);
  });
}
