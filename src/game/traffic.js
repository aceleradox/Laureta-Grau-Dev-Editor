import * as THREE from 'three';
import { kmhToUnits, unitsToKmh, clamp, rand } from './constants.js';

// Tráfego e pedestres vivos: carros andando na rua, NPCs na calçada,
// denúncia de direção irregular, desvios por pouco (near clash) e sustos.
export class TrafficSystem {
  constructor(scene, world, count = 8, opts = {}) {
    this.scene = scene;
    this.world = world;
    const requested = Number(count);
    this.count = clamp(Math.round(Number.isFinite(requested) ? requested : 8), 0, 16);
    // Pedestres consomem CPU: 0 desliga, 1 é o padrão.
    this.pedDetail = clamp(Number(opts.pedestrianDetail ?? 1), 0, 1.5);
    this.cars = [];
    this.peds = [];
    this.stats = { wrongWay: 0, nearClash: 0, scares: 0, reports: 0, hits: 0 };
    this.reportCooldown = 0;
    this.clashCooldown = 0;
    this.scareCooldown = 0;
    this.hitCooldown = 0;
    this._build();
  }

  _roadCenter(v) {
    const half = this.world.mapSize / 2;
    const tile = this.world.tile;
    const idx = Math.round((v + half - tile/2) / tile);
    return { idx, center: -half + idx*tile + tile/2 };
  }

