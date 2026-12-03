import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initialState, freezeThreshold, applyMissedDays, recordSession,
  currentStreak, longestStreak, dayStatus,
} from '../src/streak.js';

const S = (date) => ({ date, kind: 'session', exercise_ids: ['a'], duration_s: 60 });
const st = (history, held = 1, progress = 0) => ({ version: 1, history, freezes: { held, progress } });
const entry = (kind = 'session') => ({ kind, exercise_ids: ['a'], duration_s: 60 });

test('freezeThreshold', () => {
  [[0, 7], [1, 14], [2, 28], [3, 56], [4, 112]].forEach(([h, v]) => assert.equal(freezeThreshold(h), v));
});

test('initialState', () => {
  assert.deepEqual(initialState().freezes, { held: 1, progress: 0 });
  assert.deepEqual(initialState().history, []);
});

test('first session of day gives progress 1; second same day does not', () => {
  const a = recordSession(initialState(), entry(), '2026-12-01');
  assert.equal(a.freezes.progress, 1);
  const b = recordSession(a, entry(), '2026-12-01');
  assert.equal(b.freezes.progress, 1);
  assert.equal(b.history.length, 2);
});

test('bonus does not increase progress', () => {
  const a = recordSession(initialState(), entry('bonus'), '2026-12-01');
  assert.equal(a.freezes.progress, 0);
  assert.equal(a.history.length, 1);
});

test('earning freezes', () => {
  const a = recordSession(st([], 0, 6), entry(), '2026-12-01');
  assert.deepEqual(a.freezes, { held: 1, progress: 0 });
  const b = recordSession(st([], 1, 6), entry(), '2026-12-01');
  assert.deepEqual(b.freezes, { held: 1, progress: 7 });
});

test('cap at 5', () => {
  const a = recordSession(st([], 5, 0), entry(), '2026-12-01');
  assert.deepEqual(a.freezes, { held: 5, progress: 0 });
});

test('recordSession does not mutate input', () => {
  const s = initialState();
  recordSession(s, entry(), '2026-12-01');
  assert.deepEqual(s, initialState());
});

test('applyMissedDays fills a gap with freezes', () => {
  const s = applyMissedDays(st([S('2026-12-01')], 1), '2026-12-03');
  assert.equal(s.freezes.held, 0);
  assert.deepEqual(s.history.filter((h) => h.kind === 'freeze'), [{ date: '2026-12-02', kind: 'freeze' }]);
  assert.equal(currentStreak(s.history, '2026-12-03'), 2);
});

test('applyMissedDays leaves broken streak untouched', () => {
  const s0 = st([S('2026-12-01')], 2);
  const s = applyMissedDays(s0, '2026-12-05');
  assert.deepEqual(s, s0);
  assert.equal(currentStreak(s.history, '2026-12-05'), 0);
  assert.equal(s.freezes.held, 2);
});

test('applyMissedDays is idempotent', () => {
  const once = applyMissedDays(st([S('2026-12-01')], 3), '2026-12-04');
  assert.deepEqual(applyMissedDays(once, '2026-12-04'), once);
});

test('applyMissedDays with empty history is unchanged', () => {
  const s0 = initialState();
  assert.deepEqual(applyMissedDays(s0, '2026-12-05'), s0);
});

test('currentStreak counts to yesterday if today not trained', () => {
  const h = [S('2026-12-01'), S('2026-12-02')];
  assert.equal(currentStreak(h, '2026-12-03'), 2);
  assert.equal(currentStreak(h, '2026-12-04'), 0);
});

test('bonus alone is not active', () => {
  assert.equal(currentStreak([{ date: '2026-12-03', kind: 'bonus', exercise_ids: [] }], '2026-12-03'), 0);
});

test('longestStreak and dayStatus', () => {
  const h = [
    S('2026-11-01'), S('2026-11-02'), S('2026-11-03'),
    S('2026-11-10'), S('2026-11-11'), { date: '2026-11-12', kind: 'freeze' }, S('2026-11-13'), S('2026-11-14'),
  ];
  assert.equal(longestStreak(h), 5);
  assert.equal(longestStreak([]), 0);
  const d = dayStatus(h);
  assert.equal(d['2026-11-12'], 'freeze');
  assert.equal(d['2026-11-01'], 'session');
});
