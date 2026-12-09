import { createReadStream } from 'node:fs';
import { connect } from 'node:net';
import type { Config } from './config.ts';

export type ScanState = 'clean' | 'infected' | 'not_scanned' | 'error';
export interface ScanResult {
  state: ScanState;
  signature?: string;
}
export interface Scanner {
  readonly name: string;
  /** False when there is nothing to scan with. Files are then stored as "not scanned" (or refused, if the settings say so). */
  readonly available: boolean;
  scan(path: string): Promise<ScanResult>;
}
export const noScanner: Scanner = { name: 'none', available: false, scan: () => Promise.resolve({ state: 'not_scanned' }) };

/** Talks to a ClamAV daemon over its INSTREAM protocol (plain TCP). ClamAV itself is not installed by this app. */
export function clamdScanner(host: string, port: number, timeoutMs = 30_000): Scanner {
  return {
    name: 'clamd',
    available: true,
    scan: (path) =>
      new Promise<ScanResult>((resolve) => {
        const sock = connect({ host, port });
        let out = '';
        const fail = (): void => {
          sock.destroy();
          resolve({ state: 'error' });
        };
        sock.setTimeout(timeoutMs, fail);
        sock.on('error', fail);
        sock.on('data', (d) => {
          out += d.toString('latin1');
        });
        sock.on('close', () => {
          const text = out.replace(/\0/g, '').trim();
          if (/\bOK$/.test(text)) resolve({ state: 'clean' });
          else {
            const m = /stream: (.+) FOUND$/.exec(text);
            resolve(m ? { state: 'infected', signature: m[1] ?? '' } : { state: 'error' });
          }
        });
        sock.on('connect', () => {
          sock.write('zINSTREAM\0');
          const src = createReadStream(path, { highWaterMark: 64 * 1024 });
          src.on('data', (chunk) => {
            const b = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
            const len = Buffer.alloc(4);
            len.writeUInt32BE(b.length);
            sock.write(len);
            sock.write(b);
          });
          src.on('end', () => sock.write(Buffer.alloc(4)));
          src.on('error', fail);
        });
      }),
  };
}
export const makeScanner = (cfg: Config): Scanner => (cfg.scanner === 'clamd' ? clamdScanner(cfg.clamdHost, cfg.clamdPort) : noScanner);
