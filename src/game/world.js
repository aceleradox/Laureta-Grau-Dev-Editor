import * as THREE from 'three';
import { WORLD, clamp } from './constants.js';
import { Vegetation } from './vegetation.js';

const RAMP_SNAP = 2.2; // tolerância para não "grudar" no teto quando se está embaixo dele

function mulberry32(a){return function(){var t=a+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}

// Cunha ascendente: altura máxima em -z, zero em +z (mesma fórmula de getGroundHeight).
function wedgeGeometry(w, h, d) {
  const x = w / 2, z = d / 2;
  const tris = [
    [-x,h,-z], [x,h,-z], [x,0,z],
    [-x,h,-z], [x,0,z], [-x,0,z],
    [-x,0,-z], [-x,h,-z], [-x,0,z],
    [x,0,-z], [x,0,z], [x,h,-z],
    [-x,0,-z], [-x,0,z], [x,0,z],
    [-x,0,-z], [x,0,z], [x,0,-z],
    [-x,h,-z], [-x,0,z], [x,0,-z],
    [-x,h,-z], [x,0,-z], [x,h,-z]
  ];
  const arr = [];
  for (const p of tris) arr.push(p[0], p[1], p[2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}

export class World {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.opts = { ...WORLD, ...opts };
    this.detail = clamp(Number(this.opts.worldDetail ?? 1), 0.25, 1);
    this.tile = this.opts.tile || WORLD.tile;
    this.grid = this.opts.grid || WORLD.grid;
    this.roadEvery = this.opts.roadEvery || WORLD.roadEvery;
    this.mapSize = this.tile * this.grid;
    this.rng = mulberry32(this.opts.seed || 1);
    this.colliders = [];
    this.roofSurfaces = [];
    this.ramps = [];
    this.roads = [];
    this.buildings = [];
    this.speedCameras = [];
    this.trafficLights = [];
    this.spawnPoints = [];
    this.bridges = [];
    this.sidewalks = [];
    this.lightPoles = [];
    this._dummy = new THREE.Object3D();
    // Grid espacial de colisores: evita percorrer milhares de prédios a cada frame.
    this._colliderGrid = null;
    this._colliderCell = 40;
    this._queryStamp = 0;
    this._gridDirty = true;
    this.christmas = this.opts.christmas === true;
    this._build();
  }

  _rand(min=0,max=1){ return min + (max-min)*this.rng(); }
  _choice(arr){ return arr[Math.floor(this.rng()*arr.length)]; }
  _roadCenter(v) {
    const half = this.mapSize / 2;
    const idx = Math.round((v + half - this.tile / 2) / this.tile);
    return { idx, center: -half + idx * this.tile + this.tile / 2 };
  }

  _instance(list, geo, mat, { rotation = null, renderOrder = 0 } = {}) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const d = this._dummy;
    list.forEach((p, i) => {
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
      d.scale.set(p.sx || 1, p.sy || 1, p.sz || 1);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = !!p_castShadow(list);
    mesh.receiveShadow = true;
    mesh.renderOrder = renderOrder;
    this.scene.add(mesh);
    return mesh;
  }

  _build() {
    const { tile, grid, roadEvery } = this;
    const half = (grid * tile) / 2;
    const batches = {
      road: [], block: [], lineV: [], lineH: [], windows: [], door: [], balcony: [], snow: [],
      bodies: [[],[],[],[],[]], houses: [[],[],[],[]], roofs: [], trunk: [], leaves: []
    };

    const groundColor = new THREE.Color(this.opts.groundColor || 0x3f7f3a);
    const blockColor = groundColor.clone().offsetHSL(0, -0.02, 0.035);
    const groundMat = new THREE.MeshLambertMaterial({
      color: groundColor, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(grid*tile + 60, grid*tile + 60), groundMat);
    ground.rotation.x = -Math.PI/2; ground.position.y = -0.06;
    ground.receiveShadow = true; ground.renderOrder = 0; this.scene.add(ground);

    // No modo natalino a pista fica mais clara para os rastros de neve aparecerem.
    const roadMat = new THREE.MeshLambertMaterial({
      color: this.christmas ? 0x4a5560 : (this.opts.roadColor || 0x2e3238),
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    const blockMat = new THREE.MeshLambertMaterial({
      color: blockColor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0xf2d14b, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });

    // Malha viária e lotes (instanciado: poucos draw calls mesmo com grid 40).
    for (let i = 0; i < grid; i++) {
      for (let j = 0; j < grid; j++) {
        const x = -half + i*tile + tile/2;
        const z = -half + j*tile + tile/2;
        const isRoad = (i % roadEvery === 0) || (j % roadEvery === 0);
        if (isRoad) {
          batches.road.push({ x, y: 0.06, z, rx: -Math.PI/2 });
          this.roads.push({ x, z, w: tile, d: tile });
          if (i % roadEvery === 0 && j % roadEvery !== 0) batches.lineV.push({ x, y: 0.10, z, rx: -Math.PI/2 });
          if (j % roadEvery === 0 && i % roadEvery !== 0) batches.lineH.push({ x, y: 0.10, z, rx: -Math.PI/2 });
          // Rastros de neve: duas faixas por quarteirão, instanciadas (1 draw call).
          if (this.christmas && (i + j) % 2 === 0) {
            batches.snow.push({ x: x - 1.5, y: 0.13, z, rx: -Math.PI/2 });
            batches.snow.push({ x: x + 1.5, y: 0.13, z, rx: -Math.PI/2 });
          }
        } else {
          batches.block.push({ x, y: 0.02, z, rx: -Math.PI/2 });
          this.sidewalks.push({ x, z });
        }
      }
    }
    this._instance(batches.road, new THREE.PlaneGeometry(tile, tile), roadMat, { renderOrder: 2 });
    this._instance(batches.block, new THREE.PlaneGeometry(tile-1, tile-1), blockMat, { renderOrder: 1 });
    this._instance(batches.lineV, new THREE.PlaneGeometry(0.4, tile*0.5), lineMat, { renderOrder: 3 });
    this._instance(batches.lineH, new THREE.PlaneGeometry(tile*0.5, 0.4), lineMat, { renderOrder: 3 });
    if (batches.snow.length) {
      this._instance(batches.snow, new THREE.PlaneGeometry(0.45, tile*0.82), new THREE.MeshBasicMaterial({
        color: 0xeaf6ff, transparent: true, opacity: 0.5, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
      }), { renderOrder: 5 });
    }

    // Semáforos e pardais nas interseções.
    for (let i = 0; i < grid; i += roadEvery) {
      for (let j = 0; j < grid; j += roadEvery) {
        const x = -half + i*tile + tile/2;
        const z = -half + j*tile + tile/2;
        if ((i + j) % (roadEvery * 2) === 0) this._addTrafficLight(x + 6, z + 6);
        if (this._rand() < (this.opts.cameraDensity ?? 0.25)) this._addSpeedCamera(x + 9, z - 6, 0);
      }
    }

    // Prédios, casas, árvores e rampas de acesso aos tetos.
    const densityScale = 0.55 + 0.45 * this.detail;
    const bDensity = (this.opts.buildingDensity ?? 0.55) * densityScale;
    const tDensity = (this.opts.treeDensity ?? 0.35) * densityScale;
    const downtown = this.opts.downtown ?? 0.4;
    const maxRoofRamps = Math.round(14 * this.detail);
    let roofRampCount = 0;
    for (let i = 0; i < grid; i++) {
      for (let j = 0; j < grid; j++) {
        const isRoad = (i % roadEvery === 0) || (j % roadEvery === 0);
        if (isRoad) continue;
        const x = -half + i*tile + tile/2;
        const z = -half + j*tile + tile/2;
        // Rio: não construir dentro da faixa da água.
        if (this.opts.river && this.opts.feature === 'lake' && Math.abs(z - this._riverZ()) < 22 && Math.abs(x - this._bridgeX()) > 10) continue;
        const seed = this._rand();
        const centerDist = Math.hypot(x, z) / half;
        const isCenter = centerDist < downtown;
        if (seed < bDensity) {
          const tall = isCenter ? this._rand() < 0.72 : this._rand() < 0.30;
          const h = tall ? this._rand(16, 44) : this._rand(6, 13);
          const bw = this._rand(8, 13), bd = this._rand(8, 13);
          const colorIndex = Math.floor(this._rand()*batches.bodies.length);
          const rideable = tall && roofRampCount < maxRoofRamps;
          this._addBuilding(batches, x, z, bw, bd, h, colorIndex, rideable);
          if (rideable) {
            const rampLen = Math.max(22, h * 1.3);
            this._addRamp(x - bw/2 - rampLen/2 - 1, z, 7, rampLen, h, Math.PI);
            // Rampa em cima do prédio: permite saltar para o teto vizinho.
            this._addRoofTopRamp(x, z + bd*0.18, 6, 13, 3.2, 0, h);
            roofRampCount++;
          }
        } else if (seed < bDensity + 0.26) {
          this._addHouse(batches, x + this._rand(-2,2), z + this._rand(-2,2));
        }
        if (this._rand() < tDensity) this._addTree(batches, x + this._rand(-6,6), z + this._rand(-6,6));
      }
    }

    // Rampas de rua: saltos reais com impulsão vertical.
    const rampDensity = (this.opts.rampDensity ?? 1) * (0.5 + 0.5 * this.detail);
    for (let i = 0; i < grid; i += roadEvery) {
      for (let j = 0; j < grid; j += roadEvery) {
        const x = -half + i*tile + tile/2;
        const z = -half + j*tile + tile/2;
        const base = i/roadEvery + j/roadEvery;
        if (this._rand() < 0.55 * rampDensity && base % 3 === 0) this._addRamp(x + 9, z + 17, 5, 10, 2.6, 0);
        if (this._rand() < 0.45 * rampDensity && base % 4 === 0) this._addRamp(x - 17, z - 9, 10, 5, 2.4, Math.PI/2);
        if (this._rand() < 0.30 * rampDensity && base % 5 === 0) this._addRamp(x + 17, z - 9, 10, 5, 3.0, -Math.PI/2);
      }
    }

    this._flushBatches(batches);
    if (this.opts.river) this._addRiverBridge();
    this._addCityFeatures();
    // Vegetação SVG, arbustos, mato animado pelo vento e postes de luz.
    this.vegetation = new Vegetation(this.scene, this);
    for (const r of this.roads) if (this.spawnPoints.length < 200) this.spawnPoints.push({ x: r.x, z: r.z });
  }

  _riverZ() { return (this.opts.riverZ ?? 0.25) * (this.grid * this.tile) / 2; }
  _bridgeX() {
    if (this._cachedBridgeX != null) return this._cachedBridgeX;
    let best = null, bestD = Infinity;
    for (const r of this.roads) {
      const d = Math.abs(r.x);
      if (d < bestD) { bestD = d; best = r.x; }
    }
    this._cachedBridgeX = best ?? 10;
    return this._cachedBridgeX;
  }

  _flushBatches(b) {
    const box = new THREE.BoxGeometry(1,1,1);
    const bodyColors = [0x808894, 0x9aa3ad, 0x6f7b86, 0xb0b8bf, 0x7d8691];
    const houseColors = [0xd9c7a1, 0xcfae8f, 0xbcd0d9, 0xe0b6b6];
    b.bodies.forEach((list, i) => this._instance(list, box, new THREE.MeshLambertMaterial({ color: bodyColors[i] })));
    b.houses.forEach((list, i) => this._instance(list, box, new THREE.MeshLambertMaterial({ color: houseColors[i] })));
    this._instance(b.roofs, wedgeGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x8b4a3c, side: THREE.DoubleSide }));
    this._instance(b.windows, new THREE.PlaneGeometry(0.85, 1.3), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, side: THREE.DoubleSide }));
    this._instance(b.door, box, new THREE.MeshLambertMaterial({ color: 0x4e342e }));
    this._instance(b.balcony, box, new THREE.MeshLambertMaterial({ color: 0xb0bec5 }));
    this._instance(b.trunk, new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }));
    this._instance(b.leaves, new THREE.ConeGeometry(1.6, 4, 7), new THREE.MeshLambertMaterial({ color: 0x3f9142 }));
  }

  _addBuilding(b, x, z, w, d, h, colorIndex, rideableRoof) {
    b.bodies[colorIndex].push({ x, y: h/2, z, sx: w, sy: h, sz: d });
    // Fachada: portas, janelas em duas fachadas e cornija.
    b.door.push({ x, y: 1.2, z: z + d/2 + 0.06, sx: 1.3, sy: 2.4, sz: 0.18 });
    const stepY = this.detail < 0.7 ? 4.5 : 3.2;
    const stepX = this.detail < 0.7 ? 3.4 : 2.5;
    for (let wy = 3; wy < h - 1; wy += stepY) {
      for (let wx = -w/2 + 1.4; wx < w/2 - 1; wx += stepX) {
        b.windows.push({ x: x + wx, y: wy, z: z + d/2 + 0.03 });
        b.windows.push({ x: x + wx, y: wy, z: z - d/2 - 0.03, ry: Math.PI });
        if (wx < -w/2 + stepX*1.5) b.windows.push({ x: x + w/2 + 0.03, y: wy, z: z + wx, ry: Math.PI/2 });
      }
    }
    if (h > 14 && this.detail > 0.6) {
      for (let wy = 7; wy < h - 2; wy += stepY * 2) {
        b.balcony.push({ x, y: wy, z: z + d/2 + 0.5, sx: w*0.8, sy: 0.18, sz: 1.0 });
      }
    }
    b.balcony.push({ x, y: h - 0.15, z, sx: w + 0.5, sy: 0.3, sz: d + 0.5 });
    const building = { x, z, w, d, h, roofY: h, rideableRoof };
    this.buildings.push(building);
    this.colliders.push(building);
    if (rideableRoof) this.roofSurfaces.push(building);
  }

  _addHouse(b, x, z) {
    const w = this._rand(6, 8), d = this._rand(6, 8), h = this._rand(3.4, 4.6);
    const ci = Math.floor(this._rand()*b.houses.length);
    b.houses[ci].push({ x, y: h/2, z, sx: w, sy: h, sz: d });
    b.roofs.push({ x, y: h, z, sx: w*1.15, sy: 2.2, sz: d*1.15 });
    b.door.push({ x, y: 1.1, z: z + d/2 + 0.06, sx: 1.1, sy: 2.2, sz: 0.16 });
    b.windows.push({ x: x - w*0.28, y: 2.2, z: z + d/2 + 0.03 });
    b.windows.push({ x: x + w*0.28, y: 2.2, z: z + d/2 + 0.03 });
    // Muro/portão de quintal: colisor "soft" — segura a moto sem derrubar o jogador.
    b.balcony.push({ x, y: 0.6, z: z - d/2 - 2.2, sx: w + 1, sy: 1.2, sz: 0.22 });
    this.colliders.push({ x, z, w, d, h: h + 2.2, roofY: h + 2.2, rideableRoof: true, climbable: true, soft: true, kind: 'house' });
    this.colliders.push({ x, z: z - d/2 - 2.2, w: w + 1, d: 0.22, h: 1.2, roofY: 0, rideableRoof: false, soft: true, kind: 'gate' });
    this._gridDirty = true;
  }

  _addTree(b, x, z) {
    b.trunk.push({ x, y: 1.1, z });
    b.leaves.push({ x, y: 3.6, z });
    this.colliders.push({ x, z, w: 1.0, d: 1.0, h: 4.5, roofY: 0, rideableRoof: false, soft: true, kind: 'tree' });
    this._gridDirty = true;
  }

  _addTreeMesh(x, z) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }));
    trunk.position.set(x, 1.1, z); trunk.castShadow = true; this.scene.add(trunk);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4, 7), new THREE.MeshLambertMaterial({ color: 0x2f7d32 }));
    leaves.position.set(x, 3.6, z); leaves.castShadow = true; this.scene.add(leaves);
    this.colliders.push({ x, z, w: 1.0, d: 1.0, h: 4.5, roofY: 0, rideableRoof: false, soft: true, kind: 'tree' });
    this._gridDirty = true;
  }

  _addRamp(x, z, w, d, h, dir, baseY = 0) {
    const mesh = new THREE.Mesh(wedgeGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: 0xffb74d, side: THREE.DoubleSide }));
    mesh.position.set(x, baseY, z);
    mesh.rotation.y = dir;
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.scene.add(mesh);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w*0.9, 0.06, 0.6), new THREE.MeshBasicMaterial({ color: 0x212121 }));
    stripe.position.set(x, baseY + h*0.5, z);
    stripe.rotation.y = dir;
    stripe.rotation.x = -Math.atan2(h, d);
    this.scene.add(stripe);
    this.ramps.push({ x, z, w, d, h, dir, baseY, mesh });
  }

  _addRoofTopRamp(x, z, w, d, h, dir, baseY) {
    this._addRamp(x, z, w, d, h, dir, baseY);
  }

  isOnRamp(x, z) {
    return !!this._rampAt(x, z);
  }

  _rampAt(x, z) {
    for (const r of this.ramps) {
      const local = this._toLocal(x, z, r.x, r.z, -r.dir);
      if (Math.abs(local.x) <= r.w/2 + 0.5 && Math.abs(local.z) <= r.d/2 + 0.5) {
        const t = clamp((local.z + r.d/2) / r.d, 0, 1);
        return { ramp: r, height: (r.baseY || 0) + (1 - t) * r.h, t };
      }
    }
    return null;
  }

  _addRiverBridge() {
    const half = this.grid * this.tile / 2;
    const rz = this._riverZ();
    const bx = this._bridgeX();
    const width = 34;
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(this.mapSize + 60, width),
      new THREE.MeshLambertMaterial({ color: 0x1976d2, transparent: true, opacity: 0.85 })
    );
    water.rotation.x = -Math.PI/2;
    water.position.set(0, 0.14, rz);
    water.renderOrder = 4;
    this.scene.add(water);
    const bankMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(this.mapSize + 40, 0.7, 1.4), bankMat);
      bank.position.set(0, 0.3, rz + side * width/2);
      this.scene.add(bank);
    }
    const deckY = 1.8;
    const deckLen = width + 40;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, deckLen), new THREE.MeshLambertMaterial({ color: 0x546e7a }));
    deck.position.set(bx, deckY - 0.3, rz);
    deck.castShadow = true; deck.receiveShadow = true; this.scene.add(deck);
    const railMat = new THREE.MeshLambertMaterial({ color: 0x90a4ae });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, deckLen), railMat);
      rail.position.set(bx + side*8, deckY + 0.55, rz);
      this.scene.add(rail);
      this.colliders.push({ x: bx + side*8, z: rz, w: 0.4, d: deckLen, h: 100, roofY: 0, rideableRoof: false });
    }
    // Rampas de acesso nas duas margens.
    const rampLen = 20;
    this._addRamp(bx, rz - width/2 - rampLen/2, 14, rampLen, deckY, Math.PI);
    this._addRamp(bx, rz + width/2 + rampLen/2, 14, rampLen, deckY, 0);
    this.bridges.push({ x: bx, z: rz, w: 16, d: deckLen, y: deckY });
  }

  _addTrafficLight(x, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 6), new THREE.MeshLambertMaterial({ color: 0x333333 }));
    pole.position.set(x, 2.5, z); this.scene.add(pole);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.5), new THREE.MeshLambertMaterial({ color: 0x111111 }));
    box.position.set(x, 4.8, z); this.scene.add(box);
    const mk = (c, y) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: c }));
      m.position.set(x, y, z + 0.28); this.scene.add(m); return m;
    };
    const red = mk(0x331111, 5.3), yellow = mk(0x333311, 4.8), green = mk(0x113311, 4.3);
    this.trafficLights.push({ x, z, red, yellow, green, phase: this._rand(0,10), violationCooldown: 0 });
  }

  _addSpeedCamera(x, z, dir) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,4,6), new THREE.MeshLambertMaterial({color:0x555555}));
    pole.position.set(x,2,z); this.scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2,0.7,0.7), new THREE.MeshLambertMaterial({color:0x222222}));
    head.position.set(x,4.2,z); this.scene.add(head);
    this.speedCameras.push({ x, z, dir, radius: 7, cooldown: 0 });
  }

  _addCityFeatures() {
    const feature = this.opts.feature;
    const half = this.grid * this.tile / 2;
    const cScale = 0.4 + 0.6 * this.detail;
    const mkBox = (x,y,z,w,h,d,color) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({color}));
      m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true; this.scene.add(m);
    };
    if (this.opts.cerrado) {
      // Cerrado: árvores esparsas, arbustos e trilhas de terra — sem rio.
      const bushMat = new THREE.MeshLambertMaterial({ color: 0x558b2f });
      const trailMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      const bushGeo = new THREE.SphereGeometry(1.4, 7, 5);
      const trailGeo = new THREE.PlaneGeometry(3.5, 12);
      for (let k=0;k<Math.round(26*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        const rx = this._roadCenter(x), rz = this._roadCenter(z);
        if (Math.abs(x - rx.center) < 9 || Math.abs(z - rz.center) < 9) continue;
        const bush = new THREE.Mesh(bushGeo, bushMat);
        bush.position.set(x, 0.8, z); bush.scale.set(1, this._rand(0.5,0.9), 1);
        bush.castShadow = true; this.scene.add(bush);
        if (k % 3 === 0) this._addTreeMesh(x + this._rand(-4,4), z + this._rand(-4,4));
        if (k % 4 === 0) {
          const trail = new THREE.Mesh(trailGeo, trailMat);
          trail.rotation.x = -Math.PI/2; trail.rotation.z = this._rand(0, Math.PI);
          trail.position.set(x, 0.08, z); trail.renderOrder = 2; this.scene.add(trail);
        }
      }
    }
    if (feature === 'park') {
      for (let k=0;k<Math.round(18*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,0.2,z,4,0.4,4,0x2e7d32);
      }
    } else if (feature === 'dense' || feature === 'emas') {
      for (let k=0;k<Math.round(18*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,1.1,z,3,2.2,2.2,0x8d6e63);
        mkBox(x,2.35,z,3.4,0.3,2.6,0xff7043);
      }
    } else if (feature === 'cameras') {
      for (let k=0;k<Math.round(14*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        this._addSpeedCamera(x, z, 0);
        mkBox(x+1.8,1.0,z,1.2,2.0,0.2,0x1565c0);
      }
    } else if (feature === 'lake') {
      const lake = new THREE.Mesh(new THREE.PlaneGeometry(half*1.1, half*0.55), new THREE.MeshLambertMaterial({ color: 0x0288d1, transparent: true, opacity: 0.75 }));
      lake.rotation.x = -Math.PI/2; lake.position.set(-half*0.35, 0.15, -half*0.45); lake.renderOrder = 4; this.scene.add(lake);
      mkBox(-half*0.35, 0.7, -half*0.45, half*1.15, 1.2, 6, 0x8d6e63);
    } else if (feature === 'construction') {
      for (let k=0;k<Math.round(14*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,1.5,z,this._rand(3,6),3,this._rand(3,6),0xb0bec5);
        mkBox(x,4.5,z,0.5,6,0.5,0xff9800);
        mkBox(x,7.2,z,5,0.3,0.3,0xff9800);
      }
    } else if (feature === 'east') {
      // Gama Leste: avenidas largas e praças
      for (let k=0;k<Math.round(12*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,0.25,z,10,0.5,10,0x4caf50);
        this._addRamp(x+7, z, 5, 9, 2.2, 0);
      }
    } else if (feature === 'west') {
      // Gama Oeste: feiras e coberturas
      for (let k=0;k<Math.round(14*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,1.2,z,5,2.4,4,0xa1887f);
        mkBox(x,2.6,z,5.5,0.25,4.5,0xffb300);
      }
    } else if (feature === 'congress') {
      // Cidade do Congresso Nacional: praça, torres, cúpulas, espelho d'água e bandeiras.
      const px = 0, pz = -half * 0.10;
      mkBox(px, 0.12, pz, 90, 0.24, 58, 0xd9d9cf);
      // Torres gêmeas.
      for (const sx of [-13, 13]) {
        mkBox(px + sx, 15, pz - 6, 6, 30, 6, 0xf1f1e6);
        mkBox(px + sx, 30.2, pz - 6, 7, 0.6, 7, 0xe0e0d1);
      }
      // Cúpula principal (esfera achatada) e cúpula invertida.
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: 0xf5f5e8 })
      );
      dome.position.set(px - 30, 13, pz + 8); dome.scale.y = 0.72;
      dome.castShadow = true; this.scene.add(dome);
      mkBox(px - 30, 6.5, pz + 8, 17, 13, 17, 0xe8e8da);
      const bowl = new THREE.Mesh(
        new THREE.SphereGeometry(7, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: 0xf5f5e8, side: THREE.DoubleSide })
      );
      bowl.position.set(px + 30, 13, pz + 8);
      this.scene.add(bowl);
      mkBox(px + 30, 6.5, pz + 8, 16, 13, 16, 0xe8e8da);
      // Espelho d'água e mastro com bandeira.
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(54, 10),
        new THREE.MeshLambertMaterial({ color: 0x1e88e5, transparent: true, opacity: 0.8 })
      );
      pool.rotation.x = -Math.PI / 2; pool.position.set(px, 0.16, pz + 29); pool.renderOrder = 4;
      this.scene.add(pool);
      mkBox(px, 12, pz + 40, 0.35, 24, 0.35, 0xb0bec5);
      mkBox(px + 2.2, 22.5, pz + 40, 4.2, 2.6, 0.12, 0x1b5e20);
      // Jardins e bancos ao redor da praça.
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const gx = px + Math.cos(a) * 44, gz = pz + Math.sin(a) * 34;
        mkBox(gx, 0.35, gz, 4.5, 0.7, 1.6, 0x795548);
      }
    }
    // Recursos extras comuns: bancos, pontos de ônibus e canteiros (aproveita espaço vazio).
    for (let k=0;k<Math.round(10*cScale);k++) {
      const x = this._rand(-half+24, half-24), z = this._rand(-half+24, half-24);
      const rx = this._roadCenter(x), rz = this._roadCenter(z);
      if (Math.abs(x - rx.center) < 10 || Math.abs(z - rz.center) < 10) continue;
      mkBox(x, 0.35, z, 2.2, 0.7, 0.8, 0x8d6e63);
      mkBox(x, 0.75, z - 0.3, 2.2, 0.7, 0.12, 0xa1887f);
    }
  }

  update(dt) {
    // Vento animado, mas atualizado a cada N frames: folhas/bushes não custam FPS.
    const every = Math.max(1, Math.round(this.opts.windEvery || 2));
    this._windFrame = (this._windFrame || 0) + 1;
    if (this._windFrame % every === 0) this.vegetation?.update((dt || 0) * every);
    for (const tl of this.trafficLights) {
      tl.phase = (tl.phase + dt) % 12;
      const g = tl.phase < 5, y = tl.phase >= 5 && tl.phase < 7, r = tl.phase >= 7;
      tl.green.material.color.setHex(g ? 0x00ff55 : 0x113311);
      tl.yellow.material.color.setHex(y ? 0xffdd00 : 0x333311);
      tl.red.material.color.setHex(r ? 0xff3333 : 0x331111);
      tl.state = r ? 'red' : y ? 'yellow' : 'green';
      tl.violationCooldown = Math.max(0, (tl.violationCooldown || 0) - dt);
    }
    for (const cam of this.speedCameras) cam.cooldown = Math.max(0, cam.cooldown - dt);
  }

  // Altura do solo considerando rampas, tetos e a ponte sobre o rio.
  getGroundHeight(x, z, currentY = 0) {
    let y = 0;
    for (const c of this.colliders) {
      if (c.roofY > 0 && c.rideableRoof && Math.abs(x - c.x) <= c.w/2 - 0.6 && Math.abs(z - c.z) <= c.d/2 - 0.6 && currentY >= c.roofY - RAMP_SNAP) {
        y = Math.max(y, c.roofY);
      }
    }
    for (const r of this.ramps) {
      const local = this._toLocal(x, z, r.x, r.z, -r.dir);
      if (Math.abs(local.x) <= r.w/2 && Math.abs(local.z) <= r.d/2) {
        const t = (local.z + r.d/2) / r.d;
        const h = (r.baseY || 0) + (1 - clamp(t,0,1)) * r.h;
        if (h >= currentY - RAMP_SNAP || currentY < (r.baseY || 0) - RAMP_SNAP) y = Math.max(y, h);
      }
    }
    for (const b of this.bridges) {
      if (Math.abs(x - b.x) <= b.w/2 && Math.abs(z - b.z) <= b.d/2 && b.y > y) y = b.y;
    }
    for (const b of this.roofSurfaces) {
      if (currentY >= b.roofY - RAMP_SNAP && Math.abs(x - b.x) <= b.w/2 + 0.2 && Math.abs(z - b.z) <= b.d/2 + 0.2 && b.roofY > y) y = b.roofY;
    }
    return y;
  }

  // Ao sair de uma rampa em velocidade, devolve o impulso vertical do salto.
  getLaunch(y, nextY, speed) {
    if (y > nextY + 0.35 && speed > 9) return clamp((y - nextY) * 0.9 + speed * 0.32, 2, 18);
    return 0;
  }

  // Índice espacial: só colisores da célula atual (e vizinhas) são testados.
  // Sem isso, cada carro/policial testava todos os prédios da cidade a cada frame.
  markCollidersDirty() {
    this._gridDirty = true;
  }

  _ensureColliderGrid() {
    if (this._colliderGrid && !this._gridDirty) return;
    const cell = this._colliderCell;
    const grid = new Map();
    for (const c of this.colliders) {
      const minX = Math.floor((c.x - c.w/2) / cell);
      const maxX = Math.floor((c.x + c.w/2) / cell);
      const minZ = Math.floor((c.z - c.d/2) / cell);
      const maxZ = Math.floor((c.z + c.d/2) / cell);
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gz = minZ; gz <= maxZ; gz++) {
          const key = `${gx},${gz}`;
          let bucket = grid.get(key);
          if (!bucket) { bucket = []; grid.set(key, bucket); }
          bucket.push(c);
        }
      }
    }
    this._colliderGrid = grid;
    this._gridDirty = false;
  }

  collides(x, z, radius, currentY = 0) {
    this._ensureColliderGrid();
    const cell = this._colliderCell;
    const gx = Math.floor(x / cell);
    const gz = Math.floor(z / cell);
    const stamp = ++this._queryStamp;
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const bucket = this._colliderGrid.get(`${ix},${iz}`);
        if (!bucket) continue;
        for (const c of bucket) {
          if (c._gfQueryStamp === stamp) continue;
          c._gfQueryStamp = stamp;
          if (c.rideableRoof && currentY > c.roofY - 1.5) continue;
          const nx = clamp(x, c.x - c.w/2, c.x + c.w/2);
          const nz = clamp(z, c.z - c.d/2, c.z + c.d/2);
          const dx = x - nx, dz = z - nz;
          if (dx*dx + dz*dz < radius*radius) {
            if (currentY > c.h - 0.5 && c.h < 50) continue;
            return { collider: c, nx, nz, dx, dz };
          }
        }
      }
    }
    const lim = this.mapSize/2 - 5;
    if (x < -lim || x > lim || z < -lim || z > lim) return { bounds: true };
    return null;
  }

  resolveCollision(obj, radius) {
    const hit = this.collides(obj.x, obj.z, radius, obj.y || 0);
    if (!hit) return false;
    if (hit.bounds) {
      const lim = this.mapSize/2 - 5;
      obj.x = clamp(obj.x, -lim, lim); obj.z = clamp(obj.z, -lim, lim);
      obj.vx *= -0.3; obj.vz *= -0.3;
      return true;
    }
    const { nx, nz } = hit;
    let dx = obj.x - nx, dz = obj.z - nz;
    let d = Math.hypot(dx, dz);
    if (d < 0.0001) { dx = 1; dz = 0; d = 1; }
    const push = radius - d + 0.01;
    obj.x += (dx / d) * push;
    obj.z += (dz / d) * push;
    const vn = obj.vx * (dx/d) + obj.vz * (dz/d);
    if (vn < 0) { obj.vx -= (dx/d) * vn * 1.2; obj.vz -= (dz/d) * vn * 1.2; }
    obj.vx *= 0.8; obj.vz *= 0.8;
    // Devolve o colisor para o chamador saber se é "soft" (não derruba o piloto).
    return { ...hit, soft: !!hit.collider?.soft };
  }

  _toLocal(x, z, cx, cz, ang) {
    const dx = x - cx, dz = z - cz;
    const c = Math.cos(ang), s = Math.sin(ang);
    return { x: dx*c - dz*s, z: dx*s + dz*c };
  }
}

function p_castShadow(list) { return list.length > 0 && list.length < 900; }
