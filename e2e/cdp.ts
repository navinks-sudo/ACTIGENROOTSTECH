// A very small Chrome DevTools client over a WebSocket. No packages: Node 24 has WebSocket built in,
// and Chrome is already installed on this computer.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => existsSync(p));
type Msg = {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message: string };
  sessionId?: string;
};

export interface Seen {
  console: string[];
  failed: string[];
  refused: string[];
}
export class Browser {
  private ws!: WebSocket;
  private n = 0;
  private waiting = new Map<number, { ok: (v: Record<string, unknown>) => void; no: (e: Error) => void }>();
  private listeners: ((m: Msg) => void)[] = [];
  private proc!: ChildProcess;
  private dir = '';
  sessionId = '';
  seen: Seen = { console: [], failed: [], refused: [] };

  static async launch(extra: string[] = []): Promise<Browser> {
    if (!CHROME) throw new Error('No Chrome or Edge found on this computer');
    const b = new Browser();
    b.dir = mkdtempSync(join(tmpdir(), 'actigen-chrome-'));
    b.proc = spawn(
      CHROME,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        `--user-data-dir=${b.dir}`,
        '--no-first-run',
        '--disable-gpu',
        '--hide-scrollbars',
        '--mute-audio',
        ...extra,
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    const url = await new Promise<string>((res, rej) => {
      let buf = '';
      b.proc.stderr?.on('data', (d: Buffer) => {
        buf += d.toString();
        const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf);
        if (m?.[1]) res(m[1]);
      });
      b.proc.on('exit', () => rej(new Error('Chrome closed before it was ready')));
      setTimeout(() => rej(new Error('Chrome did not start in time')), 20_000);
    });
    b.ws = new WebSocket(url);
    await new Promise<void>((res, rej) => {
      b.ws.onopen = (): void => res();
      b.ws.onerror = (): void => rej(new Error('Cannot reach Chrome'));
    });
    b.ws.onmessage = (ev): void => b.onMessage(JSON.parse(String(ev.data)) as Msg);
    const t = await b.send('Target.createTarget', { url: 'about:blank' }, false);
    const a = await b.send('Target.attachToTarget', { targetId: t.targetId, flatten: true }, false);
    b.sessionId = String(a.sessionId);
    for (const d of ['Page', 'Runtime', 'Log', 'Network']) await b.send(`${d}.enable`);
    return b;
  }
  private onMessage(m: Msg): void {
    if (m.id !== undefined) {
      const w = this.waiting.get(m.id);
      this.waiting.delete(m.id);
      if (w) m.error ? w.no(new Error(m.error.message)) : w.ok(m.result ?? {});
      return;
    }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params?.type === 'error' || m.params?.type === 'warning'))
      this.seen.console.push(JSON.stringify(m.params.args).slice(0, 300));
    if (m.method === 'Runtime.exceptionThrown') this.seen.console.push(`exception ${JSON.stringify(m.params).slice(0, 300)}`);
    if (m.method === 'Log.entryAdded') {
      const e = m.params?.entry as { level?: string; text?: string; source?: string } | undefined;
      if (e && (e.level === 'error' || e.source === 'security' || e.source === 'violation'))
        this.seen.console.push(`${e.source}: ${e.text}`);
    }
    if (m.method === 'Network.responseReceived') {
      const r = (m.params as { response?: { status?: number; url?: string } } | undefined)?.response;
      if (r?.status !== undefined && r.status >= 400 && r.status !== 401)
        this.seen.refused.push(`${r.status} ${r.url ?? ''}`.replace(new RegExp(' https?://[^/]+'), ' '));
    }
    if (m.method === 'Network.loadingFailed') this.seen.failed.push(JSON.stringify(m.params).slice(0, 200));
    this.listeners.forEach((l) => l(m));
  }
  send(method: string, params: Record<string, unknown> = {}, session = true): Promise<Record<string, unknown>> {
    const id = ++this.n;
    this.ws.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: this.sessionId } : {}) }));
    return new Promise((ok, no) => this.waiting.set(id, { ok, no }));
  }
  async goto(url: string): Promise<void> {
    const loaded = new Promise<void>((res) => {
      const l = (m: Msg): void => {
        if (m.method === 'Page.loadEventFired') {
          this.listeners = this.listeners.filter((x) => x !== l);
          res();
        }
      };
      this.listeners.push(l);
    });
    await this.send('Page.navigate', { url });
    await loaded;
  }
  async eval<T = unknown>(expr: string): Promise<T> {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    const ex = r.exceptionDetails as { exception?: { description?: string }; text?: string } | undefined;
    if (ex) throw new Error(ex.exception?.description ?? ex.text ?? 'Script error');
    return (r.result as { value: T }).value;
  }
  async until(expr: string, what: string, ms = 8000): Promise<void> {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await this.eval<boolean>(`Boolean(${expr})`).catch(() => false)) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out waiting for: ${what}`);
  }
  /** Types into the field with this label, the way a person would (React sees a real input event). */
  async fill(label: string, text: string): Promise<void> {
    const ok = await this.eval<boolean>(
      `(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(label)})); const el=l&&document.getElementById(l.htmlFor); if(!el) return false; const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(text)}); el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true})); return true; })()`,
    );
    if (!ok) throw new Error(`No field labelled "${label}"`);
  }
  /** Clicks the first visible button or link whose text starts with this. */
  async click(text: string): Promise<void> {
    const ok = await this.eval<boolean>(
      `(() => { const el=[...document.querySelectorAll('button,a,[role=button]')].find(x=>x.offsetParent!==null&&(x.textContent.trim().startsWith(${JSON.stringify(text)})||x.getAttribute('aria-label')===${JSON.stringify(text)})); if(!el) return false; el.click(); return true; })()`,
    );
    if (!ok) throw new Error(`No button or link "${text}"`);
  }
  /** Picks an option (by the start of its text) in the list with this label. */
  async choose(label: string, option: string): Promise<void> {
    const ok = await this.eval<boolean>(
      `(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(label)})); const el=(l&&document.getElementById(l.htmlFor))||document.querySelector(${JSON.stringify('select[aria-label^="' + label + '"]')}); if(!el) return false; const o=[...el.options].find(x=>x.textContent.trim().startsWith(${JSON.stringify(option)})); if(!o) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(el,o.value); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`,
    );
    if (!ok) throw new Error(`No list "${label}" with "${option}"`);
  }
  /** Gives a file chooser on the page these files, as if a person had picked them. */
  async setFiles(selector: string, files: string[], tries = 3): Promise<void> {
    const doc = await this.send('DOM.getDocument', {});
    const found = await this.send('DOM.querySelector', { nodeId: (doc.root as { nodeId: number }).nodeId, selector });
    if (!found.nodeId) throw new Error(`No chooser matches ${selector}`);
    try {
      await this.send('DOM.setFileInputFiles', { nodeId: found.nodeId, files });
    } catch (e) {
      // the page re-drew the chooser between finding it and filling it: find it again
      if (tries <= 1 || !String(e).includes('Could not find node')) throw e;
      await new Promise((r) => setTimeout(r, 200));
      await this.setFiles(selector, files, tries - 1);
    }
  }
  text(): Promise<string> {
    return this.eval<string>('document.body.innerText');
  }
  async viewport(width: number, height: number): Promise<void> {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 });
  }
  async shot(file: string): Promise<void> {
    const r = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(file, Buffer.from(String(r.data), 'base64'));
  }
  async clearSite(): Promise<void> {
    await this.send('Network.clearBrowserCookies');
    await this.eval('sessionStorage.clear(); localStorage.clear()').catch(() => undefined);
  }
  async close(): Promise<void> {
    this.ws.close();
    this.proc.kill();
    await new Promise((r) => setTimeout(r, 300));
    try {
      rmSync(this.dir, { recursive: true, force: true });
    } catch {
      // Chrome may still hold the folder for a moment; the system clears it later.
    }
  }
}
