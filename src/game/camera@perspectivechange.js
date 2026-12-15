// camera@perspectivechange.js — troca e reconhecimento de perspectiva.
// C cicla 0 -> 1 -> 2 -> 0; V alterna primeira pessoa. A sincronização aqui
// impede que os braços da primeira pessoa fiquem visíveis na terceira.

import { isPrimaryView, syncPrimaryView } from './primary@perspective.js';
import { isThirdView, syncThirdView } from './third@perspective.js';

export const CAMERA_MODE_COUNT = 3;

export function clampCameraMode(n) {
  return Math.max(0, Math.min(CAMERA_MODE_COUNT - 1, Math.floor(Number(n) || 0)));
}

export function cameraKey(player) {
  return isPrimaryView(player) ? 'primary' : `${player.camMode}:${player.onFoot ? 'foot' : 'bike'}`;
}

export function syncCameraPerspective(player, camera) {
  if (!player) return { primary: false, third: false, modeChanged: false, key: '' };
  const key = cameraKey(player);
  const modeChanged = player._lastCameraKey !== key;
  player._lastCameraKey = key;
  const primary = syncPrimaryView(player, camera);
  const third = syncThirdView(player);
  return { primary, third, modeChanged, key };
}

export function setCameraPerspective(player, camera, mode) {
  if (!player) return null;
  player.camMode = clampCameraMode(mode);
  return syncCameraPerspective(player, camera);
}

// Tecla C: perto -> longe -> primeira pessoa -> perto.
export function cycleCameraPerspective(player, camera) {
  if (!player) return null;
  return setCameraPerspective(player, camera, (player.camMode + 1) % CAMERA_MODE_COUNT);
}

// Tecla V: primeira pessoa <-> câmera perto.
export function togglePrimaryPerspective(player, camera) {
  if (!player) return null;
  return setCameraPerspective(player, camera, isPrimaryView(player) ? 0 : 2);
}

export { isPrimaryView, isThirdView };
