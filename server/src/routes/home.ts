import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { home, notices, Notice } from '../../../shared/contract/home.ts';
import { featureLevel } from '../authz.ts';
import { filePath } from '../files.ts';
import { HttpError } from '../http.ts';
import type { Routes } from '../router.ts';
import { fileVisible } from './features.ts';
import { outPerson, SELECT as PERSON_SELECT, type PRow } from './people.ts';

interface FRow {
  id: string;
  name: string;
  kind: string;
  living: string;
  collection_id: string | null;
  created: string;
  size: number;
  mime: string;
  note: string;
}

/** A coarse picture of the sound of a small WAV tape: loudness in 24 steps. Other tapes get none (nothing is invented). */
function wave(path: string, size: number, mime: string): number[] {
  if (mime !== 'audio/wav' || size > 8_000_000) return [];
  const b = readFileSync(path);
  let at = 12;
  while (at + 8 <= b.length && b.toString('ascii', at, at + 4) !== 'data') at += 8 + b.readUInt32LE(at + 4) + (b.readUInt32LE(at + 4) % 2);
  if (at + 8 > b.length) return [];
  const start = at + 8;
  const samples = Math.floor((Math.min(b.length, start + b.readUInt32LE(at + 4)) - start) / 2);
  if (samples < 24) return [];
  const out: number[] = [];
  for (let i = 0; i < 24; i++) {
    const from = Math.floor((samples * i) / 24);
    const to = Math.floor((samples * (i + 1)) / 24);
    let peak = 0;
    for (let j = from; j < to; j++) peak = Math.max(peak, Math.abs(b.readInt16LE(start + j * 2)));
    out.push(peak / 32768);
  }
  const top = Math.max(...out, 0.0001);
  return out.map((v) => Math.round((v / top) * 100) / 100);
}

