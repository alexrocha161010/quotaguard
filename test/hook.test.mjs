import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, LIMITS } from '../server/hook.mjs';

test('decide triggers ctx150, ctx300, heavy-short and rework once per conversation', () => {
  const st = {
    offset: 0,
    calls: 0,
    lastCtx: 0,
    maxCtx: 0,
    lastModel: '',
    files: { abc123: { n: LIMITS.reworkEdits, name: 'index.html' } },
    alerted: [],
    lastType: 'USER_INPUT',
  };

  // Turn 1: short message on heavy model + rework
  const a1 = decide(st, { modelName: 'gemini-4-hydrogen-tiered-high', lastUserInput: 'oi' }, 'pt');
  assert.deepEqual(a1.map((x) => x.key), ['heavy-short', 'rework-abc123']);
  assert.match(a1[0].text, /Gemini 4 Hydrogen \(High\)/);

  // Repeating same state should not re-emit already alerted keys
  const a2 = decide(st, { modelName: 'gemini-4-hydrogen-tiered-high', lastUserInput: 'oi' }, 'pt');
  assert.equal(a2.length, 0);

  // Context crosses 150k then 300k
  st.lastCtx = LIMITS.ctxWarn;
  st.calls = 10;
  const a3 = decide(st, { modelName: 'gemini-4-hydrogen-medium', lastUserInput: 'continua' }, 'pt');
  assert.deepEqual(a3.map((x) => x.key), ['ctx150']);

  st.lastCtx = LIMITS.ctxStrong;
  const a4 = decide(st, { modelName: 'gemini-4-hydrogen-medium', lastUserInput: 'continua' }, 'pt');
  assert.deepEqual(a4.map((x) => x.key), ['ctx300']);
});
