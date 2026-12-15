// motocycle@keyframe.js — queda/rolagem da moto quando bate ou quando a polícia derruba o piloto.
// player.js aplica a pose no bikePivot já destacado do grupo do jogador.
// Nada aqui usa DOM/three: são apenas keyframes numéricos.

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

// Tombo lateral: a moto cai para o lado e desliza um pouco no chão.
// roll/pitch/yaw são rotações em radianos; lift é altura extra; slide é distância.
export const TOPPLE_FRAMES = [
  { t: 0.00, v: { roll: 0.00, pitch: 0.00, yaw: 0.00, lift: 0.00, slide: 0.00, wheel: 0, shake: 1.0 } },
  { t: 0.10, v: { roll: 0.28, pitch: -0.22, yaw: 0.10, lift: 0.16, slide: 0.05, wheel: 2.5, shake: 0.9 } },
  { t: 0.24, v: { roll: 0.95, pitch: -0.40, yaw: 0.35, lift: 0.42, slide: 0.55, wheel: 5.0, shake: 0.6 } },
  { t: 0.40, v: { roll: 1.55, pitch: -0.20, yaw: 0.62, lift: 0.28, slide: 1.20, wheel: 7.0, shake: 0.3 } },
  { t: 0.56, v: { roll: 1.85, pitch: 0.14, yaw: 0.75, lift: 0.08, slide: 1.55, wheel: 8.0, shake: 0.15 } },
  { t: 0.72, v: { roll: 1.70, pitch: 0.05, yaw: 0.78, lift: 0.14, slide: 1.62, wheel: 8.4, shake: 0.08 } },
  { t: 0.88, v: { roll: 1.78, pitch: 0.02, yaw: 0.80, lift: 0.05, slide: 1.64, wheel: 8.5, shake: 0.03 } },
  { t: 1.00, v: { roll: 1.78, pitch: 0.00, yaw: 0.80, lift: 0.00, slide: 1.64, wheel: 8.5, shake: 0 } }
];

// Rolo completo (impacto mais forte / viatura): a moto gira 360° antes de cair.
export const ROLL_FRAMES = [
  { t: 0.00, v: { roll: 0.00, pitch: 0.00, yaw: 0.00, lift: 0.00, slide: 0.00, wheel: 0, shake: 1.0 } },
  { t: 0.10, v: { roll: 0.45, pitch: -0.35, yaw: 0.18, lift: 0.40, slide: 0.20, wheel: 3.0, shake: 0.9 } },
  { t: 0.26, v: { roll: 1.85, pitch: -0.55, yaw: 0.70, lift: 1.05, slide: 1.10, wheel: 7.0, shake: 0.6 } },
  { t: 0.42, v: { roll: 3.45, pitch: -0.30, yaw: 1.25, lift: 1.25, slide: 2.30, wheel: 11.0, shake: 0.4 } },
  { t: 0.58, v: { roll: 5.05, pitch: 0.18, yaw: 1.85, lift: 0.70, slide: 3.20, wheel: 14.0, shake: 0.2 } },
  { t: 0.74, v: { roll: 6.20, pitch: 0.32, yaw: 2.15, lift: 0.20, slide: 3.75, wheel: 16.0, shake: 0.1 } },
  { t: 0.88, v: { roll: 7.55, pitch: 0.10, yaw: 2.25, lift: 0.12, slide: 3.90, wheel: 16.5, shake: 0.04 } },
  { t: 1.00, v: { roll: 7.85, pitch: 0.00, yaw: 2.28, lift: 0.00, slide: 3.95, wheel: 16.5, shake: 0 } }
];

// Arrastão no chão (bateu de leve, sem capsizar totalmente).
export const SLIDE_FRAMES = [
  { t: 0.00, v: { roll: 0.00, pitch: 0.00, yaw: 0.00, lift: 0.00, slide: 0.00, wheel: 0, shake: 0.5 } },
  { t: 0.30, v: { roll: 0.35, pitch: -0.18, yaw: 0.25, lift: 0.18, slide: 1.30, wheel: 5.0, shake: 0.3 } },
  { t: 0.65, v: { roll: 0.70, pitch: -0.08, yaw: 0.42, lift: 0.05, slide: 2.60, wheel: 8.0, shake: 0.1 } },
  { t: 1.00, v: { roll: 0.82, pitch: 0.00, yaw: 0.45, lift: 0.00, slide: 2.90, wheel: 9.0, shake: 0 } }
];

const FRAMES = { topple: TOPPLE_FRAMES, roll: ROLL_FRAMES, slide: SLIDE_FRAMES };

export function createBikeCrashState(kind = 'topple', opts = {}) {
  const type = FRAMES[kind] ? kind : 'topple';
  return {
    type,
    active: true,
    t: 0,
    duration: Math.max(0.6, Number(opts.duration) || (type === 'roll' ? 1.6 : type === 'slide' ? 1.25 : 1.35)),
    side: Number(opts.side) < 0 ? -1 : 1,
    force: Math.max(0.4, Math.min(2.5, Number(opts.force) || 1)),
    spin: Number(opts.spin) || 0,
    baseYaw: Number(opts.yaw) || 0,
    baseX: Number(opts.x) || 0,
    baseZ: Number(opts.z) || 0,
    baseY: Number(opts.y) || 0,
    dirX: Number(opts.dirX) || 0,
    dirZ: Number(opts.dirZ) || 0
  };
}

// Avança a animação e devolve a pose final em coordenadas do mundo.
// `done` only sinaliza ao player que pode parar de atualizar; a pose final permanece.
export function sampleBikeCrash(state, dt = 0) {
  if (!state?.active) return null;
  state.t += Math.max(0, dt);
  const u = Math.max(0, Math.min(1, state.t / state.duration));
  const pose = sample(FRAMES[state.type] || TOPPLE_FRAMES, u);
  const force = state.force;
  const side = state.side;
  const slide = pose.slide * force;
  pose.roll = pose.roll * side + state.spin * Math.sin(u * Math.PI) * 0.35;
  pose.pitch *= force;
  pose.yaw = state.baseYaw + pose.yaw * side + state.spin * u;
  pose.lift = pose.lift * Math.min(1.6, force) + (pose.shake || 0) * Math.sin(u * 42) * 0.05;
  pose.x = state.baseX + state.dirX * slide;
  pose.y = state.baseY + Math.max(0, pose.lift);
  pose.z = state.baseZ + state.dirZ * slide;
  pose.wheel = pose.wheel || 0;
  pose.done = u >= 1;
  if (pose.done) state.active = false;
  return pose;
}
