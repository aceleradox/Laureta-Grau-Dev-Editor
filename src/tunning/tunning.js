import { PECAS } from '../pecas/pecas.js';
import { BIKE_DATA, clamp } from '../game/constants.js';

const KEY = 'gf_tuning_v1';

export const Tuning = {
  state: load(),
  init() {
    if (!document.getElementById('tunning-css')) {
      const l = document.createElement('link');
      l.id = 'tunning-css'; l.rel = 'stylesheet'; l.href = 'src/tunning/tunning.css';
      document.head.appendChild(l);
    }
  },
  getBikeParts(bikeId) {
    return this.state[bikeId] || [];
  },
  hasPart(bikeId, partId) {
    return this.getBikeParts(bikeId).includes(partId);
  },
  install(bikeId, partId, bountyApi = null, free = false) {
    if (this.hasPart(bikeId, partId)) return { ok: false, reason: 'Já instalada' };
    const part = PECAS.find(p => p.id === partId);
    if (!part) return { ok: false, reason: 'Peça inválida' };
    if (!free && bountyApi && bountyApi.get() < part.cost) return { ok: false, reason: 'Bounty insuficiente' };
    if (!free && bountyApi) bountyApi.spend(part.cost);
    if (!this.state[bikeId]) this.state[bikeId] = [];
    this.state[bikeId].push(partId);
    save(this.state);
    return { ok: true, part };
  },
  // Cada level up no freeroam instala uma peça grátis na moto atual.
  tuneForLevel(bikeId, level = 1) {
    const parts = PECAS.filter(p => !this.hasPart(bikeId, p.id));
    if (!parts.length) return null;
    const part = parts[(Math.max(1, Math.floor(level)) - 1) % parts.length];
    return this.install(bikeId, part.id, null, true);
  },
  applyToBike(bikeData, level = 1) {
    const base = { ...bikeData };
    const parts = this.getBikeParts(bikeData.id);
    for (const pid of parts) {
      const part = PECAS.find(p => p.id === pid);
      if (!part) continue;
      if (typeof base[part.stat] === 'number') base[part.stat] += part.delta;
    }
    // Bônus progressivo por nível: cada nível deixa a moto um pouco melhor.
    const step = clamp(Math.floor(Number(level) || 1) - 1, 0, 98);
    if (step > 0) {
      base.maxSpeed = (base.maxSpeed || 0) + step * 0.85;
      base.accel = (base.accel || 0) + step * 0.14;
      base.brake = (base.brake || 0) + step * 0.10;
      base.turn = (base.turn || 0) + step * 0.002;
    }
    return base;
  },
  renderPanel(container, bikeId, bountyApi, onChange, bikeName = bikeId) {
    this.init();
    container.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'tuning-panel';
    wrap.innerHTML = `<div class="tuning-title">Tuning — ${bikeName}</div>`;
    const grid = document.createElement('div');
    grid.className = 'tuning-grid';
    for (const part of PECAS) {
      const installed = this.hasPart(bikeId, part.id);
      const el = document.createElement('div');
      el.className = 'tuning-piece' + (installed ? ' installed' : '');
      el.innerHTML = `
        <img src="${part.svg}" alt="${part.name}">
        <div><div class="name">${part.name}</div><div class="desc">${part.desc} • ${part.cost} bounty</div></div>
        <button ${installed ? 'disabled' : ''}>${installed ? 'OK' : 'Instalar'}</button>`;
      el.querySelector('button').onclick = () => {
        const res = this.install(bikeId, part.id, bountyApi);
        if (res.ok) { onChange?.(res); this.renderPanel(container, bikeId, bountyApi, onChange, bikeName); }
        else if (typeof window !== 'undefined' && window.alert) window.alert(res.reason);
      };
      grid.appendChild(el);
    }
    wrap.appendChild(grid);
    container.appendChild(wrap);
  }
};

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const bikeIds = new Set(BIKE_DATA.map(b => b.id));
    const partIds = new Set(PECAS.map(p => p.id));
    const clean = {};
    for (const [bikeId, list] of Object.entries(raw)) {
      if (!bikeIds.has(bikeId) || !Array.isArray(list)) continue;
      clean[bikeId] = [...new Set(list.filter(id => partIds.has(id)))];
    }
    return clean;
  } catch { return {}; }
}
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

export default Tuning;
