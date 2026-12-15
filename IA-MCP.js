/**
 * IA-MCP.js - camada MCP/commandos para o DEV Editor do Laureta Grau.
 * Objetivo: IA editar o jogo rápido por API local ou por comandos JS no preview.
 *
 * Uso (Node):
 *   const mcp = require('./IA-MCP.js');
 *   const api = mcp.createEditorMCP({ baseUrl: 'http://localhost:4173' });
 *   await api.list('cities');
 *
 * Uso (browser / preview):
 *   window.LauretaMCP.run("window.__GAME__.police.addWanted(1,'ia')")
 */

const DEFAULT_BASE = 'http://localhost:4173';

function createEditorMCP({ baseUrl = DEFAULT_BASE, fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch indisponível');
  const u = (p) => baseUrl.replace(/\/$/, '') + p;
  async function j(method, path, body) {
    const res = await fetchImpl(u(path), {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }
  return {
    baseUrl,
    health: () => j('GET', '/api/health'),
    listAll: () => j('GET', '/api/data'),
    list: (name) => j('GET', `/api/data/${encodeURIComponent(name)}`),
    save: (name, value) => j('PUT', `/api/data/${encodeURIComponent(name)}`, { value }),
    exportMissions: (value) => j('POST', '/api/export/missions', value ? { value } : {}),
    exportBundle: () => j('POST', '/api/export/bundle'),
    exportGameSub15: (value) => j('POST', '/api/export/game-sub15', value ? { value } : {}),

    // Helpers de alto nível
    async addItem(collection, item) {
      const cur = await this.list(collection);
      const arr = Array.isArray(cur.value) ? cur.value : [];
      arr.push(item);
      await this.save(collection, arr);
      return { ok: true, count: arr.length };
    },
    async updateItem(collection, matcher, patch) {
      const cur = await this.list(collection);
      const arr = Array.isArray(cur.value) ? cur.value : [];
      const idx = arr.findIndex(matcher);
      if (idx < 0) throw new Error('Item não encontrado');
      arr[idx] = { ...arr[idx], ...patch };
      await this.save(collection, arr);
      return { ok: true, index: idx, item: arr[idx] };
    },
    async removeItem(collection, matcher) {
      const cur = await this.list(collection);
      const arr = Array.isArray(cur.value) ? cur.value : [];
      const next = arr.filter((v, i) => !matcher(v, i));
      await this.save(collection, next);
      return { ok: true, removed: arr.length - next.length, count: next.length };
    }
  };
}

// Comandos JS rápidos para o console do jogo (preview).
const engineCommands = {
  help() {
    return [
      "LauretaMCP.run('window.__GAME__.version')",
      "LauretaMCP.run(`window.__GAME__.player.group.position.set(0,0,0)`)",
      "LauretaMCP.run(`window.__GAME__.police.addWanted(2,'ia')`)",
      "LauretaMCP.run(`window.__GAME__.police.reset()`)",
      "LauretaMCP.run(`window.__GAME__.ui.showMessage('ok',1500)`)"
    ];
  },
  run(code) {
    if (typeof code !== 'string' || !code.trim()) throw new Error('Código JS vazio');
    // Executa no contexto atual (preview do jogo). Use com cuidado.
    // eslint-disable-next-line no-eval
    return (0, eval)(code);
  },
  game() { return globalThis.__GAME__ || null; }
};

const LauretaMCP = { createEditorMCP, engine: engineCommands, run: (c) => engineCommands.run(c), help: () => engineCommands.help() };

if (typeof module !== 'undefined') module.exports = LauretaMCP;
if (typeof window !== 'undefined') window.LauretaMCP = LauretaMCP;
