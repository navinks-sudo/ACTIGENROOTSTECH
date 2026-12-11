// The Restorer interface (Module 3) that the page run (Module 1) and the photo tools call: evaluate(ref, profile) and restore(ref, profile,
// options). The caller passes a reference, never the bytes. "stub" changes nothing; "http" calls the restoration service, which reads the
// original itself from the file id and the organisation. Nothing here ever claims a copy was made unless the service sent its picture.
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import {
  Evaluation,
  RestoreDecision,
  RestoreLabel,
  RestoreRef,
  type AppliedStep,
  type EngineInfo,
  type Profile,
  type Report,
  type RestoreOptions,
  type RestoreOut,
} from '../../shared/contract/restoration.ts';
import type { Config } from './config.ts';
import type { App } from './context.ts';
import { now } from './db.ts';
import { detect } from './sniff.ts';

/** The service is switched off, cannot be reached or says it is down: keep the original and flag the page. */
export class EngineDown extends Error {}
/** The service answered with something that cannot be used (or refused the file): keep the original and say why. */
export class EngineBadOutput extends Error {}

export interface Restored extends RestoreOut {
  /** The cleaned picture, only when the decision is enhanced. */
  image: { bytes: Buffer; ext: 'png' | 'jpg' } | null;
}
export interface Restorer {
  readonly engine: EngineInfo;
  evaluate(ref: RestoreRef, profile: Profile, org: string): Promise<Evaluation>;
  restore(ref: RestoreRef, profile: Profile, options: RestoreOptions, org: string): Promise<Restored>;
}

const NOTHING: Evaluation = { score: null, problems: [], measures: {} };
/** RESTORER=stub (day one): measures nothing, and gives back the original, labelled Original. */
export const passThrough: Restorer = {
  engine: { kind: 'stub', model: 'Pass-through', version: '1' },
  evaluate: () => Promise.resolve(NOTHING),
  restore: (ref) =>
    Promise.resolve({
      ref: { ...ref, of: 'original' },
      decision: 'skipped',
      label: 'Original',
      report: {
        before: NOTHING,
        after: null,
        attempts: 0,
        steps: [],
        warnings: [],
        reason: 'Not connected: no restorer is set up, so nothing was changed.',
        engine: passThrough.engine,
      },
      image: null,
    }),
};

// The service's own reply shapes (shared contract: {ok, data} or {ok:false, error}), read leniently and turned into this app's report.
const Envelope = z.union([
  z.object({ ok: z.literal(true), data: z.unknown() }),
  z.object({ ok: z.literal(false), error: z.object({ code: z.string(), message: z.string().default('') }) }),
]);
const Score = z.union([z.number(), z.object({ score: z.number().nullable() })]).nullable();
const scoreOf = (s: z.infer<typeof Score> | undefined): number | null => {
  const v = typeof s === 'number' ? s : (s?.score ?? null);
  return v === null ? null : Math.max(0, Math.min(100, Math.round(v)));
};
const SvcEval = z.object({
  score: z.number().nullable(),
  problems: z
    .array(z.union([z.string().max(300), z.object({ problem: z.string().max(40) }).loose()]))
    .max(20)
    .default([]),
  measures: z.record(z.string().max(40), z.number()).default({}),
});
const SvcRun = z.object({
  image_asset_id: z.string().max(200).nullable().optional(),
  ref: RestoreRef.partial().optional(),
  decision: RestoreDecision,
  label: RestoreLabel,
  report: z
    .object({
      before: Score.optional(),
      after: Score.optional(),
      attempts: z.number().int().min(0).max(100).default(0),
      steps: z
        .array(z.union([z.string().max(200), z.object({ op: z.string().max(40) }).loose()]))
        .max(60)
        .default([]),
      warnings: z.array(z.string().max(300)).max(20).default([]),
      reason: z.string().max(500).default(''),
    })
    .default({ attempts: 0, steps: [], warnings: [], reason: '' }),
  engine: z
    .object({ model: z.string().max(80), version: z.string().max(40) })
    .partial()
    .optional(),
});
const toEvaluation = (e: z.infer<typeof SvcEval>): Evaluation => ({
  score: scoreOf(e.score),
  problems: e.problems.map((p) =>
    typeof p === 'string'
      ? { key: p.slice(0, 40), words: p, value: null, over: true }
      : { key: p.problem, words: p.problem, value: null, over: true },
  ),
  measures: e.measures,
});

