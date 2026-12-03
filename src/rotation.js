export const CORE_CATEGORIES = ['anti-extension', 'anti-rotation', 'hip-back', 'control'];
export const BONUS_CATEGORIES = ['kihon', 'kata', 'mobility'];

export function lastUsedMap(history) {
  const map = {};
  for (const entry of history) {
    if (entry.kind !== 'session' && entry.kind !== 'bonus') continue;
    for (const id of entry.exercise_ids ?? []) {
      if (map[id] === undefined || entry.date > map[id]) map[id] = entry.date;
    }
  }
  return map;
}

// Never used sorts before any date string.
const key = (used, id) => used[id] ?? '';

function pickOldest(items, keyOf, rng) {
  let min = null;
  let ties = [];
  for (const item of items) {
    const k = keyOf(item);
    if (min === null || k < min) {
      min = k;
      ties = [item];
    } else if (k === min) {
      ties.push(item);
    }
  }
  return ties[Math.floor(rng() * ties.length)];
}

function pickFromCategory(exercises, category, used, rng) {
  const items = exercises.filter((e) => e.category === category);
  return pickOldest(items, (e) => key(used, e.id), rng);
}

function categoryLastUsed(exercises, category, used) {
  let latest = '';
  for (const e of exercises) {
    if (e.category === category && key(used, e.id) > latest) latest = key(used, e.id);
  }
  return latest;
}

export function generateSession(exercises, history, rng = Math.random) {
  const used = lastUsedMap(history);
  const remaining = CORE_CATEGORIES
    .filter((c) => exercises.some((e) => e.category === c))
    .map((c) => ({ c, last: categoryLastUsed(exercises, c, used) }));
  // Oldest categories first; ties are broken by rng so no category is favoured.
  const chosen = new Set();
  while (chosen.size < 3 && remaining.length > 0) {
    const min = remaining.reduce((m, x) => (x.last < m ? x.last : m), remaining[0].last);
    const ties = remaining.filter((x) => x.last === min);
    const pick = ties[Math.floor(rng() * ties.length)];
    chosen.add(pick.c);
    remaining.splice(remaining.indexOf(pick), 1);
  }
  return CORE_CATEGORIES
    .filter((c) => chosen.has(c))
    .map((c) => pickFromCategory(exercises, c, used, rng));
}

export function generateBonus(exercises, history, rng = Math.random) {
  const used = lastUsedMap(history);
  return BONUS_CATEGORIES
    .filter((c) => exercises.some((e) => e.category === c))
    .map((c) => pickFromCategory(exercises, c, used, rng));
}
