// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
require('../js/skills.js');
const { tracks, makeProblem, makeChoices, nextLevel } = globalThis.LK.skills;

test('every level makes correct problems with fair choices', () => {
  for (const { levels } of Object.values(tracks)) {
    for (const level of levels) {
      let previous;
      for (let i = 0; i < 2000; i++) {
        const p = makeProblem(level, previous);
        assert.ok(p.a >= 1 && p.b >= 1);
        assert.ok(p.total >= level.min && p.total <= level.max);
        assert.strictEqual(p.a + p.b, p.total);
        assert.strictEqual(p.answer, { add: p.a + p.b, missing: p.total - p.a, subtract: p.total - p.b }[p.op]);
        if (previous) assert.ok(p.a !== previous.a || p.b !== previous.b, 'no immediate repeats');
        const choices = makeChoices(p.answer);
        assert.ok(choices.includes(p.answer));
        assert.strictEqual(new Set(choices).size, 3);
        assert.ok(Math.min(...choices) >= 0);
        previous = p;
      }
    }
  }
});

test('levels move one step and stay in range', () => {
  assert.strictEqual(nextLevel(0, 5, 6), 1);
  assert.strictEqual(nextLevel(5, 5, 6), 5);
  assert.strictEqual(nextLevel(2, 3, 6), 2);
  assert.strictEqual(nextLevel(2, 1, 6), 1);
  assert.strictEqual(nextLevel(0, 0, 6), 0);
});
