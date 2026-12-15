// Garagem persistente: motos compradas e moto selecionada em localStorage.
// Chave separada do bounty (gf_bounty) e da carreira (gf_career_v1).
export const GARAGE_KEY = 'gf_garage_v1';

export function loadGarage() {
  try {
    const raw = localStorage.getItem(GARAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    return {
      unlocked: Array.isArray(data.unlocked)
        ? data.unlocked.filter(id => typeof id === 'string')
        : null,
      selected: Number.isFinite(data.selected) ? Math.max(0, Math.floor(data.selected)) : null
    };
  } catch {
    return null;
  }
}

export function saveGarage(unlockedIds, selectedIndex) {
  try {
    localStorage.setItem(GARAGE_KEY, JSON.stringify({
      unlocked: [...unlockedIds],
      selected: Math.max(0, Math.floor(selectedIndex || 0)),
      updatedAt: Date.now()
    }));
  } catch {
    // armazenamento indisponível (modo privado): o jogo continua sem salvar
  }
}
