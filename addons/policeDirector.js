// Diretor de polícia: ajusta spawn/pressão conforme wanted 12 estrelas
export default {
  name: 'policeDirector',
  init() { this.t = 0; },
  update(game, dt) {
    this.t += dt;
    const police = game.police;
    const player = game.player;
    if (!police || !player) return;
    // reforço extra em wanted alto se jogador muito rápido
    if (police.wantedLevel >= 8 && this.t > 5) {
      this.t = 0;
      if (police.cars.length < Math.min(18, police.wantedLevel + 4)) {
        police._spawnNear?.(player);
      }
    }
  }
};
