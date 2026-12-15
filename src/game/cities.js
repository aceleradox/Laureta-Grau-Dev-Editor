// Cidades da versão 1.1.28.
// Cada cidade tem um emprego próprio, um estabelecimento especial e uma história diferente.
// A Cidade do Congresso Nacional começa bloqueada e libera por nível; o desbloqueio é salvo.
import { SAVE_KEYS, loadSave, isSavedUnlocked, unlockSaved, writeSave } from './persistent.js';

export const CITIES = [
  {
    id: 'samambaia', name: 'Samambaia', seed: 11, grid: 34, tile: 20, roadEvery: 4,
    buildingDensity: 0.44, treeDensity: 0.56, rampDensity: 1.3, cameraDensity: 0.18,
    sky: 0x87CEEB, fog: 0x87CEEB, accent: 0x4caf50, groundColor: 0x3f7f3a,
    roadColor: 0x2e3238, feature: 'park', cerrado: true, river: false, downtown: 0.30,
    vegetation: 1.15, establishments: 12,
    specialty: ['Mercado Laureta', 'Distribuidora Bebidas Samambaia', 'Pastelaria do Parque', 'Jantinha da Quadra'],
    job: { id: 'motoboy', name: 'Motoboy do Mercado', place: 'Mercado Laureta', kind: 'deliver', target: 3, pay: 320, desc: 'Leve os pedidos do mercado para 3 pontos da cidade.' },
    story: {
      title: 'O pedido errado',
      intro: 'Um motoboy de Samambaia recebeu um pacote que não era dele.',
      stages: [
        '1/3: assalte o Mercado Laureta a pé.',
        '2/3: provoque o trânsito e chame a atenção.',
        '3/3: fuja e zere as estrelas.'
      ]
    }
  },
  {
    id: 'sol-nascente', name: 'Sol Nascente', seed: 23, grid: 36, tile: 20, roadEvery: 4,
    buildingDensity: 0.62, treeDensity: 0.30, rampDensity: 1.0, cameraDensity: 0.22,
    sky: 0xffcc80, fog: 0xd7a86e, accent: 0xff9800, groundColor: 0x7a6a4a,
    roadColor: 0x3a3632, feature: 'dense', cerrado: true, river: false, downtown: 0.46,
    vegetation: 1.0, establishments: 13,
    specialty: ['Adega Sol Nascente', 'Distribuidora de Bebidas Sol', 'Lanchonete de Salgados', 'Jantinha da Noite'],
    job: { id: 'adegueiro', name: 'Adegueiro', place: 'Adega Sol Nascente', kind: 'serve', target: 3, pay: 300, desc: 'Atenda os clientes da adega e reponha as bebidas.' },
    story: {
      title: 'A noite da adega',
      intro: 'A adega do Sol Nascente virou ponto de encontro — e de confusão.',
      stages: [
        '1/3: assalte a Adega Sol Nascente a pé.',
        '2/3: assuste os pedestres na rua movimentada.',
        '3/3: fuja da polícia e zere as estrelas.'
      ]
    }
  },
  {
    id: 'ceilandia', name: 'Ceilândia', seed: 37, grid: 38, tile: 20, roadEvery: 4,
    buildingDensity: 0.58, treeDensity: 0.36, rampDensity: 1.2, cameraDensity: 0.35,
    sky: 0x90caf9, fog: 0x90caf9, accent: 0x2196f3, groundColor: 0x567d46,
    roadColor: 0x2b3138, feature: 'cameras', cerrado: true, river: false, downtown: 0.52,
    vegetation: 1.05, establishments: 14,
    specialty: ['Pastelaria Central', 'Lanchonete de Salgados Ceilândia', 'Adega Ceilândia', 'Jantinha do Feirante'],
    job: { id: 'pasteleiro', name: 'Pasteleiro', place: 'Pastelaria Central', kind: 'cook', target: 4, pay: 340, desc: 'Prepare e entregue 4 pasteis na pastelaria central.' },
    story: {
      title: 'Pastel da madrugada',
      intro: 'A pastelaria central fecha tarde, e nem todo cliente paga.',
      stages: [
        '1/3: assalte a Pastelaria Central a pé.',
        '2/3: faça um desvio por pouco no trânsito.',
        '3/3: corra e escape da polícia.'
      ]
    }
  },
  {
    id: 'paranoa', name: 'Paranoá', seed: 51, grid: 34, tile: 20, roadEvery: 4,
    buildingDensity: 0.40, treeDensity: 0.62, rampDensity: 1.5, cameraDensity: 0.14,
    sky: 0x81d4fa, fog: 0xb3e5fc, accent: 0x03a9f4, groundColor: 0x4f8a4a,
    roadColor: 0x30363c, feature: 'lake', river: true, riverZ: -0.20, downtown: 0.24,
    vegetation: 1.25, establishments: 12,
    specialty: ['Jantinha do Lago', 'Restaurante Caseiro Paranoá', 'Distribuidora Paranoá', 'Pastelaria do Lago'],
    job: { id: 'cozinheiro', name: 'Cozinheiro da Jantinha', place: 'Jantinha do Lago', kind: 'cook', target: 4, pay: 360, desc: 'Prepare 4 jantinhas para os clientes do lago.' },
    story: {
      title: 'O peixe do lago',
      intro: 'No Paranoá, a jantinha do lago esconde um acordo antigo.',
      stages: [
        '1/3: assalte a Jantinha do Lago a pé.',
        '2/3: atravesse a ponte e provoque o trânsito.',
        '3/3: fuja pela cidade e zere as estrelas.'
      ]
    }
  },
  {
    id: 'expansao', name: 'Expansão', seed: 67, grid: 40, tile: 20, roadEvery: 4,
    buildingDensity: 0.70, treeDensity: 0.26, rampDensity: 1.0, cameraDensity: 0.40,
    sky: 0xb0bec5, fog: 0x9e9e9e, accent: 0x607d8b, groundColor: 0x6a6a5c,
    roadColor: 0x292d33, feature: 'construction', cerrado: true, river: false, downtown: 0.58,
    vegetation: 0.8, establishments: 15,
    specialty: ['Distribuidora Expansão', 'Pastelaria da Obra', 'Jantinha do Trabalhador', 'Lanchonete de Salgados Obra'],
    job: { id: 'eletricista', name: 'Eletricista', place: 'Postes da Expansão', kind: 'electric', target: 5, pay: 420, desc: 'Conserte 5 postes de luz da cidade.' },
    story: {
      title: 'Apagão na Expansão',
      intro: 'Um apagão deixou a Expansão no escuro. Alguém aproveitou.',
      stages: [
        '1/3: assalte a Distribuidora Expansão a pé.',
        '2/3: provoque o caos no trânsito.',
        '3/3: fuja antes que a polícia feche o cerco.'
      ]
    }
  },
  {
    id: 'gama-leste', name: 'Gama Leste', seed: 83, grid: 36, tile: 20, roadEvery: 4,
    buildingDensity: 0.60, treeDensity: 0.38, rampDensity: 1.4, cameraDensity: 0.24,
    sky: 0xa5d6a7, fog: 0xc8e6c9, accent: 0x2e7d32, groundColor: 0x4d7a43,
    roadColor: 0x30343a, feature: 'east', cerrado: true, river: false, downtown: 0.44,
    vegetation: 1.2, establishments: 13,
    specialty: ['Jantinha da Praça Leste', 'Pastelaria Gama', 'Adega Leste', 'Distribuidora Gama Leste'],
    job: { id: 'entregador', name: 'Entregador de Jantinha', place: 'Jantinha da Praça Leste', kind: 'deliver', target: 3, pay: 330, desc: 'Entregue 3 jantinhas pela Gama Leste.' },
    story: {
      title: 'A praça vazia',
      intro: 'A praça da Gama Leste ficou vazia depois do último assalto.',
      stages: [
        '1/3: assalte a Jantinha da Praça Leste a pé.',
        '2/3: assuste quem ainda está na rua.',
        '3/3: fuja e escape da polícia.'
      ]
    }
  },
  {
    id: 'gama-oeste', name: 'Gama Oeste', seed: 97, grid: 36, tile: 20, roadEvery: 4,
    buildingDensity: 0.56, treeDensity: 0.44, rampDensity: 1.3, cameraDensity: 0.20,
    sky: 0xffd54f, fog: 0xffe0b2, accent: 0xf9a825, groundColor: 0x6b7b45,
    roadColor: 0x32363c, feature: 'west', cerrado: true, river: false, downtown: 0.38,
    vegetation: 1.1, establishments: 13,
    specialty: ['Jantinha Oeste', 'Distribuidora de Bebidas Oeste', 'Lanchonete de Salgados Oeste', 'Pastelaria da Feira'],
    job: { id: 'garcom', name: 'Garçom da Jantinha', place: 'Jantinha Oeste', kind: 'serve', target: 4, pay: 350, desc: 'Sirva 4 clientes na jantinha da feira.' },
    story: {
      title: 'A feira do Gama Oeste',
      intro: 'A feira do Gama Oeste some da noite para o dia.',
      stages: [
        '1/3: assalte a Jantinha Oeste a pé.',
        '2/3: atravesse a feira e provoque o trânsito.',
        '3/3: fuja com as estrelas zeradas.'
      ]
    }
  },
  {
    id: 'recanto-das-emas', name: 'Recanto das Emas', seed: 113, grid: 38, tile: 20, roadEvery: 4,
    buildingDensity: 0.66, treeDensity: 0.32, rampDensity: 1.5, cameraDensity: 0.26,
    sky: 0xb3e5fc, fog: 0xd2e9f5, accent: 0x0288d1, groundColor: 0x517443,
    roadColor: 0x2e3339, feature: 'emas', cerrado: true, river: false, downtown: 0.50,
    vegetation: 1.15, establishments: 14,
    specialty: ['Posto Grau', 'Pastelaria das Emas', 'Adega Recanto', 'Distribuidora das Emas'],
    job: { id: 'frentista', name: 'Frentista do Posto', place: 'Posto Grau', kind: 'serve', target: 4, pay: 340, desc: 'Atenda 4 clientes no Posto Grau.' },
    story: {
      title: 'Combustível na madrugada',
      intro: 'O Posto Grau foi assaltado e o frentista viu tudo.',
      stages: [
        '1/3: assalte o Posto Grau a pé.',
        '2/3: acelere e provoque o trânsito.',
        '3/3: fuja da polícia até zerar as estrelas.'
      ]
    }
  },
  {
    id: 'congresso-nacional', name: 'Cidade do Congresso Nacional', seed: 131, grid: 42, tile: 20, roadEvery: 4,
    buildingDensity: 0.64, treeDensity: 0.38, rampDensity: 1.2, cameraDensity: 0.22,
    sky: 0xd7e8fb, fog: 0xc9dcf0, accent: 0x37474f, groundColor: 0x5c7a4b,
    roadColor: 0x2f343b, feature: 'congress', cerrado: true, river: false, downtown: 0.54,
    vegetation: 1.2, establishments: 16,
    locked: true, unlockLevel: 12, nationalCapital: true,
    specialty: ['Cantina do Congresso', 'Distribuidora Nacional', 'Jantinha dos Servidores', 'Pastelaria da Esplanada'],
    job: { id: 'assessor', name: 'Assessor do Congresso', place: 'Cantina do Congresso', kind: 'serve', target: 5, pay: 520, desc: 'Atenda 5 autoridades na Cantina do Congresso.' },
    story: {
      title: 'O dia da votação',
      intro: 'A Cidade do Congresso Nacional tem uma história própria — e uma votação secreta.',
      stages: [
        '1/3: assalte a Cantina do Congresso a pé.',
        '2/3: cruze a Esplanada e provoque o trânsito.',
        '3/3: fuja e zere as estrelas antes do cerco.'
      ]
    }
  }
];

