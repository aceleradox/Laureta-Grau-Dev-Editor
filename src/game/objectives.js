// Carregador da carreira com 35 missões em objectives/1.json ... 35.json
const CAREER_KEY = 'gf_career_v1';

const FALLBACK_NAMES = [
  'Arrancada em Samambaia','Primeiro Rolê Longo','Empinado Contínuo','Derrapagem Controlada','Fuga de 2 Estrelas',
  'Checkpoint Sprint','Voo de Rampa','Procurado Ativo','Sobrevivência Policial','Desvio por Pouco',
  'Turbo Constante','Corrida sem Batidas','Fuga Desarmada','Parkour Urbano','Rampa em Perseguição',
  'Checkpoints em Alta Velocidade','Empinar e Avançar','Combo de Manobras','Fuga com Checkpoints','Entrega Relâmpago',
  'Escape em Alta Velocidade','Perseguição Longa','Chuva de Derrapagem','Fuga Sem Moto','Etapas a Pé',
  'Saltos do Parkour','Salto Longo','Slalom da Cidade','Fuga Total','Checkpoints Turbo',
  'Stunt Duplo','Invisível no Radar','Corrida Final','Maratona da Cidade','Lenda do Grau'
];

const FALLBACK = FALLBACK_NAMES.map((name, i) => ({
  id: i + 1,
  name,
  type: 'Missão',
  kind: i % 5 === 0 ? 'speed' : 'checkpoints',
  mode: 'normal',
  desc: `Complete o objetivo ${i + 1} de 35.`,
  hint: 'Dirija, fuja e complete o desafio.',
  target: 100,
  checkpoints: 5,
  timeLimit: 180,
  reward: 200 + i * 10,
  wanted: 1
}));

let cache = null;

export async function loadObjectives() {
  if (cache) return cache;
  try {
    const res = await fetch('objectives/index.json', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.objectives || []);
      if (list.length === 35) {
        cache = list;
        return cache;
      }
    }
  } catch (e) {
    // fallback embutido mantém o jogo jogável se a pasta objectives não estiver disponível
  }
  cache = FALLBACK;
  return cache;
}

export function getObjective(list, id) {
  return list.find(o => o.id === Number(id)) || null;
}

export function loadCareerProgress() {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) return { current: 1, completed: [] };
    const data = JSON.parse(raw);
    return {
      current: Math.max(1, Math.min(35, Number(data.current) || 1)),
      completed: Array.isArray(data.completed) ? data.completed.map(Number) : []
    };
  } catch {
    return { current: 1, completed: [] };
  }
}

export function saveCareerProgress(progress) {
  try { localStorage.setItem(CAREER_KEY, JSON.stringify(progress)); } catch {}
  return progress;
}

export function completeObjective(id, total = 35) {
  const p = loadCareerProgress();
  if (!p.completed.includes(id)) p.completed.push(id);
  p.current = Math.min(total, Math.max(p.current, id + 1));
  return saveCareerProgress(p);
}

export function resetCareerProgress() {
  return saveCareerProgress({ current: 1, completed: [] });
}
