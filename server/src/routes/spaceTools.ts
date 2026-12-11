// "On this day" e-mail (143), Connect your systems (157), Your own brand (158), Connect your AI (160), Bring your own AI key (161).
// Settings are kept per space; secrets are sealed with the data key and never sent back. This build makes no outside calls: it says so.
import { letter, mailMode, notify } from '../mail.ts';
import { z } from 'zod';
import { AI_PROVIDERS, DAYS, LOGO_MAX_BYTES, OnThisDaySettings, WEBHOOK_EVENTS, spaceTools } from '../../../shared/contract/spaceTools.ts';
import { audit } from '../audit.ts';
import type { App } from '../context.ts';
import { open, seal, token } from '../crypto.ts';
import { newId, now } from '../db.ts';
import { HttpError } from '../http.ts';
import { isPrivate } from '../privacy.ts';
import type { Ctx, Routes } from '../router.ts';
import { detect, isUtf8 } from '../sniff.ts';

export const MAIL_REASON = 'Not connected: this build has no e-mail service, so nothing was sent.';
export const WEBHOOK_REASON = 'Not sent: this build makes no calls to outside addresses. The attempt is recorded here.';
export const AI_REASON = 'Not connected: this build does not call outside AI services. The choice and the key are kept for later.';

const setting = (app: App, space: string, key: string): string | undefined =>
  app.db.one<{ value: string }>('SELECT value FROM space_settings WHERE space_id=? AND key=?', space, key)?.value;
const put = (app: App, space: string, key: string, value: string): void =>
  void app.db.run(
    'INSERT INTO space_settings(space_id,key,value) VALUES(?,?,?) ON CONFLICT(space_id,key) DO UPDATE SET value=excluded.value',
    space,
    key,
    value,
  );
const drop = (app: App, space: string, key: string): void =>
  void app.db.run('DELETE FROM space_settings WHERE space_id=? AND key=?', space, key);
const json = <S extends z.ZodType>(raw: string | undefined, s: S): z.infer<S> | null => {
  if (!raw) return null;
  const r = s.safeParse(JSON.parse(raw));
  return r.success ? r.data : null;
};
const log = (c: Ctx, action: string, target = '', detail: Record<string, unknown> = {}): void =>
  audit(c.app.db, { space: c.spaceId, actor: c.user.id, role: c.actor.baseRole, action, target, detail, rid: c.rid });

