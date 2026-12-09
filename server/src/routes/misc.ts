import { stat } from 'node:fs/promises';
import { misc } from '../../../shared/contract/misc.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { filePath, type FileRow } from '../files.ts';
import { HttpError, securityHeaders } from '../http.ts';
import { limitFor } from '../limits.ts';
import type { Routes } from '../router.ts';
import { token } from '../crypto.ts';
import { ZipWriter } from '../zip.ts';
import { roleLabel } from './admin.ts';
import { fileVisible } from './features.ts';
import { gedcomFor } from './people.ts';

/** What the "Change history" page shows: changes to records, never sign-ins or security events. */
const CONTENT = ['person.', 'link.', 'event.', 'file.', 'page.', 'result.', 'collection.', 'share.', 'import.', 'export.', 'item.', 'job.'];

interface Plan {
  files: FileRow[];
  leftOut: number;
  people: number;
  pages: number;
  bytes: number;
}
function plan(app: App, space: string, withLiving: boolean, a: Parameters<typeof fileVisible>[1]): Plan {
  const all = app.db
    .all<FileRow>("SELECT * FROM files WHERE space_id=? AND status='active' ORDER BY created", space)
    .filter((f) => fileVisible(app, a, f));
  const files = all.filter((f) => withLiving || f.living === 'no' || f.living === 'opened');
  const people = gedcomFor(app, space, withLiving).people;
  const pages = app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM transcripts WHERE space_id=?', space)?.n ?? 0;
  return { files, leftOut: all.length - files.length, people, pages, bytes: files.reduce((n, f) => n + f.size, 0) };
}

