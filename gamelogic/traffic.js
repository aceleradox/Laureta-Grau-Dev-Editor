// Sistema simples de semáforos/tráfego (visual + estado). Expandível pela IA.
export class TrafficSystem {
  constructor(world) {
    this.world = world;
  }
  update(dt) {
    this.world.update(dt);
  }
  isRedNear(x, z, radius = 8) {
    for (const tl of this.world.trafficLights) {
      const dx = x - tl.x, dz = z - tl.z;
      if (dx*dx + dz*dz < radius*radius) return tl.state === 'red';
    }
    return false;
  }
}
