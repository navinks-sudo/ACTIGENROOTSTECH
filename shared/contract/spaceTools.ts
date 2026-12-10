// Space settings for five platform features: "On this day" e-mail (143), Connect your systems (157), Your own brand (158),
// Connect your AI (160) and Bring your own AI key (161). Nothing here reaches outside the app: the answers say so.
import { z } from 'zod';
import { ep } from '../api.ts';
import { Empty, Id, Iso, Ok, Text } from '../schema.ts';

// ---------- "On this day" e-mail (143) ----------
export const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export const OnThisDaySettings = z.object({
  on: z.boolean(),
  day: z.enum(DAYS),
  recipients: z.array(Id).max(50),
});
export const OnThisDayItem = z.object({
  kind: z.enum(['born', 'died', 'file']),
  year: z.number().int().nullable(),
  title: z.string(),
  to: z.string(),
});
export const MailState = z.object({ connected: z.boolean(), reason: z.string() });
export const SendAttempt = z.object({ at: Iso, sent: z.boolean(), reason: z.string() });

// ---------- Connect your systems (157) ----------
export const WEBHOOK_EVENTS = ['file.added', 'page.checked', 'person.added', 'share.created', 'export.made'] as const;
export const HttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' && !u.username && !u.password && u.hostname.length > 0;
    } catch {
      return false;
    }
  }, 'Use an address that starts with https://');
export const Webhook = z.object({
  id: Id,
  url: z.string(),
  events: z.array(z.enum(WEBHOOK_EVENTS)),
  created: Iso,
});
export const WebhookAttempt = z.object({
  id: z.number().int(),
  webhookId: Id,
  event: z.string(),
  sent: z.boolean(),
  reason: z.string(),
  at: Iso,
});

// ---------- Your own brand (158) ----------
const HEX = /^#[0-9a-f]{6}$/i;
const channel = (v: number): number => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
/** WCAG contrast between two #rrggbb colours, from 1 to 21. */
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
};
/** The light backgrounds the colour sits on (--paper, --surf, white text on buttons). The dark theme keeps its own colour. */
export const BRAND_BACKGROUNDS = ['#f6f2ea', '#fffdf8', '#ffffff'] as const;
/** Readable on every background (4.5 to 1 or more), and not so dark that links look like plain text (under 15 to 1 on the page). */
export function accentProblem(hex: string): string | null {
  if (!HEX.test(hex)) return 'Use a colour written like #0e6a62.';
  const low = Math.min(...BRAND_BACKGROUNDS.map((b) => contrast(hex, b)));
  if (low < 4.5) return 'That colour is too light: words in it would be hard to read. Pick a darker one.';
  if (contrast(hex, '#f6f2ea') > 15) return 'That colour is too close to black: links would look like plain text. Pick a lighter one.';
  return null;
}
export const Accent = z
  .string()
  .trim()
  .superRefine((v, ctx) => {
    const p = accentProblem(v);
    if (p) ctx.addIssue({ code: 'custom', message: p });
  });
export const Brand = z.object({
  name: z.string(),
  accent: z.string().nullable(),
  /** A data: address of the logo (PNG, or an SVG that passed the check), or null. */
  logo: z.string().nullable(),
});
/** About 100 KB of picture once decoded. */
export const LOGO_MAX_BYTES = 100_000;

// ---------- Connect your AI (160) and Bring your own AI key (161) ----------
export const AI_PROVIDERS = ['none', 'anthropic', 'openai', 'google', 'azure', 'own_server'] as const;
export const AiSettings = z.object({
  provider: z.enum(AI_PROVIDERS),
  endpoint: z.string(),
  /** Only the last four characters are ever sent back. */
  key: z.object({ last4: z.string(), by: z.string(), at: Iso }).nullable(),
  connected: z.literal(false),
  reason: z.string(),
});

export const spaceTools = {
  onThisDay: ep(
    'GET',
    '/api/on-this-day',
    Empty,
    z.object({
      settings: OnThisDaySettings,
      members: z.array(z.object({ id: Id, name: z.string() })),
      preview: z.object({ date: z.string(), subject: z.string(), items: z.array(OnThisDayItem) }),
      mail: MailState,
      last: SendAttempt.nullable(),
    }),
  ),
  saveOnThisDay: ep('PUT', '/api/on-this-day', OnThisDaySettings, z.object({ settings: OnThisDaySettings })),
  sendOnThisDay: ep('POST', '/api/on-this-day/send', Empty, SendAttempt),

  webhooks: ep(
    'GET',
    '/api/webhooks',
    Empty,
    z.object({ hooks: z.array(Webhook), attempts: z.array(WebhookAttempt), events: z.array(z.enum(WEBHOOK_EVENTS)), reason: z.string() }),
  ),
  addWebhook: ep(
    'POST',
    '/api/webhooks',
    z.object({ url: HttpsUrl, events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).max(WEBHOOK_EVENTS.length) }),
    z.object({ hook: Webhook, secret: z.string() }),
  ),
  removeWebhook: ep('DELETE', '/api/webhooks/:id', Empty, Ok),
  testWebhook: ep('POST', '/api/webhooks/:id/test', Empty, z.object({ attempt: WebhookAttempt })),

  brand: ep('GET', '/api/brand', Empty, Brand),
  saveBrand: ep('PUT', '/api/brand', z.object({ name: Text(60), accent: Accent.nullable() }), Brand),
  saveLogo: ep('PUT', '/api/brand/logo', z.object({ data: z.base64().max(140_000) }), Brand),
  removeLogo: ep('DELETE', '/api/brand/logo', Empty, Brand),

  ai: ep('GET', '/api/ai-settings', Empty, AiSettings),
  saveAi: ep(
    'PUT',
    '/api/ai-settings',
    z.object({ provider: z.enum(AI_PROVIDERS), endpoint: z.union([z.literal(''), HttpsUrl]) }),
    AiSettings,
  ),
  saveAiKey: ep('PUT', '/api/ai-settings/key', z.object({ key: Text(500).min(8) }), AiSettings),
  removeAiKey: ep('DELETE', '/api/ai-settings/key', Empty, AiSettings),
};
