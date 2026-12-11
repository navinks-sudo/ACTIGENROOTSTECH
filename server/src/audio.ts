// The audio worker (Module 4). Each recording's job moves one step at a time: preparing, improving, transcribing (one five-minute piece per
// turn, so a stopped worker resumes at the unfinished piece), speakers, joining. Only what can really be done here does anything: the server
// reads and measures WAV files itself, chooses the filters the measures ask for, cuts the pieces and makes chapters by rules. No speech or
// speaker engine is connected, so no words are ever written by a machine; a person types them.
import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { z } from 'zod';
import { AUDIO_STATE_WORDS, AUDIO_WORKING, AudioState, Measures, Settings } from '../../shared/contract/audio.ts';
import { chaptersFrom, FILTER_WORDS, filtersFor, measure, piecesOf, readWav, type Filter } from '../../shared/audioText.ts';
import type { App } from './context.ts';
import { token } from './crypto.ts';
import { now } from './db.ts';
import { filePath, type FileRow } from './files.ts';
import { detect, isUtf8 } from './sniff.ts';

export const AUDIO_LEASE_MS = 90_000;
export const AUDIO_BACKOFF_MS = [10_000, 60_000, 300_000] as const;
/** shortcut: WAV files over 200 MB are not read into memory to be measured; their length still comes from the browser. Stream them to change this. */
const MEASURE_MAX_BYTES = 200 * 1024 * 1024;

/** The adapter a speech engine plugs into (the specification's class Engine). None is connected in this build. */
export interface SpeechEngine {
  readonly kind: 'none' | 'local' | 'paid';
  readonly name: string;
  readonly version: string;
  readonly connected: boolean;
  transcribe(p: { path: string; mime: string; fromMs: number; toMs: number | null; languages: string[] }): Promise<{
    segments: { fromMs: number; toMs: number; text: string; confidence: number }[];
  }>;
}
export const noSpeech: SpeechEngine = {
  kind: 'none',
  name: 'none',
  version: '',
  connected: false,
  transcribe: () => Promise.reject(new Error('No speech engine is connected')),
};
export const NOT_HEARD =
  'Speech to words: not connected. No speech engine is switched on, so nothing was written down. Type the words as you listen; a checker approves them.';

export interface AudioJobRow {
  id: string;
  space_id: string;
  file_id: string;
  batch_id: string | null;
  status: string;
  settings: string;
  catalogue: string | null;
  duration_ms: number | null;
  given_ms: number | null;
  measures: string | null;
  measured_by: string | null;
  filters: string;
  improve_note: string;
  film: number;
  speakers: string;
  chapters: string;
  attempts: number;
  run_after: number;
  lease_until: number | null;
  lease_owner: string | null;
  reason: string;
  failed_step: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_by: string;
  created: string;
  updated: string;
}
interface Outcome {
  to: AudioState;
  reason?: string;
  set?: Record<string, string | number | null>;
}
const WORKING = AUDIO_WORKING.map((s) => `'${s}'`).join(',');
export const settingsOf = (j: AudioJobRow): z.infer<typeof Settings> => Settings.catch(Settings.parse({})).parse(JSON.parse(j.settings));
export const measuresOf = (j: AudioJobRow): z.infer<typeof Measures> | null => {
  if (!j.measures) return null;
  const r = Measures.safeParse(JSON.parse(j.measures));
  return r.success ? r.data : null;
};

function readHead(path: string): Buffer {
  const fd = openSync(path, 'r');
  try {
    const b = Buffer.alloc(65536);
    return b.subarray(0, readSync(fd, b, 0, b.length, 0));
  } finally {
    closeSync(fd);
  }
}
const isMissing = (e: unknown): boolean => e instanceof Error && 'code' in e && e.code === 'ENOENT';
/** The code the specification gives a damaged file. The job stops: trying again cannot help. */
export const UNREADABLE = 'UNREADABLE_FILE';

