import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Name, Text } from '../schema.ts';

// ACTIGEN Module 1, per-project settings: what a project expects (languages, record types, meta tags and their rules), kept as numbered
// versions so two people cannot overwrite each other, and so every result says which settings it was made with.

const LANG_CODES = [
  'en',
  'hi',
  'ml',
  'ta',
  'kn',
  'te',
  'bn',
  'mr',
  'pa',
  'gu',
  'ur',
  'ga',
  'cy',
  'la',
  'fr',
  'de',
  'es',
  'pt',
  'it',
  'nl',
  'pl',
] as const;
export const Lang = z.enum(LANG_CODES);
export type Lang = z.infer<typeof Lang>;
export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English',
  hi: 'Hindi',
  ml: 'Malayalam',
  ta: 'Tamil',
  kn: 'Kannada',
  te: 'Telugu',
  bn: 'Bengali',
  mr: 'Marathi',
  pa: 'Punjabi',
  gu: 'Gujarati',
  ur: 'Urdu',
  ga: 'Irish',
  cy: 'Welsh',
  la: 'Latin',
  fr: 'French',
  de: 'German',
  es: 'Spanish',
  pt: 'Portuguese',
  it: 'Italian',
  nl: 'Dutch',
  pl: 'Polish',
};
export const DOC_TYPES = [
  'baptism',
  'birth',
  'marriage',
  'death',
  'census',
  'will',
  'deed',
  'letter',
  'register',
  'certificate',
  'newspaper',
  'other',
] as const;
export const DocType = z.enum(DOC_TYPES);
export const TAG_TYPES = ['person', 'date', 'place', 'text', 'number'] as const;
export const TagType = z.enum(TAG_TYPES);

/** A date as people write it on old records: a year, a year and month, or a full date. */
export const DateText = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, 'Write a year like 1901, or 1901-04-12.');
export const TagDef = z.object({ name: Text(40).min(1), type: TagType, required: z.boolean() });
export type TagDef = z.infer<typeof TagDef>;

/** One piece of a "looks like" pattern: so many digits, so many letters, or some fixed characters. No raw regular expressions. */
export const PatternPart = z.discriminatedUnion('part', [
  z.object({ part: z.literal('digits'), min: z.number().int().min(1).max(20), max: z.number().int().min(1).max(20) }),
  z.object({ part: z.literal('letters'), min: z.number().int().min(1).max(20), max: z.number().int().min(1).max(20) }),
  z.object({ part: z.literal('text'), text: Text(10).min(1) }),
]);
export type PatternPart = z.infer<typeof PatternPart>;
export const Rule = z.discriminatedUnion('kind', [
  z.object({ tag: Text(40).min(1), kind: z.literal('required') }),
  z.object({ tag: Text(40).min(1), kind: z.literal('not_after_today') }),
  z.object({ tag: Text(40).min(1), kind: z.literal('date_between'), from: DateText, to: DateText }),
  z.object({ tag: Text(40).min(1), kind: z.literal('one_of'), values: z.array(Text(60).min(1)).min(1).max(50) }),
  z.object({ tag: Text(40).min(1), kind: z.literal('matches'), parts: z.array(PatternPart).min(1).max(10) }),
]);
export type Rule = z.infer<typeof Rule>;
export const RULE_KINDS = ['required', 'not_after_today', 'date_between', 'one_of', 'matches'] as const;

const SettingsShape = z.object({
  languages: z.array(Lang).max(10).default([]),
  target_language: Lang.nullable().default(null),
  doc_types: z.array(DocType).max(DOC_TYPES.length).default([]),
  tags: z.array(TagDef).max(30).default([]),
  rules: z.array(Rule).max(60).default([]),
  auto_start: z.boolean().default(false),
  /** The saved workflow a new upload starts when auto_start is on. */
  workflow_id: Id.nullable().default(null),
});
export const ProjectSettings = SettingsShape.superRefine((s, ctx) => {
  const names = new Map(s.tags.map((t) => [t.name.toLowerCase(), t] as const));
  if (names.size !== s.tags.length) ctx.addIssue({ code: 'custom', message: 'Two tags have the same name.' });
  if (new Set(s.languages).size !== s.languages.length) ctx.addIssue({ code: 'custom', message: 'A language is listed twice.' });
  for (const r of s.rules) {
    const t = names.get(r.tag.toLowerCase());
    if (!t) {
      ctx.addIssue({ code: 'custom', message: `A rule is for the tag "${r.tag}", which is not in the list of tags.` });
      continue;
    }
    if ((r.kind === 'not_after_today' || r.kind === 'date_between') && t.type !== 'date')
      ctx.addIssue({ code: 'custom', message: `The tag "${r.tag}" is not a date, so a date rule cannot be used on it.` });
    if (r.kind === 'date_between' && r.from > r.to)
      ctx.addIssue({ code: 'custom', message: 'The first date of "between" must come first.' });
    if (r.kind === 'matches')
      for (const p of r.parts)
        if (p.part !== 'text' && p.min > p.max)
          ctx.addIssue({ code: 'custom', message: 'In a "looks like" rule, the smaller number must come first.' });
  }
});
export type ProjectSettings = z.infer<typeof ProjectSettings>;
export const DEFAULT_SETTINGS: ProjectSettings = {
  languages: [],
  target_language: null,
  doc_types: [],
  tags: [],
  rules: [],
  auto_start: false,
  workflow_id: null,
};

