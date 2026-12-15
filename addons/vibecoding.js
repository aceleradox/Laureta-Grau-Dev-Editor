// addons/vibecoding.js
// Base para addons criados pela IA durante vibecoding.
// A IA deve criar addons aqui quando precisar corrigir bugs, melhorar desempenho,
// adicionar sistemas temporários ou elevar o nível do jogo.
// Convenção: cada addon exporta default { name, init(game), update?(game,dt), dispose?(game) }

export const VibeCoding = {
  enabled: true,
  logs: [],
  max: 300,
  addons: [],
  log(type, message, data = null) {
    if (!this.enabled) return;
    const entry = { ts: new Date().toISOString(), type, message, data };
    this.logs.push(entry);
    if (this.logs.length > this.max) this.logs.shift();
    const fn = type === 'error' ? console.error : type === 'warn' ? console.warn : console.log;
    fn(`[VibeCoding:${type}]`, message, data ?? '');
  },
  register(addon) {
    if (!addon || !addon.name) return false;
    // Qualidade é manual: bloqueia qualquer tentativa de reintroduzir auto quality.
    if (addon.name === 'autoQuality' || addon.name === 'lagReductor') return false;
    if (this.addons.some(a => a.name === addon.name)) return false;
    this.addons.push(addon);
    this.log('info', `Addon registrado: ${addon.name}`);
    return true;
  },
  async initAddons(game) {
    // Carrega addons/index.js se existir (lista gerenciada pela IA)
    try {
      const mod = await import('./index.js');
      const list = mod.default || mod.addons || [];
      for (const a of list) this.register(a);
    } catch (e) {
      // Sem index.js ainda - normal
    }
    for (const a of this.addons) {
      try { await a.init?.(game); this.log('info', `Addon iniciado: ${a.name}`); }
      catch (e) { this.log('error', `Falha init addon ${a.name}`, String(e)); }
    }
  },
  update(game, dt) {
    for (const a of this.addons) {
      try { a.update?.(game, dt); } catch (e) { this.log('error', `Falha update addon ${a.name}`, String(e)); }
    }
  },
  snapshot(game) {
    try {
      return {
        player: game?.player ? {
          x: +game.player.group.position.x.toFixed(2),
          y: +game.player.group.position.y.toFixed(2),
          z: +game.player.group.position.z.toFixed(2),
          speed: +game.player.speed.toFixed(2),
          bike: game.player.bike?.name,
          wanted: game.police?.wantedLevel ?? 0,
        } : null,
        police: game?.police?.cars?.length ?? 0,
        paused: !!game?.paused,
        fps: game?.fps ?? null,
        addons: this.addons.map(a => a.name),
      };
    } catch (e) {
      return { error: String(e) };
    }
  }
};

if (typeof window !== 'undefined') window.VibeCoding = VibeCoding;
