import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { catalogueCsv, csvCell } from '../src/features/archives/csv.ts';

describe('catalogue CSV', () => {
  it('quotes every cell and doubles any quote inside it', () => {
    assert.equal(csvCell('He said "yes"'), '"He said ""yes"""');
  });
  it('defuses cells a spreadsheet would run as a formula', () => {
    for (const bad of ['=1+1', '+cmd', '-2', '@SUM(A1)']) assert.ok(csvCell(bad).startsWith(`"'${bad[0]}`), bad);
  });
  it('writes a heading line and one line per record', () => {
    const row = { title: 'A, B', date: '1919', creator: 'C', extent: '1 item', rights: 'Open', reference: 'X/1' };
    const lines = catalogueCsv([row, row]).trim().split('\r\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[0], '"Title","Date","Creator","Extent","Rights","Reference"');
    assert.equal(lines[1], '"A, B","1919","C","1 item","Open","X/1"');
  });
});