  _spawnCar(i) {
    const g = new THREE.Group();
    const colors = [0xeceff1,0x90a4ae,0x37474f,0x8d6e63,0x1565c0,0xb71c1c,0x33691e,0xfbc02d];
    const color = colors[i % colors.length];
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x263238 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.2), bodyMat);
    body.position.y = 0.85; body.castShadow = true; g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 2.1), glassMat);
    cabin.position.set(0, 1.5, -0.2); cabin.castShadow = true; g.add(cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.26, 10);
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    for (const wx of [-1.02, 1.02]) for (const wz of [-1.4, 1.4]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI/2; w.position.set(wx, 0.4, wz); g.add(w);
    }
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffe082 });
    for (const lx of [-0.65, 0.65]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.4,0.18,0.1), lightMat);
      l.position.set(lx, 0.9, 2.15); g.add(l);
    }

    const vertical = i % 2 === 0;
    const half = this.world.mapSize / 2;
    let x, z, yaw;
    const lane = (i % 4 < 2) ? 4 : -4;
    const dir = (i % 2 === 0) ? 1 : -1;
    if (vertical) {
      const { center } = this._roadCenter(rand(-half+40, half-40));
      x = center + lane; z = rand(-half+40, half-40);
      yaw = dir > 0 ? 0 : Math.PI;
    } else {
      const { center } = this._roadCenter(rand(-half+40, half-40));
      z = center + lane; x = rand(-half+40, half-40);
      yaw = dir > 0 ? Math.PI/2 : -Math.PI/2;
    }
    g.position.set(x, 0, z); g.rotation.y = yaw;
    this.scene.add(g);
    this.cars.push({
      mesh: g, axis: vertical ? 'z' : 'x', dir, speed: kmhToUnits(rand(38, 72)),
      radius: 1.9, lane, x0: vertical ? x : centerOf(z, this.world), z0: vertical ? centerOf(x, this.world) : z
    });
  }

  _spawnPed(i) {
    const g = new THREE.Group();
    const skin = [0xd8a47f,0xf0b58e,0x8d5524,0xc68642][i % 4];
    const shirt = [0x1565c0,0xd84315,0x2e7d32,0x6a1b9a,0xf9a825][i % 5];
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44,0.72,0.28), new THREE.MeshLambertMaterial({ color: shirt }));
    body.position.y = 1.0; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22,8,8), new THREE.MeshLambertMaterial({ color: skin }));
    head.position.y = 1.58; g.add(head);
    const legMat = new THREE.MeshLambertMaterial({ color: 0x263238 });
    const legGeo = new THREE.BoxGeometry(0.15,0.62,0.15);
    const legs = [];
    for (const lx of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, 0.42, 0); g.add(leg); legs.push(leg);
    }
    const half = this.world.mapSize / 2;
    const spots = this.world.sidewalks;
    const spot = spots.length ? spots[Math.floor((i * 37 + 11) % spots.length)] : { x: rand(-half+30,half-30), z: rand(-half+30,half-30) };
    const off = 8;
    const p = {
      mesh: g, legs, phase: rand(0,10), speed: rand(1.4, 2.4),
      x: spot.x + off, z: spot.z + off, yaw: rand(0, Math.PI*2), scared: 0, cooldown: 0
    };
    g.position.set(p.x, 0, p.z);
    this.scene.add(g);
    this.peds.push(p);
  }

  _build() {
    for (let i = 0; i < this.count; i++) this._spawnCar(i);
    const pedCount = clamp(Math.round(this.count * 1.8 * this.pedDetail), 0, 24);
    for (let i = 0; i < pedCount; i++) this._spawnPed(i);
  }

  _report(reason, player, police, ui, audio) {
    if (this.reportCooldown > 0 || !police || typeof police.reportSuspicious !== 'function') return;
    this.reportCooldown = 7;
    this.stats.reports++;
    police.reportSuspicious(reason, player);
    ui?.showMessage(`Denúncia: ${reason} — a polícia foi avisada!`, 1800);
    audio?.report?.();
  }

  update(dt, player, police, ui, audio) {
    this.reportCooldown = Math.max(0, this.reportCooldown - dt);
    this.clashCooldown = Math.max(0, this.clashCooldown - dt);
    this.scareCooldown = Math.max(0, this.scareCooldown - dt);
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    const half = this.world.mapSize / 2 - 12;
    const speedKmh = unitsToKmh(Math.abs(player.speed || 0));
    const pp = player.group.position;
    const roadEvery = this.world.roadEvery;

    for (const car of this.cars) {
      // Semáforo: parar no vermelho quando próximo da interseção.
      let stop = false;
      for (const tl of this.world.trafficLights) {
        if (tl.state !== 'red') continue;
        const d = car.axis === 'z' ? Math.abs(car.mesh.position.z - tl.z) : Math.abs(car.mesh.position.x - tl.x);
        const lateral = car.axis === 'z' ? Math.abs(car.mesh.position.x - tl.x) : Math.abs(car.mesh.position.z - tl.z);
        if (d < 7 && lateral < 10) { stop = true; break; }
      }
      if (!stop) car.currentSpeed = car.speed;
      else car.currentSpeed = Math.max(0, (car.currentSpeed || car.speed) - 22 * dt);
      const v = car.currentSpeed * car.dir * dt;
      if (car.axis === 'z') {
        car.mesh.position.z += v;
        if (car.mesh.position.z > half) car.mesh.position.z = -half;
        if (car.mesh.position.z < -half) car.mesh.position.z = half;
      } else {
        car.mesh.position.x += v;
        if (car.mesh.position.x > half) car.mesh.position.x = -half;
        if (car.mesh.position.x < -half) car.mesh.position.x = half;
      }
      const cpos = car.mesh.position;
      const dx = cpos.x - pp.x, dz = cpos.z - pp.z;
      const dist = Math.hypot(dx, dz);
      if (!player.hidden && dist < 6.5 && speedKmh > 55 && this.clashCooldown <= 0) {
        this.stats.nearClash++;
        this.clashCooldown = 1.2;
      }
      if (!player.hidden && dist < car.radius + (player.onFoot ? 0.6 : player.radius) && this.hitCooldown <= 0) {
        this.hitCooldown = 1;
        this.stats.hits++;
        const nx = dx / (dist || 1), nz = dz / (dist || 1);
        if (!player.onFoot) {
          player.speed *= 0.55;
          player.impulseVx = (player.impulseVx || 0) - nx * 4;
          player.impulseVz = (player.impulseVz || 0) - nz * 4;
          if (speedKmh > 70) player.crashed = Math.max(player.crashed || 0, 0.25);
          // Batida forte no trânsito derruba a moto (e rola em impacto violento).
          if (speedKmh > 115 && typeof player.knockOff === 'function') {
            player.knockOff(clamp(speedKmh / 120, 0.8, 1.8), {
              type: 'crash', crashKind: speedKmh > 160 ? 'roll' : 'topple',
              dirX: -nx, dirZ: -nz, side: nx >= 0 ? 1 : -1
            });
          }
        } else {
          player.impulseVx = (player.impulseVx || 0) - nx * 3;
          player.impulseVz = (player.impulseVz || 0) - nz * 3;
        }
        car.currentSpeed = car.speed * 0.4;
        audio?.impact?.();
        if (speedKmh > 90) this._report('batida no trânsito', player, police, ui, audio);
      }
    }

    // Direção irregular: contra-mão e excesso de velocidade na via.
    if (!player.hidden && !player.onFoot) {
      const rx = this._roadCenter(pp.x), rz = this._roadCenter(pp.z);
      const onVerticalRoad = rx.idx % roadEvery === 0 && Math.abs(pp.x - rx.center) < this.world.tile/2;
      const onHorizontalRoad = rz.idx % roadEvery === 0 && Math.abs(pp.z - rz.center) < this.world.tile/2;
      let wrong = false;
      if (onVerticalRoad && Math.abs(player.vz || 0) > 2) {
        const expected = (pp.x - rx.center) > 0 ? -1 : 1;
        wrong = Math.sign(player.vz) === expected * -1;
      } else if (onHorizontalRoad && Math.abs(player.vx || 0) > 2) {
        const expected = (pp.z - rz.center) > 0 ? 1 : -1;
        wrong = Math.sign(player.vx) === expected * -1;
      }
      if (wrong && speedKmh > 25) {
        this.stats.wrongWay += dt;
        if (this.stats.wrongWay > 2.5) this._report('contra-mão', player, police, ui, audio);
      } else {
        this.stats.wrongWay = Math.max(0, this.stats.wrongWay - dt * 1.5);
      }
      if (speedKmh > 135 && (onVerticalRoad || onHorizontalRoad)) this._report('velocidade acima do limite', player, police, ui, audio);
    }

    // Pedestres reagem a moto em alta velocidade (modo Satanic).
    for (const ped of this.peds) {
      ped.cooldown = Math.max(0, ped.cooldown - dt);
      const dx = ped.x - pp.x, dz = ped.z - pp.z;
      const dist = Math.hypot(dx, dz);
      if (!player.hidden && !player.onFoot && speedKmh > 85 && dist < 13 && ped.cooldown <= 0) {
        ped.scared = 3.5;
        ped.cooldown = 6;
        ped.yaw = Math.atan2(dx, dz) + rand(-0.5, 0.5);
        if (this.scareCooldown <= 0) {
          this.stats.scares++;
          this.scareCooldown = 0.8;
          audio?.pedStrike?.();
          if (speedKmh > 140) this._report('provocando pedestres', player, police, ui, audio);
        }
      }
      if (ped.scared > 0) ped.scared -= dt;
      const v = (ped.scared > 0 ? ped.speed * 2.6 : ped.speed) * dt;
      ped.x += Math.sin(ped.yaw) * v;
      ped.z += Math.cos(ped.yaw) * v;
      const lim = this.world.mapSize / 2 - 8;
      if (Math.abs(ped.x) > lim || Math.abs(ped.z) > lim) ped.yaw += Math.PI;
      ped.x = clamp(ped.x, -lim, lim); ped.z = clamp(ped.z, -lim, lim);
      if (ped.scared <= 0) ped.yaw += Math.sin(ped.phase) * dt * 0.8;
      ped.phase += dt * (ped.scared > 0 ? 10 : 5);
      ped.mesh.position.set(ped.x, 0, ped.z);
      ped.mesh.rotation.y = ped.yaw;
      ped.legs[0].rotation.x = Math.sin(ped.phase) * 0.5;
      ped.legs[1].rotation.x = -Math.sin(ped.phase) * 0.5;
    }
  }

  resetStats() {
    this.stats = { wrongWay: 0, nearClash: 0, scares: 0, reports: 0, hits: 0 };
    this.reportCooldown = 0;
    this.clashCooldown = 0;
    this.scareCooldown = 0;
    this.hitCooldown = 0;
  }

  dispose() {
    const removeTree = (obj) => {
      obj.traverse?.((child) => {
        if (child.geometry) child.geometry.dispose?.();
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) m.dispose?.();
        }
      });
      if (obj.parent) obj.parent.remove(obj);
    };
    for (const car of this.cars || []) removeTree(car.mesh);
    for (const ped of this.peds || []) removeTree(ped.mesh);
    this.cars = [];
    this.peds = [];
  }
}

function centerOf(v, world) {
  const half = world.mapSize / 2, tile = world.tile;
  const idx = Math.round((v + half - tile/2) / tile);
  return -half + idx*tile + tile/2;
}
