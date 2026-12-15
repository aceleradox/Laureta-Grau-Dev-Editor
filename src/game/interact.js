// interact.js — sistema de interação por proximidade.
// Tecla padrão: G (também aceita E se configurado via setKeys).
// Uso típico em main.js:
//   import { interact } from './interact.js';
//   interact.setTargets([{ id: 'adega', x, z, radius: 5,
//     prompt: 'Abrir cardápio', onInteract: (ctx, target) => abrirCardapio(target) }]);
//   ...
//   interact.update(player.group.position, { ui, missions, player });
//   ui.showInteractPrompt(interact.getPrompt());
//   const used = interact.consume(); // { target, ctx, distance }
//   if (used) used.target.onInteract?.(used.ctx, used.target);

const DEFAULT_KEYS = ['KeyG'];

function normalizeKey(key) {
  const k = String(key || '');
  return k.length === 1 ? k.toLowerCase() : k;
}

function isTypingTarget(el) {
  if (!el || typeof el !== 'object') return false;
  if (el.isContentEditable === true) return true;
  const tag = String(el.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select';
}

function flatDistance2(a, b) {
  const ax = Number(a?.x ?? 0), az = Number(a?.z ?? 0);
  const bx = Number(b?.x ?? 0), bz = Number(b?.z ?? 0);
  const dx = ax - bx, dz = az - bz;
  return dx * dx + dz * dz;
}

export class InteractSystem {
  constructor(options = {}) {
    this.keys = new Set((options.keys || DEFAULT_KEYS).map(normalizeKey));
    this.enabled = options.enabled !== false;
    this.defaultRadius = Number(options.radius) > 0 ? Number(options.radius) : 4.5;
    this.targets = [];
    this.nearest = null;
    this.pending = null;
    this.pressedThisFrame = false;
    this.lastMiss = false;
    this.isBlocked = typeof options.isBlocked === 'function' ? options.isBlocked : () => false;
    this.listening = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
    this.attach();
  }

  attach() {
    if (this.listening || typeof window === 'undefined' || !window.addEventListener) return;
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.listening = true;
  }

  detach() {
    if (!this.listening || typeof window === 'undefined' || !window.removeEventListener) return;
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.listening = false;
  }

  _matches(e) {
    const code = String(e?.code || '');
    const key = normalizeKey(e?.key);
    return this.keys.has(code) || this.keys.has(key);
  }

  _onKeyDown(e) {
    if (!this.enabled || this.isBlocked() || e.repeat || !this._matches(e)) return;
    if (isTypingTarget(e?.target)) return;
    e.preventDefault?.();
    this.pressedThisFrame = true;
  }

  _onKeyUp(e) {
    if (!this._matches(e)) return;
    e.preventDefault?.();
  }

  _onBlur() {
    this.pressedThisFrame = false;
    this.pending = null;
  }

  setKeys(keys) {
    const list = Array.isArray(keys) && keys.length ? keys : DEFAULT_KEYS;
    this.keys = new Set(list.map(normalizeKey));
  }

  setRadius(radius) {
    const r = Number(radius);
    if (Number.isFinite(r) && r > 0) this.defaultRadius = r;
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (!this.enabled) {
      this.nearest = null;
      this.pending = null;
      this.pressedThisFrame = false;
    }
  }

  setBlocked(fn) {
    this.isBlocked = typeof fn === 'function' ? fn : () => false;
  }

  setTargets(targets) {
    this.targets = Array.isArray(targets) ? targets.filter(Boolean) : [];
  }

  register(target) {
    if (!target || typeof target !== 'object') return null;
    if (!target.id) target.id = `target-${this.targets.length + 1}`;
    this.targets.push(target);
    return target;
  }

  unregister(id) {
    const before = this.targets.length;
    this.targets = this.targets.filter(t => t && t.id !== id);
    return before !== this.targets.length;
  }

  clear() {
    this.targets = [];
    this.nearest = null;
    this.pending = null;
  }

  /**
   * Deve ser chamado uma vez por frame com a posição do jogador.
   * @param {{x:number,z:number}} position posição atual (player.group.position serve).
   * @param {object} ctx contexto repassado ao consumo (ui, player, missions, etc.).
   */
  update(position, ctx = {}) {
    if (!this.enabled || this.isBlocked()) {
      this.nearest = null;
      this.pending = null;
      this.pressedThisFrame = false;
      return null;
    }

    let best = null;
    let bestD2 = Infinity;
    for (const target of this.targets) {
      if (!target || target.enabled === false) continue;
      const p = target.position || target;
      const radius = Number(target.radius) > 0 ? Number(target.radius) : this.defaultRadius;
      const d2 = flatDistance2(position, p);
      if (d2 <= radius * radius && d2 < bestD2) {
        best = target;
        bestD2 = d2;
      }
    }

    this.nearest = best;
    this.lastMiss = this.pressedThisFrame && !best;
    if (this.pressedThisFrame && best) {
      this.pending = { target: best, ctx, distance: Math.sqrt(bestD2) };
    }
    this.pressedThisFrame = false;
    return best;
  }

  /** Retorna e limpa o evento de interação do frame (uma vez por tecla). */
  consume() {
    const event = this.pending;
    this.pending = null;
    return event;
  }

  getPrompt() {
    if (!this.nearest || !this.enabled || this.isBlocked()) return '';
    const label = this.nearest.prompt || this.nearest.label || 'Interagir';
    return `[${this.keyLabel()}] ${label}`;
  }

  keyLabel() {
    const first = [...this.keys][0] || 'KeyG';
    return String(first).startsWith('Key') ? String(first).slice(3) : String(first).toUpperCase();
  }

  get nearestTarget() { return this.nearest; }
  get hasPending() { return !!this.pending; }
}

export const interact = new InteractSystem();
export const createInteractSystem = (options = {}) => new InteractSystem(options);
export default interact;
