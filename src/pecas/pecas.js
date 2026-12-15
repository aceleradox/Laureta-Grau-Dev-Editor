// Definição de peças de tuning
export const PECAS = [
  { id: 'escape', name: 'Escape Esportivo', stat: 'maxSpeed', delta: 8, cost: 300, svg: 'src/pecas/escape.svg', desc: '+Velocidade máxima' },
  { id: 'motor', name: 'Kit Motor', stat: 'accel', delta: 4, cost: 350, svg: 'src/pecas/motor.svg', desc: '+Aceleração' },
  { id: 'freio', name: 'Freio a Disco Pro', stat: 'brake', delta: 5, cost: 250, svg: 'src/pecas/freio.svg', desc: '+Freio' },
  { id: 'pneu', name: 'Pneu Grip', stat: 'turn', delta: 0.08, cost: 200, svg: 'src/pecas/pneu.svg', desc: '+Controle/curva' },
  { id: 'suspensao', name: 'Suspensão Racing', stat: 'turn', delta: 0.05, cost: 220, svg: 'src/pecas/suspensao.svg', desc: '+Estabilidade' },
  { id: 'aerofolio', name: 'Aerofólio', stat: 'maxSpeed', delta: 5, cost: 280, svg: 'src/pecas/aerofolio.svg', desc: '+Velocidade/estabilidade' },
];

export function getPeca(id) { return PECAS.find(p => p.id === id); }
export default PECAS;
