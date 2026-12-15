// primary@perspective.js — primeira pessoa (vlog/moto).
// Aqui só vive o que é exclusivo da visão em primeira pessoa: os braços presos à câmera.

export const PRIMARY_MODE = 2;

export function isPrimaryView(player) {
  return !!player && player.camMode === PRIMARY_MODE && !player.onFoot;
}

export function syncPrimaryView(player, camera) {
  if (!player) return false;
  const primary = isPrimaryView(player);

  if (camera) {
    player.camera = camera;
    if (player.cockpitHands && player.cockpitHands.parent !== camera) {
      camera.add(player.cockpitHands);
    }
  }

  // Mãos/braços existem somente na primeira pessoa. Nunca ficam visíveis na terceira.
  if (player.cockpitHands) player.cockpitHands.visible = primary;
  return primary;
}
