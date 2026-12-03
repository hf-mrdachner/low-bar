import { addDays } from './date.js';

// Grid of day strings: 7 rows (Mon..Sun) x `weeks` columns; the last column holds `today`.
// Cells after today (rest of the current week) are future days.
export function heatmapDays(today, weeks = 12) {
  const [y, m, d] = today.split('-').map(Number);
  const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Mon=0
  const start = addDays(today, -wd - 7 * (weeks - 1));
  return Array.from({ length: 7 }, (_, r) =>
    Array.from({ length: weeks }, (_, c) => addDays(start, c * 7 + r)));
}
