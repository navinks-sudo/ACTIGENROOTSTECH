import { createReadStream } from 'node:fs';
import { once } from 'node:events';
import type { Writable } from 'node:stream';
import { crc32 } from 'node:zlib';

// A small ZIP writer: files are stored, not compressed, and written one after the other, so nothing is held in memory.
// shortcut: no ZIP64, so a single file over 4 GB or more than 65,535 entries is refused; upload limits keep real files far below that.
interface Done {
  name: Buffer;
  crc: number;
  size: number;
  offset: number;
  stamp: { time: number; date: number };
}
const stampOf = (d: Date): { time: number; date: number } => ({
  time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
  date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
});

export class ZipWriter {
  private offset = 0;
  private readonly done: Done[] = [];
  private readonly out: Writable;
  constructor(out: Writable) {
    this.out = out;
  }
  private async put(b: Buffer): Promise<void> {
    this.offset += b.length;
    if (!this.out.write(b)) await once(this.out, 'drain');
  }
  private header(name: Buffer, stamp: { time: number; date: number }): Buffer {
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(0x0808, 6); // sizes follow the data; names are UTF-8
    h.writeUInt16LE(0, 8);
    h.writeUInt16LE(stamp.time, 10);
    h.writeUInt16LE(stamp.date, 12);
    h.writeUInt16LE(name.length, 26);
    return Buffer.concat([h, name]);
  }
  private async finish(name: Buffer, crc: number, size: number, offset: number, stamp: { time: number; date: number }): Promise<void> {
    if (size > 0xffffffff || this.done.length >= 0xfffe) throw new Error('too large for this zip writer');
    const d = Buffer.alloc(16);
    d.writeUInt32LE(0x08074b50, 0);
    d.writeUInt32LE(crc >>> 0, 4);
    d.writeUInt32LE(size, 8);
    d.writeUInt32LE(size, 12);
    await this.put(d);
    this.done.push({ name, crc, size, offset, stamp });
  }
  async addBuffer(name: string, data: Buffer, when = new Date()): Promise<void> {
    const n = Buffer.from(name, 'utf8');
    const stamp = stampOf(when);
    const offset = this.offset;
    await this.put(this.header(n, stamp));
    await this.put(data);
    await this.finish(n, crc32(data), data.length, offset, stamp);
  }
  async addFile(name: string, path: string, when = new Date()): Promise<void> {
    const n = Buffer.from(name, 'utf8');
    const stamp = stampOf(when);
    const offset = this.offset;
    await this.put(this.header(n, stamp));
    let crc = 0;
    let size = 0;
    for await (const chunk of createReadStream(path)) {
      const piece: unknown = chunk;
      const b = Buffer.isBuffer(piece) ? piece : Buffer.from(String(piece));
      crc = crc32(b, crc);
      size += b.length;
      await this.put(b);
    }
    await this.finish(n, crc, size, offset, stamp);
  }
  async close(): Promise<void> {
    const start = this.offset;
    for (const f of this.done) {
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0);
      c.writeUInt16LE(20, 4);
      c.writeUInt16LE(20, 6);
      c.writeUInt16LE(0x0808, 8);
      c.writeUInt16LE(f.stamp.time, 12);
      c.writeUInt16LE(f.stamp.date, 14);
      c.writeUInt32LE(f.crc >>> 0, 16);
      c.writeUInt32LE(f.size, 20);
      c.writeUInt32LE(f.size, 24);
      c.writeUInt16LE(f.name.length, 28);
      c.writeUInt32LE(f.offset, 42);
      await this.put(Buffer.concat([c, f.name]));
    }
    const size = this.offset - start;
    const e = Buffer.alloc(22);
    e.writeUInt32LE(0x06054b50, 0);
    e.writeUInt16LE(this.done.length, 8);
    e.writeUInt16LE(this.done.length, 10);
    e.writeUInt32LE(size, 12);
    e.writeUInt32LE(start, 16);
    await this.put(e);
    await new Promise<void>((res) => this.out.end(res));
  }
}
