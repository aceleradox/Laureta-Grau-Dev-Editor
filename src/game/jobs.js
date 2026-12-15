// Empregos da versão 1.1.28.
// Cada emprego tem nível próprio de 1 a 100, salvo em localStorage (gf_jobs_v1).
// Eletricista (nv 3) e Policial (nv 8) desbloqueiam pelo nível de emprego.
// Durante o turno de trabalho não há perseguição policial.
import { getCity, getCityJob } from './cities.js';
import { SAVE_KEYS, loadSave, writeSave, isSavedUnlocked, unlockSaved } from './persistent.js';

export const MAX_JOB_LEVEL = 100;

export const GLOBAL_JOBS = [
  {
    id: 'eletricista',
    name: 'Eletricista',
    icon: '🔌',
    kind: 'electric',
    place: 'Postes de luz',
    target: 5,
    pay: 420,
    minLevel: 3,
    desc: 'Conserte 5 postes de luz. Chegue perto do poste e pressione G.',
    action: 'Consertar poste'
  },
  {
    id: 'policial',
    name: 'Policial',
    icon: '🚓',
    kind: 'patrol',
    place: 'Patrulha da cidade',
    target: 4,
    pay: 600,
    minLevel: 8,
    desc: 'Complete 4 rondas de patrulha. É liberado ao subir de nível.',
    action: 'Fazer ronda'
  }
];

const ICONS = {
  motoboy: '🛵',
  adegueiro: '🍺',
  pasteleiro: '🥟',
  cozinheiro: '🍲',
  eletricista: '🔌',
  entregador: '🛵',
  garcom: '🍽️',
  frentista: '⛽',
  assessor: '🏛️',
  policial: '🚓'
};

function freshJobLevel() {
  return { level: 1, xp: 0, shifts: 0, tasks: 0, pay: 0 };
}

// State: { level: 1..100 (carreira), xp, lastJobId, jobs: { [id]: freshJobLevel() } }
function normalizedState(raw) {
  const state = raw && typeof raw === 'object' ? raw : {};
  const jobs = state.jobs && typeof state.jobs === 'object' ? state.jobs : {};
  const out = {
    level: Math.max(1, Math.min(MAX_JOB_LEVEL, Number(state.level) || 1)),
    xp: Math.max(0, Number(state.xp) || 0),
    lastJobId: state.lastJobId || null,
    jobs
  };
  for (const key of Object.keys(jobs)) {
    jobs[key] = { ...freshJobLevel(), ...(jobs[key] || {}) };
    jobs[key].level = Math.max(1, Math.min(MAX_JOB_LEVEL, Number(jobs[key].level) || 1));
  }
  return out;
}

export function getJobSave() {
  return normalizedState(loadSave(SAVE_KEYS.jobs, {}));
}

function saveJobState(state) {
  const clean = normalizedState(state);
  writeSave(SAVE_KEYS.jobs, clean);
  return clean;
}

// XP necessário para o próximo nível (cresce suavemente até o 100).
export function jobXpNeeded(level = 1) {
  return 60 + Math.max(0, Math.min(MAX_JOB_LEVEL, level)) * 40;
}

export function jobCareerLevel() {
  return getJobSave().level;
}

export function getJobLevel(jobId) {
  return getJobSave().jobs?.[jobId]?.level || 1;
}

// Soma XP ao emprego e à carreira de empregos. Guarda tudo no localStorage.
export function grantJobXp(jobId, amount = 0) {
  const state = getJobSave();
  const xp = Math.max(0, Math.round(Number(amount) || 0));
  const apply = (entry) => {
    entry.xp += xp;
    let leveled = false;
    while (entry.level < MAX_JOB_LEVEL && entry.xp >= jobXpNeeded(entry.level)) {
      entry.xp -= jobXpNeeded(entry.level);
      entry.level++;
      leveled = true;
    }
    if (entry.level >= MAX_JOB_LEVEL) entry.xp = 0;
    return leveled;
  };

  let leveled = false;
  if (jobId) {
    const entry = state.jobs[jobId] || (state.jobs[jobId] = freshJobLevel());
    leveled = apply(entry) || leveled;
  }
  const career = { level: state.level, xp: state.xp };
  const careerLeveled = apply(career);
  state.level = career.level;
  state.xp = career.xp;
  saveJobState(state);
  return { level: career.level, jobLevel: jobId ? state.jobs[jobId].level : 1, leveled: leveled || careerLeveled };
}

export function selectJob(jobId) {
  const state = getJobSave();
  state.lastJobId = jobId || null;
  saveJobState(state);
}

export function recordJobTask(jobId) {
  const state = getJobSave();
  const entry = state.jobs[jobId] || (state.jobs[jobId] = freshJobLevel());
  entry.tasks++;
  saveJobState(state);
  return grantJobXp(jobId, 25);
}