export function getCity(id) {
  return CITIES.find(c => c.id === id) || CITIES[0];
}

// Cidade bloqueada libera pelo nível do modo normal OU pelo nível de emprego (1..100).
// O desbloqueio também fica salvo para não precisar recalcular toda hora.
export function isCityUnlocked(city, level = 1) {
  if (!city) return false;
  if (!city.locked) return true;
  const need = Number(city.unlockLevel || 1);
  const jobLevel = Number(loadSave(SAVE_KEYS.jobs, {})?.level || 1);
  return Number(level) >= need || jobLevel >= need || isSavedUnlocked(SAVE_KEYS.cities, city.id);
}

export function unlockCity(id) {
  return unlockSaved(SAVE_KEYS.cities, id);
}

export function getCityStory(cityId) {
  const city = getCity(cityId);
  return city?.story || CITIES[0].story;
}

export function getCityJob(cityId) {
  const city = getCity(cityId);
  return city?.job || CITIES[0].job;
}

// Histórias concluídas por cidade ficam salvas (cada mapa tem a sua).
export function getStorySave(cityId) {
  const all = loadSave(SAVE_KEYS.stories, {});
  return all?.[cityId] || { completed: false, plays: 0 };
}

export function recordStory(cityId, success = true) {
  const all = loadSave(SAVE_KEYS.stories, {});
  const prev = all?.[cityId] || { completed: false, plays: 0 };
  all[cityId] = {
    completed: !!success || !!prev.completed,
    plays: Number(prev.plays || 0) + 1,
    lastPlayed: Date.now()
  };
  writeSave(SAVE_KEYS.stories, all);
  return all[cityId];
}
