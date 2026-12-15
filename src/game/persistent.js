// persistent.js — helper único para os saves novos da v1.1.28.
// Tudo é opcional: se o navegador bloquear localStorage, o jogo continua normal.
export const SAVE_KEYS = {
  city: 'gf_city',
  cities: 'gf_cities_v1',
  jobs: 'gf_jobs_v1',
  jobsUnlocked: 'gf_jobs_unlocked_v1',
  stories: 'gf_stories_v1',
  drinks: 'gf_drinks_v1',
  poles: 'gf_poles_v1',
  christmas: 'gf_christmas_v1',
  jobCheckpoints: 'gf_job_checkpoints_v1'
};

export function loadSave(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function writeSave(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function isSavedUnlocked(key, id) {
  const list = loadSave(key, []);
  return Array.isArray(list) && list.includes(id);
}

// Adiciona um id uma única vez (cidade liberada por nível, emprego liberado, etc.).
export function unlockSaved(key, id) {
  if (!id) return false;
  const list = loadSave(key, []);
  const arr = Array.isArray(list) ? list : [];
  if (arr.includes(id)) return false;
  arr.push(id);
  return writeSave(key, arr);
}
