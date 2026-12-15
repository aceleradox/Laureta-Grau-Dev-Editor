import * as THREE from 'three';

// Anéis de checkpoint estilo Midnight Club: um ativo por vez, com brilho e coluna vertical.
export class CheckpointTrack {
  constructor(scene) {
    this.scene = scene;
    this.points = [];
    this.index = 0;
    this.hits = 0;
    this.laps = 1;
    this.lap = 0;
    this.radius = 6;
    this.cooldown = 0;
    this.active = false;
  }

  clear() {
    for (const cp of this.points) {
      if (cp.mesh && cp.mesh.parent) cp.mesh.parent.remove(cp.mesh);
      if (cp.mesh) {
        cp.mesh.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
            else o.material.dispose();
          }
        });
      }
    }
    this.points = [];
    this.index = 0;
    this.hits = 0;
    this.lap = 0;
    this.active = false;
  }

  create(count, world, startPos, opts = {}) {
    this.clear();
    this.radius = opts.radius || (opts.foot ? 4.5 : 6);
    this.laps = opts.laps || 1;
    const sources = (world.spawnPoints && world.spawnPoints.length)
      ? world.spawnPoints.slice()
      : (world.roads || []).map(r => ({ x: r.x, z: r.z }));
    if (!sources.length) return false;

    const start = startPos || new THREE.Vector3();
    const centerAngle = Math.atan2(start.z || 0, start.x || 0);
    const sorted = sources.slice().sort((a, b) => {
      const aa = Math.atan2(a.z, a.x) - centerAngle;
      const bb = Math.atan2(b.z, b.x) - centerAngle;
      const norm = v => Math.atan2(Math.sin(v), Math.cos(v));
      return norm(aa) - norm(bb);
    });

    const total = Math.max(1, Math.min(count, sorted.length));
    const step = Math.max(1, Math.floor(sorted.length / total));
    for (let i = 0; i < total; i++) {
      const p = sorted[(i * step) % sorted.length];
      const y = world.getGroundHeight ? world.getGroundHeight(p.x, p.z) : 0;
      this.points.push(this._makeMesh(p.x, y, p.z));
    }

    // Começa pelo anel mais próximo do jogador para não exigir volta completa.
    let best = 0, bestD = Infinity;
    this.points.forEach((cp, i) => {
      const d = (cp.x - start.x) ** 2 + (cp.z - start.z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    this.index = best;
    this._paint();
    this.active = true;
    return true;
  }

  _makeMesh(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y + 0.25, z);
    const ringGeo = new THREE.TorusGeometry(3.4, 0.28, 6, 20);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.9 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const beamGeo = new THREE.CylinderGeometry(0.22, 0.22, 9, 6, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 4.5;
    group.add(beam);

    this.scene.add(group);
    return { x, y, z, mesh: group, ring, beam };
  }

  _paint() {
    this.points.forEach((cp, i) => {
      const color = i === this.index ? 0xffd54f : 0x00e5ff;
      cp.ring.material.color.setHex(color);
      cp.beam.material.color.setHex(color);
      cp.ring.material.opacity = i === this.index ? 1 : 0.5;
      cp.beam.material.opacity = i === this.index ? 0.3 : 0.12;
    });
  }

  update(dt, position, canHit = true) {
    if (!this.active || !this.points.length) return null;
    this.cooldown = Math.max(0, this.cooldown - dt);
    for (const cp of this.points) {
      cp.mesh.rotation.y += dt * 0.7;
    }
    if (this.cooldown > 0 || !canHit) return null;

    const cp = this.points[this.index];
    if (!cp) return null;
    const dx = position.x - cp.x;
    const dz = position.z - cp.z;
    if (dx * dx + dz * dz > this.radius * this.radius) return null;

    this.hits++;
    this.cooldown = 0.9;
    this.index++;
    if (this.index >= this.points.length) {
      this.index = 0;
      this.lap++;
    }
    this._paint();
    return { hit: true, hits: this.hits, lap: this.lap, done: this.lap >= this.laps };
  }

  get next() { return this.points[this.index] || null; }

  get progress() {
    if (!this.points.length) return 0;
    return Math.min(1, this.hits / (this.points.length * this.laps));
  }
}
