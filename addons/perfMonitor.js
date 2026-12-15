// Addon: monitora FPS/lag e avisa quando cair.
export default {
  name: 'perfMonitor',
  init(game) {
    this.samples = [];
    this.warned = 0;
    this.el = document.createElement('div');
    this.el.style.cssText = 'position:fixed;left:14px;bottom:14px;color:#0f0;background:rgba(0,0,0,.45);padding:4px 8px;font:12px monospace;border-radius:6px;z-index:50;pointer-events:none';
    document.body.appendChild(this.el);
    game._perf = this;
  },
  update(game, dt) {
    const fps = 1 / Math.max(dt, 0.0001);
    this.samples.push(fps);
    if (this.samples.length > 60) this.samples.shift();
    const avg = this.samples.reduce((a,b)=>a+b,0) / this.samples.length;
    this.el.textContent = `FPS ${avg.toFixed(0)} | objs ${game.scene?.children?.length ?? 0}`;
    this.el.style.color = avg < 30 ? '#ff5252' : avg < 50 ? '#ffd54f' : '#7CFC90';
    this.warned -= dt;
    if (avg < 25 && this.warned <= 0) {
      this.warned = 8;
      console.warn('[perfMonitor] Lag detectado, FPS médio:', avg.toFixed(1));
      if (window.VibeCoding) window.VibeCoding.log('warn', 'Lag detectado', { fps: +avg.toFixed(1) });
    }
  },
  dispose() { this.el?.remove(); }
};
