// jobCheckpoints.js — checkpoints persistentes por emprego/modo.
// Cada emprego tem uma pasta com progress.json em objectives/checkpoints/.
// O JSON é o modelo inicial; o progresso do jogador fica em localStorage e
// nunca é apagado ao iniciar o próximo checkpoint.
import { SAVE_KEYS, loadSave, writeSave } from './persistent.js';

const BASE_URL = new URL('../../objectives/checkpoints/', import.meta.url);

function fresh(id) {
  return { id, version: 1, index: 0, completed: [], visited: [], total: 0, label: '', updatedAt: null };
}

export class JobCheckpointStore {
  constructor() {
    this.states = new Map();
    this.templates = new Map();
  }

  async init(ids = []) {
    const unique = [...new Set(ids.filter(Boolean))];
    await Promise.all(unique.map(id => this._loadTemplate(id)));
    const saved = loadSave(SAVE_KEYS.jobCheckpoints, {}) || {};
    for (const id of unique) {
      const base = this.templates.get(id) || fresh(id);
      const stored = saved[id] || {};
      this.states.set(id, {
        ...base,
        ...stored,
        id,
        completed: Array.isArray(stored.completed) && stored.completed.length
          ? stored.completed
          : (Array.isArray(base.completed) ? [...base.completed] : []),
        visited: Array.isArray(stored.visited) && stored.visited.length
          ? stored.visited
          : (Array.isArray(base.visited) ? [...base.visited] : []),
        index: Number.isFinite(Number(stored.index)) ? Number(stored.index) : (Number(base.index) || 0)
      });
    }
    return this;
  }

  async _loadTemplate(id) {
    if (this.templates.has(id)) return;
    let data = fresh(id);
    try {
      // Sanitiza o id: apenas letras, números, hífen e underscore.
      const safe = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
      const url = new URL(`${safe}/progress.json`, BASE_URL);
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) data = { ...data, ...(await res.json()) };
    } catch {
      // Sem fetch (arquivo local/file://) o sistema ainda funciona com o padrão.
    }
    this.templates.set(id, data);
  }

  _persist() {
    const out = {};
    for (const [id, state] of this.states) out[id] = state;
    writeSave(SAVE_KEYS.jobCheckpoints, out);
  }

  get(id) {
    if (!id) return fresh('none');
    if (!this.states.has(id)) this.states.set(id, this.templates.get(id) || fresh(id));
    return this.states.get(id);
  }

  isDone(id, key) {
    if (!id || !key) return false;
    const state = this.get(id);
    return state.completed.includes(String(key));
  }

  /** Marca um checkpoint. Não apaga os anteriores. */
  mark(id, key, label = '') {
    if (!id || !key) return this.get(id);
    const state = this.get(id);
    const marker = String(key);
    if (!state.completed.includes(marker)) state.completed.push(marker);
    state.index = Math.max(state.index, state.completed.length - 1);
    if (label) state.label = label;
    state.updatedAt = Date.now();
    this._persist();
    return state;
  }

  setTotal(id, total) {
    const state = this.get(id);
    state.total = Math.max(0, Math.round(Number(total) || 0));
    this._persist();
    return state;
  }

  reset(id) {
    const state = fresh(id);
    this.states.set(id, state);
    this._persist();
    return state;
  }

  /** Chegou no posto: guarda o ponto sem contar como tarefa concluída. */
  visit(id, key, label = '') {
    if (!id || !key) return this.get(id);
    const state = this.get(id);
    if (!Array.isArray(state.visited)) state.visited = [];
    const marker = String(key);
    if (!state.visited.includes(marker)) {
      state.visited.push(marker);
      state.updatedAt = Date.now();
      this._persist();
    }
    if (label) state.label = label;
    return state;
  }

  isVisited(id, key) {
    if (!id || !key) return false;
    const state = this.get(id);
    return Array.isArray(state.visited) && state.visited.includes(String(key));
  }

  /** Usado pelo HUD/minimapa para desenhar os checkpoints já salvos. */
  completedKeys(id) {
    return [...(this.get(id).completed || [])];
  }
}

export const jobCheckpoints = new JobCheckpointStore();
export default jobCheckpoints;
