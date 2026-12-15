// grab@keyframe.js — keyframes de "pegar na borda" e subir no telhado (estilo GTA).
// Usado por grab.js quando o jogador a pé pressiona Espaço perto de uma casa.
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

// slide/lift são frações (0..1) do movimento até a borda e até o telhado.
// arms/legs/pitch/crouch animam o corpo pendurado e o "pull-up".
export const GRAB_FRAMES = [
  { t: 0.00, v: { slide: 0.00, lift: 0.00, hang: 0.00, pull: 0.00, crouch: 0.12, pitch: 0.10, armL: -0.35, armR: 0.35, legL: 0.20, legR: -0.20 } },
  { t: 0.16, v: { slide: 0.55, lift: 0.04, hang: 0.20, pull: 0.00, crouch: -0.10, pitch: -0.18, armL: -2.10, armR: 2.10, legL: 0.55, legR: -0.45 } },
  { t: 0.36, v: { slide: 1.00, lift: 0.42, hang: 1.00, pull: 0.10, crouch: -0.38, pitch: -0.10, armL: -2.35, armR: 2.35, legL: 0.85, legR: -0.70 } },
  { t: 0.58, v: { slide: 1.00, lift: 0.70, hang: 0.75, pull: 0.55, crouch: -0.24, pitch: 0.14, armL: -1.55, armR: 1.65, legL: 1.05, legR: 0.35 } },
  { t: 0.78, v: { slide: 1.00, lift: 1.00, hang: 0.15, pull: 1.00, crouch: 0.30, pitch: 0.28, armL: -0.80, armR: 0.85, legL: 0.45, legR: -0.40 } },
  { t: 0.92, v: { slide: 1.00, lift: 1.00, hang: 0.00, pull: 1.00, crouch: 0.18, pitch: 0.10, armL: -0.35, armR: 0.35, legL: 0.15, legR: -0.15 } },
  { t: 1.00, v: { slide: 1.00, lift: 1.00, hang: 0.00, pull: 0.00, crouch: 0.00, pitch: 0.00, armL: 0, armR: 0, legL: 0, legR: 0 } }
];

export function createGrabState(duration = 1.05) {
  return { active: true, t: 0, duration: Math.max(0.4, duration) };
}

export function sampleGrab(state, dt = 0) {
  if (!state?.active) return null;
  state.t += Math.max(0, dt);
  const u = Math.max(0, Math.min(1, state.t / state.duration));
  const pose = sample(GRAB_FRAMES, u);
  pose.done = u >= 1;
  if (pose.done) state.active = false;
  return pose;
}
