// vegetation.js — vegetação SVG da 1.1.28.
// Folhas são montadas com vários planos SVG; a madeira é modelada com cilindros.
// Arbustos usam SVG, o mato (capim) usa SVG animado pelo vento e os postes de luz
// alimentam o emprego de eletricista.
import * as THREE from 'three';

const LEAF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
<g fill="none" stroke="#1f5d2a" stroke-width="2">
<path d="M48 92 C48 70 46 48 34 22" stroke="#3f7a2e" stroke-width="4"/>
</g>
<g>
<path d="M36 26 C18 20 8 8 16 4 C30 2 44 14 46 26 Z" fill="#4caf50"/>
<path d="M46 24 C62 12 82 12 86 22 C80 34 60 38 46 30 Z" fill="#66bb6a"/>
<path d="M48 40 C30 34 16 38 12 50 C26 60 42 54 50 44 Z" fill="#2e7d32"/>
<path d="M48 44 C66 38 82 42 86 54 C72 64 54 58 48 48 Z" fill="#43a047"/>
<path d="M44 60 C30 58 20 64 20 74 C32 82 44 74 46 64 Z" fill="#388e3c"/>
<path d="M50 62 C64 60 74 66 76 76 C64 84 52 76 50 66 Z" fill="#81c784"/>
</g>
<g stroke="#1b5e20" stroke-width="1.6" fill="none" opacity=".75">
<path d="M20 10 C28 14 38 18 44 25"/><path d="M82 20 C72 24 60 26 50 29"/>
<path d="M18 48 C28 48 38 46 47 43"/><path d="M82 52 C70 52 58 50 48 47"/>
<path d="M24 74 C32 70 40 66 45 63"/><path d="M72 74 C64 70 56 68 50 65"/>
</g></svg>`;

const BUSH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
<g>
<circle cx="28" cy="62" r="22" fill="#2e7d32"/>
<circle cx="48" cy="50" r="26" fill="#43a047"/>
<circle cx="70" cy="62" r="20" fill="#388e3c"/>
<circle cx="40" cy="72" r="16" fill="#4caf50"/>
<circle cx="62" cy="74" r="14" fill="#2e7d32"/>
</g>
<g fill="#81c784" opacity=".8">
<circle cx="36" cy="42" r="6"/><circle cx="58" cy="38" r="5"/><circle cx="70" cy="54" r="4"/>
</g></svg>`;

