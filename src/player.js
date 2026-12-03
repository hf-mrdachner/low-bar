// Session player state machine. Time is injected via nowMs; no own timers.
// remaining_s in getState() is Math.ceil of the remaining seconds (null for open steps).
export function createPlayer(steps, { speak = () => {}, beep = () => {}, onStep = () => {}, onDone = () => {} } = {}) {
  let status = 'idle';
  let index = 0;
  let skipped = 0;
  let endAt = null;        // absolute end time (ms) of current step while running; null for open
  let frozenMs = null;     // remaining ms while paused
  let said = new Set();
  let lastNow = 0;   // last nowMs seen, used by getState

  const isTimed = (s) => s.duration_s != null && s.type !== 'open';

  function begin(i, startMs) {
    index = i;
    said = new Set();
    const step = steps[i];
    endAt = isTimed(step) ? startMs + step.duration_s * 1000 : null;
    beep();
    if (step.announce) speak(step.announce);
    onStep(step, i);
  }

  function finish() {
    status = 'done';
    endAt = null;
    speak('Geschafft');
    onDone();
  }

  function advance(nowMs, startMs) {
    // move to next step beginning at startMs (virtual time), or finish
    if (index + 1 >= steps.length) { finish(); return; }
    begin(index + 1, startMs);
  }

  function countdown(nowMs) {
    const step = steps[index];
    if (endAt == null || !['work', 'pause', 'lead-in', 'switch'].includes(step.type)) return;
    const rem = (endAt - nowMs) / 1000;
    if (step.type === 'work' && step.duration_s >= 20 && rem <= 10 && !said.has('10')) {
      said.add('10'); speak('noch 10 Sekunden');
    }
    if (step.type === 'lead-in') return; // would cut off the first announcement
    for (const n of [3, 2, 1]) {
      if (rem <= n && !said.has(String(n))) { said.add(String(n)); speak(String(n)); }
    }
  }

  function tick(nowMs) {
    lastNow = nowMs;
    if (status !== 'running') return;
    // process passed steps in order; countdown speech for fully passed steps is skipped
    while (status === 'running' && endAt != null && endAt - nowMs <= 0) {
      advance(nowMs, endAt);
    }
    if (status === 'running') countdown(nowMs);
  }

  return {
    start(nowMs) {
      lastNow = nowMs;
      if (status !== 'idle') return;
      if (steps.length === 0) { status = 'running'; finish(); return; }
      status = 'running';
      begin(0, nowMs);
      tick(nowMs);
    },
    tick,
    pause(nowMs) {
      lastNow = nowMs;
      if (status !== 'running') return;
      frozenMs = endAt == null ? null : Math.max(0, endAt - nowMs);
      status = 'paused';
    },
    resume(nowMs) {
      lastNow = nowMs;
      if (status !== 'paused') return;
      endAt = frozenMs == null ? null : nowMs + frozenMs;
      frozenMs = null;
      status = 'running';
    },
    skip(nowMs) {
      lastNow = nowMs;
      if (status !== 'running') return;
      skipped++;
      advance(nowMs, nowMs);
    },
    finishOpen(nowMs) {
      lastNow = nowMs;
      if (status !== 'running' || steps[index].type !== 'open') return;
      advance(nowMs, nowMs);
    },
    getState() {
      let remaining_s = null;
      if (status === 'paused' && frozenMs != null) remaining_s = Math.ceil(frozenMs / 1000);
      else if (status === 'running' && endAt != null) remaining_s = Math.max(0, Math.ceil((endAt - lastNow) / 1000));
      return { status, index, remaining_s, skipped };
    },
  };
}
