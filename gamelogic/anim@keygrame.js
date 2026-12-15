// Keyframe animation helpers
export function lerp(a,b,t){ return a + (b-a)*t; }

export function sampleKeyframes(frames, time) {
  if (!frames.length) return null;
  if (time <= frames[0].t) return { ...frames[0].v };
  for (let i=0;i<frames.length-1;i++) {
    const a = frames[i], b = frames[i+1];
    if (time >= a.t && time <= b.t) {
      const tt = (time - a.t) / Math.max(0.0001, b.t - a.t);
      const out = {};
      for (const k of Object.keys(a.v)) out[k] = lerp(a.v[k], b.v[k] ?? a.v[k], tt);
      return out;
    }
  }
  return { ...frames[frames.length-1].v };
}

export const WALK_KEYFRAMES = [
  { t: 0, v: { legL: 0.5, legR: -0.5, armL: -0.4, armR: 0.4 } },
  { t: 0.5, v: { legL: -0.5, legR: 0.5, armL: 0.4, armR: -0.4 } },
  { t: 1, v: { legL: 0.5, legR: -0.5, armL: -0.4, armR: 0.4 } }
];
