import * as THREE from 'three';
import { kmhToUnits, clamp, lerp, rand } from './constants.js';
import {
  sampleKeyframes, FLIP_FRAMES, SPIN_FRAMES, createCrashState, createOfficerAnimation,
  EXIT_CAR_FRAMES, REENTER_CAR_FRAMES, TASER_FRAMES, FOOT_RUN_FRAMES
} from './police@keyframe.js';

export const POLICE_TYPES = [
  { id: 'patrol',     name: 'Viatura',        color: 0x111111, top: 0xf5f5f5, maxKmh: 150, accel: 18, brake: 24, hp: 1,  siren: 0xff0000 },
  { id: 'sedan',      name: 'Sedan Rápido',   color: 0x1a237e, top: 0xe0e0e0, maxKmh: 170, accel: 21, brake: 25, hp: 1,  siren: 0xff1744 },
  { id: 'suv',        name: 'SUV',            color: 0x263238, top: 0xcfd8dc, maxKmh: 165, accel: 20, brake: 23, hp: 2,  siren: 0xff3d00 },
  { id: 'intercept',  name: 'Interceptor',    color: 0x212121, top: 0xffffff, maxKmh: 190, accel: 24, brake: 26, hp: 2,  siren: 0xff0000 },
  { id: 'muscle',     name: 'Muscle',         color: 0x4e342e, top: 0xffccbc, maxKmh: 210, accel: 26, brake: 27, hp: 2,  siren: 0xff5252 },
  { id: 'sport',      name: 'Sport',          color: 0x0d47a1, top: 0xbbdefb, maxKmh: 230, accel: 29, brake: 28, hp: 2,  siren: 0x2979ff },
  { id: 'tactical',   name: 'Tático',         color: 0x1b5e20, top: 0xa5d6a7, maxKmh: 200, accel: 25, brake: 27, hp: 3,  siren: 0x00e676 },
  { id: 'armored',    name: 'Blindado',       color: 0x37474f, top: 0x90a4ae, maxKmh: 185, accel: 23, brake: 29, hp: 4,  siren: 0xff9100 },
  { id: 'super',      name: 'Super',          color: 0x880e4f, top: 0xf8bbd0, maxKmh: 260, accel: 33, brake: 30, hp: 2,  siren: 0xff4081 },
  { id: 'hyper',      name: 'Hyper',          color: 0x311b92, top: 0xd1c4e9, maxKmh: 290, accel: 36, brake: 32, hp: 2,  siren: 0x651fff },
  { id: 'swat',       name: 'SWAT',           color: 0x000000, top: 0x424242, maxKmh: 220, accel: 28, brake: 31, hp: 5,  siren: 0xff0000 },
  { id: 'blackhawk',  name: 'Black Hawk',     color: 0x111111, top: 0xff1744, maxKmh: 320, accel: 42, brake: 34, hp: 3,  siren: 0xff0000 },
  // Polícia de moto (3 tipos). "Rocan" é a patrulha leve estilo ROCAM.
  { id: 'rocan',          name: 'Rocan / ROCAM',     kind: 'bike', minWanted: 2, color: 0x0d47a1, top: 0xffffff, maxKmh: 205, accel: 28, brake: 26, hp: 1, siren: 0x2979ff },
  { id: 'moto-intercept', name: 'Moto Interceptador', kind: 'bike', minWanted: 3, color: 0x212121, top: 0xff1744, maxKmh: 250, accel: 33, brake: 29, hp: 2, siren: 0xff0000 },
  { id: 'moto-tatica',    name: 'Moto Tática',        kind: 'bike', minWanted: 5, color: 0x1b5e20, top: 0xa5d6a7, maxKmh: 225, accel: 30, brake: 30, hp: 3, siren: 0x00e676 },
];

