// Keyframes de animação do jogador a pé
export function lerp(a,b,t){ return a + (b-a)*t; }

export function sampleKeyframes(frames, time) {
  if (!frames.length) return null;
  const t = ((time % frames[frames.length - 1].t) + frames[frames.length - 1].t) % frames[frames.length - 1].t;
  if (t <= frames[0].t) return { ...frames[0].v };
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i], b = frames[i + 1];
    if (t >= a.t && t <= b.t) {
      const tt = (t - a.t) / Math.max(0.0001, b.t - a.t);
      const out = {};
      for (const k of Object.keys(a.v)) out[k] = lerp(a.v[k], b.v[k] ?? a.v[k], tt);
      return out;
    }
  }
  return { ...frames[frames.length - 1].v };
}

export const WALK_FRAMES = [
  { t: 0.00, v: { legL: 0.55, legR: -0.55, armL: -0.45, armR: 0.45, bob: 0.00 } },
  { t: 0.25, v: { legL: 0.00, legR:  0.00, armL:  0.00, armR: 0.00, bob: 0.03 } },
  { t: 0.50, v: { legL:-0.55, legR:  0.55, armL:  0.45, armR:-0.45, bob: 0.00 } },
  { t: 0.75, v: { legL: 0.00, legR:  0.00, armL:  0.00, armR: 0.00, bob: 0.03 } },
  { t: 1.00, v: { legL: 0.55, legR: -0.55, armL: -0.45, armR: 0.45, bob: 0.00 } },
];

export const RUN_FRAMES = [
  { t: 0.00, v: { legL: 0.85, legR: -0.85, armL: -0.75, armR: 0.75, bob: 0.01 } },
  { t: 0.20, v: { legL: 0.00, legR:  0.00, armL:  0.00, armR: 0.00, bob: 0.05 } },
  { t: 0.40, v: { legL:-0.85, legR:  0.85, armL:  0.75, armR:-0.75, bob: 0.01 } },
  { t: 0.60, v: { legL: 0.00, legR:  0.00, armL:  0.00, armR: 0.00, bob: 0.05 } },
  { t: 0.80, v: { legL: 0.85, legR: -0.85, armL: -0.75, armR: 0.75, bob: 0.01 } },
];

export const IDLE_FRAME = { legL: 0, legR: 0, armL: 0, armR: 0, bob: 0 };
