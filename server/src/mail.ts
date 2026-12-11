// Sending e-mail. With ACTIGEN_SMTP_URL and ACTIGEN_MAIL_FROM set, mail goes to that SMTP server (a small client written on node:net and
// node:tls: EHLO, STARTTLS when offered, AUTH PLAIN or LOGIN, MAIL FROM, RCPT TO, DATA). Without them, local and test runs keep every message
// in the mail_outbox table, shown at /dev/mail; production refuses with "E-mail is not set up". Message bodies are never written to the log.
import { randomBytes } from 'node:crypto';
import { connect as netConnect, type Socket } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import type { MailConfig } from './config.ts';
import type { App } from './context.ts';
import { now } from './db.ts';
import { HttpError } from './http.ts';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}
export type MailMode = 'smtp' | 'outbox' | 'off';
export const mailMode = (app: App): MailMode => (app.cfg.mail ? 'smtp' : app.cfg.env === 'production' ? 'off' : 'outbox');
export const MAIL_OFF = 'E-mail is not set up.';

/** Sends one message, or stops with a plain reason. */
export async function send(app: App, m: Mail): Promise<void> {
  if (/[\r\n]/.test(m.to + m.subject)) throw new HttpError(400, 'That address cannot be used.', 'bad_address');
  const mode = mailMode(app);
  if (mode === 'off') throw new HttpError(503, MAIL_OFF, 'mail_off');
  if (mode === 'outbox') {
    app.db.run('INSERT INTO mail_outbox(recipient,subject,text,html,at) VALUES(?,?,?,?,?)', m.to, m.subject, m.text, m.html, now());
    return;
  }
  const cfg = app.cfg.mail;
  if (!cfg) throw new HttpError(503, MAIL_OFF, 'mail_off');
  try {
    await smtpSend(cfg, m, new URL(app.cfg.origin).hostname);
  } catch (e) {
    // The recipient and the message are left out: a reset or confirmation link must not reach the log.
    if (app.cfg.env !== 'test')
      console.error(JSON.stringify({ t: now(), mail: 'failed', why: e instanceof Error ? e.message.slice(0, 120) : 'unknown' }));
    throw new HttpError(502, 'The e-mail could not be sent. Please try again in a few minutes.', 'mail_failed');
  }
}
/** For notices that must not stop the action they report (a changed password, an invitation): sent when possible, otherwise skipped. */
export async function notify(app: App, m: Mail): Promise<boolean> {
  if (mailMode(app) === 'off') return false;
  try {
    await send(app, m);
    return true;
  } catch {
    return false;
  }
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** One plain message with an optional button link, as text and as simple HTML. */
export function letter(to: string, subject: string, lines: string[], link?: { label: string; url: string }): Mail {
  const text = [...lines, ...(link ? ['', `${link.label}: ${link.url}`] : []), '', 'ACTIGEN'].join('\n');
  const html =
    `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#1d2b2a;line-height:1.5">` +
    lines.map((l) => `<p>${esc(l)}</p>`).join('') +
    (link
      ? `<p><a href="${esc(link.url)}" style="display:inline-block;background:#0f6b66;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${esc(link.label)}</a></p><p style="font-size:13px;color:#4b5a58">${esc(link.url)}</p>`
      : '') +
    `<p style="font-size:13px;color:#4b5a58">ACTIGEN</p></body></html>`;
  return { to, subject, text, html };
}

// ---- MIME ----
const b64lines = (s: string): string =>
  (
    Buffer.from(s, 'utf8')
      .toString('base64')
      .match(/.{1,76}/g) ?? []
  ).join('\r\n');
const header = (s: string): string => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`);
/** The whole message: headers and a multipart/alternative body (text, then HTML), each part base64. Lines end in CRLF. */
export function mime(from: string, m: Mail, at = new Date()): string {
  const boundary = `actigen-${randomBytes(12).toString('hex')}`;
  const domain = from.split('@')[1] ?? 'localhost';
  return [
    `From: ACTIGEN <${from}>`,
    `To: <${m.to}>`,
    `Subject: ${header(m.subject)}`,
    `Date: ${at.toUTCString()}`,
    `Message-ID: <${randomBytes(16).toString('hex')}@${domain}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64lines(m.text),
    `--${boundary}`,
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64lines(m.html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
}
/** A line that starts with a dot gets a second one, so it cannot end the message early (RFC 5321 4.5.2). */
export const dotStuff = (data: string): string => data.replace(/(^|\r\n)\./g, '$1..');

// ---- SMTP ----
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'];
const TIMEOUT_MS = 15_000;

/** Reads SMTP replies from a socket: a reply ends on a line whose code is followed by a space. */
class Replies {
  private buf = '';
  private lines: string[] = [];
  private readonly queue: { code: number; lines: string[] }[] = [];
  private waiting: ((r: { code: number; lines: string[] } | Error) => void) | null = null;
  private failed: Error | null = null;
  constructor(sock: Socket) {
    this.attach(sock);
  }
  attach(sock: Socket): void {
    // No setEncoding: the same socket may be handed to TLS after STARTTLS, which needs raw bytes. Replies are ASCII.
    sock.on('data', (d: Buffer) => {
      this.buf += d.toString('latin1');
      if (this.buf.length > 1_000_000) return this.fail(new Error('reply too long'));
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).replace(/\r$/, '');
        this.buf = this.buf.slice(i + 1);
        this.lines.push(line);
        if (/^\d{3}( |$)/.test(line)) {
          const lines = this.lines;
          this.lines = [];
          const r = { code: Number(line.slice(0, 3)), lines };
          const w = this.waiting;
          this.waiting = null;
          if (w) w(r);
          else this.queue.push(r);
        }
      }
    });
  }
  fail(e: Error): void {
    this.failed = e;
    const w = this.waiting;
    this.waiting = null;
    w?.(e);
  }
  next(): Promise<{ code: number; lines: string[] }> {
    return new Promise((resolve, reject) => {
      const ready = this.queue.shift();
      if (ready) return resolve(ready);
      if (this.failed) return reject(this.failed);
      this.waiting = (r) => (r instanceof Error ? reject(r) : resolve(r));
    });
  }
}

