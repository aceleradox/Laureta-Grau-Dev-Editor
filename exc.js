// exc.js - sistema de pausa com menu
export const PauseSystem = {
  paused: false,
  overlay: null,
  callbacks: {},
  init(callbacks = {}) {
    this.callbacks = { ...this.callbacks, ...callbacks };
    if (this.overlay) {
      this._bindButtons();
      return;
    }
    const el = document.createElement('div');
    el.id = 'pause-overlay';
    el.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,.62);color:#fff;align-items:center;justify-content:center;z-index:999;font-family:Arial,sans-serif;';
    el.innerHTML = `
      <div style="background:rgba(20,24,30,.95);border:1px solid rgba(255,255,255,.12);padding:28px;border-radius:14px;min-width:320px;text-align:center;">
        <h1 style="margin:0 0 8px;font-size:42px;letter-spacing:2px;">PAUSADO</h1>
        <p style="margin:0 0 18px;opacity:.8">Laureta Grau</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button id="pause-resume" style="padding:12px;border:0;border-radius:8px;background:#ffb300;color:#111;font-weight:700;cursor:pointer;">Continuar</button>
          <button id="pause-restart" style="padding:12px;border:0;border-radius:8px;background:#fff;color:#111;font-weight:700;cursor:pointer;">Reiniciar</button>
          <button id="pause-menu" style="padding:12px;border:0;border-radius:8px;background:#444;color:#fff;font-weight:700;cursor:pointer;">Menu Principal</button>
        </div>
        <p style="margin-top:14px;font-size:12px;opacity:.65">ESC/P para continuar</p>
      </div>`;
    document.body.appendChild(el);
    this.overlay = el;
    this._bindButtons();
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.callbacks.onToggle && this.callbacks.onToggle() === false) return;
        this.toggle();
      }
    });
  },
  _bindButtons() {
    const byId = (id) => this.overlay?.querySelector('#' + id);
    byId('pause-resume')?.addEventListener('click', () => this.setPaused(false));
    byId('pause-restart')?.addEventListener('click', () => { this.setPaused(false); this.callbacks.onRestart?.(); });
    byId('pause-menu')?.addEventListener('click', () => { this.setPaused(false); this.callbacks.onMenu?.(); });
  },
  toggle() { this.setPaused(!this.paused); },
  setPaused(v) {
    this.paused = !!v;
    if (this.overlay) this.overlay.style.display = this.paused ? 'flex' : 'none';
    document.body.style.cursor = this.paused ? 'default' : 'none';
    if (!this.paused) {
      const canvas = document.querySelector('canvas');
      if (canvas && canvas.requestPointerLock) {
        try {
          const lock = canvas.requestPointerLock();
          if (lock && typeof lock.catch === 'function') lock.catch(() => {});
        } catch {}
      }
    } else if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  },
  isPaused() { return this.paused; }
};