// VibraGuard — التخزين المحلي: الإعدادات وسجل الأعطال (يعمل أوفلاين).

import { RIG } from './standards.js?v=20261228c';

const SETTINGS_KEY = 'vibraguard.settings.v1';
const LOG_KEY = 'vibraguard.log.v1';
const THEME_KEY = 'vibraguard.theme.v1';

export const DEFAULT_SETTINGS = {
  vibClass: 'class1',
  ratedCurrent: RIG.ratedCurrent,
  ratedRpm: RIG.ratedRpm,
  ambient: RIG.ambient,
  ambientMax: RIG.ambientMax,
  baselineTemp: RIG.baselineTemp,
  intervalMs: 1000
};

export function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* تجاهل */ }
}

export function loadTheme() {
  try { return localStorage.getItem(THEME_KEY) || 'dark'; } catch { return 'dark'; }
}
export function saveTheme(t) {
  try { localStorage.setItem(THEME_KEY, t); } catch { /* تجاهل */ }
}

export function loadLog() {
  try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch { return []; }
}

function saveLog(rows) {
  try { localStorage.setItem(LOG_KEY, JSON.stringify(rows.slice(0, 500))); } catch { /* تجاهل */ }
}

/** يسجّل حدثاً واحداً؛ يمنع التكرار اللانهائي بنفس النوع في وقت قصير. */
export function addLogEvent(ev) {
  const rows = loadLog();
  const last = rows[0];
  if (last && last.faultId === ev.faultId && last.state === ev.state && ev.ts - last.ts < 60000) {
    return rows;
  }
  rows.unshift(ev);
  saveLog(rows);
  return rows;
}

export function clearLog() { saveLog([]); return []; }

export function logToCSV(rows) {
  const head = ['الوقت', 'الحالة', 'العطل المحتمل', 'نسبة الصحة', 'الاهتزاز (mm/s)', 'الحرارة (C)', 'التيار (A)', 'السرعة (RPM)', 'مؤشر القمم'];
  const lines = rows.map((r) => [
    new Date(r.ts).toLocaleString('en-GB'),
    r.state === 'danger' ? 'خطر' : 'تحذير',
    r.faultAr,
    r.health,
    r.vib?.toFixed(2),
    r.temp?.toFixed(1),
    r.current?.toFixed(2),
    Math.round(r.rpm ?? 0),
    r.crest?.toFixed(2)
  ].join(','));
  return '\ufeff' + [head.join(','), ...lines].join('\n');
}
