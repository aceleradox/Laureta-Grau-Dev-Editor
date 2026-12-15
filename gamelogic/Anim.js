// Sistema de animação simples para personagens e veículos
export class Anim {
  constructor() {
    this.time = 0;
  }
  update(dt) { this.time += dt; }

  walkCycle(t, speed = 1) {
    const s = Math.sin(t * 10 * speed);
    const c = Math.cos(t * 10 * speed);
    return { legL: s * 0.6, legR: -s * 0.6, armL: -s * 0.5, armR: s * 0.5, bob: Math.abs(Math.sin(t * 20 * speed)) * 0.03 };
  }

  idleCycle(t) {
    return { bob: Math.sin(t * 2) * 0.01 };
  }

  skidLean(targetLean, current, dt) {
    const k = 1 - Math.pow(0.001, dt);
    return current + (targetLean - current) * k;
  }
}

export const AnimState = {
  IDLE: 'idle',
  WALK: 'walk',
  RUN: 'run',
  RIDE: 'ride',
  SKID: 'skid'
};
