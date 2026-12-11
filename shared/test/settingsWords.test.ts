import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SETTINGS, ProjectSettings } from '../contract/projects.ts';
import { understand } from '../settingsWords.ts';

test('a plain description fills the project settings, and the result is valid', () => {
  const r = understand(
    'Parish registers and baptisms in Latin and English, translate into English. We need name, date of baptism, parish and register number. Dates between 1920 and 1850. Name is required. Register number is 4 digits. Start by itself.',
    DEFAULT_SETTINGS,
  );
  const s = r.settings;
  assert.deepEqual(s.doc_types, ['baptism', 'register']);
  assert.equal(s.target_language, 'en');
  assert.deepEqual(
    s.tags.map((t) => [t.name, t.type, t.required]),
    [
      ['Name', 'person', true],
      ['Date of baptism', 'date', false],
      ['Parish', 'place', false],
      ['Register number', 'number', false],
    ],
  );
  assert.ok(s.rules.some((x) => x.kind === 'date_between' && x.tag === 'Date of baptism' && x.from === '1850' && x.to === '1920'));
  assert.ok(s.rules.some((x) => x.kind === 'matches' && x.tag === 'Register number'));
  assert.equal(s.auto_start, true);
  assert.ok(ProjectSettings.safeParse(s).success, 'the server would accept it');
  assert.ok(r.said.length >= 6);
});

test('words it does not know change nothing, and a tag can be taken off', () => {
  assert.deepEqual(understand('hello there', DEFAULT_SETTINGS).said, []);
  const one = understand('we need name and parish', DEFAULT_SETTINGS).settings;
  const two = understand('remove parish', one);
  assert.deepEqual(
    two.settings.tags.map((t) => t.name),
    ['Name'],
  );
});
