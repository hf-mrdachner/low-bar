import { addDays, daysBetween } from './date.js';

export const MAX_FREEZES = 5;

export function initialState() {
  return { version: 1, history: [], freezes: { held: 1, progress: 0 } };
}

export function freezeThreshold(held) {
  return 7 * 2 ** held;
}

const isActive = (e) => e.kind === 'session' || e.kind === 'freeze';

function activeDays(history) {
  return [...new Set(history.filter(isActive).map((e) => e.date))].sort();
}

export function applyMissedDays(state, today) {
  const days = activeDays(state.history);
  if (days.length === 0) return state;
  const last = days[days.length - 1];
  if (daysBetween(last, today) <= 1) return state;
  const gap = daysBetween(last, today) - 1;
  const { held } = state.freezes;
  if (gap > held) return state;
  const added = [];
  for (let i = 1; i <= gap; i++) added.push({ date: addDays(last, i), kind: 'freeze' });
  return {
    ...state,
    history: [...state.history, ...added],
    freezes: { ...state.freezes, held: held - gap },
  };
}

export function recordSession(state, entry, today) {
  const firstSessionToday =
    entry.kind === 'session' &&
    !state.history.some((e) => e.date === today && e.kind === 'session');
  let { held, progress } = state.freezes;
  if (firstSessionToday) progress += 1;
  if (held < MAX_FREEZES && progress >= freezeThreshold(held)) {
    held += 1;
    progress = 0;
  }
  if (held >= MAX_FREEZES) progress = 0;
  return {
    ...state,
    history: [...state.history, { date: today, ...entry }],
    freezes: { held, progress },
  };
}

export function currentStreak(history, today) {
  const set = new Set(activeDays(history));
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function longestStreak(history) {
  const days = activeDays(history);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && daysBetween(days[i - 1], days[i]) === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

export function dayStatus(history) {
  const out = {};
  for (const e of history) {
    if (e.kind === 'session') out[e.date] = 'session';
    else if (e.kind === 'freeze' && out[e.date] !== 'session') out[e.date] = 'freeze';
  }
  return out;
}
