import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { accentProblem, contrast } from '../../shared/contract/spaceTools.ts';
import { commandOf, commandOfKey } from '../src/features/spacetools/voice.ts';

describe('hands-free commands', () => {
  it('hears the five commands, the last one said wins, and other words do nothing', () => {
    assert.equal(commandOf('Next'), 'next');
    assert.equal(commandOf('go back'), 'previous');
    assert.equal(commandOf('previous page'), 'previous');
    assert.equal(commandOf('save it'), 'save');
    assert.equal(commandOf('mark checked'), 'check');
    assert.equal(commandOf('new file please'), 'newfile');
    assert.equal(commandOf('next, no, previous'), 'previous');
    assert.equal(commandOf('the weather is nice'), null);
  });
  it('keys need Alt, so typing in the text box is never taken', () => {
    const k = (key: string, altKey = true): ReturnType<typeof commandOfKey> =>
      commandOfKey({ key, altKey, ctrlKey: false, metaKey: false });
    assert.equal(k('ArrowRight'), 'next');
    assert.equal(k('s'), 'save');
    assert.equal(k('s', false), null);
    assert.equal(commandOfKey({ key: 's', altKey: true, ctrlKey: true, metaKey: false }), null);
  });
});

describe('brand colour', () => {
  it('takes the ACTIGEN teal and refuses colours that are too light or too close to black', () => {
    assert.equal(accentProblem('#0e6a62'), null);
    assert.ok(contrast('#000000', '#ffffff') > 20.9);
    assert.match(accentProblem('#ffee00') ?? '', /too light/);
    assert.match(accentProblem('#050505') ?? '', /too close to black/);
    assert.match(accentProblem('teal') ?? '', /#0e6a62/);
  });
});