const CAR_TYPE_COUNT = 12; // primeiros 12 são viaturas; os 3 últimos são motos
const TASER_RANGE = 12;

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
    this.y = pos.y || 0; this.vy = 0;
    const radiusByType = [1.5,1.55,1.7,1.6,1.55,1.8,1.75,1.65,1.85,1.6,1.65,1.95, 0.9, 0.95, 1.05];
    this.radius = radiusByType[this.typeIndex] ?? (this.type.kind === 'bike' ? 0.95 : 1.6);
    this.maxSpeed = kmhToUnits(this.type.maxKmh);
    this.accel = this.type.accel;
    this.brake = this.type.brake;
    this.active = true;
    this.stuckTimer = 0;
    this.lastPos = pos.clone();
    this.crash = null;

    // IA de perseguição com inércia: a viatura não "cola" no alvo.
    this.chaseMode = 'direct';
    this.aggression = 1;
    this.weavePhase = rand(0, Math.PI * 2);
    this.state = 'chase';           // chase | braking | parked | reboarding
    this.intercept = null;          // ponto para onde a viatura segue em frente
    this.commitTimer = 0;           // tempo em que ignora o desvio do jogador
    this.dodgeCooldown = 0;
    this.lastSeen = null;           // última posição conhecida do jogador
    this.lastSeenAge = 0;
    this.steer = 0;
    this.officers = [];
  }

  _build() {
    const g = new THREE.Group();
    if (this.type.kind === 'bike') this._buildBike(g, this.type);
    else this._buildCar(g, this.type, this.typeIndex);
    return g;
  }

  _buildCar(g, t, i) {
    const dims = [
      { w:2.2,h:0.85,l:4.6, topW:1.7,topH:0.65,topL:1.9, wheel:0.42, ride:0.85 },
      { w:2.3,h:0.85,l:4.8, topW:1.75,topH:0.6,topL:1.8, wheel:0.43, ride:0.86 },
      { w:2.5,h:1.15,l:5.0, topW:1.9,topH:0.8,topL:2.4, wheel:0.5, ride:1.05 },
      { w:2.35,h:0.9,l:5.0, topW:1.7,topH:0.55,topL:1.6, wheel:0.45, ride:0.9 },
      { w:2.3,h:0.85,l:4.9, topW:1.7,topH:0.6,topL:1.7, wheel:0.44, ride:0.88 },
      { w:2.7,h:1.35,l:5.4, topW:2.1,topH:0.85,topL:2.6, wheel:0.56, ride:1.2 },
      { w:2.6,h:1.25,l:5.2, topW:2.0,topH:0.8,topL:2.5, wheel:0.54, ride:1.12 },
      { w:2.45,h:0.8,l:5.2, topW:1.6,topH:0.5,topL:1.4, wheel:0.46, ride:0.82 },
      { w:2.6,h:1.5,l:5.6, topW:2.2,topH:0.9,topL:3.2, wheel:0.52, ride:1.25 },
      { w:2.35,h:0.85,l:5.0, topW:1.6,topH:0.5,topL:1.5, wheel:0.45, ride:0.86 },
      { w:2.4,h:0.8,l:5.1, topW:1.55,topH:0.48,topL:1.3, wheel:0.45, ride:0.82 },
      { w:2.9,h:1.5,l:5.8, topW:2.3,topH:0.95,topL:3.0, wheel:0.6, ride:1.3 },
    ][i] || { w:2.3,h:0.9,l:4.8, topW:1.7,topH:0.6,topL:1.8, wheel:0.44, ride:0.9 };

    const body = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.l), new THREE.MeshLambertMaterial({ color: t.color }));
    body.position.y = dims.ride; body.castShadow = true; g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(dims.topW, dims.topH, dims.topL), new THREE.MeshLambertMaterial({ color: t.top }));
    top.position.set(0, dims.ride + dims.h/2 + dims.topH/2 - 0.05, -0.2); top.castShadow = true; g.add(top);

    const grill = new THREE.Mesh(new THREE.BoxGeometry(dims.w*0.7, dims.h*0.35, 0.1), new THREE.MeshLambertMaterial({ color: 0x333333 }));
    grill.position.set(0, dims.ride - 0.05, dims.l/2 + 0.03); g.add(grill);

    // Porta com dobradiça: animada quando os policiais saem/voltam.
    this.doorHinge = new THREE.Group();
    this.doorHinge.position.set(-dims.w/2 - 0.02, dims.ride, -0.95);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.09, dims.h*0.78, 1.5), new THREE.MeshLambertMaterial({ color: t.top }));
    door.position.set(0, 0, 0.75); door.castShadow = true;
    this.doorHinge.add(door); g.add(this.doorHinge);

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
  }

  _buildBike(g, t) {
    const dark = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    const paint = new THREE.MeshLambertMaterial({ color: t.color });
    const trim = new THREE.MeshLambertMaterial({ color: t.top });

    // Duas rodas alinhadas no eixo de direção (Z).
    const wheelGeo = new THREE.TorusGeometry(0.42, 0.12, 8, 14);
    const front = new THREE.Mesh(wheelGeo, dark);
    front.position.set(0, 0.42, 0.95); front.rotation.y = Math.PI / 2; front.castShadow = true;
    const rear = new THREE.Mesh(wheelGeo, dark);
    rear.position.set(0, 0.42, -0.95); rear.rotation.y = Math.PI / 2; rear.castShadow = true;
    g.add(front, rear);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1.5), paint);
    frame.position.y = 0.72; frame.castShadow = true; g.add(frame);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.7), paint);
    tank.position.set(0, 0.92, 0.15); tank.castShadow = true; g.add(tank);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.6), dark);
    seat.position.set(0, 0.92, -0.45); g.add(seat);
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 0.5), trim);
    fairing.position.set(0, 0.95, 0.85); fairing.castShadow = true; g.add(fairing);

    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark);
    handlebar.position.set(0, 1.12, 0.78); g.add(handlebar);
    const rider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.3), paint);
    rider.position.set(0, 1.3, -0.25); rider.castShadow = true; g.add(rider);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), trim);
    helmet.position.set(0, 1.72, -0.25); helmet.castShadow = true; g.add(helmet);

    // Sirenes: mantém redLight/blueLight para o _flash() existente.
    const sirenBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.2), dark);
    sirenBar.position.set(0, 1.18, 0.98); g.add(sirenBar);
    this.redLight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.22), new THREE.MeshBasicMaterial({ color: t.siren }));
    this.redLight.position.set(-0.14, 1.18, 0.98); g.add(this.redLight);
    this.blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.22), new THREE.MeshBasicMaterial({ color: 0x0066ff }));
    this.blueLight.position.set(0.14, 1.18, 0.98); g.add(this.blueLight);

    this.isBike = true;
  }

  beginBraking(reason = 'suspeito') {
    if (this.state !== 'chase' && this.state !== 'reboarding') return;
    this.state = 'braking';
    this.brakeReason = reason;
    this.intercept = null;
    this.commitTimer = 0;
  }

  _deployOfficers() {
    // Motocicletas não desembarcam: o piloto permanece na moto.
    if (this.isBike || this.officers.length) return;
    for (let i = 0; i < 2; i++) {
      const officer = new FootOfficer(this.scene, this.world, this, i === 0 ? -1 : 1);
      officer.anim = createOfficerAnimation('exit');
      officer.state = 'exiting';
      this.officers.push(officer);
    }
  }

  returnOfficers() {
    if (!this.officers.length) return;
    for (const o of this.officers) {
      if (o.state === 'returning') continue;
      o.state = 'returning';
      o.anim = createOfficerAnimation('reenter');
      o.taserAnim = null;
    }
  }

  clearOfficers() {
    for (const o of this.officers) o.dispose();
    this.officers.length = 0;
    if (this.doorHinge) this.doorHinge.rotation.y = 0;
  }

  update(dt, target, wantedLevel, playerOnFoot = false) {
    if (!this.active) return;
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);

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
      this.vx *= Math.pow(0.02, dt); this.vz *= Math.pow(0.02, dt);
      if (k >= 1) {
        this.crash.active = false;
        this.mesh.rotation.x = 0; this.mesh.rotation.z = 0;
        this.mesh.position.y = this.y;
      }
      this._flash(wantedLevel);
      return;
    }

    const p = this.mesh.position;
    const tPos = target.group.position;
    const rawDx = tPos.x - p.x, rawDz = tPos.z - p.z;
    const rawDist = Math.hypot(rawDx, rawDz) || 1;

    for (const o of this.officers) o.update(dt, target, wantedLevel, this);
    this.officers = this.officers.filter(o => !o.remove);

    if (this.state === 'parked') {
      this.speed *= Math.pow(0.02, dt);
      this.vx *= Math.pow(0.02, dt); this.vz *= Math.pow(0.02, dt);
      this.y = this.world.getGroundHeight(p.x, p.z, this.y);
      p.y = this.y;
      this.mesh.rotation.y = this.yaw;
      this._flash(wantedLevel);
      return;
    }

    if (this.state === 'braking' || this.state === 'reboarding') {
      const decel = this.brake * (this.state === 'reboarding' ? 0.8 : 1);
      this.speed = Math.max(0, this.speed - decel * dt);
      const targetVx = Math.sin(this.yaw) * this.speed;
      const targetVz = Math.cos(this.yaw) * this.speed;
      this.vx = lerp(this.vx, targetVx, clamp(dt * 6, 0, 1));
      this.vz = lerp(this.vz, targetVz, clamp(dt * 6, 0, 1));
      this._integrate(dt);
      if (this.speed < 0.45 && Math.hypot(this.vx, this.vz) < 0.8) {
        this.speed = 0; this.vx = 0; this.vz = 0;
        if (this.state === 'braking') { this.state = 'parked'; this._deployOfficers(); }
      }
      this._flash(wantedLevel);
      return;
    }

    // --- Perseguição com inércia e "perdi o alvo, sigo em frente" ---
    const tvx = target.vx || 0, tvz = target.vz || 0;
    const rightVel = tvx * Math.cos(this.yaw) - tvz * Math.sin(this.yaw);
    if (rawDist < 48 && this.speed > kmhToUnits(28) && this.dodgeCooldown <= 0 && Math.abs(rightVel) > kmhToUnits(45)) {
      // O jogador desviou lateralmente: a viatura segue em frente por um instante.
      this.commitTimer = 1.25;
      this.intercept = { x: tPos.x + tvx * 0.85, z: tPos.z + tvz * 0.85 };
      this.dodgeCooldown = 2.6;
    }

    const visible = rawDist < 85 || (wantedLevel >= 4 && rawDist < 130);
    if (visible) {
      this.lastSeen = { x: tPos.x, z: tPos.z };
      this.lastSeenAge = 0;
    } else {
      this.lastSeenAge += dt;
    }

    let aim;
    if (this.commitTimer > 0) {
      this.commitTimer -= dt;
      aim = this.intercept || this.lastSeen || { x: tPos.x, z: tPos.z };
      if (this.commitTimer <= 0) this.intercept = null;
    } else if (this.lastSeen && this.lastSeenAge < 6) {
      // Volta para a última posição vista depois de ter seguido em frente.
      aim = this.lastSeen;
    } else {
      aim = { x: tPos.x, z: tPos.z };
    }

    const direct = this.chaseMode === 'direct';
    const lead = direct && this.commitTimer <= 0 ? clamp(rawDist / Math.max(this.speed, kmhToUnits(45)), 0, 0.85) : 0;
    let aimX = aim.x + (direct ? tvx * lead * 0.55 : 0);
    let aimZ = aim.z + (direct ? tvz * lead * 0.55 : 0);
    this.weavePhase += dt * (1.5 + wantedLevel * 0.08);
    if (direct && this.commitTimer <= 0) {
      const weave = Math.sin(this.weavePhase + this.typeIndex) * Math.min(3.5, rawDist * 0.05);
      aimX += (-rawDz / rawDist) * weave;
      aimZ += (rawDx / rawDist) * weave;
    }

    const dx = aimX - p.x, dz = aimZ - p.z;
    const dist = Math.hypot(dx, dz) || 1;
    const desiredYaw = Math.atan2(dx, dz);
    const yawDiff = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
    const aggression = (0.95 + wantedLevel * 0.09 + this.typeIndex * 0.035) * (this.aggression || 1);
    const steerTarget = clamp(yawDiff, -1.4, 1.4);
    this.steer = lerp(this.steer, steerTarget, clamp(dt * 7, 0, 1));
    const turnRate = (2.0 + wantedLevel * 0.16 + this.typeIndex * 0.05) * aggression;
    this.yaw += this.steer * turnRate * dt * (0.65 + clamp(this.speed / kmhToUnits(90), 0, 0.5));

    const targetMax = clamp(this.maxSpeed * (0.68 + wantedLevel * 0.045), kmhToUnits(65), this.maxSpeed);
    const desired = this.commitTimer > 0
      ? targetMax
      : targetMax * clamp(0.5 + dist / 34, 0.5, 1);
    if (this.speed < desired) this.speed += this.accel * aggression * dt;
    else this.speed -= this.brake * 0.55 * dt;
    if (playerOnFoot && rawDist < 34) this.beginBraking('policial a pé');
    this.speed = clamp(this.speed, 0, targetMax);
    if (wantedLevel >= 6 && rawDist < 20) this.speed = Math.min(targetMax, this.speed + this.accel * 0.4 * dt);

    // Inércia: a velocidade atual persegue a velocidade desejada, não teleporta.
    const grip = clamp(dt * (3.2 + wantedLevel * 0.05), 0, 1);
    this.vx = lerp(this.vx, Math.sin(this.yaw) * this.speed, grip);
    this.vz = lerp(this.vz, Math.cos(this.yaw) * this.speed, grip);
    this.speed = Math.hypot(this.vx, this.vz);
    this._integrate(dt);

    this.mesh.rotation.y = this.yaw;
    this.mesh.rotation.x = 0;
    this.mesh.rotation.z = 0;
    this._flash(wantedLevel);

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

  _integrate(dt) {
    const p = this.mesh.position;
    p.x += this.vx * dt;
    p.z += this.vz * dt;
    const groundY = this.world.getGroundHeight(p.x, p.z, this.y);
    this.vy -= 30 * dt; this.y += this.vy * dt;
    if (this.y <= groundY) { this.y = groundY; this.vy = 0; }
    p.y = this.y;
    const obj = { x: p.x, z: p.z, vx: this.vx, vz: this.vz, y: this.y };
    const hit = this.world.resolveCollision(obj, this.radius);
    p.x = obj.x; p.z = obj.z;
    this.vx = obj.vx; this.vz = obj.vz;
    if (hit && !hit.collider?.soft && this.speed > kmhToUnits(90) && !this.crash) {
      this.crash = createCrashState(Math.random() < 0.35 ? 'flip' : 'spin');
    }
  }

  _flash(wantedLevel) {
    const flash = Math.floor(Date.now() / (120 - Math.min(60, wantedLevel * 4))) % 2 === 0;
    this.redLight.material.color.setHex(flash ? this.type.siren : 0x220000);
    this.blueLight.material.color.setHex(flash ? 0x001133 : 0x2299ff);
  }
}

