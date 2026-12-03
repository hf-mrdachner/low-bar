import { test } from 'node:test';
import assert from 'node:assert/strict';
import { todayLocal, addDays, daysBetween } from '../src/date.js';

test('todayLocal uses local calendar day', () => {
  assert.equal(todayLocal(new Date(2026, 11, 2, 23, 59)), '2026-12-02');
  assert.equal(todayLocal(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
});
test('addDays crosses month, year and DST boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});
test('daysBetween', () => {
  assert.equal(daysBetween('2026-12-01', '2026-12-04'), 3);
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(daysBetween('2026-12-04', '2026-12-01'), -3);
});
