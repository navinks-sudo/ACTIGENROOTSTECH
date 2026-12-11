// Module 4, Audio: start a job for a recording, watch it move, type and fix the words with their times, name the speakers, make chapters,
// mark people, places and dates on a stretch of time, approve, export and search. Roles are checked here on every call.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  audio,
  AUDIO_WORKING,
  AudioState,
  Catalogue,
  Chapter,
  type Job,
  type JobRow,
  type Segment,
} from '../../../shared/contract/audio.ts';
import {
  chaptersFrom,
  FILTER_WORDS,
  filtersFor,
  findIn,
  timeProblem,
  toSrt,
  toTxt,
  toVtt,
  type ExportSeg,
} from '../../../shared/audioText.ts';
import type { Action } from '../../../shared/schema.ts';
import { audit } from '../audit.ts';
import { measuresOf, progressOf, settingsOf, type AudioJobRow } from '../audio.ts';
import { decideFeature, refuse } from '../authz.ts';
import { token } from '../crypto.ts';
import { now } from '../db.ts';
import type { FileRow } from '../files.ts';
import { HttpError, securityHeaders } from '../http.ts';
import { idemKey, recall, remember } from '../idempotency.ts';
import type { Ctx, Routes } from '../router.ts';
import { fileVisible } from './features.ts';

/** Feature numbers from the 161 list: speech to words, who is speaking, chapters, subtitles, names heard, jump to the moment. */
export const AUD = { words: 43, speakers: 44, chapters: 46, subtitles: 47, names: 65, jump: 101 } as const;

interface SegRow {
  id: number;
  from_ms: number;
  to_ms: number;
  speaker: string | null;
  text: string;
  confidence: number | null;
  source: 'person' | 'engine';
  version: number;
  by: string;
}
interface MarkRow {
  id: number;
  kind: 'person' | 'place' | 'date';
  value: string;
  from_ms: number;
  to_ms: number;
  quote: string;
  by: string;
}
const ROW_SQL =
  "SELECT j.*, f.name AS file_name, COALESCE(u.name,'Someone') AS by_name, (SELECT COUNT(*) FROM audio_segments s WHERE s.job_id=j.id) AS n FROM audio_jobs j JOIN files f ON f.id=j.file_id LEFT JOIN users u ON u.id=j.created_by";
type Loaded = AudioJobRow & { file_name: string; by_name: string; n: number };

const may = (c: Ctx, no: number, action: Action): void => {
  const v = decideFeature(c.app, c.actor, no, action);
  if (v.outcome !== 'allow' && v.outcome !== 'limited') refuse(c.app, c.actor, v);
};
const nameOf = (c: Ctx, id: string | null): string =>
  id ? (c.app.db.one<{ name: string }>('SELECT name FROM users WHERE id=?', id)?.name ?? 'Someone') : 'Someone';
const Speakers = z.record(z.string(), z.string()).catch({});
const Chapters = z.array(Chapter).catch([]);
const Strings = z.array(z.string()).catch([]);

