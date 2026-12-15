import * as THREE from 'three';
import { kmhToUnits, clamp, rand } from './constants.js';
import { sampleKeyframes, FLIP_FRAMES, SPIN_FRAMES, createCrashState } from './police@keyframe.js';

const POLICE_TYPES = [
  { id: 'patrol',     name: 'Viatura',        color: 0x111111, top: 0xf5f5f5, maxKmh: 150, accel: 18, hp: 1,  siren: 0xff0000 },
  { id: 'sedan',      name: 'Sedan Rápido',   color: 0x1a237e, top: 0xe0e0e0, maxKmh: 170, accel: 21, hp: 1,  siren: 0xff1744 },
  { id: 'suv',        name: 'SUV',            color: 0x263238, top: 0xcfd8dc, maxKmh: 165, accel: 20, hp: 2,  siren: 0xff3d00 },
  { id: 'intercept',  name: 'Interceptor',    color: 0x212121, top: 0xffffff, maxKmh: 190, accel: 24, hp: 2,  siren: 0xff0000 },
  { id: 'muscle',     name: 'Muscle',         color: 0x4e342e, top: 0xffccbc, maxKmh: 210, accel: 26, hp: 2,  siren: 0xff5252 },
  { id: 'sport',      name: 'Sport',          color: 0x0d47a1, top: 0xbbdefb, maxKmh: 230, accel: 29, hp: 2,  siren: 0x2979ff },
  { id: 'tactical',   name: 'Tático',         color: 0x1b5e20, top: 0xa5d6a7, maxKmh: 200, accel: 25, hp: 3,  siren: 0x00e676 },
  { id: 'armored',    name: 'Blindado',       color: 0x37474f, top: 0x90a4ae, maxKmh: 185, accel: 23, hp: 4,  siren: 0xff9100 },
  { id: 'super',      name: 'Super',          color: 0x880e4f, top: 0xf8bbd0, maxKmh: 260, accel: 33, hp: 2,  siren: 0xff4081 },
  { id: 'hyper',      name: 'Hyper',          color: 0x311b92, top: 0xd1c4e9, maxKmh: 290, accel: 36, hp: 2,  siren: 0x651fff },
  { id: 'swat',       name: 'SWAT',           color: 0x000000, top: 0x424242, maxKmh: 220, accel: 28, hp: 5,  siren: 0xff0000 },
  { id: 'blackhawk',  name: 'Black Hawk',     color: 0x111111, top: 0xff1744, maxKmh: 320, accel: 42, hp: 3,  siren: 0xff0000 },
];

export class PoliceCar {
  constructor(scene, world, pos, typeIndex = 0) {
    this.scene = scene;
    this.world = world;
    this.typeIndex = clamp(typeIndex, 0, POLICE_TYPES.length - 1);
    this.type = POLICE_TYPES[this.typeIndex];
    this.mesh = this._build();
    this.mesh.position.copy(pos);
    scene.add(this.mesh);
    this.yaw = rand(0, Math.PI * 2);
    this.speed = 0;
    this.vx = 0; this.vz = 0;
    this.y = 0; this.vy = 0;
    const radiusByType = [1.5,1.55,1.7,1.6,1.55,1.8,1.75,1.65,1.85,1.6,1.65,1.95];
    this.radius = radiusByType[this.typeIndex] ?? 1.6;
    this.maxSpeed = kmhToUnits(this.type.maxKmh);
    this.accel = this.type.accel;
    this.active = true;
    this.stuckTimer = 0;
    this.lastPos = pos.clone();
    this.crash = null;
  }

