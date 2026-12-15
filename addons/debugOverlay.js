// Overlay de debug leve (FPS, wanted, velocidade)
export default {
  name: 'debugOverlay',
  init(game) {
    this.el = document.createElement('div');
    this.el.style.cssText = 'position:fixed;left:14px;bottom:210px;z-index:30;color:#0f0;background:rgba(0,0,0,.45);padding:6px 8px;font:12px monospace;border-radius:6px;display:none';
    document.body.appendChild(this.el);
    this.visible = false;
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F3') { this.visible = !this.visible; this.el.style.display = this.visible ? 'block' : 'none'; }
    });
  },
  update(game) {
    if (!this.visible) return;
    const p = game.player;
    const speed = p ? Math.round(Math.abs(p.onFoot ? (p.footSpeed||0) : p.speed) * 3.6) : 0;
    this.el.textContent = `FPS:${game.fps||0} | Wanted:${game.police?.wantedLevel||0}★ | Cars:${game.police?.cars?.length||0} | ${speed}km/h | ${p?.onFoot?'A pé':'Moto'}`;
  },
  dispose() { this.el?.remove(); }
};
