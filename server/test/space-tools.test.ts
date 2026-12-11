// Recording (6, 7), "On this day" (143), Connect your systems (157), Your own brand (158), Connect your AI and the AI key (160, 161).
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { z } from 'zod';
import { open } from '../src/crypto.ts';
import { checkLogo, monthDay } from '../src/routes/spaceTools.ts';
import { call, newSpace, person, PNG, start, upload, type Harness, type Person } from './harness.ts';

const SOUND_WEBM = Buffer.concat([
  Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]),
  Buffer.alloc(40),
  Buffer.from('A_OPUS'),
  Buffer.alloc(200),
]);
const b64 = (s: string | Buffer): string => Buffer.from(s).toString('base64');

describe('space tools', () => {
  let h: Harness;
  let space: string;
  let other: string;
  let owner: Person;
  let member: Person;
  let viewer: Person;
  let stranger: Person;
  before(async () => {
    h = await start();
    space = newSpace(h, 'individual');
    other = newSpace(h, 'individual');
    owner = await person(h, space, 'Admin', 'Olive Owner');
    member = await person(h, space, 'Operator');
    viewer = await person(h, space, 'Viewer');
    stranger = await person(h, other, 'Admin');
  });
  after(() => h.close());
  const auditText = (): string =>
    h.app.db
      .all<{ action: string; detail: string }>('SELECT action,detail FROM audit')
      .map((a) => `${a.action} ${a.detail}`)
      .join('\n');

  it('reads month and day from typed dates, never from a year alone', () => {
    assert.deepEqual(monthDay('1890-12-10'), [12, 10]);
    assert.deepEqual(monthDay('10 Dec 1890'), [12, 10]);
    assert.deepEqual(monthDay('December 10, 1890'), [12, 10]);
    assert.equal(monthDay('1890'), null);
    assert.equal(monthDay('abt 1890'), null);
  });

  it('6 and 7: a recording from the browser is saved as a tape; a Viewer cannot record', async () => {
    const r = await upload(h, member, 7, 'Wedding.webm', SOUND_WEBM);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(z.object({ file: z.object({ kind: z.string() }) }).parse(r.body).file.kind, 'tape');
    assert.equal((await upload(h, member, 6, 'Talk.webm', SOUND_WEBM)).status, 200);
    assert.equal((await upload(h, viewer, 6, 'Talk.webm', SOUND_WEBM)).status, 403);
  });

  it('143: the preview uses today’s dated records, leaves out anyone who might be alive, and sending says not connected', async () => {
    const d = new Date();
    const md = `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    await call(h, owner, 'POST', '/api/people', { name: 'Ada Walsh', born: `1871-${md}`, died: '1950' });
    await call(h, owner, 'POST', '/api/people', { name: 'Young Walsh', born: `2001-${md}` });
    const f = z
      .object({ file: z.object({ id: z.string() }) })
      .parse((await upload(h, owner, 1, 'old.png', PNG, { 'x-living': 'no' })).body);
    h.app.db.run('UPDATE files SET created=? WHERE id=?', `2019-${md}T10:00:00.000Z`, f.file.id);
    const Out = z.object({
      settings: z.object({ on: z.boolean(), recipients: z.array(z.string()) }),
      members: z.array(z.object({ id: z.string() })),
      preview: z.object({ items: z.array(z.object({ kind: z.string(), title: z.string() })) }),
      mail: z.object({ connected: z.boolean() }),
    });
    const got = Out.parse((await call(h, owner, 'GET', '/api/on-this-day')).body);
    const titles = got.preview.items.map((i) => i.title).join(' | ');
    assert.match(titles, /Ada Walsh was born/);
    assert.match(titles, /old\.png was added/);
    assert.doesNotMatch(titles, /Young Walsh/);
    assert.equal(got.mail.connected, true);
    assert.equal((await call(h, viewer, 'GET', '/api/on-this-day')).status, 200, 'a Viewer may see the preview');
    assert.equal((await call(h, viewer, 'PUT', '/api/on-this-day', { on: true, day: 'monday', recipients: [] })).status, 403);
    assert.equal(
      (await call(h, owner, 'PUT', '/api/on-this-day', { on: true, day: 'monday', recipients: [stranger.id] })).status,
      400,
      'only people in the space',
    );
    assert.equal((await call(h, owner, 'PUT', '/api/on-this-day', { on: true, day: 'someday', recipients: [] })).status, 400);
    const saved = await call(h, owner, 'PUT', '/api/on-this-day', { on: true, day: 'monday', recipients: [viewer.id, viewer.id] });
    assert.equal(saved.status, 200);
    assert.deepEqual(Out.parse((await call(h, owner, 'GET', '/api/on-this-day')).body).settings.recipients, [viewer.id]);
    const sent = z
      .object({ sent: z.boolean(), reason: z.string() })
      .parse((await call(h, owner, 'POST', '/api/on-this-day/send', {})).body);
    // a test run keeps mail in the local mailbox, so the try reaches the chosen person
    assert.equal(sent.sent, true);
    assert.equal(sent.reason, 'Sent to 1 of 1.');
    assert.match(auditText(), /onthisday\.sent/);
    assert.equal(h.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM mail_outbox WHERE recipient=?', viewer.email)?.n, 1);
    const theirs = Out.parse((await call(h, stranger, 'GET', '/api/on-this-day')).body);
    assert.equal(theirs.settings.on, false, 'another space keeps its own settings');
    assert.equal(theirs.preview.items.length, 0, 'and sees none of these records');
  });

  it('157: https only, the secret is shown once and sealed, a test is recorded as not sent, other spaces see nothing', async () => {
    assert.equal((await call(h, member, 'GET', '/api/webhooks')).status, 403, 'a Member does not see it');
    assert.equal((await call(h, owner, 'POST', '/api/webhooks', { url: 'http://example.org/in', events: ['file.added'] })).status, 400);
    assert.equal((await call(h, owner, 'POST', '/api/webhooks', { url: 'https://example.org/in', events: [] })).status, 400);
    assert.equal(
      (await call(h, owner, 'POST', '/api/webhooks', { url: 'https://a:b@example.org/in', events: ['file.added'] })).status,
      400,
    );
    assert.equal((await call(h, owner, 'POST', '/api/webhooks', { url: 'https://example.org/in', events: ['bogus'] })).status, 400);
    const made = await call(h, owner, 'POST', '/api/webhooks', { url: 'https://example.org/in', events: ['file.added', 'page.checked'] });
    assert.equal(made.status, 200);
    const { hook, secret } = z.object({ hook: z.object({ id: z.string() }), secret: z.string() }).parse(made.body);
    assert.match(secret, /^whsec_/);
    const stored = h.app.db.one<{ secret: string }>('SELECT secret FROM webhooks WHERE id=?', hook.id)?.secret ?? '';
    assert.notEqual(stored, secret);
    assert.equal(open(h.app.cfg.dataKey, stored), secret, 'sealed with the data key');
    const list = await call(h, owner, 'GET', '/api/webhooks');
    assert.ok(!JSON.stringify(list.body).includes(secret), 'the list never carries the secret');
    assert.ok(!JSON.stringify(list.body).includes(stored));
    const test = z
      .object({ attempt: z.object({ sent: z.boolean(), reason: z.string() }) })
      .parse((await call(h, owner, 'POST', `/api/webhooks/${hook.id}/test`, {})).body);
    assert.equal(test.attempt.sent, false);
    assert.match(test.attempt.reason, /Not sent/);
    assert.equal(
      z.object({ attempts: z.array(z.unknown()) }).parse((await call(h, owner, 'GET', '/api/webhooks')).body).attempts.length,
      1,
    );
    assert.equal(z.object({ hooks: z.array(z.unknown()) }).parse((await call(h, stranger, 'GET', '/api/webhooks')).body).hooks.length, 0);
    assert.equal((await call(h, stranger, 'POST', `/api/webhooks/${hook.id}/test`, {})).status, 404);
    assert.equal((await call(h, stranger, 'DELETE', `/api/webhooks/${hook.id}`)).status, 404);
    assert.ok(!auditText().includes(secret));
    assert.equal((await call(h, owner, 'DELETE', `/api/webhooks/${hook.id}`)).status, 200);
    assert.equal(h.app.db.one('SELECT 1 AS x FROM webhook_attempts WHERE webhook_id=?', hook.id), undefined);
  });

  it('158: the colour must stay readable, the logo must be a safe picture, and only the Owner changes it', async () => {
    assert.equal((await call(h, owner, 'PUT', '/api/brand', { name: 'Walsh family', accent: '#ffee00' })).status, 400, 'too light');
    assert.equal((await call(h, owner, 'PUT', '/api/brand', { name: 'Walsh family', accent: '#050505' })).status, 400, 'too dark');
    assert.equal((await call(h, owner, 'PUT', '/api/brand', { name: 'Walsh family', accent: 'teal' })).status, 400);
    assert.equal((await call(h, member, 'PUT', '/api/brand', { name: 'X', accent: null })).status, 403);
    assert.equal((await call(h, owner, 'PUT', '/api/brand', { name: 'Walsh family', accent: '#0e6a62' })).status, 200);
    const Brand = z.object({ name: z.string(), accent: z.string().nullable(), logo: z.string().nullable() });
    assert.deepEqual(Brand.parse((await call(h, viewer, 'GET', '/api/brand')).body), {
      name: 'Walsh family',
      accent: '#0e6a62',
      logo: null,
    });
    assert.equal(Brand.parse((await call(h, stranger, 'GET', '/api/brand')).body).name, '', 'another space has its own');
    const bad = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    for (const svg of [
      bad,
      '<svg onload="x()"/>',
      '<svg><image href="https://x.test/a.png"/></svg>',
      '<svg><a href="javascript:x"/></svg>',
    ])
      assert.equal((await call(h, owner, 'PUT', '/api/brand/logo', { data: b64(svg) })).status, 400, svg);
    assert.equal((await call(h, owner, 'PUT', '/api/brand/logo', { data: b64('just text') })).status, 400);
    const good = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="url(#g)"/></svg>';
    const svgOut = Brand.parse((await call(h, owner, 'PUT', '/api/brand/logo', { data: b64(good) })).body);
    assert.match(svgOut.logo ?? '', /^data:image\/svg\+xml;base64,/);
    const pngOut = Brand.parse((await call(h, owner, 'PUT', '/api/brand/logo', { data: b64(PNG) })).body);
    assert.match(pngOut.logo ?? '', /^data:image\/png;base64,/);
    assert.equal((await call(h, member, 'DELETE', '/api/brand/logo')).status, 403);
    assert.equal(Brand.parse((await call(h, owner, 'DELETE', '/api/brand/logo')).body).logo, null);
    assert.ok('problem' in checkLogo(Buffer.alloc(200_000, 0x20)), 'too large');
    assert.match(auditText(), /brand\.changed/);
  });

  it('160 and 161: the key is sealed, never sent back (last four only), can be replaced and removed, and nothing is called', async () => {
    const KEY = 'sk-test-0123456789abcdefWXYZ';
    const Ai = z.object({
      provider: z.string(),
      endpoint: z.string(),
      key: z.object({ last4: z.string() }).nullable(),
      connected: z.boolean(),
      reason: z.string(),
    });
    assert.equal((await call(h, member, 'GET', '/api/ai-settings')).status, 403);
    assert.equal((await call(h, viewer, 'PUT', '/api/ai-settings/key', { key: KEY })).status, 403);
    assert.equal((await call(h, owner, 'PUT', '/api/ai-settings', { provider: 'anthropic', endpoint: 'http://x.test' })).status, 400);
    assert.equal((await call(h, owner, 'PUT', '/api/ai-settings', { provider: 'robots', endpoint: '' })).status, 400);
    const set = Ai.parse(
      (await call(h, owner, 'PUT', '/api/ai-settings', { provider: 'own_server', endpoint: 'https://ai.example.org/v1' })).body,
    );
    assert.equal(set.connected, false);
    assert.match(set.reason, /does not call outside AI services/);
    assert.equal((await call(h, owner, 'PUT', '/api/ai-settings/key', { key: 'short' })).status, 400);
    const saved = await call(h, owner, 'PUT', '/api/ai-settings/key', { key: KEY });
    assert.equal(saved.status, 200);
    assert.ok(!JSON.stringify(saved.body).includes(KEY));
    assert.equal(Ai.parse(saved.body).key?.last4, 'WXYZ');
    const raw = h.app.db.one<{ value: string }>("SELECT value FROM space_settings WHERE space_id=? AND key='ai.key'", space)?.value ?? '';
    assert.ok(!raw.includes(KEY), 'not kept in plain text');
    const sealed = z.object({ sealed: z.string() }).parse(JSON.parse(raw)).sealed;
    assert.equal(open(h.app.cfg.dataKey, sealed), KEY);
    const got = await call(h, owner, 'GET', '/api/ai-settings');
    assert.ok(!JSON.stringify(got.body).includes(KEY));
    assert.equal(Ai.parse(got.body).provider, 'own_server');
    assert.equal(Ai.parse((await call(h, stranger, 'GET', '/api/ai-settings')).body).key, null, 'another space has no key');
    assert.equal(Ai.parse((await call(h, owner, 'PUT', '/api/ai-settings/key', { key: 'sk-other-key-9876' })).body).key?.last4, '9876');
    assert.equal(Ai.parse((await call(h, owner, 'DELETE', '/api/ai-settings/key')).body).key, null);
    assert.equal((await call(h, owner, 'DELETE', '/api/ai-settings/key')).status, 404);
    assert.ok(!auditText().includes(KEY));
    assert.match(auditText(), /ai\.key_saved[\s\S]*ai\.key_removed/);
  });
});
