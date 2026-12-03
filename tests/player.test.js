import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../src/player.js';

const S = (type, duration_s, announce = null) => ({ type, exercise_id: 'x', side: null, duration_s, announce });

function make(steps) {
  const log = { speak: [], beep: 0, steps: [], done: 0 };
  const p = createPlayer(steps, {
    speak: (t) => log.speak.push(t),
    beep: () => { log.beep++; },
    onStep: (s, i) => log.steps.push(i),
    onDone: () => { log.done++; },
  });
  return { p, log };
}

test('start announces first step and beeps once', () => {
  const { p, log } = make([S('work', 30, 'Plank, 30 Sekunden')]);
  p.start(0);
  assert.deepEqual(log.speak, ['Plank, 30 Sekunden']);
  assert.equal(log.beep, 1);
  assert.deepEqual(log.steps, [0]);
  assert.equal(p.getState().status, 'running');
  assert.equal(p.getState().remaining_s, 30);
});

test('noch 10 Sekunden exactly once', () => {
  const { p, log } = make([S('work', 30, 'A')]);
  p.start(0);
  p.tick(19000);
  assert.ok(!log.speak.includes('noch 10 Sekunden'));
  p.tick(20000);
  p.tick(20500);
  assert.equal(log.speak.filter((s) => s === 'noch 10 Sekunden').length, 1);
});

test('3 2 1 countdown in order, once each', () => {
  const { p, log } = make([S('work', 30, 'A')]);
  p.start(0);
  p.tick(27000); p.tick(27500); p.tick(28000); p.tick(29000); p.tick(29500);
  assert.deepEqual(log.speak.filter((s) => /^[123]$/.test(s)), ['3', '2', '1']);
});

test('one tick past everything finishes', () => {
  const { p, log } = make([S('lead-in', 5, 'a'), S('work', 30, 'b'), S('pause', 10, 'c')]);
  p.start(0);
  p.tick(10 ** 7);
  assert.equal(p.getState().status, 'done');
  assert.equal(log.speak.filter((s) => s === 'Geschafft').length, 1);
  assert.equal(log.done, 1);
  assert.equal(log.beep, 3);
  assert.deepEqual(log.steps, [0, 1, 2]);
  p.tick(10 ** 8);
  assert.equal(log.done, 1);
});

test('pause freezes, resume continues', () => {
  const { p } = make([S('work', 60, 'A')]);
  p.start(0);
  p.pause(10000);
  assert.equal(p.getState().status, 'paused');
  assert.equal(p.getState().remaining_s, 50);
  p.tick(50000);
  assert.equal(p.getState().remaining_s, 50);
  assert.equal(p.getState().status, 'paused');
  p.resume(50000);
  assert.equal(p.getState().remaining_s, 50);
  p.tick(60000);
  assert.equal(p.getState().remaining_s, 40);
});

test('skip advances index and skipped', () => {
  const { p } = make([S('work', 30, 'A'), S('work', 30, 'B')]);
  p.start(0);
  p.skip(1000);
  const st = p.getState();
  assert.equal(st.index, 1);
  assert.equal(st.skipped, 1);
  assert.equal(st.remaining_s, 30);
});

test('open step waits for finishOpen', () => {
  const { p, log } = make([S('open', null, 'Kata'), S('work', 10, 'B')]);
  p.start(0);
  p.tick(10 ** 9);
  assert.equal(p.getState().index, 0);
  assert.equal(p.getState().remaining_s, null);
  p.finishOpen(10 ** 9);
  assert.equal(p.getState().index, 1);
  p.finishOpen(10 ** 9 + 1);
  assert.equal(p.getState().index, 1);
  p.tick(10 ** 9 + 20000);
  assert.equal(p.getState().status, 'done');
  assert.equal(log.done, 1);
});

test('finishOpen on last open step finishes', () => {
  const { p, log } = make([S('open', null, 'Kata')]);
  p.start(0);
  p.finishOpen(5);
  assert.equal(p.getState().status, 'done');
  assert.equal(log.done, 1);
});

test('lead-in speaks its announce and no countdown numbers', () => {
  const { p, log } = make([S('lead-in', 5, 'Nächste Übung: A'), S('work', 30, 'b')]);
  p.start(0);
  p.tick(2000); p.tick(3000); p.tick(4000); p.tick(4900);
  assert.deepEqual(log.speak, ['Nächste Übung: A']);
});

test('pause step still counts down', () => {
  const { p, log } = make([S('pause', 10, 'Pause'), S('work', 30, 'b')]);
  p.start(0);
  p.tick(7000); p.tick(8000); p.tick(9000);
  assert.deepEqual(log.speak.filter((s) => /^[123]$/.test(s)), ['3', '2', '1']);
});