/** A job of this space whose file this person may open. Anything else is simply not here. */
function load(c: Ctx, id: string): Loaded {
  const j = c.app.db.one<Loaded>(`${ROW_SQL} WHERE j.id=? AND j.space_id=?`, id, c.spaceId);
  const f = j && c.app.db.one<FileRow>('SELECT * FROM files WHERE id=? AND space_id=?', j.file_id, c.spaceId);
  if (!j || !f || !fileVisible(c.app, c.actor, f)) throw new HttpError(404, 'Not found.', 'not_found');
  return j;
}
function rowOut(c: Ctx, j: Loaded): JobRow {
  return {
    id: j.id,
    fileId: j.file_id,
    fileName: j.file_name,
    batchId: j.batch_id,
    status: AudioState.catch('failed').parse(j.status),
    progress: progressOf(c.app, j),
    segments: j.n,
    created: j.created,
    updated: j.updated,
    by: j.by_name,
  };
}
function out(c: Ctx, j: Loaded, view: 'simple' | 'studio'): Job {
  const { db } = c.app;
  const studio = view === 'studio';
  const segs = db.all<SegRow>(
    'SELECT s.id,s.from_ms,s.to_ms,s.speaker,s.text,s.confidence,s.source,s.version,COALESCE(u.name,s.by) AS by FROM audio_segments s LEFT JOIN users u ON u.id=s.by WHERE s.job_id=? ORDER BY s.from_ms, s.id',
    j.id,
  );
  const marks = db.all<MarkRow>(
    "SELECT m.id,m.kind,m.value,m.from_ms,m.to_ms,m.quote,COALESCE(u.name,'Someone') AS by FROM audio_marks m LEFT JOIN users u ON u.id=m.by WHERE m.job_id=? ORDER BY m.from_ms",
    j.id,
  );
  const pieces = db.all<{
    piece: number;
    from_ms: number;
    to_ms: number | null;
    status: 'queued' | 'done' | 'not_connected' | 'failed';
    attempts: number;
  }>('SELECT piece,from_ms,to_ms,status,attempts FROM audio_pieces WHERE job_id=? ORDER BY piece', j.id);
  const cat = j.catalogue ? Catalogue.safeParse(JSON.parse(j.catalogue)) : null;
  const none = { kind: 'none' as const, name: 'Not connected', version: '' };
  return {
    ...rowOut(c, j),
    durationMs: j.duration_ms,
    speakers: Speakers.parse(JSON.parse(j.speakers)),
    chapters: Chapters.parse(JSON.parse(j.chapters)),
    catalogue: cat?.success ? cat.data : null,
    approvedBy: j.approved_by ? nameOf(c, j.approved_by) : null,
    approvedAt: j.approved_at,
    list: segs.map((s): Segment => ({
      id: s.id,
      fromMs: s.from_ms,
      toMs: s.to_ms,
      speaker: s.speaker,
      text: s.text,
      confidence: studio ? s.confidence : null,
      source: s.source,
      version: s.version,
      by: s.by,
    })),
    marks: marks.map((m) => ({ id: m.id, kind: m.kind, value: m.value, fromMs: m.from_ms, toMs: m.to_ms, quote: m.quote, by: m.by })),
    view,
    studio: studio
      ? {
          reason: j.reason,
          attempts: j.attempts,
          failedStep: AudioState.nullable().catch(null).parse(j.failed_step),
          measures: measuresOf(j),
          measuredBy: j.measured_by === 'server' || j.measured_by === 'browser' ? j.measured_by : null,
          filtersAsked: Strings.parse(JSON.parse(j.filters)),
          improveNote: j.improve_note,
          pieces: pieces.map((p) => ({ piece: p.piece, fromMs: p.from_ms, toMs: p.to_ms, status: p.status, attempts: p.attempts })),
          settings: settingsOf(j),
          speech: none,
          speakerEngine: none,
          filmSoundOnly: j.film === 1,
        }
      : null,
  };
}
/** Words can be typed and fixed once the worker has finished with the job, until it is cancelled. */
function editable(j: Loaded): void {
  const s = AudioState.parse(j.status);
  if (AUDIO_WORKING.includes(s)) throw new HttpError(409, 'The recording is still being prepared. Try again in a moment.', 'conflict');
  if (s === 'cancelled') throw new HttpError(409, 'This job was cancelled. Start a new one to type the words.', 'conflict');
}
/** A change after approval sends the transcript back for checking. */
function changed(c: Ctx, j: Loaded, action: string, detail: Record<string, unknown> = {}): void {
  c.app.db.run(
    "UPDATE audio_jobs SET status=CASE WHEN status IN ('done','failed') THEN 'needs_review' ELSE status END, approved_by=NULL, approved_at=NULL, updated=? WHERE id=?",
    now(),
    j.id,
  );
  audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action, target: j.id, detail, rid: c.rid });
}
const lengthOf = (j: AudioJobRow): number | null => j.duration_ms ?? j.given_ms;
function checkTimes(j: AudioJobRow, fromMs: number, toMs: number): void {
  const p = timeProblem(fromMs, toMs, lengthOf(j));
  if (p) throw new HttpError(422, p, 'validation_failed');
}
const fresh = (c: Ctx, id: string, view: 'simple' | 'studio' = 'studio'): { job: Job } => ({ job: out(c, load(c, id), view) });
/** The Studio view shows how the job was made; only people who work on recordings may ask for it. */
const viewFor = (c: Ctx, want: 'simple' | 'studio'): 'simple' | 'studio' => {
  if (want === 'studio') may(c, AUD.words, 'correct');
  return want;
};