// Policial a pé: sai do carro, corre atrás, mira o taser e volta ao carro.
export class FootOfficer {
  constructor(scene, world, car, side = 1) {
    this.scene = scene;
    this.world = world;
    this.car = car;
    this.side = side;
    this.mesh = this._build();
    this.y = 0;
    this.vy = 0;
    this.yaw = car.yaw;
    this.speed = 0;
    this.state = 'exiting';
    this.anim = createOfficerAnimation('exit');
    this.taserAnim = null;
    this.wantsFire = false;
    this.cooldown = rand(1.1, 2.8);
    this.phase = rand(0, 10);
    this.remove = false;
    this.range = TASER_RANGE;
    this._placeAtDoor(1.6);
    scene.add(this.mesh);
  }

  _build() {
    const g = new THREE.Group();
    const uniform = new THREE.MeshLambertMaterial({ color: 0x17233c });
    const shirt = new THREE.MeshLambertMaterial({ color: 0x1e4b8f });
    const skin = new THREE.MeshLambertMaterial({ color: 0xd8a47f });
    const dark = new THREE.MeshLambertMaterial({ color: 0x111111 });

    this.body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), shirt);
    this.body.position.y = 1.08; this.body.castShadow = true; g.add(this.body);
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), skin);
    this.head.position.y = 1.7; this.head.castShadow = true; g.add(this.head);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.5), uniform);
    cap.position.y = 1.9; g.add(cap);
    this.legL = new THREE.Group(); this.legL.position.set(-0.13, 0.7, 0);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.7, 0.18), uniform); l1.position.y = -0.35; this.legL.add(l1);
    this.legR = new THREE.Group(); this.legR.position.set(0.13, 0.7, 0);
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.7, 0.18), uniform); l2.position.y = -0.35; this.legR.add(l2);
    this.armL = new THREE.Group(); this.armL.position.set(-0.34, 1.42, 0);
    const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), shirt); a1.position.y = -0.27; this.armL.add(a1);
    this.armR = new THREE.Group(); this.armR.position.set(0.34, 1.42, 0);
    const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), shirt); a2.position.y = -0.27; this.armR.add(a2);
    this.taser = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.4), dark);
    this.taser.position.set(0, -0.55, 0.2); this.armR.add(this.taser);
    g.add(this.legL, this.legR, this.armL, this.armR);
    return g;
  }

  _placeAtDoor(step) {
    const cp = this.car.mesh.position;
    const rightX = Math.cos(this.car.yaw), rightZ = -Math.sin(this.car.yaw);
    const fwdX = Math.sin(this.car.yaw), fwdZ = Math.cos(this.car.yaw);
    this.mesh.position.set(
      cp.x + rightX * this.side * step + fwdX * 0.1,
      cp.y,
      cp.z + rightZ * this.side * step + fwdZ * 0.1
    );
  }

  _poseFromAnim(frames) {
    const k = clamp(this.anim.t / this.anim.duration, 0, 1);
    const pose = sampleKeyframes(frames, k) || {};
    if (this.car.doorHinge) this.car.doorHinge.rotation.y = (pose.door || 0);
    const step = pose.step ?? 1.6;
    this._placeAtDoor(step);
    this.body.rotation.z = pose.lean || 0;
    this.body.position.y = 1.08 - (pose.crouch || 0) * 0.5;
    this.head.position.y = 1.7 - (pose.crouch || 0) * 0.5;
    this.armR.rotation.x = -(pose.arm || 0);
    return k >= 1;
  }

  _runPose(dt) {
    const pose = sampleKeyframes(FOOT_RUN_FRAMES, (this.phase % 1));
    this.legL.rotation.x = pose.legL;
    this.legR.rotation.x = pose.legR;
    this.armL.rotation.x = pose.armL;
    this.armR.rotation.x = pose.armR - (this.taserAnim ? 1.2 : 0);
    this.body.position.y = 1.08 + pose.bob * (this.speed > 0.5 ? 1 : 0);
    this.head.position.y = 1.7 + pose.bob * (this.speed > 0.5 ? 1 : 0);
    this.phase += dt * (this.speed > 0.5 ? 6.5 : 1.5);
  }

  update(dt, target, wantedLevel, car) {
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.anim && this.anim.active) {
      const frames = this.state === 'exiting' ? EXIT_CAR_FRAMES : REENTER_CAR_FRAMES;
      this.anim.t += dt;
      const done = this._poseFromAnim(frames);
      if (done) {
        this.anim.active = false;
        if (this.state === 'exiting') {
          this.state = 'chase';
          if (car.doorHinge) car.doorHinge.rotation.y = 0;
        } else {
          this.remove = true;
          this.dispose();
        }
      }
      return;
    }

    if (this.state === 'returning') {
      const cp = car.mesh.position;
      const dx = cp.x - this.mesh.position.x, dz = cp.z - this.mesh.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 3) {
        this.anim = createOfficerAnimation('reenter');
        this.anim.t = 0;
        this.anim.active = true;
        return;
      }
      this._move(dt, dx / d, dz / d, 6.5 + wantedLevel * 0.2, car);
      this._runPose(dt);
      return;
    }

    const tp = target.group.position;
    const dx = tp.x - this.mesh.position.x, dz = tp.z - this.mesh.position.z;
    const dist = Math.hypot(dx, dz) || 1;

    if (this.taserAnim && this.taserAnim.active) {
      this.taserAnim.t += dt;
      const k = clamp(this.taserAnim.t / this.taserAnim.duration, 0, 1);
      const pose = sampleKeyframes(TASER_FRAMES, k) || {};
      this.armR.rotation.x = -1.2 * (pose.aim || 0) - 0.4 * (pose.zap || 0);
      this.body.rotation.z = 0;
      if (!this.wantsFire && pose.zap > 0.5) this.wantsFire = true;
      if (k >= 1) { this.taserAnim.active = false; this.taserAnim = null; this.cooldown = 3.2; this.wantsFire = false; }
      return;
    }

    if (target.onFoot && wantedLevel > 0 && dist < this.range && this.cooldown <= 0 && !target.hidden) {
      this.state = 'aiming';
      this.taserAnim = createOfficerAnimation('taser');
      this.taserAnim.t = 0;
      this.speed = 0;
      return;
    }

    this.state = 'chase';
    const nx = dx / dist, nz = dz / dist;
    const runSpeed = clamp(5.4 + wantedLevel * 0.25 + dist * 0.02, 5, 9);
    this._move(dt, nx, nz, runSpeed, car);
    this._runPose(dt);
  }

  _move(dt, nx, nz, speed, car) {
    this.speed = lerp(this.speed, speed, clamp(dt * 5, 0, 1));
    this.yaw = Math.atan2(nx, nz);
    this.mesh.rotation.y = this.yaw;
    const p = this.mesh.position;
    p.x += nx * this.speed * dt;
    p.z += nz * this.speed * dt;
    const groundY = this.world.getGroundHeight(p.x, p.z, this.y);
    this.vy -= 30 * dt; this.y += this.vy * dt;
    if (this.y <= groundY) { this.y = groundY; this.vy = 0; }
    p.y = this.y;
    if (car && car.doorHinge) car.doorHinge.rotation.y = lerp(car.doorHinge.rotation.y, 0, clamp(dt * 6, 0, 1));
  }

  dispose() {
    if (this.mesh && this.mesh.parent) this.mesh.parent.remove(this.mesh);
    this.remove = true;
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
    this.chaseMode = 'direct';
    this.chaseAggression = 1;
    this.enabled = true; // desligado durante turnos de emprego
  }

  get footOfficers() {
    const list = [];
    for (const car of this.cars) for (const o of car.officers) if (!o.remove) list.push(o);
    return list;
  }

  setMaxCars(n) { this.maxCars = clamp(n|0, 0, 24); }

  setChaseMode(mode = 'direct', aggression = 1) {
    this.chaseMode = mode === 'normal' ? 'normal' : 'direct';
    this.chaseAggression = clamp(Number(aggression) || 1, 0.5, 2);
    for (const car of this.cars) {
      car.chaseMode = this.chaseMode;
      car.aggression = this.chaseAggression;
    }
  }

  addWanted(amount = 1, reason = '') {
    const prev = this.wantedLevel;
    if (!this.enabled) return { prev, level: 0, reason, disabled: true };
    this.wantedLevel = clamp(this.wantedLevel + amount, 0, this.maxWanted);
    this.wantedTimer = 35;
    this.escapeProgress = 0;
    return { prev, level: this.wantedLevel, reason };
  }

  reportSuspicious(reason = '', player = null) {
    const res = this.addWanted(1, reason || 'denúncia');
    if (player) {
      for (const car of this.cars) {
        car.lastSeen = { x: player.group.position.x, z: player.group.position.z };
        car.lastSeenAge = 0;
        car.state = 'chase';
      }
    }
    return res;
  }

  // Chamado quando o jogador volta para a moto: policiais voltam e perseguem de novo.
  onPlayerMounted() {
    for (const car of this.cars) {
      if (car.officers.length) car.returnOfficers();
      else if (car.state === 'parked') car.state = 'chase';
    }
  }

  onPlayerDismounted(player) {
    if (this.wantedLevel <= 0 || !player) return;
    for (const car of this.cars) {
      const d = car.mesh.position.distanceTo(player.group.position);
      if (d < 40) car.beginBraking('suspeito a pé');
    }
  }

  _typeForSpawn() {
    const wanted = clamp(this.wantedLevel, 0, this.maxWanted);
    // Viaturas continuam nos 12 primeiros tipos; motos entram conforme o nível de procurado.
    const carMax = clamp(wanted - 1, 0, CAR_TYPE_COUNT - 1);
    const carMin = clamp(carMax - 3, 0, carMax);
    const bikes = POLICE_TYPES
      .map((type, index) => ({ type, index }))
      .filter(entry => entry.type.kind === 'bike' && (entry.type.minWanted || 1) <= wanted);
    const bikeChance = clamp(0.1 + wanted * 0.035, 0, 0.5);
    if (bikes.length && Math.random() < bikeChance) {
      const pick = bikes[Math.floor(rand(0, bikes.length))];
      return Math.min(pick.index, POLICE_TYPES.length - 1);
    }
    return Math.floor(rand(carMin, carMax + 0.999));
  }

  update(dt, player, ui, arrest = null, audio = null) {
    if (!this.enabled) {
      this.wantedLevel = 0;
      this.proximity = 0;
      this.escapeProgress = 0;
      this.nearestDist = Infinity;
      return;
    }
    this.cooldown -= dt;
    this.nearestDist = Infinity;

    const desiredCars = this.wantedLevel === 0 ? 0 : clamp(this.wantedLevel + 1, 0, Math.min(this.maxCars, 18));
    while (this.cars.length < desiredCars) this._spawnNear(player);
    while (this.cars.length > desiredCars) {
      const c = this.cars.pop();
      c.clearOfficers();
      this.scene.remove(c.mesh);
    }

    if (this.wantedLevel === 0) {
      for (const car of this.cars) { car.clearOfficers(); car.state = 'chase'; }
    }

    for (const car of this.cars) {
      car.wantedLevel = this.wantedLevel;
      car.update(dt, player, this.wantedLevel, !!player.onFoot);
      const d = car.mesh.position.distanceTo(player.group.position);
      if (d < this.nearestDist) this.nearestDist = d;
      this._resolveCarPlayerCollision(car, player, ui);
    }

    for (const officer of this.footOfficers) {
      const d = officer.mesh.position.distanceTo(player.group.position);
      if (d < this.nearestDist) this.nearestDist = d;
      if (officer.wantsFire && arrest && typeof arrest.tryTaser === 'function') {
        officer.wantsFire = false;
        const result = arrest.tryTaser(officer, player, ui, audio);
        if (result === 'hit') ui?.showMessage('Taser acertou! Clique várias vezes para resistir!', 1800);
        else if (result === 'dodged') ui?.showMessage('Você desviou do taser!', 1200);
      }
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
        ui?.showMessage(this.wantedLevel === 0 ? 'Você escapou da polícia!' : `Nível caiu para ${this.wantedLevel} ★`, 1800);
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

    const nx = dx / dist, nz = dz / dist;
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
        player.knockOff(clamp(relSpeed / kmhToUnits(65), 0.7, 2.0), {
          type: 'hit',
          crashKind: relSpeed > kmhToUnits(95) ? 'roll' : 'topple',
          side: nx >= 0 ? 1 : -1,
          dirX: nx, dirZ: nz,
          spin: (Math.random() - 0.5) * 4
        });
        car.beginBraking('alvo derrubado');
        this.onPlayerDismounted(player);
        ui?.showMessage('A polícia te derrubou! Corra — os policiais saíram da viatura!', 2200);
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
    const car = new PoliceCar(this.scene, this.world, pos, typeIndex);
    car.chaseMode = this.chaseMode;
    car.aggression = this.chaseAggression;
    this.cars.push(car);
  }

  reset() {
    for (const c of this.cars) { c.clearOfficers(); this.scene.remove(c.mesh); }
    this.cars = [];
    this.wantedLevel = 0;
    this.wantedTimer = 0;
    this.escapeProgress = 0;
    this.proximity = 0;
    this.nearestDist = Infinity;
  }
}