// ---------- "On this day" ----------
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** The month and day a typed date names ("1890-12-10", "10 Dec 1890", "December 10, 1890"), as [month 1-12, day], or null. Years alone give null. */
export function monthDay(s: string): [number, number] | null {
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (iso) return [Number(iso[2]), Number(iso[3])];
  const dm = /\b(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+\d{4}/i.exec(s);
  const md = /\b([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+\d{4}/i.exec(s);
  const pick = dm ? { m: dm[2], d: dm[1] } : md ? { m: md[1], d: md[2] } : null;
  const m = pick ? MONTHS.indexOf((pick.m ?? '').toLowerCase()) + 1 : 0;
  const d = Number(pick?.d ?? 0);
  return m > 0 && d >= 1 && d <= 31 ? [m, d] : null;
}
const yearIn = (s: string): number | null => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : null;
};
const DEFAULT_OTD = { on: false, day: 'sunday' as const, recipients: [] };

/** What today's e-mail would hold: births and deaths on today's date (never anyone who might be alive), and files added on this date in earlier years that nobody alive is in. */
export function onThisDay(
  app: App,
  space: string,
): { date: string; subject: string; items: z.infer<typeof spaceTools.onThisDay.out>['preview']['items'] } {
  const today = new Date(app.clock());
  const [m, d, y] = [today.getUTCMonth() + 1, today.getUTCDate(), today.getUTCFullYear()];
  const date = today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const items: z.infer<typeof spaceTools.onThisDay.out>['preview']['items'] = [];
  const people = app.db.all<{ id: string; name: string; born: string; died: string; deceased: number; minor: number; opened: number }>(
    'SELECT id,name,born,died,deceased,minor,opened FROM people WHERE space_id=? ORDER BY name',
    space,
  );
  for (const p of people) {
    if (isPrivate(app, p, space)) continue;
    for (const kind of ['born', 'died'] as const) {
      const md = monthDay(p[kind]);
      if (md && md[0] === m && md[1] === d)
        items.push({ kind, year: yearIn(p[kind]), title: `${p.name} was ${kind === 'born' ? 'born' : 'died'}`, to: `/app/people/${p.id}` });
    }
  }
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  const files = app.db.all<{ id: string; name: string; created: string }>(
    "SELECT id,name,created FROM files WHERE space_id=? AND status='active' AND living IN ('no','opened') AND substr(created,6,5)=? AND substr(created,1,4)<? ORDER BY created LIMIT 20",
    space,
    `${mm}-${dd}`,
    String(y),
  );
  for (const f of files)
    items.push({ kind: 'file', year: Number(f.created.slice(0, 4)), title: `${f.name} was added`, to: `/app/files/${f.id}` });
  items.sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
  return {
    date,
    subject: `On this day, ${date}: ${items.length} ${items.length === 1 ? 'memory' : 'memories'} from your family archive`,
    items,
  };
}

// ---------- brand ----------
const BrandStore = z.object({ name: z.string(), accent: z.string().nullable() });
const LogoStore = z.object({ mime: z.enum(['image/png', 'image/svg+xml']), data: z.string() });
const brandOf = (app: App, space: string): z.infer<typeof spaceTools.brand.out> => {
  const b = json(app.db.one<{ brand: string }>('SELECT brand FROM spaces WHERE id=?', space)?.brand, BrandStore);
  const logo = json(setting(app, space, 'brand.logo'), LogoStore);
  return { name: b?.name ?? '', accent: b?.accent ?? null, logo: logo ? `data:${logo.mime};base64,${logo.data}` : null };
};
/** Anything in an SVG that could run code or fetch from elsewhere. Such a file is refused, not cleaned. */
const SVG_DANGER =
  /<script|<foreignobject|<iframe|<embed|<object|<image\b|<!entity|<!doctype|\son[a-z]+\s*=|javascript:|data:|@import|(?:xlink:)?href\s*=\s*["']?(?!#)|url\(\s*["']?(?!#)/i;
export function checkLogo(bytes: Buffer): { mime: 'image/png' | 'image/svg+xml' } | { problem: string } {
  if (bytes.length === 0) return { problem: 'That file is empty.' };
  if (bytes.length > LOGO_MAX_BYTES) return { problem: 'That picture is too large. Use one under 100 KB.' };
  if (detect(bytes)?.ext === 'png') return { mime: 'image/png' };
  if (!isUtf8(bytes)) return { problem: 'Use a PNG or SVG picture.' };
  const text = bytes
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart();
  if (!/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(text)) return { problem: 'Use a PNG or SVG picture.' };
  if (SVG_DANGER.test(text))
    return { problem: 'That SVG has parts that could run code or load other files, so it was not used. Save it as a PNG and try again.' };
  return { mime: 'image/svg+xml' };
}

// ---------- AI ----------
const AiStore = z.object({ provider: z.enum(AI_PROVIDERS), endpoint: z.string() });
const KeyStore = z.object({ sealed: z.string(), last4: z.string(), by: z.string(), at: z.string() });
const aiOf = (app: App, space: string): z.infer<typeof spaceTools.ai.out> => {
  const a = json(setting(app, space, 'ai.provider'), AiStore);
  const k = json(setting(app, space, 'ai.key'), KeyStore);
  return {
    provider: a?.provider ?? 'none',
    endpoint: a?.endpoint ?? '',
    key: k ? { last4: k.last4, by: k.by, at: k.at } : null,
    connected: false,
    reason: AI_REASON,
  };
};

// ---------- webhooks ----------
interface HookRow {
  id: string;
  url: string;
  events: string;
  created: string;
}
const Events = z.array(z.enum(WEBHOOK_EVENTS)).catch([]);
const toHook = (h: HookRow): z.infer<typeof spaceTools.addWebhook.out>['hook'] => ({
  id: h.id,
  url: h.url,
  events: Events.parse(JSON.parse(h.events)),
  created: h.created,
});
interface AttemptRow {
  id: number;
  webhook_id: string;
  event: string;
  sent: number;
  reason: string;
  at: string;
}
const toAttempt = (a: AttemptRow): z.infer<typeof spaceTools.testWebhook.out>['attempt'] => ({
  id: a.id,
  webhookId: a.webhook_id,
  event: a.event,
  sent: a.sent === 1,
  reason: a.reason,
  at: a.at,
});
const MAX_HOOKS = 10;

export function spaceToolRoutes(r: Routes): void {
  // 143
  r.add(spaceTools.onThisDay, { guard: { feature: 143, action: 'view' } }, async (c) => ({
    settings: json(setting(c.app, c.spaceId, 'onthisday'), OnThisDaySettings) ?? DEFAULT_OTD,
    members: c.app.db.all<{ id: string; name: string }>(
      "SELECT id,name FROM users WHERE space_id=? AND status='active' ORDER BY name",
      c.spaceId,
    ),
    preview: onThisDay(c.app, c.spaceId),
    mail:
      mailMode(c.app) === 'off'
        ? { connected: false, reason: MAIL_REASON }
        : {
            connected: true,
            reason: 'Try sending now sends today’s e-mail to the people chosen. Sending on a timer each week is not built yet.',
          },
    last: json(setting(c.app, c.spaceId, 'onthisday.last'), z.object({ at: z.string(), sent: z.boolean(), reason: z.string() })),
  }));
  r.add(spaceTools.saveOnThisDay, { guard: { feature: 143, action: 'admin' } }, async (c, i) => {
    const members = new Set(
      c.app.db.all<{ id: string }>("SELECT id FROM users WHERE space_id=? AND status='active'", c.spaceId).map((u) => u.id),
    );
    if (i.recipients.some((id) => !members.has(id))) throw new HttpError(400, 'Only people in this space can receive it.', 'not_member');
    const settings = { on: i.on, day: DAYS.includes(i.day) ? i.day : 'sunday', recipients: [...new Set(i.recipients)] };
    put(c.app, c.spaceId, 'onthisday', JSON.stringify(settings));
    log(c, 'onthisday.settings', 'feature 143', { on: settings.on, day: settings.day, recipients: settings.recipients.length });
    return { settings };
  });
  r.add(spaceTools.sendOnThisDay, { guard: { feature: 143, action: 'admin' } }, async (c) => {
    if (mailMode(c.app) === 'off') {
      const attempt = { at: now(), sent: false, reason: MAIL_REASON };
      put(c.app, c.spaceId, 'onthisday.last', JSON.stringify(attempt));
      log(c, 'onthisday.not_sent', 'feature 143', { reason: 'no e-mail service' });
      return attempt;
    }
    const settings = json(setting(c.app, c.spaceId, 'onthisday'), OnThisDaySettings) ?? DEFAULT_OTD;
    const to = settings.recipients.length
      ? c.app.db.all<{ email: string }>(
          `SELECT email FROM users WHERE space_id=? AND status='active' AND id IN (${settings.recipients.map(() => '?').join(',')})`,
          c.spaceId,
          ...settings.recipients,
        )
      : [];
    const p = onThisDay(c.app, c.spaceId);
    const lines = p.items.length
      ? p.items.map((i) => `${i.year ?? ''} ${i.title}`.trim())
      : ['Nothing in this space falls on today’s date.'];
    let sent = 0;
    for (const r of to)
      if (await notify(c.app, letter(r.email, p.subject, lines, { label: 'Open ACTIGEN', url: `${c.app.cfg.origin}/app/home` }))) sent++;
    const attempt = {
      at: now(),
      sent: sent > 0,
      reason: to.length === 0 ? 'No one is chosen to receive it.' : `Sent to ${sent} of ${to.length}.`,
    };
    put(c.app, c.spaceId, 'onthisday.last', JSON.stringify(attempt));
    log(c, sent > 0 ? 'onthisday.sent' : 'onthisday.not_sent', 'feature 143', { recipients: to.length, sent });
    return attempt;
  });

  // 157
  r.add(spaceTools.webhooks, { guard: { feature: 157, action: 'view' } }, async (c) => ({
    hooks: c.app.db
      .all<HookRow>('SELECT id,url,events,created FROM webhooks WHERE space_id=? ORDER BY created DESC', c.spaceId)
      .map(toHook),
    attempts: c.app.db
      .all<AttemptRow>('SELECT * FROM webhook_attempts WHERE space_id=? ORDER BY id DESC LIMIT 20', c.spaceId)
      .map(toAttempt),
    events: [...WEBHOOK_EVENTS],
    reason: WEBHOOK_REASON,
  }));
  r.add(spaceTools.addWebhook, { guard: { feature: 157, action: 'admin' } }, async (c, i) => {
    const have = c.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM webhooks WHERE space_id=?', c.spaceId)?.n ?? 0;
    if (have >= MAX_HOOKS) throw new HttpError(409, `A space can have ${MAX_HOOKS} addresses. Remove one first.`, 'too_many');
    const secret = `whsec_${token(24)}`;
    const row: HookRow = { id: newId(), url: i.url, events: JSON.stringify([...new Set(i.events)]), created: now() };
    c.app.db.run(
      'INSERT INTO webhooks(id,space_id,url,events,secret,created_by,created) VALUES(?,?,?,?,?,?,?)',
      row.id,
      c.spaceId,
      row.url,
      row.events,
      seal(c.app.cfg.dataKey, secret),
      c.user.id,
      row.created,
    );
    log(c, 'webhook.added', row.id, { host: new URL(i.url).hostname, events: i.events });
    return { hook: toHook(row), secret };
  });
  const hookOf = (c: Ctx): HookRow & { secret: string } => {
    const h = c.app.db.one<HookRow & { secret: string }>(
      'SELECT id,url,events,created,secret FROM webhooks WHERE id=? AND space_id=?',
      c.params.id ?? '',
      c.spaceId,
    );
    if (!h) throw new HttpError(404, 'Not found.', 'not_found');
    return h;
  };
  r.add(spaceTools.removeWebhook, { guard: { feature: 157, action: 'admin' } }, async (c) => {
    const h = hookOf(c);
    c.app.db.run('DELETE FROM webhooks WHERE id=?', h.id);
    log(c, 'webhook.removed', h.id, { host: new URL(h.url).hostname });
    return { ok: true as const };
  });
  r.add(spaceTools.testWebhook, { guard: { feature: 157, action: 'admin' } }, async (c) => {
    const h = hookOf(c);
    open(c.app.cfg.dataKey, h.secret); // the secret must still open with this data key, or the address could never be signed for
    c.app.db.run(
      'INSERT INTO webhook_attempts(webhook_id,space_id,event,sent,reason,by,at) VALUES(?,?,?,?,?,?,?)',
      h.id,
      c.spaceId,
      'test',
      0,
      WEBHOOK_REASON,
      c.user.id,
      now(),
    );
    const row = c.app.db.one<AttemptRow>('SELECT * FROM webhook_attempts WHERE webhook_id=? ORDER BY id DESC LIMIT 1', h.id);
    if (!row) throw new HttpError(500, 'Something went wrong on our side.', 'server');
    log(c, 'webhook.test_not_sent', h.id);
    return { attempt: toAttempt(row) };
  });

  // 158: every signed-in person sees their own space's brand; only the Owner changes it.
  r.add(spaceTools.brand, { guard: { self: true } }, async (c) =>
    c.actor.spaceId ? brandOf(c.app, c.actor.spaceId) : { name: '', accent: null, logo: null },
  );
  r.add(spaceTools.saveBrand, { guard: { feature: 158, action: 'admin' } }, async (c, i) => {
    c.app.db.run('UPDATE spaces SET brand=? WHERE id=?', JSON.stringify({ name: i.name, accent: i.accent }), c.spaceId);
    log(c, 'brand.changed', 'feature 158', { name: i.name, accent: i.accent });
    return brandOf(c.app, c.spaceId);
  });
  r.add(spaceTools.saveLogo, { guard: { feature: 158, action: 'admin' } }, async (c, i) => {
    const bytes = Buffer.from(i.data, 'base64');
    const checked = checkLogo(bytes);
    if ('problem' in checked) throw new HttpError(400, checked.problem, 'bad_logo');
    put(c.app, c.spaceId, 'brand.logo', JSON.stringify({ mime: checked.mime, data: bytes.toString('base64') }));
    log(c, 'brand.logo_changed', 'feature 158', { mime: checked.mime, bytes: bytes.length });
    return brandOf(c.app, c.spaceId);
  });
  r.add(spaceTools.removeLogo, { guard: { feature: 158, action: 'admin' } }, async (c) => {
    drop(c.app, c.spaceId, 'brand.logo');
    log(c, 'brand.logo_removed', 'feature 158');
    return brandOf(c.app, c.spaceId);
  });

  // 160 and 161
  r.add(spaceTools.ai, { guard: { feature: 160, action: 'view' } }, async (c) => aiOf(c.app, c.spaceId));
  r.add(spaceTools.saveAi, { guard: { feature: 160, action: 'admin' } }, async (c, i) => {
    put(c.app, c.spaceId, 'ai.provider', JSON.stringify({ provider: i.provider, endpoint: i.endpoint }));
    log(c, 'ai.provider_changed', 'feature 160', { provider: i.provider, host: i.endpoint ? new URL(i.endpoint).hostname : '' });
    return aiOf(c.app, c.spaceId);
  });
  r.add(spaceTools.saveAiKey, { guard: { feature: 161, action: 'admin' } }, async (c, i) => {
    const last4 = i.key.slice(-4);
    put(c.app, c.spaceId, 'ai.key', JSON.stringify({ sealed: seal(c.app.cfg.dataKey, i.key), last4, by: c.user.name, at: now() }));
    log(c, 'ai.key_saved', 'feature 161', { last4 });
    return aiOf(c.app, c.spaceId);
  });
  r.add(spaceTools.removeAiKey, { guard: { feature: 161, action: 'admin' } }, async (c) => {
    if (!setting(c.app, c.spaceId, 'ai.key')) throw new HttpError(404, 'No key is kept.', 'not_found');
    drop(c.app, c.spaceId, 'ai.key');
    log(c, 'ai.key_removed', 'feature 161');
    return aiOf(c.app, c.spaceId);
  });
}
