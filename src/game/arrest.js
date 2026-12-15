import * as THREE from 'three';
import { clamp } from './constants.js';

// Captura, taser e resistência. O policial pode errar o disparo (desvio) e,
// se acertar, o jogador precisa clicar várias vezes para resistir.
export class ArrestSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.captured = false;
    this.captureTimer = 0;
    this.captureHold = 2.5;
    this.gameOver = false;
    this.stats = { taserHits: 0, taserDodges: 0, taserBreaks: 0 };
    this.taser = null;
    this.effects = [];
  }

  reset() {
    this.captured = false;
    this.captureTimer = 0;
    this.gameOver = false;
    this.taser = null;
    this._clearEffects();
  }

  _clearEffects() {
    for (const fx of this.effects) {
      if (fx.mesh && fx.mesh.parent) fx.mesh.parent.remove(fx.mesh);
      if (fx.mesh?.geometry) fx.mesh.geometry.dispose();
      if (fx.mesh?.material) fx.mesh.material.dispose();
    }
    this.effects.length = 0;
  }

  // Tentativa de disparo feita por um policial a pé.
  // Retorna 'dodged' | 'hit' | null.
  tryTaser(officer, player, ui = null, audio = null) {
    if (this.gameOver || this.taser || !player || player.hidden) return null;
    const pp = player.group.position;
    const op = officer.mesh.position;
    const dist = Math.hypot(pp.x - op.x, pp.z - op.z);
    if (dist > (officer.range || 12)) return null;

    const lateral = Math.hypot(player.vx || 0, player.vz || 0);
    const dodgeChance = clamp(0.16 + lateral * 0.035 + (player.onFoot ? 0.12 : 0), 0.12, 0.68);
    if (Math.random() < dodgeChance) {
      this.stats.taserDodges++;
      this._electricArc(op, pp, 0xffeb3b, 0.22, 4);
      audio?.taser?.(true);
      return 'dodged';
    }

    this.stats.taserHits++;
    const wanted = Math.max(1, officer.car?.wantedLevel || 1);
    this.taser = {
      active: true,
      clicks: 0,
      needed: Math.round(clamp(5 + wanted * 0.5, 6, 11)),
      timer: Math.max(2.6, 4.2 - wanted * 0.08),
      total: Math.max(2.6, 4.2 - wanted * 0.08),
      officer,
      source: { x: op.x, y: op.y + 1.2, z: op.z }
    };
    player.stunned = Math.max(player.stunned || 0, 0.4);
    this.captureTimer += 0.6;
    this._electricArc(op, pp, 0x69f0ae, 0.65, 12);
    audio?.taser?.(false);
    ui?.showMessage('TASER ACERTOU! Clique várias vezes para resistir!', 1800);
    return 'hit';
  }

  registerClick() {
    if (!this.taser?.active || this.gameOver) return false;
    this.taser.clicks++;
    this.taser.timer += 0.12;
    this.taser.source = {
      x: this.taser.officer.mesh.position.x,
      y: this.taser.officer.mesh.position.y + 1.2,
      z: this.taser.officer.mesh.position.z
    };
    if (this.taser.clicks >= this.taser.needed) {
      this.stats.taserBreaks++;
      this.taser.active = false;
      this.taser = null;
      this.captureTimer = Math.max(0, this.captureTimer - 1.4);
      return 'broken';
    }
    return true;
  }

  getTaserState() {
    if (!this.taser?.active) return null;
    return {
      clicks: this.taser.clicks,
      needed: this.taser.needed,
      time: this.taser.timer,
      progress: clamp(this.taser.clicks / this.taser.needed, 0, 1)
    };
  }

  _electricArc(from, to, color = 0x69f0ae, life = 0.5, bolts = 8) {
    if (!this.scene) return;
    const points = [];
    const ax = from.x, ay = (from.y || 0) + 1.1, az = from.z;
    const bx = to.x, by = (to.y || 0) + 1.1, bz = to.z;
    for (let b = 0; b < bolts; b++) {
      const segments = 5;
      for (let i = 0; i < segments; i++) {
        const t0 = i / segments, t1 = (i + 1) / segments;
        const jitter = (t) => (Math.random() - 0.5) * 1.4 * Math.sin(t * Math.PI);
        points.push(
          ax + (bx - ax) * t0 + jitter(t0), ay + (by - ay) * t0 + jitter(t0), az + (bz - az) * t0 + jitter(t0),
          ax + (bx - ax) * t1 + jitter(t1), ay + (by - ay) * t1 + jitter(t1), az + (bz - az) * t1 + jitter(t1)
        );
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const mesh = new THREE.LineSegments(geo, mat);
    mesh.renderOrder = 20;
    this.scene.add(mesh);
    this.effects.push({ mesh, life, maxLife: life });
  }

  _updateEffects(dt) {
    for (const fx of this.effects) {
      fx.life -= dt;
      if (fx.mesh.material) fx.mesh.material.opacity = clamp(fx.life / fx.maxLife, 0, 1);
    }
    const expired = this.effects.filter(fx => fx.life <= 0);
    for (const fx of expired) {
      if (fx.mesh.parent) fx.mesh.parent.remove(fx.mesh);
      if (fx.mesh.geometry) fx.mesh.geometry.dispose();
      if (fx.mesh.material) fx.mesh.material.dispose();
    }
    this.effects = this.effects.filter(fx => fx.life > 0);
  }

  update(dt, player, policeSystem = null) {
    this._updateEffects(dt);
    if (this.gameOver || !player) return;

    if (this.taser?.active) {
      this.taser.timer -= dt;
      player.stunned = Math.max(player.stunned || 0, 0.18);
      if (Math.random() < dt * 14) {
        const src = this.taser.officer?.mesh?.position || this.taser.source;
        this._electricArc(src, player.group.position, 0xb9ffdf, 0.14, 4);
      }
      if (this.taser.timer <= 0) {
        this.taser.active = false;
        this.taser = null;
        player.stunned = 0;
        this.captured = true;
        this.gameOver = true;
      }
      return;
    }

    if (player.hidden) { this.captureTimer = Math.max(0, this.captureTimer - dt * 3); return; }
    if (!player.onFoot) { this.captureTimer = Math.max(0, this.captureTimer - dt * 2); return; }
    if (!policeSystem || policeSystem.wantedLevel <= 0) { this.captureTimer = Math.max(0, this.captureTimer - dt * 2); return; }

    let near = false;
    for (const car of policeSystem.cars || []) {
      const dx = car.mesh.position.x - player.group.position.x;
      const dz = car.mesh.position.z - player.group.position.z;
      if (dx * dx + dz * dz < 36) { near = true; break; }
    }
    for (const officer of policeSystem.footOfficers || []) {
      const dx = officer.mesh.position.x - player.group.position.x;
      const dz = officer.mesh.position.z - player.group.position.z;
      if (dx * dx + dz * dz < 16) { near = true; break; }
    }
    if (near) this.captureTimer += dt;
    else this.captureTimer = Math.max(0, this.captureTimer - dt * 1.5);
    if (this.captureTimer >= this.captureHold) {
      this.captured = true;
      this.gameOver = true;
    }
  }

  getProgress() { return Math.min(1, this.captureTimer / this.captureHold); }
}
