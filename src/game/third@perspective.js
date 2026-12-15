// third@perspective.js — terceira pessoa (câmera perto/longe).
// Aqui só vive o que é exclusivo da visão em terceira pessoa: piloto visível e blur leve ao acelerar.

import { isPrimaryView } from './primary@perspective.js';

export function isThirdView(player) {
  return !!player && !isPrimaryView(player);
}

export function syncThirdView(player) {
  if (!player) return false;
  const third = isThirdView(player);

  // O piloto da moto aparece na terceira pessoa; some na primeira e quando está a pé.
  if (player.rider) player.rider.visible = third && !player.onFoot;
  if (player.riderOnFoot) player.riderOnFoot.visible = !!player.onFoot;
  return third;
}

// Blur leve somente ao acelerar (Shift + frente) em terceira pessoa.
export function shouldSpeedBlur(player, input) {
  if (!input || !isThirdView(player) || player.onFoot) return false;
  return !!input.forward && !!input.boost && Math.abs(player.speed || 0) > 3;
}
