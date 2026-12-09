import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { start } from './harness.ts';

// The landing page and the sign-in screens play a video; browsers ask for it in byte ranges.
describe('static files with byte ranges', () => {
  it('answers a range with 206 and the right bytes, and refuses a range past the end', async () => {
    const dir = join(import.meta.dirname, 'tmp-web');
    mkdirSync(join(dir, 'landing'), { recursive: true });
    writeFileSync(join(dir, 'landing', 'clip.mp4'), Buffer.from('0123456789'));
    const h = await start({ ACTIGEN_WEB_DIR: dir });
    try {
      const get = (range?: string): Promise<Response> => fetch(`${h.base}/landing/clip.mp4`, range ? { headers: { range } } : {});
      const whole = await get();
      assert.equal(whole.status, 200);
      assert.equal(whole.headers.get('content-type'), 'video/mp4');
      assert.equal(whole.headers.get('accept-ranges'), 'bytes');
      const part = await get('bytes=2-5');
      assert.equal(part.status, 206);
      assert.equal(part.headers.get('content-range'), 'bytes 2-5/10');
      assert.equal(await part.text(), '2345');
      assert.equal(await (await get('bytes=-3')).text(), '789');
      assert.equal((await get('bytes=20-30')).status, 416);
    } finally {
      await h.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
