import * as THREE from 'three';
import { BIKE_DATA, kmhToUnits, clamp, lerp } from './constants.js';
import { sampleKeyframes, WALK_FRAMES, RUN_FRAMES, IDLE_FRAME } from './player@keyframe.js';
import { toggleMotorcycle } from './exitmotocicle.js';
import { Tuning } from '../tunning/tunning.js';

export class Player {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.bikes = BIKE_DATA.map(b => ({ ...b }));
    this.currentBikeIndex = 0;
    this.unlocked = new Set(this.bikes.filter(b => b.unlocked).map(b => b.id));
    this.group = new THREE.Group();
    this.yaw = 0;
    this.speed = 0;
    this.vx = 0; this.vz = 0;
    this.y = 0; this.vy = 0;
    this.onGround = true;
    this.wheelie = 0; // 0..1
    this.wheelieInput = false;
    this.steer = 0;
    this.radius = 1.1;
    this.crashed = 0;
    this.camMode = 0; // 0 third close, 1 far
    this.onFoot = false;
    this.footSpeed = 0;
    this.knockdown = 0;
    this.hidden = false;
    this.skid = 0;
    this.skidLean = 0;
    this.impulseVx = 0;
    this.impulseVz = 0;
    this.animTime = 0;
    this.parkedBike = null;
    this._buildBike();
    this.group.position.set(10, 0, 10);
    scene.add(this.group);
  }

  get bike() { return Tuning.applyToBike(this.bikes[this.currentBikeIndex]); }

  _clearGroup() {
    if (this.bikePivot && this.bikePivot.parent && this.bikePivot.parent !== this.group) {
      this.bikePivot.parent.remove(this.bikePivot);
    }
    while (this.group.children.length) this.group.remove(this.group.children[0]);
  }

  _buildRiderOnFoot() {
    this.riderOnFoot = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: 0xd8a47f });
    const shirt = new THREE.MeshLambertMaterial({ color: 0x222222 });
    const pants = new THREE.MeshLambertMaterial({ color: 0x2b3b55 });
    const shoe = new THREE.MeshLambertMaterial({ color: 0x111111 });

    this.footBody = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.8,0.3), shirt);
    this.footBody.position.y = 1.1; this.riderOnFoot.add(this.footBody);
    this.footHead = new THREE.Mesh(new THREE.SphereGeometry(0.25,12,12), skin);
    this.footHead.position.y = 1.75; this.riderOnFoot.add(this.footHead);

    this.legL = new THREE.Group(); this.legL.position.set(-0.12,0.7,0);
    const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18,0.7,0.18), pants); legLMesh.position.y = -0.35; this.legL.add(legLMesh);
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.2,0.12,0.28), shoe); shoeL.position.set(0,-0.72,0.04); this.legL.add(shoeL);
    this.riderOnFoot.add(this.legL);

    this.legR = new THREE.Group(); this.legR.position.set(0.12,0.7,0);
    const legRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18,0.7,0.18), pants); legRMesh.position.y = -0.35; this.legR.add(legRMesh);
    const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.2,0.12,0.28), shoe); shoeR.position.set(0,-0.72,0.04); this.legR.add(shoeR);
    this.riderOnFoot.add(this.legR);

    this.armL = new THREE.Group(); this.armL.position.set(-0.33,1.45,0);
    const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14,0.55,0.14), shirt); armLMesh.position.y = -0.28; this.armL.add(armLMesh);
    this.riderOnFoot.add(this.armL);
    this.armR = new THREE.Group(); this.armR.position.set(0.33,1.45,0);
    const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14,0.55,0.14), shirt); armRMesh.position.y = -0.28; this.armR.add(armRMesh);
    this.riderOnFoot.add(this.armR);

    this.riderOnFoot.visible = false;
    this.group.add(this.riderOnFoot);
  }

  _buildBike() {
    this._clearGroup();
    const bike = this.bike;
    const color = new THREE.Color(bike.color);
    const dark = new THREE.MeshLambertMaterial({ color: 0x222222 });
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    const metal = new THREE.MeshLambertMaterial({ color: 0x999999 });
    const skin = new THREE.MeshLambertMaterial({ color: 0xd8a47f });
    const shirt = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const pants = new THREE.MeshLambertMaterial({ color: 0x2b3b55 });
    const helmet = new THREE.MeshLambertMaterial({ color: 0xffffff });

    this.bikePivot = new THREE.Group(); // for wheelie pitch
    this.group.add(this.bikePivot);

    const style = [
      { wheel:0.52, body:[0.68,0.5,1.9], seat:[0,1.2,-0.3], tank:[0,1.2,0.45,0.6,0.4,0.7], handle:1.0 },
      { wheel:0.54, body:[0.7,0.52,2.0], seat:[0,1.22,-0.32], tank:[0,1.22,0.45,0.62,0.42,0.75], handle:1.05 },
      { wheel:0.55, body:[0.72,0.55,2.05], seat:[0,1.25,-0.35], tank:[0,1.25,0.45,0.65,0.45,0.8], handle:1.1 },
      { wheel:0.6, body:[0.75,0.58,2.1], seat:[0,1.3,-0.35], tank:[0,1.28,0.4,0.7,0.5,0.85], handle:1.15 },
      { wheel:0.62, body:[0.78,0.6,2.15], seat:[0,1.32,-0.38], tank:[0,1.3,0.4,0.72,0.5,0.9], handle:1.18 },
      { wheel:0.56, body:[0.74,0.56,2.1], seat:[0,1.26,-0.36], tank:[0,1.27,0.45,0.68,0.46,0.82], handle:1.12 },
      { wheel:0.57, body:[0.76,0.54,2.2], seat:[0,1.24,-0.4], tank:[0,1.26,0.5,0.66,0.42,0.85], handle:1.15 },
      { wheel:0.58, body:[0.78,0.55,2.25], seat:[0,1.25,-0.42], tank:[0,1.27,0.5,0.68,0.44,0.9], handle:1.18 },
      { wheel:0.59, body:[0.8,0.52,2.3], seat:[0,1.23,-0.45], tank:[0,1.26,0.55,0.7,0.42,0.95], handle:1.2 },
      { wheel:0.6, body:[0.82,0.5,2.35], seat:[0,1.22,-0.48], tank:[0,1.25,0.58,0.72,0.4,1.0], handle:1.22 },
      { wheel:0.61, body:[0.84,0.5,2.4], seat:[0,1.22,-0.5], tank:[0,1.25,0.6,0.74,0.4,1.0], handle:1.24 },
      { wheel:0.63, body:[0.86,0.48,2.5], seat:[0,1.2,-0.52], tank:[0,1.24,0.62,0.76,0.38,1.05], handle:1.28 },
    ][this.currentBikeIndex] || { wheel:0.55, body:[0.7,0.55,2.0], seat:[0,1.25,-0.35], tank:[0,1.25,0.45,0.65,0.45,0.8], handle:1.1 };

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(style.wheel, style.wheel, 0.35, 14);
    this.frontWheel = new THREE.Mesh(wheelGeo, dark); this.frontWheel.rotation.z = Math.PI/2; this.frontWheel.position.set(0, style.wheel, 1.25);
    this.rearWheel = new THREE.Mesh(wheelGeo, dark); this.rearWheel.rotation.z = Math.PI/2; this.rearWheel.position.set(0, style.wheel, -1.05);
    this.bikePivot.add(this.frontWheel, this.rearWheel);

    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(style.body[0], style.body[1], style.body[2]), bodyMat);
    body.position.set(0, 0.95, 0.1); this.bikePivot.add(body);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.8), dark);
    seat.position.set(style.seat[0], style.seat[1], style.seat[2]); this.bikePivot.add(seat);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(style.tank[3], style.tank[4], style.tank[5]), bodyMat);
    tank.position.set(style.tank[0], style.tank[1], style.tank[2]); this.bikePivot.add(tank);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(style.handle, 0.08, 0.08), metal);
    handle.position.set(0, 1.45, 0.95); this.bikePivot.add(handle);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), metal);
    fork.position.set(0.25, 0.9, 1.1); this.bikePivot.add(fork);
    const fork2 = fork.clone(); fork2.position.x = -0.25; this.bikePivot.add(fork2);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.2), new THREE.MeshLambertMaterial({color:0xffffcc}));
    head.position.set(0, 1.2, 1.4); this.bikePivot.add(head);

    // Carenagem extra para motos esportivas
    if (this.currentBikeIndex >= 7) {
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(style.body[0]+0.1, 0.45, 0.9), bodyMat);
      fairing.position.set(0, 1.05, 0.75); this.bikePivot.add(fairing);
    }

    // Rider (visible third person character)
    this.rider = new THREE.Group();
    this.rider.position.set(0, 1.35, -0.15);
    this.bikePivot.add(this.rider);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.35), shirt); torso.position.set(0, 0.75, 0); this.rider.add(torso);
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.35), pants); hips.position.set(0, 0.25, 0); this.rider.add(hips);
    const headR = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), helmet); headR.position.set(0, 1.3, 0.05); this.rider.add(headR);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.1), new THREE.MeshLambertMaterial({color:0x222222})); visor.position.set(0,1.32,0.28); this.rider.add(visor);
    const armGeo = new THREE.BoxGeometry(0.14, 0.55, 0.14);
    const lArm = new THREE.Mesh(armGeo, shirt); lArm.position.set(-0.34, 0.75, 0.35); lArm.rotation.x = -0.9; this.rider.add(lArm);
    const rArm = new THREE.Mesh(armGeo, shirt); rArm.position.set(0.34, 0.75, 0.35); rArm.rotation.x = -0.9; this.rider.add(rArm);
    const legGeo = new THREE.BoxGeometry(0.16, 0.55, 0.16);
    const lLeg = new THREE.Mesh(legGeo, pants); lLeg.position.set(-0.16, -0.1, 0.25); lLeg.rotation.x = -1.2; this.rider.add(lLeg);
    const rLeg = new THREE.Mesh(legGeo, pants); rLeg.position.set(0.16, -0.1, 0.25); rLeg.rotation.x = -1.2; this.rider.add(rLeg);
    const handGeo = new THREE.BoxGeometry(0.12,0.12,0.12);
    const lHand = new THREE.Mesh(handGeo, skin); lHand.position.set(-0.34,0.48,0.62); this.rider.add(lHand);
    const rHand = new THREE.Mesh(handGeo, skin); rHand.position.set(0.34,0.48,0.62); this.rider.add(rHand);
    this._buildRiderOnFoot();
    this.riderOnFoot.visible = this.onFoot;
    this.bikePivot.visible = true;
    if (this.rider) this.rider.visible = !this.onFoot;
  }

  setBike(index) {
    if (index < 0 || index >= this.bikes.length) return false;
    const b = this.bikes[index];
    if (!this.unlocked.has(b.id)) return false;
    this.currentBikeIndex = index;
    const wasOnFoot = this.onFoot;
    this._buildBike();
    this.onFoot = wasOnFoot;
    this.riderOnFoot.visible = this.onFoot;
    this.bikePivot.visible = !this.onFoot;
    return true;
  }

  unlockByWanted(wantedLevel) {
    // Progressão opcional: algumas motos liberam por wanted, mas compra por bounty é o principal
    const unlockAt = [0,0,0,2,3,4,5,6,7,8,10,12];
    let unlockedAny = false;
    this.bikes.forEach((b, i) => {
      const need = unlockAt[i] ?? 99;
      if (!this.unlocked.has(b.id) && need > 0 && wantedLevel >= need) {
        // não auto-desbloqueia as caras; só dá desconto? melhor não mexer em custo
        // manter compra como principal: não desbloqueia automaticamente
      }
    });
    return unlockedAny;
  }

  reset(position) {
    // reanexa bikePivot se estava estacionada
    if (this.bikePivot && this.bikePivot.parent && this.bikePivot.parent !== this.group) {
      this.bikePivot.parent.remove(this.bikePivot);
      this.group.add(this.bikePivot);
      this.bikePivot.position.set(0,0,0);
      this.bikePivot.rotation.set(0,0,0);
    }
    this.parkedBike = null;
    this.group.position.copy(position);
    this.yaw = 0; this.speed = 0; this.vx = 0; this.vz = 0; this.y = 0; this.vy = 0;
    this.onGround = true; this.wheelie = 0; this.crashed = 0; this.knockdown = 0;
    this.onFoot = false; this.hidden = false; this.skid = 0; this.skidLean = 0; this.footSpeed = 0;
    this.impulseVx = 0; this.impulseVz = 0;
    this.group.visible = true;
    if (this.riderOnFoot) this.riderOnFoot.visible = false;
    if (this.bikePivot) { this.bikePivot.visible = true; this.bikePivot.position.set(0,0,0); this.bikePivot.rotation.set(0,0,0); }
    if (this.rider) this.rider.visible = true;
  }

  toggleMount() {
    const res = toggleMotorcycle(this);
    this.lastMountMsg = res.reason || '';
    return !!res.ok;
  }

  knockOff(force = 1) {
    if (this.onFoot) return;
    // estaciona a moto onde caiu
    this.parkedBike = { pos: this.group.position.clone(), yaw: this.yaw };
    if (this.bikePivot && this.bikePivot.parent === this.group) {
      this.group.remove(this.bikePivot);
      this.scene.add(this.bikePivot);
      this.bikePivot.position.copy(this.parkedBike.pos);
      this.bikePivot.rotation.set(0, this.yaw, (Math.random()-0.5)*0.8);
    }
    this.onFoot = true;
    this.knockdown = 1.2;
    this.riderOnFoot.visible = true;
    if (this.rider) this.rider.visible = false;
    this.speed = 0;
    this.vx = Math.sin(this.yaw) * -3 * force;
    this.vz = Math.cos(this.yaw) * -3 * force;
  }

  update(dt, input) {
    if (this.hidden) return;
    if (this.knockdown > 0) this.knockdown -= dt;
    if (this.onFoot) return this._updateOnFoot(dt, input);
    return this._updateBike(dt, input);
  }

  _updateOnFoot(dt, input) {
    this.animTime += dt;
    const run = input.boost;
    const moveSpeed = run ? 9.5 : 6.2;
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.yaw += steerInput * 2.8 * dt;
    let forward = 0;
    if (input.forward) forward = 1;
    if (input.back) forward = -0.55;
    const targetSpeed = forward * moveSpeed;
    this.footSpeed = lerp(this.footSpeed, targetSpeed, 1 - Math.pow(0.001, dt));
    this.vx = Math.sin(this.yaw) * this.footSpeed + this.impulseVx;
    this.vz = Math.cos(this.yaw) * this.footSpeed + this.impulseVz;
    this.impulseVx *= Math.pow(0.01, dt);
    this.impulseVz *= Math.pow(0.01, dt);
    this.group.position.x += this.vx * dt;
    this.group.position.z += this.vz * dt;
    const groundY = this.world.getGroundHeight(this.group.position.x, this.group.position.z);
    this.vy -= 30 * dt; this.y += this.vy * dt;
    if (this.y <= groundY) { this.y = groundY; this.vy = 0; this.onGround = true; } else this.onGround = false;
    const obj = { x: this.group.position.x, z: this.group.position.z, vx: this.vx, vz: this.vz, y: this.y };
    this.world.resolveCollision(obj, 0.6);
    this.group.position.x = obj.x; this.group.position.z = obj.z;
    this.group.position.y = this.y;
    this.group.rotation.y = this.yaw;

    // Walk/run animation (GTA-like simple cycle)
    const moving = Math.abs(this.footSpeed) > 0.4;
    const frames = run ? RUN_FRAMES : WALK_FRAMES;
    const animSpeed = run ? 1.8 : 1.2;
    const pose = moving ? sampleKeyframes(frames, this.animTime * animSpeed) : IDLE_FRAME;
    if (this.legL) this.legL.rotation.x = pose.legL;
    if (this.legR) this.legR.rotation.x = pose.legR;
    if (this.armL) this.armL.rotation.x = pose.armL;
    if (this.armR) this.armR.rotation.x = pose.armR;
    if (this.footBody) this.footBody.position.y = 1.1 + (pose.bob || 0);
    if (this.footHead) this.footHead.position.y = 1.75 + (pose.bob || 0);
  }

  _updateBike(dt, input) {
    if (this.crashed > 0) { this.crashed -= dt; return; }
    const bike = this.bike;
    const maxSpeed = kmhToUnits(bike.maxSpeed * (input.boost ? 1.12 : 1));
    const accel = bike.accel * 0.6;
    const brake = bike.brake * 0.7;
    const turnRate = bike.turn;

    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const speedFactor = clamp(Math.abs(this.speed) / Math.max(maxSpeed, 0.001), 0, 1);
    if (Math.abs(this.speed) > 0.5) {
      this.yaw += steerInput * turnRate * dt * (0.35 + speedFactor * 0.65) * Math.sign(this.speed);
    }

    if (input.forward) this.speed += accel * dt;
    else if (input.back) this.speed -= brake * dt;
    else this.speed *= Math.pow(0.12, dt);

    // Espaço = derrapagem/skid
    const skidding = !!(input.brake && Math.abs(this.speed) > kmhToUnits(25) && this.onGround);
    this.skid = lerp(this.skid, skidding ? 1 : 0, 1 - Math.pow(0.0005, dt));
    if (input.brake) this.speed *= Math.pow(this.skid > 0.2 ? 0.4 : 0.02, dt);
    if (this.skid > 0.2) this.yaw += steerInput * 2.2 * dt * this.skid;

    // Inclinação da moto no derrape/curva (animação)
    const turnLean = clamp(-steerInput * speedFactor * 0.35, -0.45, 0.45);
    const skidLeanTarget = this.skid > 0.15 ? clamp(-steerInput * 0.75 * this.skid, -0.85, 0.85) : turnLean;
    this.skidLean = lerp(this.skidLean, skidLeanTarget, 1 - Math.pow(0.0008, dt));

    this.speed = clamp(this.speed, -maxSpeed * 0.35, maxSpeed);

    // E = empinar enquanto acelera
    this.wheelieInput = !!input.wheelie;
    const canWheelie = this.onGround && Math.abs(this.speed) > kmhToUnits(18) && Math.abs(this.speed) < maxSpeed * 1.01;
    const targetWheelie = (this.wheelieInput && canWheelie) ? 0.68 : 0;
    this.wheelie = lerp(this.wheelie, targetWheelie, 1 - Math.pow(0.0006, dt));
    if (this.wheelie > 0.05) this.speed *= (1 - 0.03 * dt);

    const forwardX = Math.sin(this.yaw);
    const forwardZ = Math.cos(this.yaw);
    this.vx = forwardX * this.speed + this.impulseVx;
    this.vz = forwardZ * this.speed + this.impulseVz;
    this.impulseVx *= Math.pow(0.05, dt);
    this.impulseVz *= Math.pow(0.05, dt);

    this.group.position.x += this.vx * dt;
    this.group.position.z += this.vz * dt;

    const groundY = this.world.getGroundHeight(this.group.position.x, this.group.position.z);
    this.vy -= 30 * dt;
    this.y += this.vy * dt;
    if (this.y <= groundY) {
      if (this.vy < -10) this.speed *= 0.85;
      this.y = groundY;
      this.vy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    const obj = { x: this.group.position.x, z: this.group.position.z, vx: this.vx, vz: this.vz, y: this.y };
    const hit = this.world.resolveCollision(obj, this.radius);
    this.group.position.x = obj.x;
    this.group.position.z = obj.z;
    if (hit) {
      this.speed *= 0.75;
      this.vx = obj.vx; this.vz = obj.vz;
      if (Math.abs(this.speed) > kmhToUnits(120)) { this.crashed = 0.6; this.speed *= 0.3; }
    }

    this.group.position.y = this.y;
    this.group.rotation.y = this.yaw;
    this.bikePivot.rotation.x = -this.wheelie;
    this.bikePivot.rotation.z = this.skidLean;
    this.bikePivot.position.y = 0;
    if (this.rider) this.rider.visible = true;

    const spin = this.speed * dt * 1.5;
    this.frontWheel.rotation.x += spin;
    this.rearWheel.rotation.x += spin;
  }

  updateCamera(camera, dt) {
    const dist = this.onFoot ? 7 : (this.camMode === 0 ? 9 : 14);
    const height = this.onFoot ? 3.5 : (this.camMode === 0 ? 4.5 : 7);
    const lookAhead = this.onFoot ? 2 : 4;
    const behindX = this.group.position.x - Math.sin(this.yaw) * dist;
    const behindZ = this.group.position.z - Math.cos(this.yaw) * dist;
    const targetPos = new THREE.Vector3(behindX, this.group.position.y + height, behindZ);
    camera.position.lerp(targetPos, 1 - Math.pow(0.002, dt));
    const lookAt = new THREE.Vector3(
      this.group.position.x + Math.sin(this.yaw) * lookAhead,
      this.group.position.y + (this.onFoot ? 1.2 : 1.6),
      this.group.position.z + Math.cos(this.yaw) * lookAhead
    );
    const currentLook = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(10).add(camera.position);
    currentLook.lerp(lookAt, 1 - Math.pow(0.001, dt));
    camera.lookAt(currentLook);
  }
}
