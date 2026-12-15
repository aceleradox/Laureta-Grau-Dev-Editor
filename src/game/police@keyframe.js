// Keyframes/animações para viaturas e policiais (v1.1.28).
export function lerp(a,b,t){ return a + (b-a)*t; }

export function sampleKeyframes(frames, time) {
  if (!frames.length) return null;
  if (time <= frames[0].t) return { ...frames[0].v };
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i], b = frames[i + 1];
    if (time >= a.t && time <= b.t) {
      const tt = (time - a.t) / Math.max(0.0001, b.t - a.t);
      const out = {};
      for (const k of Object.keys(a.v)) out[k] = lerp(a.v[k], b.v[k] ?? a.v[k], tt);
      return out;
    }
  }
  return { ...frames[frames.length - 1].v };
}

// Capotamento/rolagem da viatura
export const FLIP_FRAMES = [
  { t: 0.0, v: { rotX: 0, rotZ: 0, y: 0 } },
  { t: 0.25, v: { rotX: Math.PI * 0.5, rotZ: 0.4, y: 1.2 } },
  { t: 0.5, v: { rotX: Math.PI, rotZ: 0.8, y: 1.6 } },
  { t: 0.75, v: { rotX: Math.PI * 1.5, rotZ: 0.3, y: 0.8 } },
  { t: 1.0, v: { rotX: Math.PI * 2, rotZ: 0, y: 0 } },
];

// Giro fora de controle
export const SPIN_FRAMES = [
  { t: 0.0, v: { yawOffset: 0, y: 0 } },
  { t: 0.5, v: { yawOffset: Math.PI, y: 0.1 } },
  { t: 1.0, v: { yawOffset: Math.PI * 2, y: 0 } },
];

// O policial abre a porta, inclina o corpo e sai para a rua.
// `door` é o ângulo da porta, `step` é o deslocamento lateral e `crouch` a altura.
export const EXIT_CAR_FRAMES = [
  { t: 0.00, v: { door: 0, lean: 0, step: 0, crouch: 0, arm: 0 } },
  { t: 0.22, v: { door: -1.15, lean: 0.18, step: 0.15, crouch: 0.05, arm: 0.35 } },
  { t: 0.48, v: { door: -1.15, lean: 0.55, step: 0.85, crouch: 0.28, arm: 0.7 } },
  { t: 0.74, v: { door: -0.55, lean: 0.2, step: 1.35, crouch: 0.1, arm: 0.35 } },
  { t: 1.00, v: { door: 0, lean: 0, step: 1.6, crouch: 0, arm: 0 } },
];

// Volta para a viatura quando o jogador remonta na moto (animção invertida).
export const REENTER_CAR_FRAMES = [
  { t: 0.00, v: { door: 0, lean: 0, step: 1.6, crouch: 0, arm: 0 } },
  { t: 0.28, v: { door: -0.9, lean: 0.25, step: 1.2, crouch: 0.12, arm: 0.4 } },
  { t: 0.58, v: { door: -1.15, lean: 0.45, step: 0.55, crouch: 0.24, arm: 0.7 } },
  { t: 0.82, v: { door: -0.9, lean: 0.15, step: 0.15, crouch: 0.06, arm: 0.3 } },
  { t: 1.00, v: { door: 0, lean: 0, step: 0, crouch: 0, arm: 0 } },
];

// Mira/armas do taser: `aim` levanta o braço, `zap` é o recuo do disparo.
export const TASER_FRAMES = [
  { t: 0.00, v: { aim: 0, zap: 0 } },
  { t: 0.35, v: { aim: 0.75, zap: 0 } },
  { t: 0.55, v: { aim: 1, zap: 0 } },
  { t: 0.68, v: { aim: 1, zap: 1 } },
  { t: 0.82, v: { aim: 1, zap: 0.25 } },
  { t: 1.00, v: { aim: 1, zap: 0 } },
];

// Ciclo de corrida dos policiais a pé.
export const FOOT_RUN_FRAMES = [
  { t: 0.00, v: { legL: 0.7, legR: -0.7, armL: -0.6, armR: 0.6, bob: 0 } },
  { t: 0.25, v: { legL: 0, legR: 0, armL: 0, armR: 0, bob: 0.06 } },
  { t: 0.50, v: { legL: -0.7, legR: 0.7, armL: 0.6, armR: -0.6, bob: 0 } },
  { t: 0.75, v: { legL: 0, legR: 0, armL: 0, armR: 0, bob: 0.06 } },
  { t: 1.00, v: { legL: 0.7, legR: -0.7, armL: -0.6, armR: 0.6, bob: 0 } },
];

export function createCrashState(type = 'spin') {
  return { type, t: 0, duration: type === 'flip' ? 1.1 : 0.8, active: true };
}

export function createOfficerAnimation(type = 'exit') {
  return { type, t: 0, duration: type === 'exit' || type === 'reenter' ? 1.15 : 0.7, active: true };
}
