import { initialState } from './streak.js';

export const STORAGE_KEY = 'lowbar.state';

const KINDS = ['session', 'bonus', 'freeze'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validate(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Ungültiges Format: Objekt erwartet');
  }
  if (data.version !== 1) throw new Error('Unbekannte Version');
  if (!Array.isArray(data.history)) throw new Error('Ungültiger Eintrag in history: Array erwartet');
  for (const e of data.history) {
    if (e === null || typeof e !== 'object' || typeof e.date !== 'string' || !DATE_RE.test(e.date)) {
      throw new Error('Ungültiger Eintrag in history: Datum muss JJJJ-MM-TT sein');
    }
    if (!KINDS.includes(e.kind)) throw new Error('Ungültiger Eintrag in history: unbekannte Art');
  }
  const f = data.freezes;
  if (f === null || typeof f !== 'object') throw new Error('Ungültige Angabe zu freezes');
  if (!Number.isInteger(f.held) || f.held < 0 || f.held > 5) {
    throw new Error('Ungültige Anzahl freezes.held (0 bis 5 erwartet)');
  }
  if (!Number.isInteger(f.progress) || f.progress < 0) {
    throw new Error('Ungültiger Wert freezes.progress (ganze Zahl ab 0 erwartet)');
  }
  return data;
}

export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Datei ist kein gültiges JSON');
  }
  return validate(data);
}

export function loadState(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null || raw === undefined) return initialState();
  try {
    return parseImport(raw);
  } catch (e) {
    throw new Error(`Gespeicherter Zustand ist unlesbar: ${e.message}`);
  }
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportState(state) {
  return JSON.stringify(state, null, 2);
}
