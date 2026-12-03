import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heatmapDays } from '../src/heatmap.js';

test('heatmapDays: 7 rows x 12 columns = 84 cells', () => {
  const g = heatmapDays('2026-12-02', 12);
  assert.equal(g.length, 7);
  assert.ok(g.every((row) => row.length === 12));
});

test('heatmapDays: today sits in last column at its Monday-first weekday row', () => {
  const g = heatmapDays('2026-12-02', 12); // Wednesday
  assert.equal(g[2][11], '2026-12-02');
  assert.equal(g[0][11], '2026-11-30'); // Monday of that week
  assert.equal(g[6][11], '2026-12-06');
});

test('heatmapDays: Monday and Sunday today, consecutive columns', () => {
  assert.equal(heatmapDays('2026-11-30', 12)[0][11], '2026-11-30');
  assert.equal(heatmapDays('2026-12-06', 12)[6][11], '2026-12-06');
  const g = heatmapDays('2026-12-02', 12);
  assert.equal(g[0][0], '2026-09-14');
  assert.equal(g[0][1], '2026-09-21');
});
