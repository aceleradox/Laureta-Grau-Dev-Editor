// Modos de jogo da versão 1.1.28 (14 modos no total).
export const MODES = [
  {
    id: 'normal', name: 'Modo 1 — Freeroam',
    desc: 'Moto, cidade aberta, fuga da polícia e objetivos aleatórios que sobem até o nível 99.',
    icon: '🏍️', wanted: 0, checkpoints: 0, foot: false
  },
  {
    id: 'parkour-moto', name: 'Modo 2 — Parkour de Moto',
    desc: 'Checkpoints, rampas nos prédios e polícia perseguindo direto.',
    icon: '🛣️', wanted: 2, checkpoints: 8, foot: false, airTarget: 8
  },
  {
    id: 'parkour-pe', name: 'Modo 3 — Parkour a Pé',
    desc: 'Fuja correndo, pule obstáculos e alcance os anéis a pé.',
    icon: '🏃', wanted: 2, checkpoints: 6, foot: true, distanceTarget: 600
  },
  {
    id: 'garupa', name: 'Modo 4 — Grau com Garupa',
    desc: 'Garota na garupa: empinadas, derrapagens e muita fuga.',
    icon: '💞', wanted: 1, checkpoints: 0, foot: false, wheelieTarget: 15
  },
  {
    id: 'corrida', name: 'Modo 5 — Corrida + Fuga',
    desc: 'Checkpoints estilo arcade com perseguição policial.',
    icon: '🏁', wanted: 1, checkpoints: 8, foot: false
  },
  {
    id: 'assalto', name: 'Modo 6 — Assalto',
    desc: 'Comece sem procurado: assalte lojas primeiro e depois fuja da polícia.',
    icon: '💰', wanted: 0, checkpoints: 0, foot: false
  },
  {
    id: 'fuga-cidade', name: 'Modo 7 — Fuga da Cidade',
    desc: 'Chegue à borda do mapa com a polícia no encalço.',
    icon: '🚙', wanted: 3, checkpoints: 0, foot: false
  },
  {
    id: 'entrega', name: 'Modo 8 — Entrega',
    desc: 'Busque o pacote no primeiro anel e faça as entregas seguintes.',
    icon: '📦', wanted: 0, checkpoints: 4, foot: false
  },
  {
    id: 'fuga-impossivel', name: 'Modo 9 — Fuga Impossível',
    desc: 'Hardcore: 5★, polícia implacável. Só escapar.',
    icon: '🔥', wanted: 5, checkpoints: 0, foot: false, hardcore: true
  },
  {
    id: 'maniac', name: 'Modo 10 — Maniac',
    desc: 'Ande na contra-mão e faça desvios por pouco (near clash) sem parar.',
    icon: '⚡', wanted: 1, checkpoints: 0, foot: false
  },
  {
    id: 'satanic', name: 'Modo 11 — Satanic',
    desc: 'Corra em alta velocidade provocando pedestres e denúncias.',
    icon: '😈', wanted: 2, checkpoints: 0, foot: false
  },
  {
    id: 'copbait', name: 'Modo 12 — CopBait',
    desc: 'Provoque a polícia, acumule estrelas e sobreviva à caçada.',
    icon: '🚓', wanted: 1, checkpoints: 0, foot: false
  },
  {
    id: 'historia', name: 'Modo 13 — História',
    desc: 'Ações de rua: assalte uma loja, provoque o trânsito e fugia da polícia.',
    icon: '🎬', wanted: 0, checkpoints: 0, foot: false, story: true
  },
  {
    id: 'levelup', name: 'Modo 14 — Upar de Nível',
    desc: 'Ganhe XP correndo, empinando, derrapando e fugindo. Cada nível turbina a moto.',
    icon: '⭐', wanted: 1, checkpoints: 0, foot: false, levelTarget: 1
  },
  {
    id: 'career', name: 'Carreira — 35 Missões',
    desc: 'Modo arcade com objectives/1.json até 35.json.',
    icon: '🏆', wanted: 0, checkpoints: 0, foot: false
  }
];

export function getMode(id) {
  return MODES.find(m => m.id === id) || MODES[0];
}