export function homeRoutes(r: Routes): void {
  r.add(home.summary, { guard: { self: true } }, async (c) => {
    const { app, actor } = c;
    const space = c.spaceId;
    if (!space) throw new HttpError(404, 'Not found.', 'not_found');
    const sample = !!app.db.one('SELECT 1 AS x FROM spaces WHERE id=? AND sample=1', space);
    const blurb =
      app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='home_blurb'", space)?.value ?? '';
    const ok = (no: number): boolean => featureLevel(app, actor, no).level !== 'Hidden';
    const files = ok(156)
      ? app.db
          .all<FRow>(
            "SELECT id,name,kind,living,collection_id,created,size,mime,note FROM files WHERE space_id=? AND status='active' ORDER BY created DESC, rowid DESC",
            space,
          )
          .filter((f) => fileVisible(app, actor, f))
      : null;
    const area = (kinds: string[], n: number): { count: number; thumbs: { id: string; name: string }[] } | null => {
      if (!files) return null;
      const mine = files.filter((f) => kinds.includes(f.kind));
      return {
        count: mine.length,
        thumbs: [...mine]
          .reverse()
          .slice(0, n)
          .map((f) => ({ id: f.id, name: f.name })),
      };
    };
    const tapes = files?.filter((f) => f.kind === 'tape') ?? [];
    const newestTape = tapes[0];
    let people: z.infer<typeof home.summary.out>['tree'] = null;
    if (ok(76)) {
      const rows = app.db.all<PRow>(`${PERSON_SELECT} WHERE space_id=? AND merged_into IS NULL ORDER BY created DESC, rowid DESC`, space);
      const first = rows[0];
      const shown = first ? outPerson(app, actor, first) : null;
      people = { count: rows.length, last: shown ? (first?.sample ? `${shown.name} (sample)` : shown.name) : '' };
    }
    let timelines: z.infer<typeof home.summary.out>['timelines'] = null;
    if (ok(99)) {
      // The four dots are the first event, the last, and two a third of the way along: the amber one has an "about" date.
      const ev = app.db.all<{ year: number; approx: number }>(
        'SELECT year,approx FROM events WHERE space_id=? ORDER BY year, rowid',
        space,
      );
      const n = ev.length;
      const pick = n <= 4 ? ev : [0, 1, 2, 3].map((i) => ev[Math.round((i * (n - 1)) / 3)]).filter((e) => e !== undefined);
      timelines = {
        count: n,
        from: ev[0]?.year ?? null,
        to: ev[n - 1]?.year ?? null,
        marks: pick.map((e) => ({ year: e.year, check: e.approx === 1 })),
      };
    }
    const waiting: z.infer<typeof home.summary.out>['waiting'] = [];
    if (ok(153)) {
      for (const d of app.db.all<{ file_id: string; text: string; fname: string }>(
        "SELECT t.file_id,t.text,f.name AS fname FROM transcripts t JOIN files f ON f.id=t.file_id WHERE t.space_id=? AND t.state='draft' AND f.status='active' ORDER BY t.at DESC LIMIT 3",
        space,
      )) {
        const words = (d.text.match(/\[\?/g) ?? []).length;
        waiting.push({
          id: `p-${d.file_id}`,
          tone: 'warn',
          badge: words ? `${words} word${words === 1 ? '' : 's'}` : 'Draft',
          text: `${d.fname.replace(/\.[A-Za-z0-9]{2,5}$/, '')} needs a check`,
          to: `/app/files/${d.file_id}`,
        });
      }
    }
    for (const j of app.db.all<{ id: string; message: string }>(
      "SELECT id,message FROM jobs WHERE space_id=? AND status='working' ORDER BY created DESC LIMIT 2",
      space,
    ))
      waiting.push({ id: `j-${j.id}`, tone: 'working', badge: 'Working', text: j.message, to: '/app/features' });
    const recent = (files?.filter((f) => f.kind === 'photo') ?? []).slice(0, 7).map((f) => ({ id: f.id, name: f.name }));
    const unread =
      app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM notices WHERE user_id=? AND space_id=? AND read_at IS NULL', c.user.id, space)
        ?.n ?? 0;
    return {
      sample,
      blurb,
      documents: area(['paper', 'text'], 3),
      photos: area(['photo'], 4),
      videos: area(['film'], 3),
      audio: files
        ? { count: tapes.length, wave: newestTape ? wave(filePath(app, space, newestTape.id), newestTape.size, newestTape.mime) : [] }
        : null,
      tree: people,
      timelines,
      waiting: waiting.slice(0, 3),
      recent,
      unread,
    };
  });

  const mine = (c: { user: { id: string }; spaceId: string }): [string, string] => [c.user.id, c.spaceId];
  r.add(notices.list, { guard: { self: true } }, async (c, i) => {
    const rows = c.app.db.all<{
      id: string;
      kind: string;
      title: string;
      body: string;
      to_path: string;
      action: string;
      created: string;
      read_at: string | null;
    }>(
      'SELECT id,kind,title,body,to_path,action,created,read_at FROM notices WHERE user_id=? AND space_id=? ORDER BY created DESC, rowid DESC LIMIT ? OFFSET ?',
      ...mine(c),
      i.limit,
      i.offset,
    );
    const unread =
      c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM notices WHERE user_id=? AND space_id=? AND read_at IS NULL', ...mine(c))?.n ??
      0;
    return {
      items: rows.map((x) => ({
        id: x.id,
        kind: Notice.shape.kind.catch('info').parse(x.kind),
        title: x.title,
        body: x.body,
        to: x.to_path,
        action: x.action,
        at: x.created,
        read: x.read_at !== null,
      })),
      unread,
    };
  });
  r.add(notices.readAll, { guard: { self: true } }, async (c) => {
    c.app.db.run('UPDATE notices SET read_at=? WHERE user_id=? AND space_id=? AND read_at IS NULL', new Date().toISOString(), ...mine(c));
    return { ok: true as const };
  });
  r.add(notices.read, { guard: { self: true } }, async (c) => {
    c.app.db.run(
      'UPDATE notices SET read_at=? WHERE id=? AND user_id=? AND read_at IS NULL',
      new Date().toISOString(),
      c.params.id ?? '',
      c.user.id,
    );
    return { ok: true as const };
  });
}
