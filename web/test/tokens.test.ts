// The shared style sheets take colours, font sizes and radii from tokens.css only, so a new raw value fails here.
import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const read = (name: string): string => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const CLEAN = ['canvas.css', 'app.css', 'landing.css', 'ui/Button.module.css'];
/** Lines of a sheet that break the rule, with their line numbers. */
const offending = (css: string, re: RegExp): string[] =>
  css
    .split('\n')
    .map((line, i) => `${i + 1}: ${line.trim()}`)
    .filter((line) => re.test(line.replace(/\/\*.*?\*\//g, '')));

describe('design tokens', () => {
  const tokens = read('tokens.css');

  it('defines the type scale, spacing scale, radius family and the colours on teal', () => {
    for (const n of [12, 14, 16, 20, 24, 32]) assert.match(tokens, new RegExp(`--fs-${n}: ${n}px;`));
    for (let i = 1; i <= 8; i++) assert.match(tokens, new RegExp(`--sp-${i}: ${i * 4}px;`));
    for (const r of ['--r0', '--r1', '--r2', '--r3', '--r-pill', '--on-teal', '--ink-deep', '--brand-cyan'])
      assert.ok(tokens.includes(`${r}:`), r);
    // --on-teal follows the theme: white on the light teal, deep green on the dark teal
    assert.match(tokens, /\.dk \{[\s\S]*?--on-teal: #08211e;/);
  });

  // Every CSS module takes its colours from tokens too. Audio and Photos are being reworked separately and join this list when they are done.
  const modules = readdirSync(new URL('../src/', import.meta.url), { recursive: true })
    .map(String)
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.module.css') && !/^features\/(audio|photos)\//.test(f));
  it('finds the CSS modules', () => assert.ok(modules.length > 40, String(modules.length)));
  for (const name of modules)
    it(`${name} has no raw hex colours`, () => assert.deepEqual(offending(read(name), /#[0-9a-fA-F]{3,8}\b/), []));

  for (const name of CLEAN) {
    const css = read(name);
    it(`${name} has no raw hex colours`, () => assert.deepEqual(offending(css, /#[0-9a-fA-F]{3,8}\b/), []));
    it(`${name} has no raw px font sizes`, () => assert.deepEqual(offending(css, /font(-size)?:[^;]*\b\d+(\.\d+)?px/), []));
    it(`${name} has no raw px radii`, () => assert.deepEqual(offending(css, /border-radius:\s*\d+px;/), []));
  }
});