export const SettingsOut = z.object({
  /** 0 means nobody has saved settings for this project yet. */
  version: z.number().int(),
  settings: ProjectSettings,
  by: z.string().nullable(),
  at: Iso.nullable(),
  may: z.object({ edit: z.boolean(), reason: z.string() }),
  /** Saved workflows to choose from (only for someone who may change the settings), and the name of the chosen one. */
  workflows: z.array(z.object({ id: Id, name: z.string() })),
  workflowName: z.string().nullable(),
});
export type SettingsOut = z.infer<typeof SettingsOut>;

export const Box = z
  .object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().min(0.01).max(1), h: z.number().min(0.01).max(1) })
  .refine((b) => b.x + b.w <= 1.000001 && b.y + b.h <= 1.000001, 'The box must stay on the page.');
export type Box = z.infer<typeof Box>;
export const TagValue = z.object({
  tag: z.string(),
  value: z.string(),
  box: Box.nullable(),
  by: z.string(),
  at: Iso,
  /** The settings version this value was saved under. */
  version: z.number().int(),
  /** Rules this value does not meet, in plain words. */
  problems: z.array(z.string()),
});
export type TagValue = z.infer<typeof TagValue>;
export const TagPage = z.object({
  fileId: Id,
  fileName: z.string(),
  /** Only a picture file can show its page so a box can be drawn on it. */
  picture: z.boolean(),
  page: z.number().int(),
  values: z.array(TagValue),
  missing: z.array(z.object({ tag: z.string(), reason: z.string() })),
});
export type TagPage = z.infer<typeof TagPage>;
export const TagProblem = z.object({
  fileId: Id,
  fileName: z.string(),
  page: z.number().int(),
  tag: z.string(),
  kind: z.enum(['missing', 'rule']),
  /** Plain words, e.g. "Missing: nobody has filled this in yet ...". */
  reason: z.string(),
});
/**
 * Where one step of a run is: waiting (not reached yet), working (an engine job is on it), person (waiting for someone in Review), done,
 * not_connected (it needs an engine and none is connected: nothing was made), skipped (a condition went past it, or it was left out),
 * sent_back, stopped, failed. `note` says why in plain words; `to` is where to look (the Review queue, or the export to download).
 */
export const RUN_STEP_STATES = [
  'waiting',
  'working',
  'person',
  'done',
  'not_connected',
  'skipped',
  'sent_back',
  'stopped',
  'failed',
] as const;
export const RunStep = z.object({
  id: z.string(),
  kind: z.string(),
  state: z.enum(RUN_STEP_STATES),
  note: z.string().default(''),
  to: z.string().default(''),
});
export type RunStep = z.infer<typeof RunStep>;
export const RUN_STATUSES = ['queued', 'running', 'waiting', 'done', 'sent_back', 'stopped', 'failed', 'not_connected'] as const;
export const RunOut = z.object({
  id: Id,
  workflowName: z.string(),
  settingsVersion: z.number().int(),
  /** queued, running, waiting (for a person), then done, sent_back or stopped (failed when an engine could not finish). */
  status: z.enum(RUN_STATUSES),
  reason: z.string(),
  trigger: z.enum(['auto', 'manual']),
  fileName: z.string().nullable(),
  steps: z.array(RunStep),
  by: z.string(),
  created: Iso,
});
export type RunOut = z.infer<typeof RunOut>;

export const projects = {
  create: ep(
    'POST',
    '/api/projects',
    z.object({ name: Name, settings: ProjectSettings.optional() }),
    z.object({ project: z.object({ id: Id, name: z.string() }), version: z.number().int() }),
  ),
  settings: ep('GET', '/api/projects/:id/settings', Empty, SettingsOut),
  saveSettings: ep(
    'PUT',
    '/api/projects/:id/settings',
    z.object({ base_version: z.number().int().min(0), settings: ProjectSettings }),
    SettingsOut,
  ),
  history: ep(
    'GET',
    '/api/projects/:id/settings/history',
    Empty,
    z.object({ versions: z.array(z.object({ version: z.number().int(), by: z.string(), at: Iso, settings: ProjectSettings })) }),
  ),
  tags: ep(
    'GET',
    '/api/projects/:id/tags',
    Empty,
    z.object({
      version: z.number().int(),
      tags: z.array(TagDef),
      pages: z.array(TagPage),
      /** Pages left out of the list because it is long. */
      more: z.number().int(),
      may: z.object({ edit: z.boolean() }),
      engine: z.object({ connected: z.boolean(), reason: z.string() }),
    }),
  ),
  saveTag: ep(
    'PUT',
    '/api/projects/:id/tags',
    // an empty value with no box takes the tag off the page
    z.object({ fileId: Id, page: z.number().int().min(1).max(100_000), tag: Text(40).min(1), value: Text(300), box: Box.nullable() }),
    z.object({ value: TagValue.nullable(), problems: z.array(z.string()) }),
  ),
  tagProblems: ep(
    'GET',
    '/api/projects/:id/tag-problems',
    Empty,
    z.object({ version: z.number().int(), problems: z.array(TagProblem), total: z.number().int() }),
  ),
  runs: ep(
    'GET',
    '/api/projects/:id/runs',
    Empty,
    z.object({
      runs: z.array(RunOut),
      /** The workflow the project's settings name, if any: "Run this workflow now" uses it. */
      workflowName: z.string().nullable(),
      may: z.object({ start: z.boolean(), stop: z.boolean() }),
    }),
  ),
  /** Starts the project's workflow for every file already in it that has no run of it going. */
  runNow: ep('POST', '/api/projects/:id/runs', Empty, z.object({ started: z.number().int(), going: z.number().int() })),
  stopRun: ep('POST', '/api/projects/:id/runs/:run/stop', Empty, z.object({ run: RunOut })),
  /** The PDF an Export step made. */
  runExport: ep('GET', '/api/projects/:id/runs/:run/export/:step', Empty, z.void()),
};
