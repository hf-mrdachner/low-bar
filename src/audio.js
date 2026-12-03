// Browser adapter: speech, beep, wake lock. initAudio() must run inside a tap handler.
let audioCtx = null;
let voice = null;
let wakeLock = null;
let wantLock = false;
let listening = false;

function pickVoice() {
  if (typeof speechSynthesis === 'undefined') return;
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return;
  const norm = (v) => (v.lang || '').replace('_', '-');
  voice = voices.find((v) => norm(v) === 'de-DE')
    || voices.find((v) => norm(v).startsWith('de-'))
    || null;
}

export function initAudio() {
  try {
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
  if (typeof speechSynthesis !== 'undefined') {
    if (!listening) {
      speechSynthesis.addEventListener('voiceschanged', pickVoice);
      listening = true;
    }
    pickVoice();
  }
}

export function speak(text) {
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

export function beep() {
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 880;
  osc.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.15);
}

export async function acquireWakeLock() {
  wantLock = true;
  if (!('wakeLock' in navigator) || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch { wakeLock = null; }
}

export async function releaseWakeLock() {
  wantLock = false;
  const l = wakeLock;
  wakeLock = null;
  if (l) { try { await l.release(); } catch { /* ignore */ } }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantLock) acquireWakeLock();
});
