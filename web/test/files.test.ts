import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateText, listAreas, sizeText } from '../src/features/files/areas.ts';

describe('the list screens for files', () => {
  it('writes sizes in plain words', () => {
    assert.equal(sizeText(100), '1 KB');
    assert.equal(sizeText(163_840), '160 KB');
    assert.equal(sizeText(3 * 1_048_576), '3.0 MB');
  });
  it('writes the date added the way the app writes dates', () => {
    assert.equal(dateText('2026-11-10T09:00:00.000Z'), '10 Nov 2026');
  });
  it('gives each area its kinds, and pictures first for photos', () => {
    assert.deepEqual(listAreas.documents.kinds, ['paper', 'text']);
    assert.deepEqual(listAreas.photos.kinds, ['photo']);
    assert.deepEqual(listAreas.videos.kinds, ['film']);
    assert.deepEqual(listAreas.audio.kinds, ['tape']);
    assert.equal(listAreas.photos.view, 'thumbs');
    assert.equal(listAreas.documents.view, 'grid');
  });
});