export function miscRoutes(r: Routes): void {
  r.add(misc.history, { guard: { feature: 144, action: 'view' } }, async (c, i) => {
    const marks = CONTENT.map(() => 'a.action LIKE ?').join(' OR ');
    const params: (string | number)[] = [c.spaceId, ...CONTENT.map((x) => `${x}%`)];
    let where = `a.space_id=? AND (${marks})`;
    if (i.q) {
      where += " AND (a.action LIKE ? ESCAPE '\\' OR a.target LIKE ? ESCAPE '\\')";
      const like = `%${i.q.replace(/[%_\\]/g, '\\$&')}%`;
      params.push(like, like);
    }
    const rows = c.app.db.all<{ seq: number; at: string; name: string | null; action: string; target: string }>(
      `SELECT a.seq,a.at,u.name,a.action,a.target FROM audit a LEFT JOIN users u ON u.id=a.actor WHERE ${where} ORDER BY a.seq DESC LIMIT ? OFFSET ?`,
      ...params,
      i.limit,
      i.offset,
    );
    return {
      rows: rows.map((x) => ({
        seq: x.seq,
        at: x.at,
        who: x.name ?? 'System',
        what: x.action,
        target: /^[0-9a-f-]{36}$/.test(x.target) ? '' : x.target,
      })),
      total: c.app.db.one<{ n: number }>(`SELECT COUNT(*) AS n FROM audit a WHERE ${where}`, ...params)?.n ?? 0,
    };
  });

  r.add(misc.space, { guard: { feature: 133, action: 'view' } }, async (c) => {
    const { app } = c;
    const sp = app.db.one<{ name: string; account_type: 'individual' | 'enterprise' | 'archives'; sample: number }>(
      'SELECT name,account_type,sample FROM spaces WHERE id=?',
      c.spaceId,
    );
    if (!sp) throw new HttpError(404, 'Not found.', 'not_found');
    const n = (sql: string): number => app.db.one<{ n: number }>(sql, c.spaceId)?.n ?? 0;
    const u = app.db.one<{ used_bytes: number; used_files: number }>(
      'SELECT used_bytes,used_files FROM space_usage WHERE space_id=?',
      c.spaceId,
    );
    return {
      name: sp.name,
      accountType: sp.account_type,
      sample: !!sp.sample,
      members: app.db
        .all<{ id: string; name: string; role: string }>(
          "SELECT id,name,role FROM users WHERE space_id=? AND status='active' ORDER BY name",
          c.spaceId,
        )
        .map((m) => ({ id: m.id, name: m.name, roleLabel: roleLabel(app, c.spaceId, m.role) })),
      counts: {
        files: n("SELECT COUNT(*) AS n FROM files WHERE space_id=? AND status='active'"),
        people: n('SELECT COUNT(*) AS n FROM people WHERE space_id=? AND merged_into IS NULL'),
        collections: n('SELECT COUNT(*) AS n FROM collections WHERE space_id=?'),
        shares: n('SELECT COUNT(*) AS n FROM shares WHERE space_id=? AND revoked IS NULL'),
      },
      usage: {
        usedBytes: u?.used_bytes ?? 0,
        usedFiles: u?.used_files ?? 0,
        limitBytes: limitFor(app, c.spaceId, 'limit.space_bytes', app.cfg.spaceQuotaBytes),
        limitFiles: limitFor(app, c.spaceId, 'limit.space_files', app.cfg.spaceFiles),
      },
    };
  });

  r.add(misc.exportPreview, { guard: { feature: 151, action: 'export' } }, async (c, i) => {
    const p = plan(c.app, c.spaceId, i.living === '1' && c.actor.baseRole === 'Admin', c.actor);
    return { files: p.files.length, people: p.people, pages: p.pages, leftOut: p.leftOut, bytes: p.bytes };
  });

  // One zip with the original files, the typed pages, the tree file and a list of everything (feature 151).
  r.add(misc.exportAll, { guard: { feature: 151, action: 'export' }, raw: true }, async (c, i) => {
    const { app } = c;
    const withLiving = i.living === '1';
    if (withLiving && c.actor.baseRole !== 'Admin')
      throw new HttpError(403, 'Only an Admin can include people who might be alive.', 'living');
    const p = plan(app, c.spaceId, withLiving, c.actor);
    const spaceName = app.db.one<{ name: string }>('SELECT name FROM spaces WHERE id=?', c.spaceId)?.name ?? 'space';
    for (const f of p.files)
      if (!(await stat(filePath(app, c.spaceId, f.id)).catch(() => null)))
        throw new HttpError(500, 'A stored file is missing from the disk. Nothing was exported.', 'missing_file');
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'export.all',
      target: 'everything',
      detail: { files: p.files.length, people: p.people, leftOut: p.leftOut, living: withLiving },
      rid: c.rid,
    });
    const n = token(9);
    c.res.writeHead(200, {
      ...securityHeaders(n, app.cfg),
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${spaceName.replace(/[^A-Za-z0-9._ -]/g, '_')}.zip"`,
      'Cache-Control': 'no-store',
    });
    const zip = new ZipWriter(c.res);
    try {
      const names = new Set<string>();
      const unique = (name: string): string => {
        let out = name;
        for (let k = 2; names.has(out); k++) out = name.replace(/(\.[^.]*)?$/, ` (${k})$1`);
        names.add(out);
        return out;
      };
      const listed = p.files.map((f) => ({
        id: f.id,
        path: unique(`files/${f.name}`),
        name: f.name,
        kind: f.kind,
        bytes: f.size,
        sha256: f.sha256,
        note: f.note,
      }));
      await zip.addBuffer(
        'README.txt',
        Buffer.from(
          `This is a copy of ${spaceName}.\nfiles/ holds the original files, exactly as they were added.\npages/ holds the text typed or checked for each page.\ntree.ged is the family tree file.\nmanifest.json lists everything. ${p.leftOut} file(s) that might show someone alive were left out.\n`,
        ),
      );
      await zip.addBuffer(
        'manifest.json',
        Buffer.from(JSON.stringify({ space: spaceName, exportedAt: new Date().toISOString(), files: listed, leftOut: p.leftOut }, null, 2)),
      );
      await zip.addBuffer('tree.ged', Buffer.from(gedcomFor(app, c.spaceId, withLiving).text));
      for (const t of app.db.all<{ file_id: string; page: number; text: string; state: string }>(
        "SELECT t.file_id,t.page,t.text,t.state FROM transcripts t JOIN files f ON f.id=t.file_id WHERE t.space_id=? AND f.status='active'",
        c.spaceId,
      )) {
        const l = listed.find((x) => x.id === t.file_id);
        if (l)
          await zip.addBuffer(
            unique(`pages/${l.name}.page-${t.page}.txt`),
            Buffer.from(`${t.text}\n\n[${t.state === 'checked' ? 'checked by a second person' : 'draft'}]\n`),
          );
      }
      for (const l of listed) await zip.addFile(l.path, filePath(app, c.spaceId, l.id));
      await zip.close();
    } catch {
      c.res.destroy();
    }
  });
}
