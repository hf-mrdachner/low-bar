const LEAD_IN_S = 5;
const PAUSE_S = 10;
const SWITCH_S = 5;

export function describe(ex) {
  if (ex.mode === 'open') return ex.name;
  if (ex.mode === 'reps') {
    return ex.per_side ? `${ex.name}, ${ex.reps} pro Seite` : `${ex.name}, ${ex.reps} Wiederholungen`;
  }
  return `${ex.name}, ${ex.duration_s} Sekunden${ex.per_side ? ' pro Seite' : ''}`;
}

const step = (type, exercise_id, side, duration_s, announce) =>
  ({ type, exercise_id, side, duration_s, announce });

export function buildTimeline(exercises, rounds) {
  const steps = [];
  let first = true;
  for (let r = 0; r < rounds; r++) {
    for (const ex of exercises) {
      const text = describe(ex);
      if (first) {
        steps.push(step('lead-in', ex.id, null, LEAD_IN_S, `Nächste Übung: ${text}`));
        first = false;
      } else {
        steps.push(step('pause', ex.id, null, PAUSE_S, `Pause, 10 Sekunden. Nächste Übung: ${text}`));
      }
      // Execution cue once, as the first set starts (round 1 only). Spoken here rather than
      // with the preceding announcement, which the next beep/countdown would cut off.
      const cue = r === 0 ? (ex.cue ?? null) : null;
      if (ex.mode === 'open') {
        steps.push(step('open', ex.id, null, null, cue));
        continue;
      }
      const dur = ex.mode === 'duration' ? ex.duration_s : ex.time_budget_s;
      if (ex.per_side) {
        steps.push(step('work', ex.id, 'left', dur, cue));
        steps.push(step('switch', ex.id, null, SWITCH_S, 'Wechsel'));
        steps.push(step('work', ex.id, 'right', dur, null));
      } else {
        steps.push(step('work', ex.id, null, dur, cue));
      }
    }
  }
  return steps;
}

export function estimateDuration(steps) {
  return steps.reduce((sum, s) => sum + (s.duration_s ?? 0), 0);
}