/** Sends one message through an SMTP server. Throws on any refusal or after 15 seconds of silence. */
export async function smtpSend(cfg: MailConfig, m: Mail, helo: string, timeoutMs = TIMEOUT_MS): Promise<void> {
  let sock: Socket = cfg.secure
    ? tlsConnect({ host: cfg.host, port: cfg.port, servername: cfg.host })
    : netConnect({ host: cfg.host, port: cfg.port });
  let secure = cfg.secure;
  const replies = new Replies(sock);
  const guard = (s: Socket): void => {
    s.setTimeout(timeoutMs, () => {
      replies.fail(new Error('SMTP server timed out'));
      s.destroy();
    });
    s.on('error', (e) => replies.fail(e));
    s.on('close', () => replies.fail(new Error('SMTP connection closed')));
  };
  guard(sock);
  const expect = async (want: number[], what: string): Promise<string[]> => {
    const r = await replies.next();
    if (!want.includes(r.code)) throw new Error(`SMTP ${what} refused (${r.code})`);
    return r.lines;
  };
  const say = (line: string): void => void sock.write(`${line}\r\n`);
  try {
    await expect([220], 'greeting');
    say(`EHLO ${helo}`);
    let ext = (await expect([250], 'EHLO')).map((l) => l.slice(4).toUpperCase());
    if (!secure && ext.some((e) => e === 'STARTTLS')) {
      say('STARTTLS');
      await expect([220], 'STARTTLS');
      const plain = sock;
      plain.removeAllListeners('data');
      plain.removeAllListeners('close');
      plain.setTimeout(0);
      sock = tlsConnect({ socket: plain, servername: cfg.host });
      replies.attach(sock);
      guard(sock);
      await new Promise<void>((resolve, reject) => {
        sock.once('secureConnect', resolve);
        sock.once('error', reject);
      });
      secure = true;
      say(`EHLO ${helo}`);
      ext = (await expect([250], 'EHLO')).map((l) => l.slice(4).toUpperCase());
    }
    if (cfg.user) {
      // A password is never sent in the clear to another machine.
      if (!secure && !LOOPBACK.includes(cfg.host)) throw new Error('SMTP server offers no encryption; refusing to send the password');
      const auth = ext.find((e) => e.startsWith('AUTH')) ?? '';
      if (/\bPLAIN\b/.test(auth)) {
        say(`AUTH PLAIN ${Buffer.from(`\0${cfg.user}\0${cfg.pass}`, 'utf8').toString('base64')}`);
        await expect([235], 'AUTH');
      } else if (/\bLOGIN\b/.test(auth)) {
        say('AUTH LOGIN');
        await expect([334], 'AUTH');
        say(Buffer.from(cfg.user, 'utf8').toString('base64'));
        await expect([334], 'AUTH');
        say(Buffer.from(cfg.pass, 'utf8').toString('base64'));
        await expect([235], 'AUTH');
      } else throw new Error('SMTP server offers no sign-in method this client knows');
    }
    say(`MAIL FROM:<${cfg.from}>`);
    await expect([250], 'MAIL FROM');
    say(`RCPT TO:<${m.to}>`);
    await expect([250, 251], 'RCPT TO');
    say('DATA');
    await expect([354], 'DATA');
    sock.write(`${dotStuff(mime(cfg.from, m))}\r\n.\r\n`);
    await expect([250], 'message');
    say('QUIT');
    await expect([221], 'QUIT').catch(() => undefined);
  } finally {
    sock.removeAllListeners('close');
    sock.destroy();
  }
}