export function audioRoutes(r: Routes): void {
  r.add(audio.jobs, { guard: { feature: AUD.words, action: 'view' } }, async (c, i) => ({
    jobs: c.app.db
      .all<Loaded>(
        `${ROW_SQL} WHERE j.space_id=? ${i.fileId ? 'AND j.file_id=?' : ''} ORDER BY j.created DESC LIMIT 200`,
        c.spaceId,
        ...(i.fileId ? [i.fileId] : []),
      )
      .filter((j) => {
        const f = c.app.db.one<FileRow>('SELECT * FROM files WHERE id=?', j.file_id);
        return !!f && fileVisible(c.app, c.actor, f);
      })
      .map((j) => rowOut(c, j)),
  }));

  r.add(audio.start, { guard: { feature: AUD.words, action: 'run' } }, async (c, i) => {
    const { app } = c;
    const key = idemKey(c);
    const print = JSON.stringify(i);
    const again = key ? recall(app, c.spaceId, c.user.id, 'audio.start', key, print) : null;
    if (again) {
      const ids = Strings.parse(JSON.parse(again));
      const rows = ids
        .map((id) => app.db.one<Loaded>(`${ROW_SQL} WHERE j.id=? AND j.space_id=?`, id, c.spaceId))
        .filter((j) => j !== undefined);
      return { jobs: rows.map((j) => rowOut(c, j)), batchId: rows[0]?.batch_id ?? null };
    }
    const files = i.fileIds.map((id) => {
      const f = app.db.one<FileRow>("SELECT * FROM files WHERE id=? AND space_id=? AND status='active'", id, c.spaceId);
      if (!f || !fileVisible(app, c.actor, f)) throw new HttpError(404, 'That file is not here.', 'not_found');
      if (f.kind !== 'tape' && f.kind !== 'film')
        throw new HttpError(422, `"${f.name}" is not a recording or a film.`, 'validation_failed');
      return f;
    });
    const batch = files.length > 1 ? `b_${randomUUID().replace(/-/g, '')}` : null;
    const t = now();
    const ids = app.db.tx(() =>
      files.map((f) => {
        const id = `aud_${randomUUID().replace(/-/g, '')}`;
        app.db.run(
          "INSERT INTO audio_jobs(id,space_id,file_id,batch_id,status,settings,catalogue,given_ms,run_after,created_by,created,updated) VALUES(?,?,?,?,'queued',?,?,?,?,?,?,?)",
          id,
          c.spaceId,
          f.id,
          batch,
          JSON.stringify(i.settings),
          i.catalogue ? JSON.stringify(i.catalogue) : null,
          files.length === 1 ? (i.durationMs ?? null) : null,
          app.clock(),
          c.user.id,
          t,
          t,
        );
        return id;
      }),
    );
    if (key) remember(app, c.spaceId, c.user.id, 'audio.start', key, print, JSON.stringify(ids));
    audit(app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'audio.started',
      target: batch ?? ids[0] ?? '',
      detail: { jobs: ids.length },
      rid: c.rid,
    });
    return { jobs: ids.map((id) => rowOut(c, load(c, id))), batchId: batch };
  });

  r.add(audio.job, { guard: { feature: AUD.words, action: 'view' } }, async (c, i) => {
    const view = viewFor(c, i.view);
    return { job: out(c, load(c, c.params.id ?? ''), view) };
  });

  r.add(audio.cancel, { guard: { feature: AUD.words, action: 'run' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    if (j.status === 'done' || j.status === 'cancelled') throw new HttpError(409, 'This job is already finished.', 'conflict');
    c.app.db.run(
      "UPDATE audio_jobs SET status='cancelled', reason=?, lease_until=NULL, lease_owner=NULL, updated=? WHERE id=?",
      `Cancelled by ${c.user.name}.`,
      now(),
      j.id,
    );
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'audio.cancelled', target: j.id, rid: c.rid });
    return fresh(c, j.id);
  });

  r.add(audio.retry, { guard: { feature: AUD.words, action: 'run' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    if (j.status !== 'failed') throw new HttpError(409, 'Only a stopped job can be tried again.', 'conflict');
    // Pieces already heard stay done: the job resumes at the first piece that is not.
    c.app.db.run(
      "UPDATE audio_jobs SET status=COALESCE(failed_step,'queued'), failed_step=NULL, attempts=0, run_after=?, reason='', updated=? WHERE id=? AND status='failed'",
      c.app.clock(),
      now(),
      j.id,
    );
    c.app.db.run("UPDATE audio_pieces SET status='queued', attempts=0 WHERE job_id=? AND status='failed'", j.id);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'audio.retried', target: j.id, rid: c.rid });
    return fresh(c, j.id);
  });

  r.add(audio.remove, { guard: { feature: AUD.words, action: 'admin' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    // Removes the job, its pieces, words, edits and marks. The recording itself is never touched.
    c.app.db.run('DELETE FROM audio_jobs WHERE id=? AND space_id=?', j.id, c.spaceId);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'audio.removed', target: j.id, rid: c.rid });
    return { ok: true as const };
  });

  r.add(audio.measures, { guard: { feature: AUD.words, action: 'run' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    if (j.measured_by === 'server') throw new HttpError(409, 'The server already measured this recording.', 'conflict');
    for (const q of i.measures.silences)
      checkTimes({ ...j, duration_ms: j.duration_ms ?? i.durationMs }, q.fromMs, Math.max(q.toMs, q.fromMs + 1));
    const asked = settingsOf(j).improve === 'off' ? [] : filtersFor(i.measures);
    c.app.db.run(
      "UPDATE audio_jobs SET measures=?, measured_by='browser', duration_ms=COALESCE(duration_ms,?), filters=?, improve_note=?, updated=? WHERE id=?",
      JSON.stringify(i.measures),
      i.durationMs,
      JSON.stringify(asked),
      asked.length
        ? `Measured in a browser. Not connected: no sound filter tool is installed, so the original is used. The measures ask for: ${asked.map((a) => FILTER_WORDS[a]).join('; ')}.`
        : 'Measured in a browser. The measures are within normal limits, so nothing needed improving. The original is used.',
      now(),
      j.id,
    );
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'audio.measured', target: j.id, rid: c.rid });
    return fresh(c, j.id);
  });

  r.add(audio.addSegment, { guard: { feature: AUD.words, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    editable(j);
    checkTimes(j, i.fromMs, i.toMs);
    if ((c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM audio_segments WHERE job_id=?', j.id)?.n ?? 0) >= 20_000)
      throw new HttpError(422, 'This transcript already has 20,000 stretches.', 'validation_failed');
    c.app.db.run(
      "INSERT INTO audio_segments(space_id,job_id,from_ms,to_ms,speaker,text,confidence,source,by,at) VALUES(?,?,?,?,?,?,NULL,'person',?,?)",
      c.spaceId,
      j.id,
      i.fromMs,
      i.toMs,
      i.speaker,
      i.text,
      c.user.id,
      now(),
    );
    changed(c, j, 'audio.words_added', { fromMs: i.fromMs, toMs: i.toMs });
    return fresh(c, j.id);
  });

  r.add(audio.putSegment, { guard: { feature: AUD.words, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    editable(j);
    checkTimes(j, i.fromMs, i.toMs);
    const s = c.app.db.one<SegRow>('SELECT * FROM audio_segments WHERE id=? AND job_id=?', Number(c.params.seg), j.id);
    if (!s) throw new HttpError(404, 'That stretch is not here.', 'not_found');
    if (s.version !== i.version)
      throw new HttpError(409, 'Someone changed these words meanwhile. Open them again to see the change.', 'conflict');
    // Changing who speaks is feature 44; the words and times are 43.
    if (s.speaker !== i.speaker) may(c, AUD.speakers, 'correct');
    const before = JSON.stringify({ fromMs: s.from_ms, toMs: s.to_ms, speaker: s.speaker, text: s.text });
    const after = JSON.stringify({ fromMs: i.fromMs, toMs: i.toMs, speaker: i.speaker, text: i.text });
    if (before !== after)
      c.app.db.tx(() => {
        c.app.db.run(
          "UPDATE audio_segments SET from_ms=?, to_ms=?, speaker=?, text=?, source='person', confidence=NULL, version=version+1, by=?, at=? WHERE id=? AND version=?",
          i.fromMs,
          i.toMs,
          i.speaker,
          i.text,
          c.user.id,
          now(),
          s.id,
          i.version,
        );
        c.app.db.run(
          'INSERT INTO audio_edits(space_id,segment_id,old,new,by,at) VALUES(?,?,?,?,?,?)',
          c.spaceId,
          s.id,
          before,
          after,
          c.user.id,
          now(),
        );
        changed(c, j, 'audio.words_fixed', { segment: s.id });
      });
    return fresh(c, j.id);
  });

  r.add(audio.delSegment, { guard: { feature: AUD.words, action: 'correct' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    editable(j);
    if (c.app.db.run('DELETE FROM audio_segments WHERE id=? AND job_id=?', Number(c.params.seg), j.id) === 0)
      throw new HttpError(404, 'That stretch is not here.', 'not_found');
    changed(c, j, 'audio.words_removed', { segment: Number(c.params.seg) });
    return fresh(c, j.id);
  });

  r.add(audio.history, { guard: { feature: AUD.words, action: 'view' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    const s = c.app.db.one<{ id: number }>('SELECT id FROM audio_segments WHERE id=? AND job_id=?', Number(c.params.seg), j.id);
    if (!s) throw new HttpError(404, 'That stretch is not here.', 'not_found');
    return {
      edits: c.app.db
        .all<{ old: string; new: string; by: string; at: string }>(
          "SELECT e.old, e.new, COALESCE(u.name,'Someone') AS by, e.at FROM audio_edits e LEFT JOIN users u ON u.id=e.by WHERE e.segment_id=? ORDER BY e.id DESC",
          s.id,
        )
        .map((e) => ({ old: e.old, new: e.new, by: e.by, at: e.at })),
    };
  });

  r.add(audio.speaker, { guard: { feature: AUD.speakers, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    editable(j);
    const names = Object.fromEntries(Object.entries(Speakers.parse(JSON.parse(j.speakers))).filter(([k]) => k !== i.label));
    if (i.name) names[i.label] = i.name;
    c.app.db.run('UPDATE audio_jobs SET speakers=? WHERE id=?', JSON.stringify(names), j.id);
    changed(c, j, 'audio.speaker_named', { label: i.label });
    return fresh(c, j.id);
  });

  r.add(audio.chapters, { guard: { feature: AUD.chapters, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    editable(j);
    for (const ch of i.chapters) checkTimes(j, ch.fromMs, ch.toMs);
    const list = [...i.chapters].sort((a, b) => a.fromMs - b.fromMs);
    c.app.db.run('UPDATE audio_jobs SET chapters=? WHERE id=?', JSON.stringify(list), j.id);
    changed(c, j, 'audio.chapters_set', { chapters: list.length });
    return fresh(c, j.id);
  });

  r.add(audio.autoChapters, { guard: { feature: AUD.chapters, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    editable(j);
    const segs = c.app.db.all<SegRow>('SELECT from_ms,to_ms,speaker,text FROM audio_segments WHERE job_id=? ORDER BY from_ms', j.id);
    if (!segs.length)
      throw new HttpError(
        422,
        'Type some words first: chapters are made from the pauses between them and from who speaks.',
        'validation_failed',
      );
    const list = chaptersFrom(
      segs.map((s) => ({ fromMs: s.from_ms, toMs: s.to_ms, speaker: s.speaker, text: s.text })),
      { pauseMs: i.pauseMs, silences: measuresOf(j)?.silences ?? [] },
    );
    c.app.db.run('UPDATE audio_jobs SET chapters=? WHERE id=?', JSON.stringify(list), j.id);
    changed(c, j, 'audio.chapters_by_rules', { chapters: list.length });
    return fresh(c, j.id);
  });

  r.add(audio.addMark, { guard: { feature: AUD.names, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    editable(j);
    checkTimes(j, i.fromMs, i.toMs);
    // The evidence is the words typed for that stretch of time, kept as they were when the mark was made.
    const quote = c.app.db
      .all<{ text: string }>(
        'SELECT text FROM audio_segments WHERE job_id=? AND from_ms<? AND to_ms>? ORDER BY from_ms',
        j.id,
        i.toMs,
        i.fromMs,
      )
      .map((s) => s.text)
      .join(' ')
      .slice(0, 1000);
    c.app.db.run(
      'INSERT INTO audio_marks(space_id,job_id,kind,value,from_ms,to_ms,quote,by,at) VALUES(?,?,?,?,?,?,?,?,?)',
      c.spaceId,
      j.id,
      i.kind,
      i.value,
      i.fromMs,
      i.toMs,
      quote,
      c.user.id,
      now(),
    );
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'audio.marked',
      target: j.id,
      detail: { kind: i.kind },
      rid: c.rid,
    });
    return fresh(c, j.id);
  });

  r.add(audio.delMark, { guard: { feature: AUD.names, action: 'correct' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    if (c.app.db.run('DELETE FROM audio_marks WHERE id=? AND job_id=?', Number(c.params.mark), j.id) === 0)
      throw new HttpError(404, 'That mark is not here.', 'not_found');
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'audio.unmarked', target: j.id, rid: c.rid });
    return fresh(c, j.id);
  });

  r.add(audio.catalogue, { guard: { feature: AUD.words, action: 'correct' } }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    c.app.db.run('UPDATE audio_jobs SET catalogue=?, updated=? WHERE id=?', JSON.stringify(i), now(), j.id);
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'audio.catalogue', target: j.id, rid: c.rid });
    return fresh(c, j.id);
  });

  r.add(audio.approve, { guard: { feature: AUD.words, action: 'approve' } }, async (c) => {
    const j = load(c, c.params.id ?? '');
    if (j.status !== 'needs_review') throw new HttpError(409, 'Only a transcript waiting for a check can be approved.', 'conflict');
    if (!j.n) throw new HttpError(422, 'There are no words to approve yet.', 'validation_failed');
    c.app.db.run(
      "UPDATE audio_jobs SET status='done', approved_by=?, approved_at=?, updated=? WHERE id=? AND status='needs_review'",
      c.user.id,
      now(),
      now(),
      j.id,
    );
    audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action: 'audio.approved', target: j.id, rid: c.rid });
    return fresh(c, j.id);
  });

  r.add(audio.export, { guard: { feature: AUD.subtitles, action: 'export' }, raw: true }, async (c, i) => {
    const j = load(c, c.params.id ?? '');
    const job = out(c, j, 'studio');
    const names = job.speakers;
    const segs: (ExportSeg & { source: string })[] = job.list.map((s) => ({ ...s, speakerName: s.speaker ? (names[s.speaker] ?? null) : null }));
    const draft = job.status !== 'done';
    const title = `${j.file_name}${draft ? ' (draft: not approved yet)' : ''}`;
    const body =
      i.format === 'srt'
        ? toSrt(segs)
        : i.format === 'vtt'
          ? toVtt(segs)
          : i.format === 'txt'
            ? toTxt(segs, title)
            : `${JSON.stringify(
                {
                  job_id: j.id,
                  file_id: j.file_id,
                  page: 1,
                  function: 'speech_to_text',
                  status: job.status === 'done' ? 'done' : 'needs_review',
                  output: {
                    segments: segs.map((s) => ({
                      from_ms: s.fromMs,
                      to_ms: s.toMs,
                      speaker: s.speaker,
                      speaker_name: s.speakerName,
                      text: s.text,
                      confidence: s.confidence,
                      typed_by_person: s.source === 'person',
                    })),
                    chapters: job.chapters.map((ch) => ({ from_ms: ch.fromMs, to_ms: ch.toMs, title: ch.title })),
                    marks: job.marks.map((m) => ({ kind: m.kind, value: m.value, from_ms: m.fromMs, to_ms: m.toMs, quote: m.quote })),
                  },
                  source: { file: j.file_name, from_ms: 0, to_ms: lengthOf(j) },
                  engine: { kind: 'none', model: 'typed by a person', version: '1' },
                  draft,
                },
                null,
                2,
              )}\n`;
    const bytes = Buffer.from(body, 'utf8');
    audit(c.app.db, {
      space: c.spaceId,
      actor: c.user.id,
      role: c.actor.baseRole,
      action: 'audio.exported',
      target: j.id,
      detail: { format: i.format },
      rid: c.rid,
    });
    const mime = { srt: 'application/x-subrip', vtt: 'text/vtt', txt: 'text/plain', json: 'application/json' }[i.format];
    const base = j.file_name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[^A-Za-z0-9 ._-]/g, '_') || 'recording';
    c.res.writeHead(200, {
      ...securityHeaders(token(9), c.app.cfg),
      'Content-Type': `${mime}; charset=utf-8`,
      'Content-Disposition': `attachment; filename="${base}.${i.format}"`,
      'Content-Length': String(bytes.length),
      'Cache-Control': 'no-store',
    });
    c.res.end(bytes);
  });

  r.add(audio.search, { guard: { feature: AUD.jump, action: 'view' } }, async (c, i) => {
    const first = i.q.toLowerCase().split(/\s+/)[0] ?? '';
    const rows = c.app.db.all<{
      id: number;
      job_id: string;
      file_id: string;
      file_name: string;
      from_ms: number;
      to_ms: number;
      text: string;
    }>(
      `SELECT s.id, s.job_id, j.file_id, f.name AS file_name, s.from_ms, s.to_ms, s.text FROM audio_segments s JOIN audio_jobs j ON j.id=s.job_id JOIN files f ON f.id=j.file_id
       WHERE s.space_id=? AND j.space_id=? AND j.status<>'cancelled' AND instr(lower(s.text), ?)>0 ${i.fileId ? 'AND j.file_id=?' : ''} ORDER BY j.created DESC, s.from_ms LIMIT 2000`,
      c.spaceId,
      c.spaceId,
      first,
      ...(i.fileId ? [i.fileId] : []),
    );
    const seen = new Map<string, boolean>();
    const visible = (fileId: string): boolean => {
      let v = seen.get(fileId);
      if (v === undefined) {
        const f = c.app.db.one<FileRow>('SELECT * FROM files WHERE id=?', fileId);
        v = !!f && fileVisible(c.app, c.actor, f);
        seen.set(fileId, v);
      }
      return v;
    };
    const hits = findIn(
      rows.filter((x) => visible(x.file_id)).map((x) => ({ ...x, fromMs: x.from_ms })),
      i.q,
    ).slice(0, 50);
    return {
      hits: hits.map((h) => ({
        jobId: h.job_id,
        fileId: h.file_id,
        fileName: h.file_name,
        segmentId: h.id,
        fromMs: h.from_ms,
        toMs: h.to_ms,
        text: h.text,
      })),
    };
  });
}
