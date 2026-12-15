// Progressão por modo: nível 1..99, XP salvo em localStorage.
// Cada nível turbina a moto; os desafios abaixo aumentam a dificuldade.
import { MODES } from './modes.js';

export const PROGRESSION_KEY = 'gf_progression_v1';
export const MAX_LEVEL = 99;

const MODE_IDS = MODES.map(m => m.id);

export const MODE_CONFIG = {
  normal: { kind: 'normal', target: 0, reward: 0, checkpoints: 0, timeLimit: null, wanted: 0, aggression: 1 },
  'parkour-moto': { kind: 'checkpoints', target: 8, reward: 350, checkpoints: 8, timeLimit: 180, wanted: 2, aggression: 1, airTarget: 8 },
  'parkour-pe': { kind: 'checkpoints', target: 6, reward: 350, checkpoints: 6, timeLimit: 180, wanted: 2, aggression: 1, foot: true, distanceTarget: 600 },
  garupa: { kind: 'wheelie', target: 15, reward: 400, checkpoints: 0, timeLimit: 180, wanted: 1, aggression: 1 },
  corrida: { kind: 'checkpoints', target: 8, reward: 450, checkpoints: 8, timeLimit: 180, wanted: 1, aggression: 1 },
  assalto: { kind: 'assalto', target: 3, reward: 700, checkpoints: 0, timeLimit: 240, wanted: 0, aggression: 1.2, robberies: 3 },
  'fuga-cidade': { kind: 'cityEscape', target: 1, reward: 600, checkpoints: 0, timeLimit: 180, wanted: 3, aggression: 1.35 },
  entrega: { kind: 'checkpoints', target: 4, reward: 500, checkpoints: 4, timeLimit: 200, wanted: 0, aggression: 1, delivery: true },
  'fuga-impossivel': { kind: 'escape', target: 5, reward: 1500, checkpoints: 0, timeLimit: 150, wanted: 5, aggression: 1.9, hardcore: true },
  maniac: { kind: 'wrongWay', target: 12, reward: 650, checkpoints: 0, timeLimit: 210, wanted: 1, aggression: 1.15 },
  satanic: { kind: 'scares', target: 10, reward: 700, checkpoints: 0, timeLimit: 200, wanted: 2, aggression: 1.2 },
  copbait: { kind: 'bait', target: 5, reward: 800, checkpoints: 0, timeLimit: 210, wanted: 1, aggression: 1.4 },
  historia: { kind: 'story', target: 3, reward: 900, checkpoints: 0, timeLimit: 240, wanted: 0, aggression: 1.1, story: true },
  levelup: { kind: 'levelup', target: 1, reward: 500, checkpoints: 0, timeLimit: 210, wanted: 1, aggression: 1, levelTarget: 1 },
  career: { kind: 'normal', target: 0, reward: 0, checkpoints: 0, timeLimit: 180, wanted: 0, aggression: 1 }
};

export const MODE_ABILITIES = [
  { level: 2, name: 'Rota estendida', desc: '+1 checkpoint ou +1 loja' },
  { level: 4, name: 'Procurado +', desc: '+1 estrela no início' },
  { level: 6, name: 'Cronômetro curto', desc: 'menos 10s no tempo' },
  { level: 8, name: 'Caça agressiva', desc: 'polícia mais rápida' },
  { level: 10, name: 'Bounty ampliado', desc: 'recompensa crescente' },
  { level: 12, name: 'Lenda do Grau', desc: 'desafio máximo iniciado' },
  { level: 15, name: 'Rampa dos Prédios', desc: 'saltos mais longos entre tetos' },
  { level: 25, name: 'Caçada Real', desc: 'polícia com perseguição previsiva' },
  { level: 50, name: 'Maniaco Urbano', desc: 'trânsito denso e mais denúncias' },
  { level: 75, name: 'Taser Resist', desc: 'resistência reforçada ao taser' },
  { level: 99, name: 'Lenda 99', desc: 'todas as motos turbinadas' }
];

