// The mail adapter: the SMTP client against a fake SMTP server made with node:net, the local mailbox, and production without SMTP.
import assert from 'node:assert/strict';
import { createServer, type Server, type Socket } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { loadConfig } from '../src/config.ts';
import { dotStuff, mime, smtpSend } from '../src/mail.ts';
import { call, start, STRONG, type Harness } from './harness.ts';

interface Got {
  lines: string[];
  data: string;
  auth: string[];
}
/** A fake SMTP server: says hello, offers the given AUTH methods, takes one message. `silent` never greets (for the time-out). */
function fakeSmtp(o: { auth: string; silent?: boolean; refuseRcpt?: boolean }): Promise<{ server: Server; port: number; got: Got[] }> {
  const got: Got[] = [];
  const server = createServer((s: Socket) => {
    const g: Got = { lines: [], data: '', auth: [] };
    got.push(g);
    if (o.silent) return;
    let buf = '';
    let inData = false;
    let login = 0;
    const say = (l: string): void => void s.write(`${l}\r\n`);
    say('220 fake.test ESMTP');
    s.on('data', (d) => {
      buf += d.toString('utf8');
      for (;;) {
        if (inData) {
          const end = buf.indexOf('\r\n.\r\n');
          if (end < 0) return;
          g.data = buf.slice(0, end);
          buf = buf.slice(end + 5);
          inData = false;
          say('250 queued');
          continue;
        }
        const i = buf.indexOf('\r\n');
        if (i < 0) return;
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        g.lines.push(line);
        if (login === 1) {
          g.auth.push(Buffer.from(line, 'base64').toString());
          login = 2;
          say('334 UGFzc3dvcmQ6');
        } else if (login === 2) {
          g.auth.push(Buffer.from(line, 'base64').toString());
          login = 0;
          say('235 ok');
        } else if (line.startsWith('EHLO')) {
          s.write(`250-fake.test\r\n250-SIZE 1000000\r\n250 AUTH ${o.auth}\r\n`);
        } else if (line.startsWith('AUTH PLAIN ')) {
          g.auth.push(Buffer.from(line.slice(11), 'base64').toString());
          say('235 ok');
        } else if (line === 'AUTH LOGIN') {
          login = 1;
          say('334 VXNlcm5hbWU6');
        } else if (line.startsWith('MAIL FROM:')) say('250 ok');
        else if (line.startsWith('RCPT TO:')) say(o.refuseRcpt ? '550 no such person' : '250 ok');
        else if (line === 'DATA') {
          inData = true;
          say('354 go on');
        } else if (line === 'QUIT') {
          say('221 bye');
          s.end();
        } else say('502 what');
      }
    });
  });
  return new Promise((res) =>
    server.listen(0, '127.0.0.1', () => {
      const a = server.address();
      res({ server, port: typeof a === 'object' && a ? a.port : 0, got });
    }),
  );
}
const cfgFor = (port: number) => ({
  secure: false,
  host: '127.0.0.1',
  port,
  user: 'mailer',
  pass: 'p@ss:word',
  from: 'no-reply@actigen.test',
});
const msg = {
  to: 'ada@example.test',
  subject: 'Héllo there',
  text: 'Line one\n.starts with a dot\nhttps://x.test/verify/abc',
  html: '<p>Hi</p>',
};
const decodePart = (data: string, type: string): string => {
  const part = data.split(/\r\n--actigen-[0-9a-f]+/).find((p) => p.includes(`Content-Type: ${type}`)) ?? '';
  return Buffer.from(part.split('\r\n\r\n')[1] ?? '', 'base64').toString('utf8');
};

describe('SMTP client', () => {
  it('sends with AUTH PLAIN: MAIL FROM, RCPT TO, DATA, and a multipart/alternative message', async () => {
    const f = await fakeSmtp({ auth: 'PLAIN LOGIN' });
    try {
      await smtpSend(cfgFor(f.port), msg, 'app.test');
      const g = f.got[0];
      assert.ok(g);
      assert.deepEqual(g.auth, ['\0mailer\0p@ss:word']);
      assert.ok(g.lines.includes('EHLO app.test'));
      assert.ok(g.lines.includes('MAIL FROM:<no-reply@actigen.test>'));
      assert.ok(g.lines.includes('RCPT TO:<ada@example.test>'));
      assert.match(g.data, /Content-Type: multipart\/alternative; boundary=/);
      assert.match(g.data, /Subject: =\?UTF-8\?B\?/);
      assert.equal(decodePart(g.data, 'text/plain'), msg.text);
      assert.equal(decodePart(g.data, 'text/html'), msg.html);
      assert.ok(g.lines.includes('QUIT'));
    } finally {
      f.server.close();
    }
  });
  it('uses AUTH LOGIN when that is all the server offers', async () => {
    const f = await fakeSmtp({ auth: 'LOGIN' });
    try {
      await smtpSend(cfgFor(f.port), msg, 'app.test');
      assert.deepEqual(f.got[0]?.auth, ['mailer', 'p@ss:word']);
    } finally {
      f.server.close();
    }
  });
  it('fails on a refused recipient and on a silent server (time-out)', async () => {
    const f = await fakeSmtp({ auth: 'PLAIN', refuseRcpt: true });
    const g = await fakeSmtp({ auth: 'PLAIN', silent: true });
    try {
      await assert.rejects(smtpSend(cfgFor(f.port), msg, 'app.test'), /RCPT TO refused \(550\)/);
      await assert.rejects(smtpSend(cfgFor(g.port), msg, 'app.test', 200), /timed out/);
    } finally {
      f.server.close();
      g.server.close();
    }
  });
  it('dot-stuffs lines that start with a dot, and keeps CRLF line ends in the message', () => {
    assert.equal(dotStuff('.a\r\nb\r\n.c\r\n..d'), '..a\r\nb\r\n..c\r\n...d');
    const m = mime('no-reply@actigen.test', msg);
    assert.ok(!/[^\r]\n/.test(m), 'bare LF found');
    assert.match(m, /^From: ACTIGEN <no-reply@actigen.test>\r\n/);
  });
});