async function step(app: App, j: AudioJobRow, f: FileRow | undefined, speech: SpeechEngine): Promise<Outcome> {
  const state = AudioState.parse(j.status);
  if (state === 'queued') return { to: 'preparing', reason: '' };
  if (!f || f.status !== 'active') return { to: 'failed', reason: 'The file was removed, so it was not opened.' };
  const path = filePath(app, f.space_id, f.id);
  const s = settingsOf(j);
  switch (state) {
    case 'preparing': {
      let head: Buffer;
      try {
        head = readHead(path);
      } catch (e) {
        if (isMissing(e)) return { to: 'failed', reason: 'The stored file cannot be found, so it was not opened.' };
        throw e;
      }
      const det = detect(head, (b) => isUtf8(b.length >= 65536 ? b.subarray(0, b.length - 4) : b));
      if (!det || det.mime !== f.mime || (det.kind !== 'tape' && det.kind !== 'film'))
        return { to: 'failed', reason: `${UNREADABLE}: the file cannot be read as sound. The original is kept as it was.` };
      const set: Outcome['set'] = { film: det.kind === 'film' ? 1 : 0, duration_ms: j.given_ms };
      if (det.ext === 'wav') {
        const size = statSync(path).size;
        if (size <= MEASURE_MAX_BYTES) {
          const wav = readWav(readFileSync(path));
          if (!wav || wav.samples.length === 0)
            return {
              to: 'failed',
              reason: `${UNREADABLE}: the sound inside this WAV file cannot be read. The original is kept as it was.`,
            };
          set.duration_ms = wav.durationMs;
          set.measures = JSON.stringify(measure(wav.samples, wav.rate));
          set.measured_by = 'server';
        }
      }
      return { to: 'improving', reason: '', set };
    }
    case 'improving': {
      const m = measuresOf(j);
      let note: string;
      let asked: Filter[] = [];
      if (s.improve === 'off') note = 'Improving was switched off for this job. The original is used.';
      else if (!m) note = 'Not measured on the server (only WAV files are read here), so no filter was chosen. The original is used.';
      else {
        asked = filtersFor(m);
        note = asked.length
          ? `Not connected: no sound filter tool is installed, so the original is used. The measures ask for: ${asked.map((a) => FILTER_WORDS[a]).join('; ')}.`
          : 'The measures are within normal limits, so nothing needed improving. The original is used.';
      }
      // The pieces are cut here, once; a worker that stops later resumes at the first piece not done.
      app.db.run('DELETE FROM audio_pieces WHERE job_id=?', j.id);
      for (const p of piecesOf(j.duration_ms))
        app.db.run(
          "INSERT INTO audio_pieces(job_id,space_id,piece,from_ms,to_ms,status) VALUES(?,?,?,?,?,'queued')",
          j.id,
          j.space_id,
          p.piece,
          p.fromMs,
          p.toMs,
        );
      return { to: 'transcribing', reason: '', set: { filters: JSON.stringify(asked), improve_note: note } };
    }
    case 'transcribing': {
      const p = app.db.one<{ piece: number; from_ms: number; to_ms: number | null }>(
        "SELECT piece,from_ms,to_ms FROM audio_pieces WHERE job_id=? AND status='queued' ORDER BY piece LIMIT 1",
        j.id,
      );
      if (!p) return { to: 'speakers', reason: '' };
      if (!speech.connected) {
        app.db.run("UPDATE audio_pieces SET status='not_connected' WHERE job_id=? AND piece=?", j.id, p.piece);
        return { to: 'transcribing', reason: NOT_HEARD };
      }
      const got = await speech.transcribe({ path, mime: f.mime, fromMs: p.from_ms, toMs: p.to_ms, languages: s.languages });
      // Only words inside this piece and inside the file are kept; the overlap with the piece before is heard there already.
      const prevEnd = app.db.one<{ to_ms: number | null }>(
        'SELECT to_ms FROM audio_pieces WHERE job_id=? AND piece=?',
        j.id,
        p.piece - 1,
      )?.to_ms;
      const end = p.to_ms ?? j.duration_ms ?? Number.MAX_SAFE_INTEGER;
      // The words and "this piece is done" are saved together, so a worker stopped half-way never keeps a piece's words twice.
      app.db.tx(() => {
        for (const g of got.segments) {
          const from = Math.max(p.from_ms, Math.round(g.fromMs));
          const to = Math.min(end, Math.round(g.toMs));
          if (!g.text.trim() || to <= from || (prevEnd != null && from < prevEnd)) continue;
          app.db.run(
            "INSERT INTO audio_segments(space_id,job_id,piece,from_ms,to_ms,speaker,text,confidence,source,by,at) VALUES(?,?,?,?,?,NULL,?,?,'engine',?,?)",
            j.space_id,
            j.id,
            p.piece,
            from,
            to,
            g.text.trim().slice(0, 2000),
            Math.max(0, Math.min(1, g.confidence)),
            speech.name,
            now(),
          );
        }
        app.db.run("UPDATE audio_pieces SET status='done' WHERE job_id=? AND piece=?", j.id, p.piece);
      });
      return { to: 'transcribing', reason: '' };
    }
    case 'speakers':
      // Speakers add-on: off or not connected. The words are still delivered, with no speaker.
      return { to: 'joining', reason: '' };
    case 'joining': {
      const segs = app.db.all<{
        from_ms: number;
        to_ms: number;
        speaker: string | null;
        text: string;
        confidence: number | null;
        source: string;
      }>('SELECT from_ms,to_ms,speaker,text,confidence,source FROM audio_segments WHERE job_id=? ORDER BY from_ms', j.id);
      const set: Outcome['set'] = {};
      if (segs.length && j.chapters === '[]')
        set.chapters = JSON.stringify(
          chaptersFrom(
            segs.map((x) => ({ fromMs: x.from_ms, toMs: x.to_ms, speaker: x.speaker, text: x.text })),
            { silences: measuresOf(j)?.silences ?? [] },
          ),
        );
      const heard = app.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM audio_pieces WHERE job_id=? AND status='done'", j.id)?.n ?? 0;
      if (heard === 0) return { to: 'needs_review', reason: NOT_HEARD, set };
      if (segs.length === 0) return { to: 'done', reason: 'No speech was heard, so no words were written.', set };
      const low = segs.filter((x) => (x.confidence ?? 1) < 0.7).length;
      return low > 0
        ? {
            to: 'needs_review',
            reason: `${low} ${low === 1 ? 'stretch was' : 'stretches were'} heard with low confidence. A person must check.`,
            set,
          }
        : { to: 'needs_review', reason: 'Written by the speech engine. A person checks before it is approved.', set };
    }
    default:
      throw new Error(`No step for ${state}`);
  }
}

