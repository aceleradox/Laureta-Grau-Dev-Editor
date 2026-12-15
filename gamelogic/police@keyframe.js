// Keyframes/animações para viaturas policiais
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

// Capotamento/rolagem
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

export function createCrashState(type = 'spin') {
  return { type, t: 0, duration: type === 'flip' ? 1.1 : 0.8, active: true };
}
