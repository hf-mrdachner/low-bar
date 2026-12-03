import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE_KEY, loadState, saveState, exportState, parseImport } from '../src/storage.js';
import { initialState } from '../src/streak.js';

function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}
const sample = () => ({
  version: 1,
  history: [
    { date: '2026-12-01', kind: 'session', exercise_ids: ['a'], duration_s: 60 },
    { date: '2026-12-02', kind: 'bonus' },
  ],
  freezes: { held: 2, progress: 3 },
});

test('leerer Storage liefert initialState', () => {
  assert.deepEqual(loadState(fakeStorage()), initialState());
});
test('save/load Round-Trip', () => {
  const s = fakeStorage();
  saveState(s, sample());
  assert.ok(s._m.has(STORAGE_KEY));
  assert.deepEqual(loadState(s), sample());
});
test('export/parseImport Round-Trip', () => {
  assert.deepEqual(parseImport(exportState(sample())), sample());
});
test('parseImport wirft bei ungültigem Inhalt und schreibt nicht', () => {
  const s = fakeStorage({ [STORAGE_KEY]: JSON.stringify(sample()) });
  const before = JSON.stringify([...s._m]);
  const bad = [
    'kein json',
    JSON.stringify({ ...sample(), version: 2 }),
    JSON.stringify({ ...sample(), freezes: { held: 9, progress: 0 } }),
    JSON.stringify({ ...sample(), freezes: { held: 1, progress: -1 } }),
    JSON.stringify({ ...sample(), history: [{ date: '2026-1-1', kind: 'session' }] }),
    JSON.stringify({ ...sample(), history: [{ date: '2026-12-01', kind: 'x' }] }),
    JSON.stringify({ ...sample(), history: 'x' }),
  ];
  for (const t of bad) assert.throws(() => parseImport(t), Error);
  assert.equal(JSON.stringify([...s._m]), before);
});
test('korrupter Storage wirft und bleibt unverändert', () => {
  const s = fakeStorage({ [STORAGE_KEY]: '{kaputt' });
  assert.throws(() => loadState(s), Error);
  assert.equal(s.getItem(STORAGE_KEY), '{kaputt');
});