export function recordJobCompletion(jobId, reward = 0, tasks = 0) {
  const state = getJobSave();
  const entry = state.jobs[jobId] || (state.jobs[jobId] = freshJobLevel());
  entry.shifts++;
  entry.pay += Math.max(0, Math.round(Number(reward) || 0));
  saveJobState(state);
  return grantJobXp(jobId, 80 + Math.max(0, Number(tasks) || 0) * 5);
}

export function isJobUnlocked(job, level = jobCareerLevel()) {
  if (!job) return false;
  if (!job.minLevel) return true;
  return Number(level) >= Number(job.minLevel) || isSavedUnlocked(SAVE_KEYS.jobsUnlocked, job.id);
}

export function unlockJob(id) {
  return unlockSaved(SAVE_KEYS.jobsUnlocked, id);
}

export function cityJobDefinition(cityId) {
  const city = getCity(cityId);
  const job = getCityJob(cityId);
  return {
    ...job,
    cityId: city.id,
    cityName: city.name,
    icon: ICONS[job.id] || '💼',
    minLevel: 1,
    note: `Emprego exclusivo de ${city.name}`
  };
}

// Lista do menu "Empregos" para a cidade atual, com nível 1..100 salvo.
export function getJobsForCity(cityId, level = jobCareerLevel()) {
  const cityJob = cityJobDefinition(cityId);
  const state = getJobSave();
  return [
    {
      ...cityJob,
      level: state.jobs[cityJob.id]?.level || 1,
      xp: state.jobs[cityJob.id]?.xp || 0,
      shifts: state.jobs[cityJob.id]?.shifts || 0,
      locked: false,
      lockText: ''
    },
    ...GLOBAL_JOBS.map(job => {
      const locked = !isJobUnlocked(job, level);
      const entry = state.jobs[job.id] || freshJobLevel();
      return {
        ...job,
        level: entry.level,
        xp: entry.xp,
        shifts: entry.shifts,
        locked,
        lockText: locked ? `Bloqueado: nível de emprego ${job.minLevel}` : ''
      };
    })
  ];
}

export function getJob(id, cityId) {
  if (!id) return null;
  const cityJob = cityJobDefinition(cityId);
  if (cityJob.id === id) return cityJob;
  return GLOBAL_JOBS.find(j => j.id === id) || null;
}

// Objetivo no formato usado pelo MissionManager.
export function jobObjective(job, city) {
  if (!job) return null;
  return {
    id: `job-${job.id}`,
    name: `${job.icon || '💼'} ${job.name}`,
    kind: 'job',
    jobId: job.id,
    jobKind: job.kind,
    jobPlace: job.place,
    jobAction: job.action || 'Trabalhar',
    desc: job.desc,
    hint: `Pressione G perto do local indicado. ${job.place}.`,
    target: job.target || 3,
    timeLimit: 240,
    reward: job.pay || 300,
    wanted: 0,
    noPolice: true,
    cityId: city?.id || 'samambaia',
    cityName: city?.name || ''
  };
}

export const DRINK_TYPES = ['Adega', 'Distribuidora', 'Bar', 'Jantinha', 'Lanchonete'];

export function canDrinkAt(store) {
  if (!store) return false;
  const text = `${store.name || ''} ${store.type || ''}`.toLowerCase();
  return DRINK_TYPES.some(t => text.includes(t.toLowerCase()));
}

// Bebidas também viram hábito salvo: quantidade e último estabelecimento.
export function getDrinkSave() {
  const raw = loadSave(SAVE_KEYS.drinks, {});
  return { count: Number(raw?.count || 0), lastPlace: raw?.lastPlace || null };
}

export function recordDrink(place) {
  const prev = getDrinkSave();
  const next = { count: prev.count + 1, lastPlace: place || prev.lastPlace };
  writeSave(SAVE_KEYS.drinks, next);
  return next;
}

// Postes consertados pelo eletricista voltam acesos depois de trocar de cidade/reload.
export function getFixedPoles(cityId) {
  const all = loadSave(SAVE_KEYS.poles, {});
  return Array.isArray(all?.[cityId]) ? all[cityId] : [];
}

export function recordPoleFix(cityId, x, z) {
  const all = loadSave(SAVE_KEYS.poles, {});
  const list = Array.isArray(all?.[cityId]) ? all[cityId] : [];
  const exists = list.some(p => Math.abs(p.x - x) < 0.5 && Math.abs(p.z - z) < 0.5);
  if (!exists) {
    list.push({ x, z });
    all[cityId] = list;
    writeSave(SAVE_KEYS.poles, all);
  }
  return list;
}
