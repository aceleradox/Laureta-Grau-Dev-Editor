import * as THREE from 'three';
import { BIKE_DATA, BIKE_STYLES, kmhToUnits, clamp, lerp } from './constants.js';
import { sampleKeyframes, WALK_FRAMES, IDLE_FRAME } from './player@keyframe.js';
import { sampleRun } from './run@keyframe.js';
import { createJumpState, sampleJump } from './jump@keyframe.js';
import { createRagdollState, sampleRagdoll } from './ragdoll@keyframe.js';
import { createBikeCrashState, sampleBikeCrash } from './motocycle@keyframe.js';
import { GrabSystem } from './grab.js';
import { toggleMotorcycle } from './exitmotocicle.js';
import { Tuning } from '../tunning/tunning.js';
import { loadGarage, saveGarage } from './garage.js';
import { isPrimaryView, syncCameraPerspective } from './camera@perspectivechange.js';
import { syncThirdView } from './third@perspective.js';
import { updateCameraTransform } from './camera@cam.js';

export class Player {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.bikes = BIKE_DATA.map(b => ({ ...b }));
    const validIds = new Set(this.bikes.map(b => b.id));
    const defaultIds = this.bikes.filter(b => b.unlocked).map(b => b.id);
    const savedGarage = loadGarage();
    const savedIds = (savedGarage?.unlocked || []).filter(id => validIds.has(id));
    this.unlocked = new Set([...defaultIds, ...savedIds]);
    this.currentBikeIndex = savedGarage?.selected ?? 0;
    if (!this.bikes[this.currentBikeIndex] || !this.unlocked.has(this.bikes[this.currentBikeIndex].id)) {
      this.currentBikeIndex = 0;
    }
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
    // Animações estilo GTA (definidas por main.js a partir do laureta.sub15).
    this.animations = { run: true, jump: true, ragdoll: true, grabClimb: true };
    this.physics = { softCollision: true, collisionRagdoll: false, dismountRagdoll: true };
    this.ragdoll = null;
    this.jump = null;
    this.jumpLatch = false;
    this.grab = null;
    this.grabData = null;
    this.grabCooldown = 0;
    this.grabSystem = new GrabSystem(world);
    this.bikeCrash = null;
    this.parkedBike = null;
    this.showPassenger = false;
    this.passenger = null;
    this.rampJump = true;       // opção de saltar em rampas (salva nas opções)
    this.stunned = 0;           // taser: reduz o controle até o jogador resistir
    this.cameraYaw = 0;         // offset da câmera com mouse/botão direito
    this.mouseLook = false;
    // Cache próprio da câmera: evita realimentação com a rotação/posição anterior.
    this._camPos = new THREE.Vector3();
    this._camLook = new THREE.Vector3();
    this._camTargetPos = new THREE.Vector3();
    this._camTargetLook = new THREE.Vector3();
    this._camLocalPos = new THREE.Vector3();
    this._camLocalLook = new THREE.Vector3();
    this._lastCameraKey = null;
    this.camera = null; // referência usada pela troca de perspectiva (camera@perspectivechange.js)
    this._lastRampY = 0;
    this.level = 1;
    this._buildBike();
    this.group.position.set(10, 0, 10);
    scene.add(this.group);
  }

  get bike() { return Tuning.applyToBike(this.bikes[this.currentBikeIndex], this.level); }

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
    // Cabelo do piloto quando está fora da moto.
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x27140c });
    this.footHair = new THREE.Mesh(new THREE.SphereGeometry(0.27,12,10), hairMat);
    this.footHair.scale.set(1.02, 0.62, 1.02);
    this.footHair.position.set(0, 1.85, -0.02);
    this.riderOnFoot.add(this.footHair);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.18), hairMat);
    fringe.position.set(0, 1.85, 0.2);
    this.riderOnFoot.add(fringe);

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

    const style = BIKE_STYLES[bike.style] || BIKE_STYLES[this.currentBikeIndex % BIKE_STYLES.length] || BIKE_STYLES[0];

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

    // Vlog: braços presos à câmera, um para cada lado do guidão. Sem quadrado no peito.
    this.cockpitHands = new THREE.Group();
    this.cockpitHands.visible = isPrimaryView(this);
    const gloveMat = new THREE.MeshLambertMaterial({ color: 0x242424 });
    const addArmSegment = (a, b, material, radius) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 8), material);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      this.cockpitHands.add(mesh);
    };
    const gripX = Math.min(0.34, Math.max(0.26, style.handle * 0.38));
    [-1, 1].forEach(side => {
      // Coordenadas em espaço da câmera: -Z é para frente. O ombro fica fora da tela.
      const shoulder = new THREE.Vector3(side * 0.52, -0.78, -0.34);
      const elbow = new THREE.Vector3(side * 0.40, -0.56, -0.52);
      const grip = new THREE.Vector3(side * gripX, -0.40, -0.70);
      addArmSegment(shoulder, elbow, shirt, 0.105);
      addArmSegment(elbow, grip, shirt, 0.085);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), gloveMat);
      hand.scale.set(1, 0.82, 1.25);
      hand.position.copy(grip);
      this.cockpitHands.add(hand);
    });

    this._buildRiderOnFoot();
    this.bikePivot.visible = true;
    syncThirdView(this);
    if (this.camera) syncCameraPerspective(this, this.camera);
    if (this.showPassenger) this._buildPassenger();
  }

  // Garota na garupa (modo 4 "Grau com Garupa").
  _buildPassenger() {
    if (this.passenger && this.passenger.parent === this.bikePivot) this.bikePivot.remove(this.passenger);
    const g = new THREE.Group();
    g.position.set(0, 1.28, -1.05);

    const skin = new THREE.MeshLambertMaterial({ color: 0xf0b58e });
    const dress = new THREE.MeshLambertMaterial({ color: 0xe91e63 });
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x3e2723 });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0x212121 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.3), dress);
    torso.position.y = 0.72; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), skin);
    head.position.y = 1.27; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), hairMat);
    hair.scale.set(1, 0.72, 1.05); hair.position.set(0, 1.36, -0.06); g.add(hair);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.2), hairMat);
    fringe.position.set(0, 1.39, 0.2); g.add(fringe);

    // Braços abraçando o piloto
    const armGeo = new THREE.BoxGeometry(0.12, 0.5, 0.12);
    const armL = new THREE.Mesh(armGeo, skin); armL.position.set(-0.28, 0.78, 0.34); armL.rotation.x = -1.05; g.add(armL);
    const armR = new THREE.Mesh(armGeo, skin); armR.position.set(0.28, 0.78, 0.34); armR.rotation.x = -1.05; g.add(armR);
    const handGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const handL = new THREE.Mesh(handGeo, skin); handL.position.set(-0.26, 0.52, 0.62); g.add(handL);
    const handR = new THREE.Mesh(handGeo, skin); handR.position.set(0.26, 0.52, 0.62); g.add(handR);

    const legGeo = new THREE.BoxGeometry(0.15, 0.5, 0.15);
    const legL = new THREE.Mesh(legGeo, dress); legL.position.set(-0.18, 0.08, 0.18); legL.rotation.x = -0.8; g.add(legL);
    const legR = new THREE.Mesh(legGeo, dress); legR.position.set(0.18, 0.08, 0.18); legR.rotation.x = -0.8; g.add(legR);
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.25), shoeMat); shoeL.position.set(-0.18, -0.17, 0.33); g.add(shoeL);
    const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.25), shoeMat); shoeR.position.set(0.18, -0.17, 0.33); g.add(shoeR);

    this.passenger = g;
    this.bikePivot.add(g);
  }

  setPassenger(on) {
    this.showPassenger = !!on;
    if (!this.bikePivot) return;
    if (!this.showPassenger) {
      if (this.passenger && this.passenger.parent) this.passenger.parent.remove(this.passenger);
      this.passenger = null;
      return;
    }
    this._buildPassenger();
  }

  setBike(index) {
    if (index < 0 || index >= this.bikes.length) return false;
    const b = this.bikes[index];
    if (!this.unlocked.has(b.id)) return false;
    this.currentBikeIndex = index;
    saveGarage(this.unlocked, this.currentBikeIndex);
    const wasOnFoot = this.onFoot;
    this._buildBike();
    this.onFoot = wasOnFoot;
    this.bikePivot.visible = !this.onFoot;
    if (this.camera) syncCameraPerspective(this, this.camera);
    else syncThirdView(this);
    return true;
  }

  unlockBike(index) {
    if (index < 0 || index >= this.bikes.length) return false;
    const bike = this.bikes[index];
    this.unlocked.add(bike.id);
    saveGarage(this.unlocked, index);
    return this.setBike(index);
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
    this.ragdoll = null; this.jump = null; this.jumpLatch = false; this.grab = null; this.grabData = null;
    this.grabCooldown = 0; this.bikeCrash = null;
    this.impulseVx = 0; this.impulseVz = 0;
    this.stunned = 0;
    this.cameraYaw = 0;
    this._camPos.set(0, 0, 0);
    this._camLook.set(0, 0, 0);
    this._lastCameraKey = null;
    this._lastRampY = 0;
    this.group.visible = true;
    if (this.bikePivot) { this.bikePivot.visible = true; this.bikePivot.position.set(0,0,0); this.bikePivot.rotation.set(0,0,0); }
    if (this.riderOnFoot) { this.riderOnFoot.position.set(0,0,0); this.riderOnFoot.rotation.set(0,0,0); }
    syncThirdView(this);
  }

  toggleMount() {
    const res = toggleMotorcycle(this);
    this.lastMountMsg = res.reason || '';
    return !!res.ok;
  }

  // Destaca a moto do grupo e a coloca no mundo, mantendo a posição atual.
  _detachBikeToWorld(rotZ = 0) {
    if (!this.bikePivot) return null;
    if (this.bikePivot.parent !== this.scene) {
      if (this.bikePivot.parent) this.bikePivot.parent.remove(this.bikePivot);
      this.scene.add(this.bikePivot);
    }
    this.bikePivot.visible = true;
    this.bikePivot.position.copy(this.group.position);
    this.bikePivot.rotation.set(0, this.yaw, rotZ);
    return this.bikePivot;
  }

  // Inicia keyframe de queda/rolagem da moto (motocycle@keyframe.js).
  startBikeCrash(kind = 'topple', opts = {}) {
    if (!this.bikePivot || this.bikeCrash?.active) return false;
    const bike = this._detachBikeToWorld(opts.rotZ || 0);
    if (!bike) return false;
    const force = Math.max(0.5, Math.min(2.4, Number(opts.force) || 1));
    const dirX = Number.isFinite(opts.dirX) ? opts.dirX : -Math.sin(this.yaw);
    const dirZ = Number.isFinite(opts.dirZ) ? opts.dirZ : -Math.cos(this.yaw);
    this.bikeCrash = createBikeCrashState(kind, {
      x: bike.position.x, y: bike.position.y, z: bike.position.z,
      yaw: this.yaw, dirX, dirZ,
      side: opts.side ?? (Math.random() < 0.5 ? -1 : 1),
      force,
      spin: opts.spin || 0,
      duration: opts.duration
    });
    this.parkedBike = { pos: bike.position.clone(), yaw: this.yaw };
    return true;
  }

  knockOff(force = 1, opts = {}) {
    if (this.onFoot) return;
    const hit = opts.type === 'hit';
    const side = Number.isFinite(opts.side) ? opts.side : (Math.random() < 0.5 ? -1 : 1);
    const kind = opts.crashKind || (hit && force > 1.25 ? 'roll' : hit ? 'topple' : 'slide');
    this.startBikeCrash(kind, {
      force,
      side,
      spin: opts.spin || 0,
      dirX: opts.dirX,
      dirZ: opts.dirZ,
      rotZ: opts.rotZ
    });
    this.onFoot = true;
    const useRagdoll = this.animations?.ragdoll !== false &&
      (hit || this.physics?.collisionRagdoll === true || opts.ragdoll === true);
    if (useRagdoll) {
      this.ragdoll = createRagdollState('hit', {
        side,
        force,
        spin: opts.spin || 0,
        lift: hit ? 0.35 : 0
      });
      this.knockdown = this.ragdoll.duration;
    } else {
      this.knockdown = 1.2;
    }
    this.jump = null;
    this.grab = null;
    this.grabData = null;
    this.riderOnFoot.visible = true;
    if (this.rider) this.rider.visible = false;
    this.speed = 0;
    this.vx = Math.sin(this.yaw) * -3 * force;
    this.vz = Math.cos(this.yaw) * -3 * force;
  }

  // A moto continua caindo/rolando mesmo depois que o jogador já está a pé.
  _updateBikeCrash(dt) {
    if (!this.bikeCrash || !this.bikePivot) return false;
    const pose = sampleBikeCrash(this.bikeCrash, dt);
    if (!pose) return false;
    this.bikePivot.position.set(pose.x, pose.y, pose.z);
    this.bikePivot.rotation.set(pose.pitch, pose.yaw, pose.roll);
    if (this.frontWheel) this.frontWheel.rotation.x += pose.wheel * dt * 3;
    if (this.rearWheel) this.rearWheel.rotation.x += pose.wheel * dt * 3;
    if (pose.done) {
      // Guarda a posição final para o jogador conseguir voltar até a moto caída.
      this.parkedBike = { pos: this.bikePivot.position.clone(), yaw: this.bikeCrash.baseYaw };
    }
    return true;
  }

  update(dt, input) {
    if (this.hidden) return;
    this._updateBikeCrash(dt);
    if (this.grabCooldown > 0) this.grabCooldown -= dt;
    if (this.knockdown > 0) this.knockdown -= dt;
    if (this.stunned > 0) {
      this.stunned = Math.max(0, this.stunned - dt);
      input = { ...input, forward: false, back: false, boost: false, wheelie: false, jump: false };
    }
    if (this.onFoot) return this._updateOnFoot(dt, input);
    return this._updateBike(dt, input);
  }

  // Aplica uma pose simples (idle/walk/run) ao boneco a pé.
  _applyFootPose(pose) {
    if (!pose) return;
    if (this.legL) this.legL.rotation.x = pose.legL || 0;
    if (this.legR) this.legR.rotation.x = pose.legR || 0;
    if (this.armL) this.armL.rotation.x = pose.armL || 0;
    if (this.armR) this.armR.rotation.x = pose.armR || 0;
    if (this.footBody) this.footBody.position.y = 1.1 + (pose.bob || 0);
    if (this.footHead) {
      this.footHead.position.y = 1.75 + (pose.bob || 0);
      this.footHead.rotation.x = 0;
    }
    if (this.riderOnFoot) {
      this.riderOnFoot.position.y = 0;
      this.riderOnFoot.rotation.set(0, 0, pose.lean || 0);
    }
  }

  // Ragdoll: tombo com pernas/braços soltos e corpo girando (GTA IV).
  _applyRagdollPose(pose) {
    if (!pose) return;
    if (this.legL) this.legL.rotation.x = pose.legL || 0;
    if (this.legR) this.legR.rotation.x = pose.legR || 0;
    if (this.armL) this.armL.rotation.x = pose.armL || 0;
    if (this.armR) this.armR.rotation.x = pose.armR || 0;
    if (this.riderOnFoot) {
      this.riderOnFoot.position.y = pose.crouch || 0;
      this.riderOnFoot.rotation.set((pose.pitch || 0) * 0.55 + (pose.lift || 0) * 0.2, 0, pose.roll || 0);
    }
    if (this.footHead) this.footHead.rotation.x = pose.head || 0;
    if (this.footBody) this.footBody.rotation.x = (pose.pitch || 0) * 0.35;
  }

  _updateOnFoot(dt, input) {
    this.animTime += dt;
    if (!input.jump) this.jumpLatch = false;
    const jumpPressed = !!input.jump && !this.jumpLatch;
    this.jumpLatch = !!input.jump;

    // Subir em telhado (grab@keyframe.js + grab.js) tem prioridade sobre o pulo.
    if (this.grab && this.grabSystem?.update(this, dt)) {
      this.group.position.y = this.y;
      this.group.rotation.y = this.yaw;
      return;
    }
    if (jumpPressed && this.animations?.grabClimb !== false && this.grabCooldown <= 0 &&
        !this.ragdoll && this.knockdown <= 0) {
      const ledge = this.grabSystem?.findLedge(this);
      if (ledge && this.grabSystem.start(this, ledge)) {
        this.group.rotation.y = this.yaw;
        return;
      }
    }

    // Depois de ser derrubado, o ragdoll comanda o corpo até encostar no chão.
    if (this.ragdoll) {
      const pose = sampleRagdoll(this.ragdoll, dt);
      if (!pose) this.ragdoll = null;
      else {
        this._applyRagdollPose(pose);
        this.footSpeed = 0;
        const drag = Math.max(0.02, Math.min(1, pose.drag ?? 1));
        this.vx *= Math.pow(drag, dt * 3.5);
        this.vz *= Math.pow(drag, dt * 3.5);
        this.impulseVx *= Math.pow(drag, dt * 2.5);
        this.impulseVz *= Math.pow(drag, dt * 2.5);
        this.group.position.x += (this.vx + this.impulseVx) * dt;
        this.group.position.z += (this.vz + this.impulseVz) * dt;
        const groundY = this.world.getGroundHeight(this.group.position.x, this.group.position.z, this.y);
        this.vy -= 30 * dt; this.y += this.vy * dt;
        if (this.y <= groundY) { this.y = groundY; this.vy = 0; this.onGround = true; }
        else this.onGround = false;
        const obj = { x: this.group.position.x, z: this.group.position.z, vx: this.vx, vz: this.vz, y: this.y };
        this.world.resolveCollision(obj, 0.6);
        this.group.position.x = obj.x; this.group.position.z = obj.z;
        this.group.position.y = this.y;
        this.group.rotation.y = this.yaw;
        if (pose.done) {
          this.ragdoll = null;
          this.knockdown = Math.min(this.knockdown, 0.25);
          if (this.footBody) this.footBody.rotation.x = 0;
          this._applyFootPose(IDLE_FRAME);
        }
        return;
      }
    }

    if (jumpPressed && this.onGround && this.knockdown <= 0) {
      if (this.animations?.jump !== false) this.jump = createJumpState(0.78);
      this.vy = 10.5;
      this.onGround = false;
    }
    const run = input.boost;
    const moveSpeed = run ? 9.5 : 6.2;
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.yaw += steerInput * 2.8 * dt;
    let forward = 0;
    if (input.forward) forward = 1;
    if (input.back) forward = -0.55;
    const targetSpeed = forward * moveSpeed;
    this.footSpeed = lerp(this.footSpeed, targetSpeed, 1 - Math.pow(0.001, dt));
    if (this.stunned > 0) this.footSpeed *= Math.pow(0.02, dt);
    this.vx = Math.sin(this.yaw) * this.footSpeed + this.impulseVx;
    this.vz = Math.cos(this.yaw) * this.footSpeed + this.impulseVz;
    this.impulseVx *= Math.pow(0.01, dt);
    this.impulseVz *= Math.pow(0.01, dt);
    this.group.position.x += this.vx * dt;
    this.group.position.z += this.vz * dt;
    const groundY = this.world.getGroundHeight(this.group.position.x, this.group.position.z, this.y);
    this.vy -= 30 * dt; this.y += this.vy * dt;
    if (this.y <= groundY) { this.y = groundY; this.vy = 0; this.onGround = true; } else this.onGround = false;
    const obj = { x: this.group.position.x, z: this.group.position.z, vx: this.vx, vz: this.vz, y: this.y };
    this.world.resolveCollision(obj, 0.6);
    this.group.position.x = obj.x; this.group.position.z = obj.z;
    this.group.position.y = this.y;
    this.group.rotation.y = this.yaw;

    // Corrida com keyframes próprios (run@keyframe.js); caminhada mantém o ciclo antigo.
    const moving = Math.abs(this.footSpeed) > 0.4;
    const pose = moving
      ? (run && this.animations?.run !== false
          ? sampleRun(this.animTime * 2.35, true)
          : sampleKeyframes(WALK_FRAMES, this.animTime * 1.2))
      : IDLE_FRAME;
    this._applyFootPose(pose);

    // Pulo (jump@keyframe.js) sobrescreve a pose de corrida/caminhada.
    if (this.jump) {
      const jp = sampleJump(this.jump, dt);
      if (jp) {
        if (this.legL) this.legL.rotation.x = jp.legL;
        if (this.legR) this.legR.rotation.x = jp.legR;
        if (this.armL) this.armL.rotation.x = jp.armL;
        if (this.armR) this.armR.rotation.x = jp.armR;
        if (this.riderOnFoot) {
          this.riderOnFoot.position.y = jp.crouch || 0;
          this.riderOnFoot.rotation.set(jp.pitch || 0, 0, jp.roll || 0);
        }
        if (jp.done) this.jump = null;
      }
    }
  }

  _updateBike(dt, input) {
    this.animTime += dt;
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

    // Saltos de rampa: a rampa/teto anterior empurra a moto para cima ao sair.
    const prevGroundY = this.world.getGroundHeight(this.group.position.x, this.group.position.z, this.y);
    const wasOnRamp = this.world.isOnRamp(this.group.position.x, this.group.position.z);
    this.group.position.x += this.vx * dt;
    this.group.position.z += this.vz * dt;

    const groundY = this.world.getGroundHeight(this.group.position.x, this.group.position.z, this.y);
    if (this.rampJump && this.onGround) {
      const launch = this.world.getLaunch(prevGroundY, groundY, Math.abs(this.speed));
      if (launch > 0) this.vy = Math.max(this.vy, launch);
      if (input.jump && (wasOnRamp || prevGroundY > 0.5) && Math.abs(this.speed) > kmhToUnits(18)) {
        this.vy = Math.max(this.vy, 8 + Math.abs(this.speed) * 0.35);
      }
    }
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
      this.vx = obj.vx; this.vz = obj.vz;
      const soft = !!hit.collider?.soft || this.physics?.softCollision !== false;
      if (soft) {
        // Casa/portão/árvore/loja: perde velocidade, mas o piloto NÃO cai.
        this.speed *= hit.collider?.soft ? 0.45 : 0.7;
        this.crashed = Math.max(this.crashed, 0.12);
      } else {
        this.speed *= 0.75;
        if (Math.abs(this.speed) > kmhToUnits(120)) {
          this.crashed = 0.6;
          this.speed *= 0.3;
          const dx = obj.x - (hit.nx ?? obj.x), dz = obj.z - (hit.nz ?? obj.z);
          this.knockOff(clamp(Math.abs(this.vx) / kmhToUnits(70), 0.8, 1.6), {
            type: 'crash', crashKind: 'topple', dirX: dx, dirZ: dz,
            side: dx >= 0 ? 1 : -1
          });
          return;
        }
      }
    }

    this.group.position.y = this.y;
    this.group.rotation.y = this.yaw;
    this.bikePivot.rotation.x = -this.wheelie;
    this.bikePivot.rotation.z = this.skidLean;
    this.bikePivot.position.y = 0;
    syncThirdView(this);
    if (this.passenger) {
      this.passenger.rotation.x = -this.wheelie * 0.28;
      this.passenger.rotation.z = this.skidLean * 0.45;
      this.passenger.position.y = 1.28 + Math.sin(this.animTime * 6) * 0.025 * (this.wheelie > 0.2 ? 1 : 0.3);
    }

    const spin = this.speed * dt * 1.5;
    this.frontWheel.rotation.x += spin;
    this.rearWheel.rotation.x += spin;
  }

  isFirstPerson() {
    return isPrimaryView(this);
  }

  syncCameraMode(camera) {
    return syncCameraPerspective(this, camera || this.camera);
  }

  updateCamera(camera, dt) {
    // Detecta a perspectiva antes de calcular a posição: mãos nunca sobram na terceira pessoa.
    const step = Math.max(0, Math.min(dt || 0, 0.05));
    const { modeChanged } = this.syncCameraMode(camera);
    updateCameraTransform(this, camera, step, modeChanged);
    // Sem camera.rotation.z: up fixo mantém o horizonte nivelado e sem oscilação.
  }
}
