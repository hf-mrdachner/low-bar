import { todayLocal } from './date.js';
import { generateSession, generateBonus } from './rotation.js';
import { buildTimeline, estimateDuration } from './timeline.js';
import { applyMissedDays, recordSession, currentStreak, longestStreak, dayStatus } from './streak.js';
import { loadState, saveState, parseImport, exportState, STORAGE_KEY } from './storage.js';
import { createPlayer } from './player.js';
import { initAudio, speak, beep, acquireWakeLock, releaseWakeLock } from './audio.js';
import { startScreen, sessionScreen, doneScreen, errorScreen, detailsScreen, statsScreen, importConfirmScreen } from './screens.js';

// Must match the CACHE suffix in sw.js (lowbar-v2).
const APP_VERSION = 'v2';

const root = document.getElementById('app');
let exercises = [];
let state = null;
let plan = null;           // { day, exercises }: keeps Start stable across re-renders
let run = null;            // { player, steps, kind, list, startMs, interval, raf, lastIndex }
let result = null;         // data for the Fertig screen
let screen = 'start';      // Router: 'start' | 'session' | 'done' | 'details' | 'stats' | 'import'
let backTo = 'start';      // where details returns to
let pendingImport = null;  // parsed state awaiting confirmation

const byId = (id) => exercises.find((e) => e.id === id);

function corePlan() {
  const day = todayLocal();
  if (!plan || plan.day !== day) plan = { day, exercises: generateSession(exercises, state.history) };
  return plan.exercises;
}

function render(name, arg) {
  screen = name;
  if (name === 'start') {
    const ex = corePlan();
    const secs = estimateDuration(buildTimeline(ex, 2));
    root.innerHTML = startScreen({
      streak: currentStreak(state.history, todayLocal()),
      freezes: state.freezes, exercises: ex, minutes: Math.ceil(secs / 60),
    });
  } else if (name === 'session') {
    const st = run.player.getState();
    const step = run.steps[Math.min(st.index, run.steps.length - 1)];
    root.innerHTML = sessionScreen({
      step, exName: byId(step.exercise_id).name,
      remaining: st.remaining_s, paused: st.status === 'paused', confirmAbort: !!run.confirmAbort,
    });
  } else if (name === 'done') {
    root.innerHTML = doneScreen(result);
  } else if (name === 'details') {
    root.innerHTML = detailsScreen(byId(arg));
  } else if (name === 'stats') {
    const today = todayLocal();
    root.innerHTML = statsScreen({
      current: currentStreak(state.history, today), longest: longestStreak(state.history),
      freezes: state.freezes, today, status: dayStatus(state.history), exercises, error: arg, version: APP_VERSION,
    });
  } else if (name === 'import') {
    root.innerHTML = importConfirmScreen({
      entries: pendingImport.history.length, freezes: pendingImport.freezes.held,
    });
  }
}

function stopRun(silence = false) {
  if (!run) return;
  clearInterval(run.interval);
  cancelAnimationFrame(run.raf);
  run.stopped = true;
  releaseWakeLock();
  if (silence && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  run = null;
}

function tick() {
  const r = run;
  if (!r || r.stopped) return;
  r.player.tick(performance.now());
  if (run !== r) return; // onDone ended the run
  const st = r.player.getState();
  if (st.index !== r.lastIndex) {
    r.lastIndex = st.index;
    render('session');
  } else {
    const el = root.querySelector('[data-timer]');
    if (el) el.textContent = st.remaining_s ?? '';
  }
}

function loop() {
  if (!run || run.stopped) return;
  tick();
  if (run) run.raf = requestAnimationFrame(loop);
}

function startRun(list, kind, rounds) {
  initAudio();
  acquireWakeLock();
  const steps = buildTimeline(list, rounds);
  const r = { steps, kind, list, lastIndex: 0, stopped: false, startMs: performance.now() };
  r.player = createPlayer(steps, { speak, beep, onDone: () => complete(r) });
  run = r;
  r.player.start(r.startMs);
  if (run !== r) return;
  render('session');
  r.interval = setInterval(tick, 250);
  r.raf = requestAnimationFrame(loop);
}

function complete(r) {
  const duration_s = Math.round((performance.now() - r.startMs) / 1000);
  const today = todayLocal(); // date at completion time
  state = applyMissedDays(state, today); // fill gaps before a later day is recorded
  const before = state.freezes.held;
  state = recordSession(state,
    { kind: r.kind, exercise_ids: r.list.map((e) => e.id), duration_s }, today);
  saveState(localStorage, state);
  result = {
    streak: currentStreak(state.history, today),
    freezeEarned: state.freezes.held > before,
    wasBonus: r.kind === 'bonus',
    exercises: r.list.map((e) => ({ id: e.id, name: e.name })),
  };
  plan = null;
  stopRun();
  render('done');
}

function refreshDay() {
  state = applyMissedDays(state, todayLocal());
  saveState(localStorage, state);
}

const act = (fn) => () => { fn(run.player, performance.now()); tick(); if (run) render('session'); };

const actions = {
  start: () => startRun(plan?.exercises ?? corePlan(), 'session', 2), // the displayed plan, even if the day changed
  bonus: () => startRun(generateBonus(exercises, state.history), 'bonus', 1),
  pause: act((p, now) => p.pause(now)),
  resume: act((p, now) => p.resume(now)),
  skip: act((p, now) => p.skip(now)),
  'finish-open': act((p, now) => p.finishOpen(now)),
  abort: () => {
    run.confirmAbort = true;
    run.player.pause(performance.now());
    render('session');
  },
  'abort-no': () => {
    run.confirmAbort = false;
    run.player.resume(performance.now());
    render('session');
  },
  'abort-yes': () => { stopRun(true); refreshDay(); render('start'); },
  home: () => { refreshDay(); render('start'); },
  details: (id) => { if (screen !== 'details') backTo = screen; render('details', id); },
  back: () => render(backTo),
  stats: () => render('stats'),
  export: () => {
    const blob = new Blob([exportState(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `low-bar-backup-${todayLocal()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  import: () => document.getElementById('import-file')?.click(),
  'import-confirm': () => {
    state = pendingImport;
    pendingImport = null;
    plan = null;
    refreshDay(); // applies missed days and saves
    render('start');
  },
  'copy-raw': () => navigator.clipboard?.writeText(localStorage.getItem(STORAGE_KEY) ?? ''),
  reset: () => {
    if (confirm('Alle Daten wirklich löschen?')) { localStorage.removeItem(STORAGE_KEY); location.reload(); }
  },
};

root.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-action]');
  const fn = btn && actions[btn.dataset.action];
  if (fn) fn(btn.dataset.id);
});

root.addEventListener('change', async (ev) => {
  if (ev.target.id !== 'import-file') return;
  const file = ev.target.files[0];
  if (!file) return;
  try {
    pendingImport = parseImport(await file.text());
    render('import');
  } catch (e) {
    pendingImport = null;
    render('stats', e.message);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !state || run) return;
  refreshDay();
  if (screen === 'start') render('start');
});

async function init() {
  try {
    state = loadState(localStorage);
  } catch (e) {
    root.innerHTML = errorScreen(e.message);
    return;
  }
  try {
    exercises = await (await fetch('data/exercises.json')).json();
  } catch {
    root.innerHTML = '<p class="error">Übungen konnten nicht geladen werden.</p>';
    return;
  }
  refreshDay();
  try { navigator.storage?.persist?.()?.catch?.(() => {}); } catch {}
  render('start');
}

init();

// No service worker on localhost: its cache-first strategy would hide changes during development.
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && !isLocal) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
