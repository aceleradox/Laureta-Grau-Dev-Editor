import * as THREE from 'three';
import { WORLD, rand, choice, clamp } from './constants.js';

function mulberry32(a){return function(){var t=a+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}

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
    this.colliders = []; // {x,z,w,d,h,roofY}
    this.roofSurfaces = []; // same but specifically rideable roofs
    this.ramps = []; // {x,z,w,d,h,dir} dir in radians
    this.roads = [];
    this.buildings = [];
    this.speedCameras = [];
    this.trafficLights = [];
    this.spawnPoints = [];
    this._build();
  }

  _rand(min=0,max=1){ return min + (max-min)*this.rng(); }
  _choice(arr){ return arr[Math.floor(this.rng()*arr.length)]; }

  _build() {
    const { tile, grid, roadEvery } = this;
    const half = (grid * tile) / 2;

    // Ground
    const groundGeo = new THREE.PlaneGeometry(grid * tile + 40, grid * tile + 40);
    const groundMat = new THREE.MeshLambertMaterial({ color: this.opts.groundColor || 0x3f7f3a });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Roads
    const roadMat = new THREE.MeshLambertMaterial({ color: this.opts.roadColor || 0x2e3238 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2d14b });
    for (let i = 0; i < grid; i++) {
      for (let j = 0; j < grid; j++) {
        const x = -half + i * tile + tile / 2;
        const z = -half + j * tile + tile / 2;
        const isRoad = (i % roadEvery === 0) || (j % roadEvery === 0);
        if (isRoad) {
          const r = new THREE.Mesh(new THREE.PlaneGeometry(tile, tile), roadMat);
          r.rotation.x = -Math.PI / 2;
          r.position.set(x, 0.01, z);
          r.receiveShadow = true;
          this.scene.add(r);
          this.roads.push({ x, z, w: tile, d: tile });
          // center line
          if (i % roadEvery === 0 && j % roadEvery !== 0) {
            const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.4, tile * 0.5), lineMat);
            ln.rotation.x = -Math.PI/2; ln.position.set(x, 0.02, z); this.scene.add(ln);
          }
          if (j % roadEvery === 0 && i % roadEvery !== 0) {
            const ln = new THREE.Mesh(new THREE.PlaneGeometry(tile * 0.5, 0.4), lineMat);
            ln.rotation.x = -Math.PI/2; ln.position.set(x, 0.02, z); this.scene.add(ln);
          }
        } else {
          // block ground
          const g = new THREE.Mesh(new THREE.PlaneGeometry(tile - 1, tile - 1), new THREE.MeshLambertMaterial({ color: 0x6b8f5a }));
          g.rotation.x = -Math.PI/2; g.position.set(x, 0.005, z); g.receiveShadow = true; this.scene.add(g);
        }
      }
    }

    // Intersections traffic lights
    for (let i = 0; i < grid; i += roadEvery) {
      for (let j = 0; j < grid; j += roadEvery) {
        const x = -half + i * tile + tile / 2;
        const z = -half + j * tile + tile / 2;
        this._addTrafficLight(x + 6, z + 6);
        const camDensity = this.opts.cameraDensity ?? 0.25;
        if (this._rand() < camDensity) this._addSpeedCamera(x + 9, z - 6, 0);
      }
    }

    // City blocks: buildings, houses, trees, ramps
    const densityScale = 0.55 + 0.45 * this.detail;
    const bDensity = (this.opts.buildingDensity ?? 0.55) * densityScale;
    const tDensity = (this.opts.treeDensity ?? 0.35) * densityScale;
    const maxRoofRamps = Math.round(18 * this.detail);
    let roofRampCount = 0;
    for (let i = 0; i < grid; i++) {
      for (let j = 0; j < grid; j++) {
        const isRoad = (i % roadEvery === 0) || (j % roadEvery === 0);
        if (isRoad) continue;
        const x = -half + i * tile + tile / 2;
        const z = -half + j * tile + tile / 2;
        const seed = this._rand();
        if (seed < bDensity) {
          const tall = this._rand() < 0.35;
          const h = tall ? this._rand(12, 28) : this._rand(4, 9);
          const bw = this._rand(7, 12), bd = this._rand(7, 12);
          const isRoofRideable = tall && roofRampCount < maxRoofRamps;
          this._addBuilding(x, z, bw, bd, h, isRoofRideable);
          if (isRoofRideable) {
            this._addRoofRamp(x - bw/2 - 4, z, 8, 5, h, Math.PI / 2);
            roofRampCount++;
          }
        } else if (seed < bDensity + 0.25) {
          this._addHouse(x + this._rand(-2,2), z + this._rand(-2,2));
        }
        if (this._rand() < tDensity) this._addTree(x + this._rand(-6,6), z + this._rand(-6,6));
      }
    }

    // Rampas ao lado da calçada (não no meio da pista)
    const rampDensity = (this.opts.rampDensity ?? 1) * (0.5 + 0.5 * this.detail);
    for (let i = 0; i < grid; i += roadEvery) {
      for (let j = 0; j < grid; j += roadEvery) {
        const x = -half + i * tile + tile / 2;
        const z = -half + j * tile + tile / 2;
        const base = (i/roadEvery + j/roadEvery);
        if (this._rand() < 0.45 * rampDensity && base % 3 === 0) this._addRamp(x + 8.5, z + 16, 4, 8, 2.2, 0);
        if (this._rand() < 0.35 * rampDensity && base % 4 === 0) this._addRamp(x - 16, z - 8.5, 8, 4, 2.0, Math.PI/2);
      }
    }

    this._addCityFeatures();

    // Spawn points on roads
    for (const r of this.roads) {
      if (this.spawnPoints.length < 120) this.spawnPoints.push({ x: r.x, z: r.z });
    }
  }

  _addBuilding(x, z, w, d, h, rideableRoof=false) {
    const color = this._choice([0x808894, 0x9aa3ad, 0x6f7b86, 0xb0b8bf, 0x7d8691]);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (this.detail > 0.4) {
      const winMat = new THREE.MeshBasicMaterial({ color: 0xcfe8ff });
      const stepY = this.detail < 0.7 ? 4 : 3;
      const stepX = this.detail < 0.7 ? 3.2 : 2.4;
      for (let wy = 2; wy < h - 1; wy += stepY) {
        for (let wx = -w/2 + 1.2; wx < w/2 - 1; wx += stepX) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), winMat);
          win.position.set(x + wx, wy, z + d/2 + 0.01);
          this.scene.add(win);
        }
      }
    }
    const b = { x, z, w, d, h, roofY: h, rideableRoof };
    this.buildings.push(b);
    this.colliders.push(b);
    if (rideableRoof) this.roofSurfaces.push(b);
  }

  _addHouse(x, z) {
    const w = this._rand(5, 7), d = this._rand(5, 7), h = this._rand(3.2, 4.5);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: this._choice([0xd9c7a1, 0xcfae8f, 0xbcd0d9, 0xe0b6b6]) }));
    body.position.set(x, h/2, z); body.castShadow = true; body.receiveShadow = true; this.scene.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*0.72, 2.2, 4), new THREE.MeshLambertMaterial({ color: 0x8b4a3c }));
    roof.position.set(x, h + 1.1, z); roof.rotation.y = Math.PI/4; roof.castShadow = true; this.scene.add(roof);
    const b = { x, z, w, d, h: h + 2.2, roofY: 0, rideableRoof: false };
    this.buildings.push(b);
    this.colliders.push(b);
  }

  _addTree(x, z) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }));
    trunk.position.set(x, 1.1, z); trunk.castShadow = true; this.scene.add(trunk);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4, 7), new THREE.MeshLambertMaterial({ color: this._choice([0x2f7d32,0x3f9142,0x4caf50]) }));
    leaves.position.set(x, 3.6, z); leaves.castShadow = true; this.scene.add(leaves);
    this.colliders.push({ x, z, w: 1.2, d: 1.2, h: 5, roofY: 0, rideableRoof: false });
  }

  _addRamp(x, z, w, d, h, dir) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshLambertMaterial({ color: 0xff9800 });
    const mesh = new THREE.Mesh(geo, mat);
    // slope by rotating on X; we simulate with a tilted plane-like box
    mesh.geometry = new THREE.PlaneGeometry(w, d);
    mesh.material = new THREE.MeshLambertMaterial({ color: 0xff9800, side: THREE.DoubleSide });
    mesh.rotation.x = -Math.PI / 2 + Math.atan2(h, d);
    mesh.rotation.z = 0;
    // easier: use a custom rotated group
    this.scene.remove(mesh);
    const g = new THREE.Group();
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), new THREE.MeshLambertMaterial({ color: 0xffb74d }));
    ramp.position.y = h / 2;
    ramp.rotation.x = -Math.atan2(h, d);
    g.add(ramp);
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x455a64 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h/2, 0.4), sideMat);
    base.position.set(0, h/4, d/2 - 0.2); g.add(base);
    g.position.set(x, 0, z);
    g.rotation.y = dir;
    g.castShadow = true;
    this.scene.add(g);
    this.ramps.push({ x, z, w, d, h, dir, mesh: g });
  }

  _addRoofRamp(x, z, w, d, h, dir) {
    // long ramp to reach roof
    this._addRamp(x, z, w, d * 3.2, h, dir);
  }

  _addTrafficLight(x, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 6), new THREE.MeshLambertMaterial({ color: 0x333 }));
    pole.position.set(x, 2.5, z); this.scene.add(pole);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.5), new THREE.MeshLambertMaterial({ color: 0x111 }));
    box.position.set(x, 4.8, z); this.scene.add(box);
    const mk = (c, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z+0.28); this.scene.add(m); return m; };
    const red = mk(0x331111, 5.3), yellow = mk(0x333311, 4.8), green = mk(0x113311, 4.3);
    this.trafficLights.push({ x, z, red, yellow, green, phase: Math.random()*10, violationCooldown: 0 });
  }

  _addSpeedCamera(x, z, dir) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,4,6), new THREE.MeshLambertMaterial({color:0x555}));
    pole.position.set(x,2,z); this.scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2,0.7,0.7), new THREE.MeshLambertMaterial({color:0x222}));
    head.position.set(x,4.2,z); this.scene.add(head);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8,1.2), new THREE.MeshBasicMaterial({color:0xffffff, side:THREE.DoubleSide}));
    sign.position.set(x,2.5,z+0.4); this.scene.add(sign);
    this.speedCameras.push({ x, z, dir, radius: 7, cooldown: 0 });
  }

  _addCityFeatures() {
    const feature = this.opts.feature;
    const half = (this.grid * this.tile) / 2;
    const cScale = 0.4 + 0.6 * this.detail;
    const mkBox = (x,y,z,w,h,d,color) => { const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({color})); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; this.scene.add(m); };
    if (feature === 'park') {
      // Samambaia: parques, bancos, mais verde
      for (let k=0;k<Math.round(18*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,0.2,z,4,0.4,4,0x2e7d32);
        this._addTree(x+1.2, z+1.2);
      }
    } else if (feature === 'dense') {
      // Sol Nascente: feiras/barracas, mais casas
      for (let k=0;k<Math.round(20*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,1.1,z,3,2.2,2.2,0x8d6e63);
        mkBox(x,2.35,z,3.4,0.3,2.6,0xff7043);
      }
    } else if (feature === 'cameras') {
      // Ceilândia: mais pardais e placas
      for (let k=0;k<Math.round(14*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        this._addSpeedCamera(x, z, 0);
        mkBox(x+1.8,1.0,z,1.2,2.0,0.2,0x1565c0);
      }
    } else if (feature === 'lake') {
      // Paranoá: lago, ponte, docas
      const lake = new THREE.Mesh(new THREE.PlaneGeometry(half*1.25, half*0.8), new THREE.MeshLambertMaterial({ color: 0x1976d2, transparent: true, opacity: 0.82 }));
      lake.rotation.x = -Math.PI/2; lake.position.set(half*0.28, 0.03, -half*0.2); lake.receiveShadow = true; this.scene.add(lake);
      mkBox(half*0.28, 0.6, -half*0.2, half*1.3, 1.2, 7, 0x8d6e63); // ponte
      for (let k=0;k<Math.round(10*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,0.6,z,2,1.2,2,0xa1887f);
      }
    } else if (feature === 'construction') {
      // Expansão: obras, gruas, tapumes
      for (let k=0;k<Math.round(16*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,1.5,z,this._rand(3,6),3,this._rand(3,6),0xb0bec5);
        mkBox(x,4.5,z,0.5,6,0.5,0xff9800); // grua
        mkBox(x,7.2,z,5,0.3,0.3,0xff9800);
      }
      for (let k=0;k<Math.round(12*cScale);k++) {
        const x = this._rand(-half+20, half-20), z = this._rand(-half+20, half-20);
        mkBox(x,1,z,5,2,0.3,0x455a64); // tapume
      }
    }
  }

  update(dt) {
    for (const tl of this.trafficLights) {
      tl.phase = (tl.phase + dt) % 12; // 5 green, 2 yellow, 5 red
      const g = tl.phase < 5, y = tl.phase >= 5 && tl.phase < 7, r = tl.phase >= 7;
      tl.green.material.color.setHex(g ? 0x00ff55 : 0x113311);
      tl.yellow.material.color.setHex(y ? 0xffdd00 : 0x333311);
      tl.red.material.color.setHex(r ? 0xff3333 : 0x331111);
      tl.state = r ? 'red' : y ? 'yellow' : 'green';
    }
    for (const cam of this.speedCameras) cam.cooldown = Math.max(0, cam.cooldown - dt);
    for (const tl of this.trafficLights) tl.violationCooldown = Math.max(0, (tl.violationCooldown || 0) - dt);
  }

  getGroundHeight(x, z) {
    let y = 0;
    // ramps
    for (const r of this.ramps) {
      const local = this._toLocal(x, z, r.x, r.z, -r.dir);
      if (Math.abs(local.x) <= r.w/2 && Math.abs(local.z) <= r.d/2) {
        // ramp rises along -local.z? based on rotation; approximate: along local d
        const t = (local.z + r.d/2) / r.d; // 0..1
        const h = (1 - clamp(t,0,1)) * r.h;
        if (h > y) y = h;
      }
    }
    // rideable roofs
    for (const b of this.roofSurfaces) {
      if (Math.abs(x - b.x) <= b.w/2 + 0.2 && Math.abs(z - b.z) <= b.d/2 + 0.2) {
        if (b.roofY > y) y = b.roofY;
      }
    }
    return y;
  }

  collides(x, z, radius, currentY = 0) {
    for (const c of this.colliders) {
      if (c.rideableRoof && currentY > c.roofY - 1.5) continue; // on roof, don't collide with body
      const nx = clamp(x, c.x - c.w/2, c.x + c.w/2);
      const nz = clamp(z, c.z - c.d/2, c.z + c.d/2);
      const dx = x - nx, dz = z - nz;
      if (dx*dx + dz*dz < radius*radius) {
        // allow if above collider
        if (currentY > c.h - 0.5) continue;
        return { collider: c, nx, nz, dx, dz };
      }
    }
    // map bounds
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
    // damp velocity into wall
    const vn = obj.vx * (dx/d) + obj.vz * (dz/d);
    if (vn < 0) { obj.vx -= (dx/d) * vn * 1.2; obj.vz -= (dz/d) * vn * 1.2; }
    obj.vx *= 0.8; obj.vz *= 0.8;
    return true;
  }

  _toLocal(x, z, cx, cz, ang) {
    const dx = x - cx, dz = z - cz;
    const c = Math.cos(ang), s = Math.sin(ang);
    return { x: dx*c - dz*s, z: dx*s + dz*c };
  }
}
