import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pool = JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url), 'utf8'));
const CORE = ['anti-extension', 'anti-rotation', 'hip-back', 'control'];
const CATEGORIES = [...CORE, 'kihon', 'kata', 'mobility'];
const pos = (n) => typeof n === 'number' && n > 0;
const text = (s) => typeof s === 'string' && s.trim().length > 0;

test('ids are unique kebab-case', () => {
  const ids = pool.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});
test('category and mode are valid', () => {
  for (const e of pool) {
    assert.ok(CATEGORIES.includes(e.category), `${e.id}: category`);
    assert.ok(['duration', 'reps', 'open'].includes(e.mode), `${e.id}: mode`);
  }
});
test('mode-specific fields', () => {
  for (const e of pool) {
    if (e.mode === 'duration') assert.ok(pos(e.duration_s), `${e.id}: duration_s`);
    if (e.mode === 'reps') assert.ok(pos(e.reps) && pos(e.time_budget_s), `${e.id}: reps/time_budget_s`);
    if (e.mode === 'open') assert.equal(e.category, 'kata', `${e.id}: open only in kata`);
  }
});
test('text fields are non-empty and video_url is null or https', () => {
  for (const e of pool) {
    assert.ok(text(e.name) && text(e.cue) && text(e.description), `${e.id}: text`);
    assert.ok(e.video_url === null || String(e.video_url).startsWith('https://'), `${e.id}: video_url`);
  }
});
test('each core category has at least 3 exercises', () => {
  for (const c of CORE) assert.ok(pool.filter((e) => e.category === c).length >= 3, c);
});
test('tips is an array of non-empty strings, 3–4 for core and mobility', () => {
  for (const e of pool) {
    assert.ok(Array.isArray(e.tips), `${e.id}: tips array`);
    for (const t of e.tips) assert.ok(text(t), `${e.id}: tip text`);
    if ([...CORE, 'mobility'].includes(e.category)) {
      assert.ok(e.tips.length >= 3 && e.tips.length <= 4, `${e.id}: 3–4 tips`);
    }
  }
});
test('core and mobility tips mention breathing', () => {
  for (const e of pool.filter((x) => [...CORE, 'mobility'].includes(x.category))) {
    assert.ok(e.tips.some((t) => /atm/i.test(t)), `${e.id}: breathing tip`);
  }
});
