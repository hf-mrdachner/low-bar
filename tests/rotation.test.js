import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CORE_CATEGORIES,
  BONUS_CATEGORIES,
  lastUsedMap,
  generateSession,
  generateBonus,
} from '../src/rotation.js';

const ex = (id, category) => ({ id, category });
const pool = [
  ex('a1', 'anti-extension'), ex('a2', 'anti-extension'),
  ex('r1', 'anti-rotation'), ex('r2', 'anti-rotation'),
  ex('h1', 'hip-back'), ex('h2', 'hip-back'),
  ex('c1', 'control'), ex('c2', 'control'),
  ex('k1', 'kihon'), ex('t1', 'kata'), ex('m1', 'mobility'),
];
const cats = (list) => list.map((e) => e.category);

test('constants', () => {
  assert.deepEqual(CORE_CATEGORIES, ['anti-extension', 'anti-rotation', 'hip-back', 'control']);
  assert.deepEqual(BONUS_CATEGORIES, ['kihon', 'kata', 'mobility']);
});

test('lastUsedMap returns latest date per exercise, ignores freeze', () => {
  const history = [
    { date: '2026-01-01', kind: 'session', exercise_ids: ['a1', 'r1'] },
    { date: '2026-01-03', kind: 'bonus', exercise_ids: ['a1'] },
    { date: '2026-01-02', kind: 'freeze' },
  ];
  assert.deepEqual(lastUsedMap(history), { a1: '2026-01-03', r1: '2026-01-01' });
});

test('empty history gives 3 exercises from 3 distinct core categories', () => {
  const s = generateSession(pool, [], () => 0);
  assert.equal(s.length, 3);
  assert.equal(new Set(cats(s)).size, 3);
  assert.ok(cats(s).every((c) => CORE_CATEGORIES.includes(c)));
});

test('category missing from last session is included next', () => {
  const history = [{ date: '2026-01-01', kind: 'session', exercise_ids: ['a1', 'r1', 'h1'] }];
  const s = generateSession(pool, history, () => 0);
  assert.ok(cats(s).includes('control'));
});

test('never used exercise is preferred over yesterday-used one', () => {
  const history = [{ date: '2026-01-01', kind: 'session', exercise_ids: ['a1'] }];
  const s = generateSession(pool, history, () => 0);
  const ids = s.map((e) => e.id);
  assert.ok(ids.includes('a2') || !cats(s).includes('anti-extension'));
  assert.ok(!ids.includes('a1'));
});

test('ties decided by rng', () => {
  assert.ok(generateSession(pool, [], () => 0).every((e) => e.id.endsWith('1')));
  assert.ok(generateSession(pool, [], () => 0.99).every((e) => e.id.endsWith('2')));
});

test('empty core category still yields 3 exercises', () => {
  const p = pool.filter((e) => e.category !== 'hip-back');
  const s = generateSession(p, [], () => 0);
  assert.equal(s.length, 3);
  assert.ok(!cats(s).includes('hip-back'));
});

test('generateBonus skips empty categories', () => {
  const p = pool.filter((e) => e.category !== 'kata');
  assert.deepEqual(cats(generateBonus(p, [], () => 0)), ['kihon', 'mobility']);
});

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('categories rotate fairly over 40 consecutive days', () => {
  const rng = mulberry32(12345);
  const history = [];
  const sessions = [];
  for (let d = 1; d <= 40; d++) {
    const date = `2026-02-${String(d).padStart(2, '0')}`; // lexicographic dates only matter
    const s = generateSession(pool, history, rng);
    sessions.push(new Set(cats(s)));
    history.push({ date, kind: 'session', exercise_ids: s.map((e) => e.id) });
  }
  for (const c of CORE_CATEGORIES) {
    const n = sessions.filter((set) => set.has(c)).length;
    assert.ok(n / 40 >= 0.6 && n / 40 <= 0.9, `${c} appeared ${n}/40`);
    for (let i = 1; i < sessions.length; i++) {
      assert.ok(sessions[i].has(c) || sessions[i - 1].has(c), `${c} absent twice in a row at ${i}`);
    }
  }
});

test('within a selected category the least recently used exercise wins', () => {
  const history = [
    { date: '2026-01-01', kind: 'session', exercise_ids: ['r1', 'h1', 'c1'] },
    { date: '2026-01-02', kind: 'session', exercise_ids: ['r2', 'h2', 'c2'] },
    { date: '2026-01-03', kind: 'session', exercise_ids: ['a1'] },
  ];
  // anti-extension is the most recently used category; the other three are selected.
  for (const r of [0, 0.5, 0.99]) {
    const ids = generateSession(pool, history, () => r).map((e) => e.id);
    assert.ok(ids.includes('r1'), `r1 (older than r2) expected, got ${ids}`);
    assert.ok(ids.includes('h1'));
    assert.ok(ids.includes('c1'));
  }
});
