import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { Board, boards } from '../../../shared/contract/boards.ts';
import { decideFeature, refuse } from '../authz.ts';
import type { App } from '../context.ts';
import { HttpError, securityHeaders } from '../http.ts';
import type { Routes } from '../router.ts';

/** Reads one stored canvas board. A board exists only where sample content was loaded. */
function load(app: App, id: string): z.infer<typeof Board> {
  const row = app.db.one<{ body: Buffer }>('SELECT body FROM board_previews WHERE id=?', id);
  if (!row) throw new HttpError(404, 'There is nothing to show here yet.', 'not_found');
  return Board.parse(JSON.parse(gunzipSync(row.body).toString('utf8')));
}

const TYPES: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };

export function boardRoutes(r: Routes): void {
  r.add(boards.forFeature, { guard: { feature: 'n', action: 'view' } }, async (c, i) => {
    const no = Number(c.params.n);
    const v = decideFeature(c.app, c.actor, no, 'view');
    if (v.outcome === 'deny') refuse(c.app, c.actor, v);
    return load(c.app, `${i.series}-${String(no).padStart(3, '0')}`);
  });
  r.add(boards.get, { guard: { self: true } }, async (c) => {
    const id = c.params.id ?? '';
    if (!/^S\d{1,2}-\d{2,3}$/.test(id) || /^S1[123]-/.test(id)) throw new HttpError(404, 'There is nothing to show here yet.', 'not_found');
    return load(c.app, id);
  });
  r.pub(boards.open, async (c) => {
    const id = c.params.id ?? '';
    // the sign-in boards, and the two phone sheets (S4-35, S4-36), which hold only sample words
    if (!/^(S[123]-\d{2}|S4-3[56])$/.test(id)) throw new HttpError(404, 'There is nothing to show here yet.', 'not_found');
    return load(c.app, id);
  });

  // The sample pictures: public-domain images and the logo that the boards use. Names are checked; nothing else is served from here.
  r.pub(
    { method: 'GET', path: '/api/sample-assets/:name', in: z.object({}), out: z.unknown() },
    async (c) => {
      const name = c.params.name ?? '';
      const type = TYPES[name.split('.').pop() ?? ''];
      if (!/^[A-Za-z0-9_-]{1,60}\.(webp|png|jpg)$/.test(name) || !type) throw new HttpError(404, 'Not found.', 'not_found');
      const bytes = await readFile(join(c.app.cfg.dataDir, 'sample-assets', name)).catch(() => null);
      if (!bytes) throw new HttpError(404, 'Not found.', 'not_found');
      c.res.writeHead(200, {
        ...securityHeaders(null, c.app.cfg),
        'Content-Type': type,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'public, max-age=3600',
      });
      c.res.end(bytes);
      return undefined;
    },
    { raw: true },
  );
}