describe('mail settings', () => {
  const base = { ACTIGEN_ENV: 'test', ACTIGEN_DATA_KEY: Buffer.alloc(32, 1).toString('base64') };
  it('reads smtp:// and smtps:// addresses and refuses half a setup or a bad address', () => {
    const c = loadConfig({
      ...base,
      ACTIGEN_SMTP_URL: 'smtp://u%40x:s%3Acret@mail.example.org',
      ACTIGEN_MAIL_FROM: 'no-reply@example.org',
    });
    assert.deepEqual(c.mail, {
      secure: false,
      host: 'mail.example.org',
      port: 587,
      user: 'u@x',
      pass: 's:cret',
      from: 'no-reply@example.org',
    });
    assert.equal(loadConfig({ ...base, ACTIGEN_SMTP_URL: 'smtps://mail.example.org', ACTIGEN_MAIL_FROM: 'a@b.org' }).mail?.port, 465);
    assert.throws(() => loadConfig({ ...base, ACTIGEN_SMTP_URL: 'smtp://mail.example.org' }), /set together/);
    assert.throws(
      () => loadConfig({ ...base, ACTIGEN_SMTP_URL: 'http://mail.example.org', ACTIGEN_MAIL_FROM: 'a@b.org' }),
      /ACTIGEN_SMTP_URL/,
    );
    assert.throws(
      () => loadConfig({ ...base, ACTIGEN_SMTP_URL: 'smtp://m.example.org', ACTIGEN_MAIL_FROM: 'nobody' }),
      /ACTIGEN_MAIL_FROM/,
    );
  });
});

describe('where mail goes', () => {
  let test: Harness;
  let prod: Harness;
  let smtp: Harness;
  let fake: Awaited<ReturnType<typeof fakeSmtp>>;
  before(async () => {
    fake = await fakeSmtp({ auth: 'PLAIN' });
    test = await start();
    prod = await start({ ACTIGEN_ENV: 'production', ACTIGEN_PUBLIC_ORIGIN: 'https://app.example.org', ACTIGEN_COOKIE_SECURE: '1' });
    smtp = await start({ ACTIGEN_SMTP_URL: `smtp://mailer:pw@127.0.0.1:${fake.port}`, ACTIGEN_MAIL_FROM: 'no-reply@actigen.test' });
  });
  after(async () => {
    await test.close();
    await prod.close();
    await smtp.close();
    fake.server.close();
  });
  it('test mode keeps mail in the local mailbox, readable at /api/dev/mail', async () => {
    assert.deepEqual((await call(test, null, 'GET', '/api/auth/options')).body, { mail: 'outbox', localMailbox: true });
    await call(test, null, 'POST', '/api/auth/signup', {
      name: 'Ada Byrne',
      email: 'ada@example.test',
      password: STRONG,
      accountType: 'individual',
      terms: true,
      termsVersion: '2026-12',
      news: false,
    });
    const box = (await call(test, null, 'GET', '/api/dev/mail')).body as { messages: { to: string; subject: string; text: string }[] };
    assert.equal(box.messages[0]?.to, 'ada@example.test');
    assert.match(box.messages[0]?.text ?? '', /\/verify\//);
  });
  it('production without SMTP says e-mail is not set up, and the mailbox does not exist', async () => {
    assert.deepEqual((await call(prod, null, 'GET', '/api/auth/options')).body, { mail: 'off', localMailbox: false });
    const r = await call(prod, null, 'POST', '/api/auth/forgot', { email: 'x@example.test' });
    assert.equal(r.status, 503);
    assert.equal((r.body as { error: string }).error, 'E-mail is not set up.');
    assert.equal((await call(prod, null, 'GET', '/api/dev/mail')).status, 404);
  });
  it('with SMTP set, mail goes to the server and not to the mailbox', async () => {
    smtp.app.db.run("INSERT INTO users(id,email,name,role,pass_hash,created) VALUES('u1','known@example.test','Known','Admin','x','now')");
    assert.equal((await call(smtp, null, 'POST', '/api/auth/forgot', { email: 'known@example.test' })).status, 200);
    assert.equal(smtp.app.db.one<{ n: number }>('SELECT COUNT(*) AS n FROM mail_outbox')?.n, 0);
    const sent = fake.got.at(-1);
    assert.ok(sent?.lines.includes('RCPT TO:<known@example.test>'));
    assert.match(decodePart(sent?.data ?? '', 'text/plain'), /\/reset\/[A-Za-z0-9_-]{40,}/);
    assert.equal((await call(smtp, null, 'GET', '/api/dev/mail')).status, 404);
  });
});
