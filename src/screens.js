// Pure screen templates (return HTML strings). All dynamic text goes through esc().
import { MAX_FREEZES, freezeThreshold } from './streak.js';
import { heatmapDays } from './heatmap.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

const SIDE = { left: 'Links', right: 'Rechts' };
const LABEL = { 'lead-in': 'Gleich geht es los', pause: 'Pause', switch: 'Wechsel' };

export function startScreen({ streak, freezes, exercises, minutes }) {
  const toNext = freezes.held >= MAX_FREEZES ? null : freezeThreshold(freezes.held) - freezes.progress;
  const next = toNext === null ? '' : ` · noch ${toNext} Tage bis zum nächsten Freeze`;
  return `
    <div class="center">
      <div class="label">Streak</div>
      <div class="streak">${streak}</div>
      <div class="label">Freezes ${freezes.held}/${MAX_FREEZES}${next}</div>
    </div>
    <ul class="list">${exercises.map((e) =>
      `<li><button class="link" data-action="details" data-id="${esc(e.id)}">${esc(e.name)}</button></li>`).join('')}</ul>
    <div class="center label">ca. ${minutes} Min.</div>
    <button class="primary" data-action="start">Start</button>
    <button data-action="stats">Statistik</button>`;
}

export function sessionScreen({ step, exName, remaining, paused, confirmAbort = false }) {
  const open = step.type === 'open';
  const controls = confirmAbort ? `
    <div class="center label">Session abbrechen? Zählt nicht.</div>
    <button class="danger" data-action="abort-yes">Ja, abbrechen</button>
    <button class="primary" data-action="abort-no">Weiter trainieren</button>` : `
    ${open ? '<button class="primary" data-action="finish-open">Fertig</button>' : ''}
    <div class="row">
      <button data-action="${paused ? 'resume' : 'pause'}">${paused ? 'Weiter' : 'Pause'}</button>
      <button data-action="skip">Skip</button>
    </div>
    <button class="danger" data-action="abort">Abbrechen</button>`;
  return `
    <div class="center">
      <div class="label">${esc(LABEL[step.type] || '')}</div>
      <div class="ex-name">${esc(exName)}</div>
      <div class="side">${esc(SIDE[step.side] || '')}</div>
      ${open ? '' : `<div class="timer" data-timer>${remaining ?? ''}</div>`}
    </div>
    ${controls}`;
}

export function doneScreen({ streak, freezeEarned, wasBonus, exercises = [] }) {
  return `
    <div class="center">
      <div class="ex-name">Geschafft</div>
      <div class="label">Streak</div>
      <div class="streak">${streak}</div>
      ${freezeEarned ? '<div class="highlight">Neuer Freeze verdient!</div>' : ''}
    </div>
    <ul class="list">${exercises.map((e) =>
      `<li><button class="link" data-action="details" data-id="${esc(e.id)}">${esc(e.name)}</button></li>`).join('')}</ul>
    ${wasBonus ? '' : '<button data-action="bonus">Bonus</button>'}
    <button class="primary" data-action="home">Fertig</button>`;
}

export function errorScreen(message) {
  return `
    <h1>Fehler</h1>
    <p class="error">${esc(message)}</p>
    <button data-action="copy-raw">Rohdaten kopieren</button>
    <button class="danger" data-action="reset">Zurücksetzen</button>`;
}

export function detailsScreen(ex) {
  const video = ex.video_url && /^https:\/\//.test(ex.video_url)
    ? `<a class="video" href="${esc(ex.video_url)}" target="_blank" rel="noopener">Video ansehen</a>` : '';
  const tips = ex.tips?.length
    ? `<h2>Worauf achten</h2><ul class="tips">${ex.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
  return `
    <div class="ex-name">${esc(ex.name)}</div>
    <p>${esc(ex.description)}</p>
    <p class="cue">${esc(ex.cue)}</p>
    ${tips}
    ${video}
    <button data-action="back">Zurück</button>`;
}

const CATEGORIES = [
  ['anti-extension', 'Anti-Extension'], ['anti-rotation', 'Anti-Rotation / seitlich'],
  ['hip-back', 'Hüfte / Rücken'], ['control', 'Kontrolle'], ['kihon', 'Kihon'],
  ['kata', 'Kata'], ['mobility', 'Mobility'],
];

export function statsScreen({ current, longest, freezes, today, status, exercises, error, version = '' }) {
  const cells = heatmapDays(today, 12).map((row) => row.map((day) => {
    const cls = day > today ? 'future' : (status[day] || 'empty');
    return `<span class="cell ${cls}" title="${esc(day)}"></span>`;
  }).join('')).join('');
  const progress = freezes.held >= MAX_FREEZES ? 'Maximum erreicht'
    : `Fortschritt ${freezes.progress}/${freezeThreshold(freezes.held)}`;
  const groups = CATEGORIES.map(([key, title]) => {
    const items = exercises.filter((e) => e.category === key);
    if (!items.length) return '';
    return `<h2>${esc(title)}</h2><ul class="list">${items.map((e) =>
      `<li><button class="link" data-action="details" data-id="${esc(e.id)}">${esc(e.name)}</button></li>`).join('')}</ul>`;
  }).join('');
  return `
    <div class="row stats">
      <div class="center"><div class="label">Streak</div><div class="big">${current}</div></div>
      <div class="center"><div class="label">Längster</div><div class="big">${longest}</div></div>
      <div class="center"><div class="label">Freezes</div><div class="big">${freezes.held}/${MAX_FREEZES}</div></div>
    </div>
    <div class="center label">${esc(progress)}</div>
    <div class="heatmap">${cells}</div>
    <div class="center label">Voll = Session, Umriss = Freeze</div>
    <h2>Backup</h2>
    ${error ? `<p class="error">${esc(error)}</p>` : ''}
    <div class="row">
      <button data-action="export">Exportieren</button>
      <button data-action="import">Importieren</button>
    </div>
    <input type="file" id="import-file" accept="application/json,.json" hidden>
    <h2>Übungen</h2>
    ${groups}
    <button data-action="home">Zurück</button>
    ${version ? `<div class="center label">Version ${esc(version)}</div>` : ''}`;
}

export function importConfirmScreen({ entries, freezes }) {
  return `
    <div class="center">
      <div class="ex-name">Import</div>
      <p>Backup enthält ${entries} Einträge und ${freezes} Freezes. Die aktuellen Daten werden ersetzt.</p>
    </div>
    <button class="danger" data-action="import-confirm">Daten ersetzen</button>
    <button data-action="stats">Abbrechen</button>`;
}