const clampLevel = (n) => Math.min(MAX_LEVEL, Math.max(1, Math.floor(Number(n) || 1)));
const clamp = (v, min, max) => Math.min(max, Math.max(min, Number(v) || 0));

function defaultProgression() {
  const levels = {}, xp = {};
  for (const id of MODE_IDS) { levels[id] = 1; xp[id] = 0; }
  return { levels, xp };
}

export function loadProgression() {
  try {
    const raw = localStorage.getItem(PROGRESSION_KEY);
    const data = raw ? JSON.parse(raw) : {};
    const result = defaultProgression();
    if (!data || typeof data !== 'object') return result;
    for (const id of MODE_IDS) {
      result.levels[id] = clampLevel(data.levels?.[id] ?? 1);
      result.xp[id] = Math.max(0, Math.floor(Number(data.xp?.[id]) || 0));
    }
    return result;
  } catch {
    return defaultProgression();
  }
}

export function saveProgression(data) {
  try { localStorage.setItem(PROGRESSION_KEY, JSON.stringify(data)); } catch {}
}

export function getLevel(modeId) {
  return loadProgression().levels[modeId] ?? 1;
}

export function getModeXp(modeId) {
  return loadProgression().xp[modeId] ?? 0;
}

export function xpNeededForLevel(level) {
  return 80 + clampLevel(level) * 40;
}

export function nextAbility(level) {
  return MODE_ABILITIES.find(a => a.level > clampLevel(level)) || null;
}

export function unlockedAbilities(level) {
  return MODE_ABILITIES.filter(a => a.level <= clampLevel(level));
}

// XP por missão/objetivo. O nível máximo é 99 e cada level up dá tuning grátis.
export function grantModeXp(modeId, amount) {
  const data = loadProgression();
  const id = MODE_IDS.includes(modeId) ? modeId : 'normal';
  const prevLevel = data.levels[id];
  const unlocked = [];
  data.xp[id] += Math.max(0, Math.floor(Number(amount) || 0));
  while (data.levels[id] < MAX_LEVEL && data.xp[id] >= xpNeededForLevel(data.levels[id])) {
    data.xp[id] -= xpNeededForLevel(data.levels[id]);
    data.levels[id]++;
    const ability = MODE_ABILITIES.find(a => a.level === data.levels[id]);
    if (ability) unlocked.push(ability);
  }
  if (data.levels[id] === MAX_LEVEL) data.xp[id] = 0;
  saveProgression(data);
  return {
    modeId: id,
    level: data.levels[id],
    prevLevel,
    xp: data.xp[id],
    leveled: data.levels[id] > prevLevel,
    unlocked
  };
}

// Dificuldade escalada até o nível 99.
export function getModeConfig(modeId, level = 1) {
  const base = MODE_CONFIG[modeId] || MODE_CONFIG.normal;
  const step = clampLevel(level) - 1;
  const cfg = { ...base };
  cfg.aggressionMult = clamp(1 + step * 0.018, 1, 2.8);
  cfg.rewardMult = 1 + step * 0.08;
  cfg.timeLimit = base.timeLimit == null ? null : Math.max(70, base.timeLimit - Math.floor(step / 6) * 10);
  cfg.wanted = base.wanted > 0 ? Math.min(5, base.wanted + Math.floor(step / 10)) : base.wanted;
  cfg.checkpoints = base.kind === 'checkpoints'
    ? Math.min(14, base.checkpoints + Math.floor(step / 5))
    : (base.checkpoints || 0);
  cfg.target = cfg.checkpoints || base.target;
  if (base.robberies) {
    cfg.robberies = Math.min(10, base.robberies + Math.floor(step / 12));
    cfg.target = cfg.robberies;
  }
  if (modeId === 'fuga-impossivel') {
    cfg.wanted = 5;
    cfg.aggressionMult = clamp(1 + step * 0.025, 1, 3.2);
  }
  return cfg;
}
