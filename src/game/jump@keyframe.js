// jump@keyframe.js — pulo do personagem a pé (preparação, salto, aterrissagem).
// Usado por player.js junto com run@keyframe.js e ragdoll@keyframe.js.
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

// crouch: deslocamento vertical do tronco; pitch: inclinação do corpo;
// arm/leg: ângulos; air: 1 enquanto os pés estão fora do chão.
export const JUMP_FRAMES = [
  { t: 0.00, v: { legL: 0.34, legR: -0.34, armL: -0.42, armR: 0.42, crouch: 0.14, pitch: 0.16, roll: 0, air: 0 } },
  { t: 0.16, v: { legL: 0.10, legR: -0.10, armL: -1.10, armR: 1.10, crouch: -0.22, pitch: -0.26, roll: 0.02, air: 1 } },
  { t: 0.48, v: { legL: 0.72, legR: -0.58, armL: -0.85, armR: 0.95, crouch: -0.12, pitch: -0.08, roll: -0.04, air: 1 } },
  { t: 0.72, v: { legL: 0.38, legR: -0.30, armL: -1.20, armR: 1.05, crouch: -0.24, pitch: 0.20, roll: 0.03, air: 1 } },
  { t: 0.88, v: { legL: 0.30, legR: -0.26, armL: -0.55, armR: 0.55, crouch: 0.22, pitch: 0.24, roll: 0, air: 0 } },
  { t: 1.00, v: { legL: 0, legR: 0, armL: 0, armR: 0, crouch: 0, pitch: 0, roll: 0, air: 0 } }
];

export function createJumpState(duration = 0.78) {
  return { active: true, t: 0, duration: Math.max(0.2, duration) };
}

export function sampleJump(state, dt = 0) {
  if (!state) return null;
  state.t += Math.max(0, dt);
  const u = Math.max(0, Math.min(1, state.t / state.duration));
  const pose = sample(JUMP_FRAMES, u);
  pose.done = u >= 1;
  if (pose.done) state.active = false;
  return pose;
}
