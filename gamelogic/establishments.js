import * as THREE from 'three';

export class Establishments {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.items = [];
    this._create();
  }

  _create() {
    // Place establishments on some road-adjacent spots
    const spots = [];
    for (let i = 0; i < this.world.roads.length; i += 18) {
      const r = this.world.roads[i];
      spots.push({ x: r.x + 8, z: r.z + 8 });
      if (spots.length >= 10) break;
    }
    const colors = [0x8bc34a, 0x03a9f4, 0xff7043, 0xab47bc, 0xffca28];
    spots.forEach((s, idx) => {
      const w = 6, d = 6, h = 4;
      const mat = new THREE.MeshLambertMaterial({ color: colors[idx % colors.length] });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(s.x, h/2, s.z);
      b.castShadow = true; b.receiveShadow = true;
      this.scene.add(b);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w+0.4, 0.4, d+0.4), new THREE.MeshLambertMaterial({ color: 0x333 }));
      roof.position.set(s.x, h+0.2, s.z); this.scene.add(roof);
      const labelMat = new THREE.SpriteMaterial({ color: 0xffffff });
      // simple marker
      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.6,0.2,12), new THREE.MeshBasicMaterial({ color: 0x00e676 }));
      marker.position.set(s.x, 0.1, s.z - 4);
      this.scene.add(marker);
      this.items.push({ x: s.x, z: s.z - 4, radius: 2.2, name: ['Mercado','Oficina','Lanchonete','Loja','Garagem'][idx % 5] });
    });
  }

  canHideAt(x, z) {
    for (const e of this.items) {
      const dx = x - e.x, dz = z - e.z;
      if (dx*dx + dz*dz < e.radius*e.radius) return e;
    }
    return null;
  }
}
