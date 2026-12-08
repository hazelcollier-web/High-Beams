import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCoach } from '../lib/coach.js';

test('coach can only assign exercises from the library', () => {
  const c = cleanCoach({ headline: 'almost there.', focus: [{ title: 'strain', times: [1, 'x'], note: 'E5', exercises: [{ id: 'straw-slide', steps: ['a'] }, { id: 'made-up', steps: ['b'] }] }] });
  assert.deepEqual(c.focus[0].exercises.map((e) => e.id), ['straw-slide']);
  assert.deepEqual(c.focus[0].times, [1]);
});