export type AudioFault = (j: AudioJobRow) => Error | null;
const workerName = `a-${process.pid}-${token(6)}`;

/**
 * Moves due audio jobs one step each. A job is due when it is in a working state, its wait is over and no live lease holds it; a lease
 * left by a worker that stopped runs out after 90 seconds and the job is taken over where it was. Returns the steps taken.
 */
export async function audioTick(
  app: App,
  o: { owner?: string; limit?: number; speech?: SpeechEngine; fault?: AudioFault } = {},
): Promise<number> {
  const owner = o.owner ?? workerName;
  const speech = o.speech ?? noSpeech;
  let done = 0;
  while (done < (o.limit ?? 200)) {
    const t = app.clock();
    const j = app.db.one<AudioJobRow>(
      `SELECT * FROM audio_jobs WHERE status IN (${WORKING}) AND run_after<=? AND (lease_until IS NULL OR lease_until<=?) ORDER BY run_after, rowid LIMIT 1`,
      t,
      t,
    );
    if (!j) break;
    done++;
    if (
      app.db.run(
        'UPDATE audio_jobs SET lease_until=?, lease_owner=? WHERE id=? AND status=? AND (lease_until IS NULL OR lease_until<=?)',
        t + AUDIO_LEASE_MS,
        owner,
        j.id,
        j.status,
        t,
      ) === 0
    )
      continue;
    const f = app.db.one<FileRow>('SELECT * FROM files WHERE id=? AND space_id=?', j.file_id, j.space_id);
    try {
      const fault = o.fault?.(j);
      if (fault) throw fault;
      const r = await step(app, j, f, speech);
      apply(app, j, owner, r);
    } catch {
      const attempts = j.attempts + 1;
      const wait = AUDIO_BACKOFF_MS[attempts - 1];
      const words = AUDIO_STATE_WORDS[AudioState.parse(j.status)].toLowerCase();
      if (wait === undefined)
        app.db.run(
          "UPDATE audio_jobs SET status='failed', failed_step=?, attempts=?, reason=?, lease_until=NULL, lease_owner=NULL, updated=? WHERE id=? AND lease_owner=? AND status=?",
          j.status,
          attempts,
          `Stopped at "${words}": it went wrong ${attempts} times. Retry starts again at this step; pieces already done are kept.`,
          now(),
          j.id,
          owner,
          j.status,
        );
      else
        app.db.run(
          'UPDATE audio_jobs SET attempts=?, run_after=?, reason=?, lease_until=NULL, lease_owner=NULL, updated=? WHERE id=? AND lease_owner=? AND status=?',
          attempts,
          app.clock() + wait,
          `Something went wrong at "${words}". Trying again in ${wait >= 60_000 ? `${wait / 60_000} min` : `${wait / 1000} s`}.`,
          now(),
          j.id,
          owner,
          j.status,
        );
    }
  }
  return done;
}