  _build() {
    const t = this.type;
    const g = new THREE.Group();
    const i = this.typeIndex;
    // Variações por tipo: sedan, suv, muscle, armored, hyper etc.
    const dims = [
      { w:2.2,h:0.85,l:4.6, topW:1.7,topH:0.65,topL:1.9, wheel:0.42, ride:0.85 },  // patrulha
      { w:2.3,h:0.85,l:4.8, topW:1.75,topH:0.6,topL:1.8, wheel:0.43, ride:0.86 }, // interceptor
      { w:2.5,h:1.15,l:5.0, topW:1.9,topH:0.8,topL:2.4, wheel:0.5, ride:1.05 },   // SUV
      { w:2.35,h:0.9,l:5.0, topW:1.7,topH:0.55,topL:1.6, wheel:0.45, ride:0.9 },  // tático/muscle
      { w:2.3,h:0.85,l:4.9, topW:1.7,topH:0.6,topL:1.7, wheel:0.44, ride:0.88 },  // federal
      { w:2.7,h:1.35,l:5.4, topW:2.1,topH:0.85,topL:2.6, wheel:0.56, ride:1.2 },  // blindado
      { w:2.6,h:1.25,l:5.2, topW:2.0,topH:0.8,topL:2.5, wheel:0.54, ride:1.12 },  // pesado
      { w:2.45,h:0.8,l:5.2, topW:1.6,topH:0.5,topL:1.4, wheel:0.46, ride:0.82 },  // hyper pursuit
      { w:2.6,h:1.5,l:5.6, topW:2.2,topH:0.9,topL:3.2, wheel:0.52, ride:1.25 },   // SWAT van
      { w:2.35,h:0.85,l:5.0, topW:1.6,topH:0.5,topL:1.5, wheel:0.45, ride:0.86 }, // rodovia
      { w:2.4,h:0.8,l:5.1, topW:1.55,topH:0.48,topL:1.3, wheel:0.45, ride:0.82 }, // ghost
      { w:2.9,h:1.5,l:5.8, topW:2.3,topH:0.95,topL:3.0, wheel:0.6, ride:1.3 },    // apocalipse
    ][i] || { w:2.3,h:0.9,l:4.8, topW:1.7,topH:0.6,topL:1.8, wheel:0.44, ride:0.9 };

    const body = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.l), new THREE.MeshLambertMaterial({ color: t.color }));
    body.position.y = dims.ride; body.castShadow = true; g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(dims.topW, dims.topH, dims.topL), new THREE.MeshLambertMaterial({ color: t.top }));
    top.position.set(0, dims.ride + dims.h/2 + dims.topH/2 - 0.05, -0.2); top.castShadow = true; g.add(top);

    // detalhe frontal para diferenciar
    const grill = new THREE.Mesh(new THREE.BoxGeometry(dims.w*0.7, dims.h*0.35, 0.1), new THREE.MeshLambertMaterial({ color: 0x333333 }));
    grill.position.set(0, dims.ride - 0.05, dims.l/2 + 0.03); g.add(grill);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.2, dims.w*0.6), 0.18, 0.4), new THREE.MeshLambertMaterial({ color: 0x222 }));
    lightBar.position.set(0, dims.ride + dims.h/2 + dims.topH + 0.08, -0.2); g.add(lightBar);
    this.redLight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.38), new THREE.MeshBasicMaterial({ color: t.siren }));
    this.redLight.position.set(-0.28, lightBar.position.y, -0.2); g.add(this.redLight);
    this.blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.38), new THREE.MeshBasicMaterial({ color: 0x0066ff }));
    this.blueLight.position.set(0.28, lightBar.position.y, -0.2); g.add(this.blueLight);

    const wheelGeo = new THREE.CylinderGeometry(dims.wheel, dims.wheel, 0.28, 10);
    const wMat = new THREE.MeshLambertMaterial({ color: 0x222 });
    const wx = dims.w/2 - 0.05, wz = dims.l/2 - 0.7;
    [[-wx,dims.wheel,wz],[wx,dims.wheel,wz],[-wx,dims.wheel,-wz],[wx,dims.wheel,-wz]].forEach(p => {
      const w = new THREE.Mesh(wheelGeo, wMat); w.rotation.z = Math.PI/2; w.position.set(p[0], p[1], p[2]); g.add(w);
    });
    return g;
  }

  update(dt, target, wantedLevel) {
    if (!this.active) return;

    if (this.crash && this.crash.active) {
      this.crash.t += dt;
      const k = Math.min(1, this.crash.t / this.crash.duration);
      if (this.crash.type === 'flip') {
        const pose = sampleKeyframes(FLIP_FRAMES, k);
        this.mesh.rotation.x = pose.rotX;
        this.mesh.rotation.z = pose.rotZ;
        this.mesh.position.y = this.y + pose.y;
      } else {
        const pose = sampleKeyframes(SPIN_FRAMES, k);
        this.mesh.rotation.y = this.yaw + pose.yawOffset;
        this.mesh.position.y = this.y + pose.y;
      }
      this.speed *= Math.pow(0.02, dt);
      if (k >= 1) {
        this.crash.active = false;
        this.mesh.rotation.x = 0;
        this.mesh.rotation.z = 0;
        this.mesh.position.y = this.y;
      }
      return;
    }

    const tPos = target.group.position;
    const p = this.mesh.position;
    const dx = tPos.x - p.x, dz = tPos.z - p.z;
    const dist = Math.hypot(dx, dz) || 1;
    const desiredYaw = Math.atan2(dx, dz);
    let yawDiff = ((desiredYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const aggression = 0.9 + wantedLevel * 0.08 + this.typeIndex * 0.03;
    const steer = clamp(yawDiff, -1.2, 1.2);
    const turnRate = (1.4 + wantedLevel * 0.12 + this.typeIndex * 0.04) * aggression;
    if (this.speed > 0.5) this.yaw += steer * turnRate * dt * clamp(this.speed / kmhToUnits(90), 0.25, 1);

    const targetMax = clamp(this.maxSpeed * (0.55 + wantedLevel * 0.04), kmhToUnits(50), this.maxSpeed);
    const desired = dist > 10 ? targetMax : targetMax * (dist / 10);
    if (this.speed < desired) this.speed += this.accel * aggression * dt;
    else this.speed -= this.accel * 0.9 * dt;
    this.speed = clamp(this.speed, 0, targetMax);

    if (wantedLevel >= 6 && dist < 18) this.speed = Math.min(targetMax, this.speed + this.accel * 0.4 * dt);

    this.vx = Math.sin(this.yaw) * this.speed;
    this.vz = Math.cos(this.yaw) * this.speed;
    p.x += this.vx * dt;
    p.z += this.vz * dt;

    const groundY = this.world.getGroundHeight(p.x, p.z);
    this.vy -= 30 * dt; this.y += this.vy * dt;
    if (this.y <= groundY) { this.y = groundY; this.vy = 0; }
    p.y = this.y;

    const obj = { x: p.x, z: p.z, vx: this.vx, vz: this.vz, y: this.y };
    const hit = this.world.resolveCollision(obj, this.radius);
    p.x = obj.x; p.z = obj.z;
    if (hit) {
      const impact = this.speed;
      this.speed *= 0.45;
      this.yaw += (Math.random() - 0.5) * 1.1;
      if (impact > kmhToUnits(90)) this.crash = createCrashState(Math.random() < 0.35 ? 'flip' : 'spin');
    }

    this.mesh.rotation.y = this.yaw;
    this.mesh.rotation.x = 0;
    this.mesh.rotation.z = 0;

    const flash = Math.floor(Date.now() / (120 - Math.min(60, wantedLevel * 4))) % 2 === 0;
    this.redLight.material.color.setHex(flash ? this.type.siren : 0x220000);
    this.blueLight.material.color.setHex(flash ? 0x001133 : 0x2299ff);

    if (p.distanceToSquared(this.lastPos) < 0.01 * dt) this.stuckTimer += dt;
    else this.stuckTimer = 0;
    if (this.stuckTimer > 2.2) {
      this.stuckTimer = 0;
      this.yaw += Math.PI * 0.6;
      this.speed = kmhToUnits(25);
      p.x += Math.sin(this.yaw) * 2;
      p.z += Math.cos(this.yaw) * 2;
    }
    this.lastPos.copy(p);
  }
}

export class PoliceSystem {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.cars = [];
    this.maxCars = 12;
    this.wantedLevel = 0;
    this.maxWanted = 12;
    this.wantedTimer = 0;
    this.cooldown = 0;
    this.escapeProgress = 0;
    this.proximity = 0;
    this.nearestDist = Infinity;
  }

  setMaxCars(n) { this.maxCars = clamp(n|0, 0, 24); }

  addWanted(amount = 1, reason = '') {
    const prev = this.wantedLevel;
    this.wantedLevel = clamp(this.wantedLevel + amount, 0, this.maxWanted);
    this.wantedTimer = 35;
    this.escapeProgress = 0;
    return { prev, level: this.wantedLevel, reason };
  }

  _typeForSpawn() {
    // Higher wanted unlocks more aggressive types; mix in lower types too
    const maxType = clamp(this.wantedLevel - 1, 0, POLICE_TYPES.length - 1);
    const minType = clamp(maxType - 3, 0, maxType);
    return Math.floor(rand(minType, maxType + 0.999));
  }

  update(dt, player, ui) {
    this.cooldown -= dt;
    this.nearestDist = Infinity;

    const desiredCars = this.wantedLevel === 0 ? 0 : clamp(this.wantedLevel + 1, 0, Math.min(this.maxCars, 18));
    while (this.cars.length < desiredCars) this._spawnNear(player);
    while (this.cars.length > desiredCars) {
      const c = this.cars.pop();
      this.scene.remove(c.mesh);
    }

    for (const car of this.cars) {
      car.update(dt, player, this.wantedLevel);
      const d = car.mesh.position.distanceTo(player.group.position);
      if (d < this.nearestDist) this.nearestDist = d;
      this._resolveCarPlayerCollision(car, player, ui);
    }

    if (this.wantedLevel > 0) {
      const near = this.nearestDist < 40;
      const veryNear = this.nearestDist < 12;
      this.proximity = clamp(1 - this.nearestDist / 70, 0, 1);
      if (near) {
        this.wantedTimer = Math.min(35, this.wantedTimer + dt * 0.4);
        this.escapeProgress = Math.max(0, this.escapeProgress - dt * (veryNear ? 0.18 : 0.06));
      } else {
        this.wantedTimer -= dt;
        this.escapeProgress = Math.min(1, this.escapeProgress + dt * (0.08 + this.wantedLevel * 0.003));
      }
      if (this.wantedTimer <= 0 || this.escapeProgress >= 1) {
        this.wantedLevel = Math.max(0, this.wantedLevel - 1);
        this.wantedTimer = this.wantedLevel > 0 ? 28 : 0;
        this.escapeProgress = 0;
        if (this.wantedLevel === 0) ui.showMessage('Você escapou da polícia!', 1800);
        else ui.showMessage(`Nível caiu para ${this.wantedLevel} ★`, 1200);
      }
    } else {
      this.proximity = 0;
      this.escapeProgress = 0;
    }
  }

  _resolveCarPlayerCollision(car, player, ui) {
    const cp = car.mesh.position;
    const pp = player.group.position;
    const dx = pp.x - cp.x;
    const dz = pp.z - cp.z;
    const dist = Math.hypot(dx, dz) || 0.0001;
    const minDist = car.radius + (player.onFoot ? 0.6 : player.radius);
    if (dist >= minDist) return;

    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = minDist - dist;
    cp.x -= nx * overlap * 0.5;
    cp.z -= nz * overlap * 0.5;
    pp.x += nx * overlap * 0.5;
    pp.z += nz * overlap * 0.5;

    const relSpeed = Math.abs(car.speed - Math.abs(player.speed || 0));
    car.speed *= 0.6;
    car.yaw += (Math.random() - 0.5) * 0.3;
    if (relSpeed > kmhToUnits(110) && Math.random() < 0.25) car.crash = createCrashState('spin');
    if (!player.onFoot) {
      player.speed *= 0.72;
      player.impulseVx = (player.impulseVx || 0) + nx * (4 + this.wantedLevel * 0.2);
      player.impulseVz = (player.impulseVz || 0) + nz * (4 + this.wantedLevel * 0.2);
      const knockThreshold = kmhToUnits(Math.max(18, 35 - this.wantedLevel));
      if (relSpeed > knockThreshold || dist < 1.8) {
        player.knockOff(clamp(relSpeed / kmhToUnits(65), 0.7, 2.0));
        ui.showMessage('A polícia te derrubou! Fuja a pé!', 1800);
      }
    } else {
      player.impulseVx = (player.impulseVx || 0) + nx * 5;
      player.impulseVz = (player.impulseVz || 0) + nz * 5;
    }
  }

  _spawnNear(player) {
    const angle = rand(0, Math.PI * 2);
    const dist = rand(45, 100);
    const x = player.group.position.x + Math.cos(angle) * dist;
    const z = player.group.position.z + Math.sin(angle) * dist;
    const lim = this.world.mapSize/2 - 10;
    const pos = new THREE.Vector3(clamp(x,-lim,lim), 0, clamp(z,-lim,lim));
    const typeIndex = this._typeForSpawn();
    this.cars.push(new PoliceCar(this.scene, this.world, pos, typeIndex));
  }

  reset() {
    for (const c of this.cars) this.scene.remove(c.mesh);
    this.cars = [];
    this.wantedLevel = 0;
    this.wantedTimer = 0;
    this.escapeProgress = 0;
    this.proximity = 0;
    this.nearestDist = Infinity;
  }
}
