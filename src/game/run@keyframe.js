// run@keyframe.js — ciclo de corrida usado quando o jogador está a pé.
// Mantido em arquivo próprio para não misturar com a animação de caminhada/ragdoll.
export function lerp(a, b, t) { return a + (b - a) * t; }

export function sampleKeyframes(frames, time) {
  if (!frames.length) return null;
  const end = frames[frames.length - 1].t || 1;
  const t = ((time % end) + end) % end;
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

// Corrida normal (Shift acelerando usa SPRINT_FRAMES).
export const RUN_FRAMES = [
  { t: 0.00, v: { legL: 0.62, legR: -0.62, armL: -0.50, armR: 0.50, bob: 0.02, lean: 0.06 } },
  { t: 0.20, v: { legL: 0.00, legR: 0.00, armL: 0.00, armR: 0.00, bob: 0.06, lean: 0.04 } },
  { t: 0.40, v: { legL: -0.62, legR: 0.62, armL: 0.50, armR: -0.50, bob: 0.02, lean: 0.06 } },
  { t: 0.60, v: { legL: 0.00, legR: 0.00, armL: 0.00, armR: 0.00, bob: 0.06, lean: 0.04 } },
  { t: 0.80, v: { legL: 0.62, legR: -0.62, armL: -0.50, armR: 0.50, bob: 0.02, lean: 0.06 } },
  { t: 1.00, v: { legL: 0.62, legR: -0.62, armL: -0.50, armR: 0.50, bob: 0.02, lean: 0.06 } }
];

export const SPRINT_FRAMES = [
  { t: 0.00, v: { legL: 0.92, legR: -0.92, armL: -0.85, armR: 0.85, bob: 0.04, lean: 0.16 } },
  { t: 0.18, v: { legL: 0.00, legR: 0.00, armL: 0.00, armR: 0.00, bob: 0.10, lean: 0.14 } },
  { t: 0.36, v: { legL: -0.92, legR: 0.92, armL: 0.85, armR: -0.85, bob: 0.04, lean: 0.16 } },
  { t: 0.54, v: { legL: 0.00, legR: 0.00, armL: 0.00, armR: 0.00, bob: 0.10, lean: 0.14 } },
  { t: 0.72, v: { legL: 0.92, legR: -0.92, armL: -0.85, armR: 0.85, bob: 0.04, lean: 0.16 } },
  { t: 1.00, v: { legL: 0.92, legR: -0.92, armL: -0.85, armR: 0.85, bob: 0.04, lean: 0.16 } }
];

export function sampleRun(time = 0, sprint = false) {
  return sampleKeyframes(sprint ? SPRINT_FRAMES : RUN_FRAMES, time);
}