const COLUMNS = new Set(['film', 'duration_ms', 'measures', 'measured_by', 'filters', 'improve_note', 'chapters']);
function apply(app: App, j: AudioJobRow, owner: string, r: Outcome): void {
  const set = Object.entries(r.set ?? {}).filter(([k]) => COLUMNS.has(k));
  // the lease and the old state must still hold: a job cancelled meanwhile stays cancelled
  app.db.run(
    `UPDATE audio_jobs SET status=?, reason=COALESCE(?,reason), attempts=0, run_after=?, lease_until=NULL, lease_owner=NULL, updated=?${set.map(([k]) => `, ${k}=?`).join('')}
     WHERE id=? AND lease_owner=? AND status=?`,
    r.to,
    r.reason ?? null,
    app.clock(),
    now(),
    ...set.map(([, v]) => v),
    j.id,
    owner,
    j.status,
  );
}

/** How far a job has got, 0 to 100: the steps before words count 20, the pieces 60, the rest 20. */
export function progressOf(app: App, j: { id: string; status: string }): number {
  const s = AudioState.catch('failed').parse(j.status);
  if (s === 'done' || s === 'needs_review') return 100;
  const before = { queued: 0, preparing: 5, improving: 15 } as const;
  if (s === 'queued' || s === 'preparing' || s === 'improving') return before[s];
  const p = app.db.one<{ all: number; left: number }>(
    "SELECT COUNT(*) AS 'all', SUM(CASE WHEN status='queued' THEN 1 ELSE 0 END) AS left FROM audio_pieces WHERE job_id=?",
    j.id,
  );
  const share = p && p.all > 0 ? (p.all - (p.left ?? 0)) / p.all : 0;
  if (s === 'transcribing') return Math.round(20 + 60 * share);
  if (s === 'speakers') return 85;
  if (s === 'joining') return 92;
  return Math.round(20 + 60 * share); // failed or cancelled: where it stopped
}

/** Runs the audio worker in the server every two seconds. Returns a stop function. */
export function startAudioWorker(app: App, every = 2000): () => void {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    audioTick(app)
      .catch((e: unknown) =>
        console.error(JSON.stringify({ msg: 'audio worker problem', error: e instanceof Error ? e.message : 'unknown' })),
      )
      .finally(() => (running = false));
  }, every);
  timer.unref();
  return () => clearInterval(timer);
}