/** RESTORER=http: the restoration service (POST /v1/restoration/evaluate and /run, GET /v1/restoration/assets/{id}). */
export function httpRestorer(url: string, token: string, timeoutMs = 90_000): Restorer {
  const engine: EngineInfo = { kind: 'http', model: 'Restoration service', version: '1' };
  const send = async (path: string, org: string, body?: unknown): Promise<Response> => {
    let res: Response;
    try {
      res = await fetch(`${url}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          'x-org-id': org,
          'x-request-id': crypto.randomUUID(),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new EngineDown('The restoring engine could not be reached.');
    }
    if (res.status === 503 || res.status === 502 || res.status === 504)
      throw new EngineDown('The restoring engine is not working right now.');
    return res;
  };
  const data = async (res: Response): Promise<unknown> => {
    const env = Envelope.safeParse(await res.json().catch(() => null));
    if (!env.success) throw new EngineBadOutput('The restoring engine gave an answer that could not be read.');
    if (!env.data.ok) {
      if (env.data.error.code === 'ENGINE_DOWN') throw new EngineDown('The restoring engine is not working right now.');
      throw new EngineBadOutput(
        env.data.error.code === 'UNREADABLE_FILE'
          ? 'The restoring engine could not read this file.'
          : `The restoring engine refused it (${env.data.error.code.slice(0, 40)}).`,
      );
    }
    return env.data.data;
  };
  const self: Restorer = {
    engine,
    evaluate: async (ref, profile, org) => {
      const r = SvcEval.safeParse(await data(await send('/v1/restoration/evaluate', org, { ...ref, profile })));
      if (!r.success) throw new EngineBadOutput('The restoring engine gave measures that could not be read.');
      return toEvaluation(r.data);
    },
    restore: async (ref, profile, options, org) => {
      const r = SvcRun.safeParse(await data(await send('/v1/restoration/run', org, { ...ref, profile, options })));
      if (!r.success) throw new EngineBadOutput('The restoring engine gave a result that could not be read.');
      const s = r.data;
      // a copy is claimed only with its picture in hand; Original is never paired with a new picture
      if ((s.decision === 'enhanced') !== (s.label !== 'Original'))
        throw new EngineBadOutput('The restoring engine gave a label that does not match its decision.');
      let image: Restored['image'] = null;
      if (s.decision === 'enhanced') {
        if (!s.image_asset_id) throw new EngineBadOutput('The restoring engine said it made a copy but sent no picture.');
        const res = await send(`/v1/restoration/assets/${encodeURIComponent(s.image_asset_id)}`, org);
        const bytes = Buffer.from(await res.arrayBuffer());
        const kind = res.ok ? detect(bytes.subarray(0, 16)) : null;
        if (!kind || (kind.ext !== 'png' && kind.ext !== 'jpg'))
          throw new EngineBadOutput('The restoring engine sent a picture that could not be opened.');
        image = { bytes, ext: kind.ext };
      }
      const steps = s.report.steps.map((x, i): AppliedStep => {
        const [op = 'step', ...rest] = typeof x === 'string' ? x.split(/\s+/) : [x.op];
        return {
          seq: i + 1,
          op: op.slice(0, 40),
          params: rest.length ? { value: rest.join(' ').slice(0, 80) } : {},
          engine: (s.engine?.model ?? engine.model).slice(0, 80),
          version: (s.engine?.version ?? engine.version).slice(0, 40),
          ms: 0,
          confidence: null,
          kept: true,
          attempt: 1,
          score: null,
        };
      });
      const report: Report = {
        before: { score: scoreOf(s.report.before), problems: [], measures: {} },
        after: s.report.after === undefined ? null : { score: scoreOf(s.report.after), problems: [], measures: {} },
        attempts: s.report.attempts,
        steps,
        warnings:
          s.label === 'Restored with AI'
            ? ['Made with an AI model: check the marked areas before use.', ...s.report.warnings]
            : s.report.warnings,
        reason: s.report.reason,
        engine: {
          kind: 'http',
          model: (s.engine?.model ?? engine.model).slice(0, 80),
          version: (s.engine?.version ?? engine.version).slice(0, 40),
        },
      };
      return {
        ref: { ...ref, of: s.decision === 'enhanced' ? 'restored' : 'original' },
        decision: s.decision,
        label: s.label,
        report,
        image,
      };
    },
  };
  return self;
}

export const makeRestorer = (cfg: Config): Restorer =>
  cfg.restorer.kind === 'http' ? httpRestorer(cfg.restorer.url, cfg.restorer.token) : passThrough;

// ---------------------------------------------------------------- results kept beside the original (the original is never written to)

export interface RestorationRow {
  id: string;
  space_id: string;
  file_id: string;
  page: number;
  job_id: string | null;
  profile: string;
  source: string;
  decision: string;
  label: string;
  report: string;
  options: string;
  image: string | null;
  review: string | null;
  review_note: string;
  reviewed_by: string | null;
  created_by: string;
  created: string;
}
export const resultId = (): string => `res_${randomUUID().replaceAll('-', '')}`;
/** restored/{space}/{file}/{result}/{page}.png, under the data folder; the stored original stays where it is. */
export const imagePath = (app: App, rel: string): string => join(app.cfg.dataDir, rel);

export async function keepResult(
  app: App,
  o: {
    space: string;
    fileId: string;
    page: number;
    jobId: string | null;
    profile: Profile;
    source: 'pipeline' | 'browser' | 'engine';
    out: Pick<RestoreOut, 'decision' | 'label' | 'report'>;
    options: RestoreOptions;
    image: { bytes: Buffer; ext: string } | null;
    review: 'pending' | null;
    by: string;
  },
): Promise<RestorationRow> {
  const id = resultId();
  let rel: string | null = null;
  if (o.image) {
    rel = join('restored', o.space, o.fileId, id, `${o.page}.${o.image.ext}`);
    await mkdir(dirname(imagePath(app, rel)), { recursive: true });
    await writeFile(imagePath(app, rel), o.image.bytes, { flag: 'wx' });
  }
  app.db.run(
    'INSERT INTO restorations(id,space_id,file_id,page,job_id,profile,source,decision,label,report,options,image,review,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    id,
    o.space,
    o.fileId,
    o.page,
    o.jobId,
    o.profile,
    o.source,
    o.out.decision,
    o.out.label,
    JSON.stringify(o.out.report),
    JSON.stringify(o.options),
    rel,
    o.review,
    o.by,
    now(),
  );
  const row = app.db.one<RestorationRow>('SELECT * FROM restorations WHERE id=?', id);
  if (!row) throw new Error('The result was not saved.');
  return row;
}
/** What a file kind is cleaned as. A picture of a page is a document (the safer rules) unless it was added as a photo. */
export const profileFor = (kind: string): Profile => (kind === 'photo' ? 'photo' : kind === 'film' ? 'film_frame' : 'document');