const GRASS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
<g fill="none" stroke-linecap="round">
<path d="M16 94 C14 70 18 52 10 30" stroke="#2e7d32" stroke-width="5"/>
<path d="M28 94 C30 68 24 50 30 24" stroke="#43a047" stroke-width="5"/>
<path d="M40 94 C38 72 46 52 44 18" stroke="#4caf50" stroke-width="5"/>
<path d="M52 94 C54 70 48 48 58 28" stroke="#388e3c" stroke-width="5"/>
<path d="M64 94 C62 74 70 52 68 22" stroke="#2e7d32" stroke-width="5"/>
<path d="M76 94 C78 72 72 52 82 34" stroke="#66bb6a" stroke-width="5"/>
<path d="M86 94 C86 76 90 62 88 44" stroke="#43a047" stroke-width="5"/>
</g></svg>`;

function svgTexture(svg) {
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const texture = new THREE.TextureLoader().load(url);
  texture.needsUpdate = true;
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function planeBottom(size) {
  // PlaneGeometry centrado: desloca para a base ficar em y=0 (capim apoiado no chão).
  const geo = new THREE.PlaneGeometry(size, size);
  geo.translate(0, size / 2, 0);
  return geo;
}

export class Vegetation {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.windItems = [];
    this.trees = [];
    this.textures = {
      leaf: svgTexture(LEAF_SVG),
      bush: svgTexture(BUSH_SVG),
      grass: svgTexture(GRASS_SVG)
    };
    this.materials = {
      leaf: new THREE.MeshLambertMaterial({
        map: this.textures.leaf, transparent: true, alphaTest: 0.35,
        side: THREE.DoubleSide, color: 0xffffff
      }),
      bush: new THREE.MeshLambertMaterial({
        map: this.textures.bush, transparent: true, alphaTest: 0.35,
        side: THREE.DoubleSide, color: 0xffffff
      }),
      grass: new THREE.MeshLambertMaterial({
        map: this.textures.grass, transparent: true, alphaTest: 0.3,
        side: THREE.DoubleSide, color: 0xffffff
      }),
      wood: new THREE.MeshLambertMaterial({ color: 0x6b4a2f }),
      woodDark: new THREE.MeshLambertMaterial({ color: 0x4e342e })
    };
    // Enfeites de Natal usam geometria e materiais compartilhados (poucas draw calls).
    this.ornamentGeo = new THREE.SphereGeometry(0.18, 6, 5);
    this.ornamentMats = [0xff5252, 0xffd54f, 0x4fc3f7].map(c => new THREE.MeshBasicMaterial({ color: c }));
    this.christmas = this.world.opts?.christmas === true;
    this._build();
  }

  _rng() { return this.world.rng ? this.world.rng() : Math.random(); }
  _rand(a = 0, b = 1) { return a + (b - a) * this._rng(); }

  _freeSpot(margin = 14) {
    const half = (this.world.mapSize || 440) / 2;
    for (let attempt = 0; attempt < 14; attempt++) {
      const x = this._rand(-half + margin, half - margin);
      const z = this._rand(-half + margin, half - margin);
      const rx = this.world._roadCenter ? this.world._roadCenter(x) : { center: 1e9 };
      const rz = this.world._roadCenter ? this.world._roadCenter(z) : { center: 1e9 };
      if (Math.abs(x - rx.center) < 8 || Math.abs(z - rz.center) < 8) continue;
      const insideBuilding = (this.world.buildings || []).some(b =>
        Math.abs(x - b.x) < b.w / 2 + 2 && Math.abs(z - b.z) < b.d / 2 + 2);
      if (insideBuilding) continue;
      if (this.world.opts?.river && this.world._riverZ) {
        if (Math.abs(z - this.world._riverZ()) < 24) continue;
      }
      return { x, z };
    }
    return null;
  }

  _addTree(x, z, scale = 1) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const lowDetail = (this.world.detail || 1) < 0.4;
    const height = this._rand(2.8, 4.2) * scale;
    const trunkR = this._rand(0.28, 0.42) * scale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.78, trunkR, height, 7),
      this.materials.wood
    );
    trunk.position.y = height / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    // Galhos modelados: madeira de verdade, não só um cone.
    const branches = (lowDetail ? 2 : 3) + Math.floor(this._rand(0, lowDetail ? 2 : 3));
    for (let i = 0; i < branches; i++) {
      const len = this._rand(1.2, 2.4) * scale;
      const branch = new THREE.Mesh(
        new THREE.CylinderGeometry(trunkR * 0.18, trunkR * 0.42, len, 5),
        this.materials.woodDark
      );
      const a = (i / branches) * Math.PI * 2 + this._rand(-0.4, 0.4);
      branch.position.set(Math.cos(a) * len * 0.34, height * this._rand(0.62, 0.92), Math.sin(a) * len * 0.34);
      branch.rotation.z = Math.cos(a) * this._rand(0.45, 0.95);
      branch.rotation.x = -Math.sin(a) * this._rand(0.45, 0.95);
      branch.castShadow = true;
      group.add(branch);
    }

    // Copa: vários planos SVG viram "folhas" de verdade.
    const crownY = height * this._rand(0.86, 1.02);
    const leafCount = (lowDetail ? 3 : 5) + Math.floor(this._rng() * (lowDetail ? 2 : 4));
    for (let i = 0; i < leafCount; i++) {
      const size = this._rand(2.0, 3.3) * scale;
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.materials.leaf);
      const a = (i / leafCount) * Math.PI * 2 + this._rand(-0.3, 0.3);
      const r = this._rand(0.25, 1.15) * scale;
      leaf.position.set(Math.cos(a) * r, crownY + this._rand(-0.45, 0.9) * scale, Math.sin(a) * r);
      leaf.rotation.set(this._rand(-0.5, 0.5), a + Math.PI / 2 + this._rand(-0.5, 0.5), this._rand(-0.35, 0.35));
      group.add(leaf);
      // Vento suave nas folhas também.
      this.windItems.push({ mesh: leaf, phase: this._rand(0, Math.PI * 2), amp: this._rand(0.02, 0.06), axis: 'z', base: leaf.rotation.z });
    }

    // Modo natalino (build itch.io): bolinhas coloridas, poucas por árvore.
    if (this.christmas) {
      for (let i = 0; i < 3; i++) {
        const orn = new THREE.Mesh(this.ornamentGeo, this.ornamentMats[i % this.ornamentMats.length]);
        const a = (i / 3) * Math.PI * 2 + this._rand(-0.3, 0.3);
        orn.position.set(Math.cos(a) * 0.95 * scale, crownY - 0.1 + this._rand(-0.4, 0.7), Math.sin(a) * 0.95 * scale);
        group.add(orn);
      }
    }

    this.scene.add(group);
    this.trees.push(group);
    if (this.world.colliders) {
      this.world.colliders.push({ x, z, w: 1.0, d: 1.0, h: height + 1.5, roofY: 0, rideableRoof: false, soft: true, kind: 'tree' });
      this.world.markCollidersDirty?.();
    }
    return group;
  }

  _addBush(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const count = 3 + Math.floor(this._rng() * 3);
    for (let i = 0; i < count; i++) {
      const size = this._rand(1.0, 2.0);
      const bush = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.materials.bush);
      const a = (i / count) * Math.PI * 2;
      bush.position.set(Math.cos(a) * this._rand(0.15, 0.7), this._rand(0.15, 0.65), Math.sin(a) * this._rand(0.15, 0.7));
      bush.rotation.y = a + Math.PI / 2;
      group.add(bush);
      this.windItems.push({ mesh: bush, phase: this._rand(0, Math.PI * 2), amp: this._rand(0.015, 0.05), axis: 'z', base: bush.rotation.z });
    }
    this.scene.add(group);
    return group;
  }

  _addGrass(x, z) {
    // Tufos de mato com SVG; o vento mexe no plano, dando sensação de movimento.
    const count = 1 + Math.floor(this._rng() * 3);
    for (let i = 0; i < count; i++) {
      const size = this._rand(0.8, 1.7);
      const grass = new THREE.Mesh(planeBottom(size), this.materials.grass);
      grass.position.set(x + this._rand(-0.6, 0.6), 0.02, z + this._rand(-0.6, 0.6));
      grass.rotation.y = this._rand(0, Math.PI * 2);
      this.scene.add(grass);
      this.windItems.push({
        mesh: grass,
        phase: this._rand(0, Math.PI * 2),
        amp: this._rand(0.05, 0.16),
        axis: 'z',
        base: grass.rotation.z,
        gust: this._rand(0.6, 1.4)
      });
    }
  }

  _addLightPole(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x546e7a });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 8, 8), poleMat);
    pole.position.y = 4;
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.16), poleMat);
    arm.position.set(1.0, 7.8, 0);
    group.add(arm);

    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.55), lampMat);
    lamp.position.set(2.1, 7.62, 0);
    group.add(lamp);

    // PointLights são caros: em low/ultra o lamp é só emissivo (MeshBasic), sem luz real.
    const useRealLight = this.world.opts?.poleLights === true;
    const glow = useRealLight ? new THREE.PointLight(0xffe082, 0.55, 20, 2) : null;
    if (glow) {
      glow.position.set(2.1, 7.2, 0);
      group.add(glow);
    }

    this.scene.add(group);
    const entry = { x, z, group, lamp, glow, fixed: this._rng() < 0.35 };
    if (entry.fixed) {
      lampMat.color.setHex(0xfff8e1);
      if (glow) glow.intensity = 0.7;
    } else {
      lampMat.color.setHex(0x37474f);
      if (glow) glow.intensity = 0;
    }
    if (this.world.lightPoles) this.world.lightPoles.push(entry);
    return entry;
  }

  _build() {
    // Cada tipo de planta tem uma opção própria no laureta.sub15.
    const detail = Number(this.world.opts?.vegetation ?? this.world.detail ?? 1);
    const treeDensity = Number(this.world.opts?.treeDensity ?? 1);
    const bushDensity = Number(this.world.opts?.bushDensity ?? 1);
    const grassDensity = Number(this.world.opts?.grassDensity ?? 1);
    const half = (this.world.mapSize || 440) / 2;
    const area = (half * 2) / 100;
    const treeCount = Math.max(4, Math.round(16 * detail * treeDensity * area));
    const bushCount = Math.max(5, Math.round(20 * detail * bushDensity * area));
    const grassCount = Math.max(6, Math.round(34 * detail * grassDensity * area));
    const poleCount = Math.max(4, Math.round(12 * detail * area));

    for (let i = 0; i < treeCount; i++) {
      const spot = this._freeSpot(16);
      if (spot) this._addTree(spot.x, spot.z, this._rand(0.8, 1.35));
    }
    for (let i = 0; i < bushCount; i++) {
      const spot = this._freeSpot(12);
      if (spot) this._addBush(spot.x, spot.z);
    }
    for (let i = 0; i < grassCount; i++) {
      const spot = this._freeSpot(10);
      if (spot) this._addGrass(spot.x, spot.z);
    }

    // Postes ao longo das ruas, em ambos os lados.
    const roads = this.world.roads || [];
    if (roads.length) {
      const step = Math.max(1, Math.floor(roads.length / poleCount));
      for (let i = 0; i < roads.length && this.world.lightPoles?.length < poleCount; i += step) {
        const r = roads[i];
        const side = (this.world.lightPoles?.length || 0) % 2 === 0 ? 1 : -1;
        this._addLightPole(r.x + side * 7.2, r.z + 6.5);
      }
    }
  }

  update(dt, elapsed = 0) {
    // Vento: cada planta tem fase própria; o capim balança mais.
    const t = elapsed || (this._windTime = (this._windTime || 0) + (dt || 0));
    const gust = 0.65 + Math.sin(t * 0.35) * 0.35;
    for (const item of this.windItems) {
      const sway = Math.sin(t * (item.gust || 1.6) + item.phase) * item.amp * gust;
      if (item.axis === 'z') item.mesh.rotation.z = item.base + sway;
      else item.mesh.rotation.x = item.base + sway;
    }
  }
}
