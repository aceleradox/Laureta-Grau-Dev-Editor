import { unitsToKmh } from './constants.js';

export class UI {
  constructor() {
    this.speedEl = document.getElementById('hud-speed');
    this.bikeEl = document.getElementById('hud-bike');
    this.wantedEl = document.getElementById('hud-wanted');
    this.radarEl = document.getElementById('hud-radar');
    this.bountyEl = document.getElementById('hud-bounty');
    this.msgEl = document.getElementById('center-msg');
    this.promptEl = document.getElementById('interact-prompt');
    this.minimap = document.getElementById('minimap');
    this.mm = this.minimap.getContext('2d');
    this.escapeBar = document.getElementById('bar-escape');
    this.proxBar = document.getElementById('bar-prox');
    this.captureBar = document.getElementById('bar-capture');
    this.captureWrap = document.getElementById('capture-wrap');
    this.modeWrap = document.getElementById('mode-hud');
    this.modeTitle = document.getElementById('mode-title');
    this.modeObjective = document.getElementById('mode-objective');
    this.modeHint = document.getElementById('mode-hint');
    this.modeProgress = document.getElementById('mode-progress');
    this.modeTimer = document.getElementById('mode-timer');
    this.modeTimerLabel = document.getElementById('mode-timer-label');
    this.modeBar = document.getElementById('mode-bar');
    this.taserWrap = document.getElementById('taser-wrap');
    this.taserClicks = document.getElementById('taser-clicks');
    this.taserBar = document.getElementById('bar-taser');
    this.msgTimer = 0;
  }

  showMessage(text, ms = 1800) {
    this.msgEl.textContent = text;
    this.msgEl.classList.add('show');
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => this.msgEl.classList.remove('show'), ms);
  }

  showInteractPrompt(text) {
    if (!this.promptEl) return;
    const value = String(text || '');
    this.promptEl.textContent = value;
    this.promptEl.classList.toggle('hidden', !value);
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

  updateTaser(state) {
    if (!this.taserWrap) return;
    if (!state) { this.taserWrap.classList.add('hidden'); return; }
    this.taserWrap.classList.remove('hidden');
    if (this.taserClicks) this.taserClicks.textContent = `${state.clicks}/${state.needed}`;
    if (this.taserBar) this.taserBar.style.width = `${Math.round((state.progress || 0) * 100)}%`;
  }

  updateModeHud(data) {
    if (!this.modeWrap) return;
    if (!data || !data.visible) { this.modeWrap.classList.add('hidden'); return; }
    this.modeWrap.classList.remove('hidden');
    if (this.modeTitle) this.modeTitle.textContent = data.title || '';
    if (this.modeObjective) this.modeObjective.textContent = data.objective || '';
    if (this.modeHint) this.modeHint.textContent = data.hint || '';
    if (this.modeProgress) this.modeProgress.textContent = data.progress || '';
    if (this.modeTimer) this.modeTimer.textContent = data.timer || '--:--';
    if (this.modeTimerLabel) this.modeTimerLabel.textContent = data.timerLabel || 'Tempo';
    if (this.modeBar) this.modeBar.style.width = `${Math.round((data.progressBar || 0) * 100)}%`;
  }

  drawMinimap(player, policeCars, world, establishments = null, checkpoints = null, jobStations = null) {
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
      ctx.font = 'bold 8px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const e of establishments.items) {
        const isDistribuidora = e.type === 'Distribuidora';
        const isFood = ['Adega', 'Pastelaria', 'Lanchonete', 'Jantinha', 'Restaurante', 'Cantina'].includes(e.type);
        const color = isDistribuidora ? '#ffd54f' : (isFood || e.drink) ? '#ff8a65' : '#00e676';
        const label = isDistribuidora ? 'D' : (isFood || e.drink) ? 'B' : 'L';
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(toX(e.x), toY(e.z), isDistribuidora ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#17202a';
        ctx.fillText(label, toX(e.x), toY(e.z) + 0.5);
      }
    }
    if (Array.isArray(jobStations) && jobStations.length) {
      for (const st of jobStations) {
        const x = toX(st.x), y = toY(st.z);
        ctx.strokeStyle = st.done ? '#7cfc90' : '#ffd54f';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, st.done ? 4 : 5, 0, Math.PI * 2); ctx.stroke();
        if (st.visited && !st.done) {
          ctx.fillStyle = 'rgba(255,213,79,.35)';
          ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.fillStyle = '#4fc3f7';
    for (const p of policeCars) { ctx.beginPath(); ctx.arc(toX(p.mesh.position.x), toY(p.mesh.position.z), 2.5, 0, Math.PI*2); ctx.fill(); }
    if (checkpoints && checkpoints.active && checkpoints.points) {
      checkpoints.points.forEach((cp, i) => {
        ctx.strokeStyle = i === checkpoints.index ? '#ffd54f' : '#00e5ff';
        ctx.lineWidth = i === checkpoints.index ? 2 : 1;
        ctx.beginPath(); ctx.arc(toX(cp.x), toY(cp.z), i === checkpoints.index ? 5 : 3, 0, Math.PI * 2); ctx.stroke();
      });
    }
    const px = toX(player.group.position.x), py = toY(player.group.position.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = player.onFoot ? '#ffffff' : '#76ff03';
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
