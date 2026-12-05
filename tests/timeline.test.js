import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describe, buildTimeline, estimateDuration } from '../src/timeline.js';

const plank = { id: 'plank', name: 'Plank', cue: 'Körper bildet eine Linie.', mode: 'duration', reps: null, duration_s: 30, time_budget_s: null, per_side: false };
const sidePlank = { id: 'side-plank', name: 'Seitstütz', mode: 'duration', reps: null, duration_s: 30, time_budget_s: null, per_side: true };
const deadBug = { id: 'dead-bug', name: 'Dead Bug', cue: 'Rücken bleibt am Boden.', mode: 'reps', reps: 10, duration_s: null, time_budget_s: 45, per_side: true };
const superman = { id: 'superman', name: 'Superman', mode: 'reps', reps: 10, duration_s: null, time_budget_s: 45, per_side: false };
const kata = { id: 'kata', name: 'Kata', cue: 'Ruhig atmen.', mode: 'open', reps: null, duration_s: null, time_budget_s: null, per_side: false };

test('describe', () => {
  assert.equal(describe(deadBug), 'Dead Bug, 10 pro Seite');
  assert.equal(describe(superman), 'Superman, 10 Wiederholungen');
  assert.equal(describe(sidePlank), 'Seitstütz, 30 Sekunden pro Seite');
  assert.equal(describe(plank), 'Plank, 30 Sekunden');
  assert.equal(describe(kata), 'Kata');
});

test('buildTimeline circuit', () => {
  const steps = buildTimeline([plank, deadBug, superman], 2);
  assert.deepEqual(steps.map(s => s.type), ['lead-in', 'work', 'pause', 'work', 'switch', 'work', 'pause', 'work', 'pause', 'work', 'pause', 'work', 'switch', 'work', 'pause', 'work']);
  assert.deepEqual(steps.filter(s => s.type === 'work').map(s => s.exercise_id), ['plank', 'dead-bug', 'dead-bug', 'superman', 'plank', 'dead-bug', 'dead-bug', 'superman']);
  assert.equal(steps[0].announce, 'Nächste Übung: Plank, 30 Sekunden');
  assert.equal(steps[2].announce, 'Pause, 10 Sekunden. Nächste Übung: Dead Bug, 10 pro Seite');
  assert.equal(steps[4].announce, 'Wechsel');
  assert.deepEqual([steps[3].side, steps[5].side, steps[1].side], ['left', 'right', null]);
  assert.equal(estimateDuration(steps), 395);
});

test('cue is spoken at the start of the first work step in round 1 only', () => {
  const steps = buildTimeline([plank, deadBug, superman], 2);
  const work = steps.filter(s => s.type === 'work').map(s => s.announce);
  // round 1: plank, dead-bug left, dead-bug right, superman (no cue); round 2: none
  assert.deepEqual(work, ['Körper bildet eine Linie.', 'Rücken bleibt am Boden.', null, null, null, null, null, null]);
});

test('open exercise', () => {
  const steps = buildTimeline([kata], 1);
  assert.deepEqual(steps.map(s => s.type), ['lead-in', 'open']);
  assert.equal(steps[1].duration_s, null);
  assert.equal(steps[1].announce, 'Ruhig atmen.');
  assert.equal(estimateDuration(steps), 5);
});
