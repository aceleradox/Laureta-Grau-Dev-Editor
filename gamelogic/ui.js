import { unitsToKmh } from './constants.js';

export class UI {
  constructor() {
    this.speedEl = document.getElementById('hud-speed');
    this.bikeEl = document.getElementById('hud-bike');
    this.wantedEl = document.getElementById('hud-wanted');
    this.radarEl = document.getElementById('hud-radar');
    this.bountyEl = document.getElementById('hud-bounty');
    this.msgEl = document.getElementById('center-msg');
    this.minimap = document.getElementById('minimap');
    this.mm = this.minimap.getContext('2d');
    this.escapeBar = document.getElementById('bar-escape');
    this.proxBar = document.getElementById('bar-prox');
    this.captureBar = document.getElementById('bar-capture');
    this.captureWrap = document.getElementById('capture-wrap');
    this.msgTimer = 0;
  }

  showMessage(text, ms = 1800) {
    this.msgEl.textContent = text;
    this.msgEl.classList.add('show');
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => this.msgEl.classList.remove('show'), ms);
  }

  updateHUD({ speed, bikeName, wanted, radar, bounty = 0, escape = 0, proximity = 0, capture = 0, onFoot = false }) {
    this.speedEl.textContent = `${Math.round(unitsToKmh(speed))} km/h`;
    this.bikeEl.textContent = bikeName + (onFoot ? ' (A pé)' : '');
    this.wantedEl.textContent = `${wanted} ★`;
    this.wantedEl.style.color = wanted > 0 ? '#ff5252' : '#fff';
    if (this.bountyEl) this.bountyEl.textContent = String(bounty);
    this.radarEl.textContent = radar;
    this.radarEl.style.color = radar.includes('MULTADO') || radar.includes('PROCURADO') ? '#ff5252' : '#7CFC90';
    if (this.escapeBar) this.escapeBar.style.width = `${Math.round(escape * 100)}%`;
    if (this.proxBar) this.proxBar.style.width = `${Math.round(proximity * 100)}%`;
    if (this.captureBar) this.captureBar.style.width = `${Math.round(capture * 100)}%`;
    if (this.captureWrap) this.captureWrap.style.display = (onFoot && wanted > 0) ? 'flex' : 'none';
  }

  drawMinimap(player, policeCars, world, establishments = null) {
    const ctx = this.mm;
    const w = this.minimap.width, h = this.minimap.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#182029';
    ctx.fillRect(0, 0, w, h);
    const size = world.mapSize;
    const s = w / size;
    const toX = (x) => (x + size / 2) * s;
    const toY = (z) => (z + size / 2) * s;

    ctx.fillStyle = '#2d3640';
    for (const r of world.roads) ctx.fillRect(toX(r.x - r.w/2), toY(r.z - r.d/2), r.w*s, r.d*s);
    ctx.fillStyle = '#7a5a3a';
    for (const b of world.buildings) ctx.fillRect(toX(b.x - b.w/2), toY(b.z - b.d/2), b.w*s, b.d*s);
    ctx.fillStyle = '#ffeb3b';
    for (const cam of world.speedCameras) ctx.fillRect(toX(cam.x)-2, toY(cam.z)-2, 4, 4);
    if (establishments?.items) {
      ctx.fillStyle = '#00e676';
      for (const e of establishments.items) { ctx.beginPath(); ctx.arc(toX(e.x), toY(e.z), 3, 0, Math.PI*2); ctx.fill(); }
    }
    ctx.fillStyle = '#4fc3f7';
    for (const p of policeCars) { ctx.beginPath(); ctx.arc(toX(p.mesh.position.x), toY(p.mesh.position.z), 2.5, 0, Math.PI*2); ctx.fill(); }
    const px = toX(player.group.position.x), py = toY(player.group.position.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = player.onFoot ? '#ffffff' : '#76ff03';
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
