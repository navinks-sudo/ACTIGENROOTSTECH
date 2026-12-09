import assert from 'node:assert/strict';
import { test } from 'node:test';
import { looksLikeProgram, safeName } from '../src/sniff.ts';

test('finding 7: names that say program, script or web page are refused, and ordinary names are not', () => {
  for (const bad of ['open-me.bat', 'page.html', 'x.HTA', 'run.sh', 'a.b.exe', 'photo.jpg.exe', 'doc.svg', 'x.ps1 ', 'name‮gpj.exe'])
    assert.equal(looksLikeProgram(bad), true, bad);
  // A name that only ends in the same letters, with no dot, is an ordinary name.
  for (const ok of ['photo.jpg', 'cash', 'trash', 'Picnic at the quay.png', 'ash', 'rush hour.webp', 'letter.pdf', 'tape.mp3'])
    assert.equal(looksLikeProgram(ok), false, ok);
});

test('finding 7: a stored name has no folder, no hidden direction marks and the detected extension', () => {
  assert.equal(safeName('..\\..\\evil.exe', 'png'), 'evil.png');
  assert.equal(safeName('a/b\\c‮d.jpg', 'png'), 'c_d.png');
  assert.equal(safeName('CON.txt', 'png'), 'file-CON.png');
  assert.equal(safeName('', 'png'), 'file-upload.png');
});
