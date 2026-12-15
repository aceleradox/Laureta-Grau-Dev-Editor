// Gerador das missões da carreira: objectives/1.json ... objectives/35.json
// Uso: node objectives/generate.js
const fs = require('fs');
const path = require('path');

const DIR = __dirname;

const objectives = [
  { id: 1, name: 'Arrancada em Samambaia', type: 'Velocidade Máxima', kind: 'speed', mode: 'normal', desc: 'Alcance 140 km/h e mantenha por 3 segundos.', hint: 'Use Shift para turbo e reta para ganhar velocidade.', target: 140, hold: 3, timeLimit: 90, reward: 200, wanted: 0 },
  { id: 2, name: 'Primeiro Rolê Longo', type: 'Percurso Longo', kind: 'distance', mode: 'normal', desc: 'Percorra 1.500 metros sem ser capturado.', hint: 'Siga pelas avenidas e evite os pardais.', target: 1500, timeLimit: 150, reward: 220, wanted: 0 },
  { id: 3, name: 'Empinado Contínuo', type: 'Empinado', kind: 'wheelie', mode: 'garupa', desc: 'Fique empinado por 12 segundos.', hint: 'Acelere e segure E quando estiver acima de 65 km/h.', target: 12, timeLimit: 120, reward: 260, wanted: 1 },
  { id: 4, name: 'Derrapagem Controlada', type: 'Derrapagem', kind: 'drift', mode: 'normal', desc: 'Acumule 10 segundos de derrapagem.', hint: 'Espaço + direção em alta velocidade fazem drift.', target: 10, timeLimit: 120, reward: 260, wanted: 1 },
  { id: 5, name: 'Fuga de 2 Estrelas', type: 'Fuga', kind: 'escape', mode: 'normal', desc: 'Atinga 2 estrelas e desapareça da polícia.', hint: 'Mude de direção, use becos e desligue o procurado.', target: 2, timeLimit: 150, reward: 300, wanted: 2 },
  { id: 6, name: 'Checkpoint Sprint', type: 'Checkpoints', kind: 'checkpoints', mode: 'corrida', desc: 'Passe por 6 checkpoints em menos de 2 minutos.', hint: 'Os anéis amarelos mostram o próximo ponto.', checkpoints: 6, timeLimit: 120, reward: 350, wanted: 1 },
  { id: 7, name: 'Voo de Rampa', type: 'Rampa / Airtime', kind: 'air', mode: 'parkour-moto', desc: 'Acumule 8 segundos no ar.', hint: 'Use as rampas amarelas espalhadas pela cidade.', target: 8, timeLimit: 150, reward: 300, wanted: 1 },
  { id: 8, name: 'Procurado Ativo', type: 'Procurado', kind: 'wanted', mode: 'normal', desc: 'Chegue a 3 estrelas de procurado.', hint: 'Passe acima de 90 km/h nos pardais ou fure o sinal vermelho.', target: 3, timeLimit: 120, reward: 250, wanted: 1 },
  { id: 9, name: 'Sobrevivência Policial', type: 'Sobrevivência', kind: 'survive', mode: 'normal', desc: 'Sobreviva 60 segundos sendo perseguido por 3 estrelas.', hint: 'Não pare. A polícia agora persegue a sua posição atual.', target: 60, timeLimit: 100, reward: 400, wanted: 3 },
  { id: 10, name: 'Desvio por Pouco', type: 'Near Miss', kind: 'nearmiss', mode: 'normal', desc: 'Passe rente a 8 viaturas policiais.', hint: 'Aproxime-se e desvie no último momento.', target: 8, timeLimit: 150, reward: 350, wanted: 3 },
  { id: 11, name: 'Turbo Constante', type: 'Turbo', kind: 'turbo', mode: 'normal', desc: 'Acumule 12 segundos com turbo ligado.', hint: 'Segure Shift enquanto acelera.', target: 12, timeLimit: 120, reward: 300, wanted: 1 },
  { id: 12, name: 'Corrida sem Batidas', type: 'Clean Run', kind: 'clean', mode: 'normal', desc: 'Percorra 1.800 metros sem bater.', hint: 'Respeite curvas e prédios; uma batida reinicia a contagem.', target: 1800, timeLimit: 180, reward: 400, wanted: 0 },
  { id: 13, name: 'Fuga Desarmada', type: 'Fuga a Pé', kind: 'distance', mode: 'parkour-pe', desc: 'Corra 900 metros a pé sem ser capturado.', hint: 'Shift faz correr; Espaço pula.', target: 900, timeLimit: 150, reward: 280, wanted: 1, foot: true },
  { id: 14, name: 'Parkour Urbano', type: 'Parkour a Pé', kind: 'checkpoints', mode: 'parkour-pe', desc: 'Alcance 5 checkpoints correndo e pulando.', hint: 'Use Espaço para saltar obstáculos e subir rampas.', checkpoints: 5, timeLimit: 150, reward: 350, wanted: 1, foot: true },
  { id: 15, name: 'Rampa em Perseguição', type: 'Rampa sob Pressão', kind: 'air', mode: 'parkour-moto', desc: 'Acumule 6 segundos no ar com 1 estrela.', hint: 'A polícia vai seguir direto; pule antes dela.', target: 6, timeLimit: 150, reward: 320, wanted: 1 },
  { id: 16, name: 'Checkpoints em Alta Velocidade', type: 'Checkpoints Rápidos', kind: 'checkpoints', mode: 'corrida', desc: 'Passe 8 checkpoints mantendo pelo menos 100 km/h.', hint: 'Aproxime-se em linha reta e não freie.', checkpoints: 8, minSpeed: 100, timeLimit: 150, reward: 420, wanted: 1 },
  { id: 17, name: 'Empinar e Avançar', type: 'Wheelie Distance', kind: 'wheelieDistance', mode: 'garupa', desc: 'Avance 600 metros com a moto empinada.', hint: 'E + aceleração; mantenha o equilíbrio.', target: 600, timeLimit: 150, reward: 360, wanted: 1 },
  { id: 18, name: 'Combo de Manobras', type: 'Combo', kind: 'combo', mode: 'normal', desc: 'Some 150 pontos de manobras (empinado, drift e ar).', hint: 'Combine E, Espaço e rampas.', target: 150, timeLimit: 180, reward: 420, wanted: 2 },
  { id: 19, name: 'Fuga com Checkpoints', type: 'Fuga + Checkpoints', kind: 'checkpoints', mode: 'corrida', desc: 'Passe 8 checkpoints com 2 estrelas de procurado.', hint: 'Não pare para desviar; a polícia segue direto.', checkpoints: 8, timeLimit: 180, reward: 450, wanted: 2 },
  { id: 20, name: 'Entrega Relâmpago', type: 'Entrega', kind: 'checkpoints', mode: 'corrida', desc: 'Complete 6 checkpoints em 100 segundos.', hint: 'Use atalhos e turbo.', checkpoints: 6, timeLimit: 100, reward: 480, wanted: 1 },
  { id: 21, name: 'Escape em Alta Velocidade', type: 'Escape Rápido', kind: 'escape', mode: 'normal', desc: 'Largue 4 estrelas em menos de 3 minutos.', hint: 'Distância é o melhor antídoto.', target: 4, timeLimit: 180, reward: 520, wanted: 4 },
  { id: 22, name: 'Perseguição Longa', type: 'Perseguição', kind: 'distance', mode: 'normal', desc: 'Dirija 2.500 metros com a polícia no encalço.', hint: 'Mantenha velocidade acima da polícia.', target: 2500, timeLimit: 240, reward: 500, wanted: 1 },
  { id: 23, name: 'Chuva de Derrapagem', type: 'Drift Extremo', kind: 'drift', mode: 'normal', desc: 'Acumule 15 segundos de derrapagem.', hint: 'Espaço + contraste na direção.', target: 15, timeLimit: 180, reward: 460, wanted: 2 },
  { id: 24, name: 'Fuga Sem Moto', type: 'Fuga a Pé', kind: 'escape', mode: 'parkour-pe', desc: 'Desapareça da polícia com 2 estrelas estando a pé.', hint: 'Entre em estabelecimentos com F ou corra para longe.', target: 2, timeLimit: 180, reward: 450, wanted: 2, foot: true },
  { id: 25, name: 'Etapas a Pé', type: 'Etapas', kind: 'checkpoints', mode: 'parkour-pe', desc: 'Alcance 7 checkpoints a pé.', hint: 'Shift para correr e Espaço para pular.', checkpoints: 7, timeLimit: 200, reward: 480, wanted: 2, foot: true },
  { id: 26, name: 'Saltos do Parkour', type: 'Saltos', kind: 'jump', mode: 'parkour-pe', desc: 'Dê 12 saltos durante o parkour.', hint: 'Espaço a cada aterrissagem.', target: 12, timeLimit: 180, reward: 420, wanted: 1, foot: true },
  { id: 27, name: 'Salto Longo', type: 'Airtime', kind: 'longAir', mode: 'parkour-moto', desc: 'Fique 2,5 segundos no ar em um único salto.', hint: 'Enfrente a rampa em alta velocidade.', target: 2.5, timeLimit: 180, reward: 480, wanted: 2 },
  { id: 28, name: 'Slalom da Cidade', type: 'Slalom', kind: 'checkpoints', mode: 'corrida', desc: 'Passe por 10 checkpoints em sequência.', hint: 'Antecipe as curvas; os anéis mudam de cor.', checkpoints: 10, timeLimit: 210, reward: 520, wanted: 2 },
  { id: 29, name: 'Fuga Total', type: 'Fuga Total', kind: 'escape', mode: 'normal', desc: 'Largue 5 estrelas de procurado.', hint: 'Troque de rua, use rampas e não pare.', target: 5, timeLimit: 240, reward: 650, wanted: 5 },
  { id: 30, name: 'Checkpoints Turbo', type: 'Checkpoints + Turbo', kind: 'checkpoints', mode: 'corrida', desc: 'Passe 6 checkpoints e use 8 segundos de turbo.', hint: 'Segure Shift entre os anéis.', checkpoints: 6, turboTarget: 8, timeLimit: 160, reward: 550, wanted: 2 },
  { id: 31, name: 'Stunt Duplo', type: 'Stunt Duplo', kind: 'combo', mode: 'garupa', desc: 'Some 220 pontos de manobras com garupa.', hint: 'Empine e derrape em sequência.', target: 220, timeLimit: 210, reward: 600, wanted: 3 },
  { id: 32, name: 'Invisível no Radar', type: 'Clean Run', kind: 'clean', mode: 'normal', desc: 'Percorra 2.000 metros sem bater nem levar multa.', hint: 'Respeite pardais e sinais vermelhos.', target: 2000, timeLimit: 210, reward: 580, wanted: 0 },
  { id: 33, name: 'Corrida Final', type: 'Corrida Final', kind: 'checkpoints', mode: 'corrida', desc: 'Passe 10 checkpoints com 3 estrelas em 3 minutos.', hint: 'É a prova final de conduction sob pressão.', checkpoints: 10, timeLimit: 180, reward: 750, wanted: 3 },
  { id: 34, name: 'Maratona da Cidade', type: 'Maratona', kind: 'distance', mode: 'normal', desc: 'Dirija 5.000 metros pela cidade.', hint: 'Use o mapa mental das avenidas.', target: 5000, timeLimit: 360, reward: 800, wanted: 1 },
  { id: 35, name: 'Lenda do Grau', type: 'Lenda', kind: 'legend', mode: 'corrida', desc: 'Missão final: 12 checkpoints, escape de 6 estrelas, 8s de empinado e 8s de drift.', hint: 'Tudo o que você aprendeu, em uma corrida só.', checkpoints: 12, target: 6, wheelieTarget: 8, driftTarget: 8, timeLimit: 420, reward: 1500, wanted: 6 }
];

function writeJson(file, data) {
  fs.writeFileSync(path.join(DIR, file), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function main() {
  fs.mkdirSync(DIR, { recursive: true });
  for (const o of objectives) writeJson(`${o.id}.json`, o);
  writeJson('index.json', {
    version: 2,
    count: objectives.length,
    game: 'Laureta Grau',
    objectives
  });
  console.log(`[objectives] ${objectives.length} missões geradas em objectives/`);
}

main();
