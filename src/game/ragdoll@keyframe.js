// ragdoll@keyframe.js — saída de moto / queda estilo GTA IV.
// Keyframes de "vault" (saltar da moto), impacto no chão e levantar.
// player.js aplica estes ângulos no boneco a pé; nada aqui depende do DOM.
export function lerp(a, b, t) { return a + (b - a) * t; }

function sample(frames, u) {
  const t = Math.max(0, Math.min(1, u));
  if (t <= frames[0].t) return { ...frames[0].v };
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i], b = frames[i + 1];
    if (t >= a.t && t <= b.t) {
      const k = (t - a.t) / Math.max(0.0001, b.t - a.t);
      const out = {};
      for (const key of Object.keys(a.v)) out[key] = lerp(a.v[key], b.v[key] ?? a.v[key], k);
      return out;
    }
  }
  return { ...frames[frames.length - 1].v };
}

// crouch: + afunda / - levanta; pitch: tombo para frente; roll: tombo lateral
// (multiplicado pelo lado da queda em sampleRagdoll).
export const BIKE_EXIT_FRAMES = [
  { t: 0.00, v: { crouch: 0.18, pitch: 0.22, roll: 0.00, head: -0.10, legL: -0.85, legR: 0.70, armL: -0.30, armR: 0.30, drag: 1.00 } },
  { t: 0.14, v: { crouch: 0.02, pitch: -0.18, roll: 0.55, head: 0.22, legL: -0.20, legR: 0.95, armL: -1.35, armR: 1.10, drag: 0.84 } },
  { t: 0.34, v: { crouch: -0.34, pitch: -0.52, roll: 1.25, head: 0.34, legL: 0.85, legR: -0.50, armL: -1.75, armR: 1.55, drag: 0.62 } },
  { t: 0.55, v: { crouch: -0.18, pitch: -0.30, roll: 1.85, head: 0.18, legL: 1.10, legR: 0.40, armL: -1.35, armR: 1.90, drag: 0.42 } },
  { t: 0.74, v: { crouch: 0.30, pitch: 0.18, roll: 2.45, head: -0.12, legL: 0.55, legR: -0.65, armL: -0.95, armR: 1.15, drag: 0.24 } },
  { t: 0.88, v: { crouch: 0.38, pitch: 0.26, roll: 1.20, head: -0.20, legL: 0.30, legR: -0.35, armL: -0.60, armR: 0.70, drag: 0.12 } },
  { t: 1.00, v: { crouch: 0.10, pitch: 0.04, roll: 0.00, head: 0.00, legL: 0, legR: 0, armL: 0, armR: 0, drag: 0.00 } }
];

// Versão mais violenta, usada quando a viatura derruba o jogador.
export const HIT_FRAMES = [
  { t: 0.00, v: { crouch: 0.12, pitch: 0.18, roll: 0.00, head: -0.08, legL: -0.55, legR: 0.55, armL: -0.50, armR: 0.50, drag: 1.00 } },
  { t: 0.12, v: { crouch: -0.28, pitch: -0.75, roll: 1.05, head: 0.45, legL: 0.65, legR: -0.85, armL: -2.00, armR: 1.80, drag: 0.88 } },
  { t: 0.34, v: { crouch: -0.42, pitch: -1.05, roll: 2.25, head: 0.55, legL: 1.20, legR: 0.85, armL: -2.30, armR: 2.10, drag: 0.66 } },
  { t: 0.56, v: { crouch: 0.10, pitch: -0.45, roll: 3.10, head: 0.20, legL: -0.70, legR: 1.25, armL: -1.60, armR: 1.45, drag: 0.42 } },
  { t: 0.76, v: { crouch: 0.40, pitch: 0.35, roll: 2.20, head: -0.25, legL: 0.90, legR: -0.75, armL: -1.10, armR: 0.95, drag: 0.20 } },
  { t: 0.90, v: { crouch: 0.34, pitch: 0.20, roll: 1.00, head: -0.12, legL: 0.35, legR: -0.40, armL: -0.70, armR: 0.60, drag: 0.08 } },
  { t: 1.00, v: { crouch: 0.08, pitch: 0.02, roll: 0.00, head: 0.00, legL: 0, legR: 0, armL: 0, armR: 0, drag: 0.00 } }
];

export function createRagdollState(type = 'exit', opts = {}) {
  const hit = type === 'hit';
  return {
    type: hit ? 'hit' : 'exit',
    active: true,
    t: 0,
    duration: Math.max(0.4, Number(opts.duration) || (hit ? 1.75 : 1.45)),
    side: Number(opts.side) < 0 ? -1 : 1,
    force: Math.max(0.4, Math.min(2.2, Number(opts.force) || 1)),
    spin: Number(opts.spin) || 0,
    lift: Math.max(0, Number(opts.lift) || 0)
  };
}

// Avança o estado e devolve a pose atual. `done` encerra o ragdoll no player.
export function sampleRagdoll(state, dt = 0) {
  if (!state?.active) return null;
  state.t += Math.max(0, dt);
  const u = Math.max(0, Math.min(1, state.t / state.duration));
  const pose = sample(state.type === 'hit' ? HIT_FRAMES : BIKE_EXIT_FRAMES, u);
  pose.roll *= state.side;
  pose.pitch += state.spin * Math.sin(u * Math.PI);
  pose.side = state.side;
  pose.force = state.force;
  pose.lift = state.lift * Math.sin(u * Math.PI);
  pose.done = u >= 1;
  if (pose.done) state.active = false;
  return pose;
}
