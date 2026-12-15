// camera@cam.js — posição/rotação da câmera.
// Nunca usa a câmera anterior como entrada do próximo frame (sem tremedeira).
// A decisão primeira/terceira pessoa vem de primary@perspective.js.

import { clamp } from './constants.js';
import { isPrimaryView } from './primary@perspective.js';

export function updateCameraTransform(player, camera, dt, modeChanged = false) {
  const step = Math.max(0, Math.min(dt || 0, 0.05));
  const primary = isPrimaryView(player);
  player.cameraYaw = clamp(player.cameraYaw || 0, -Math.PI * 2, Math.PI * 2);
  const viewYaw = player.yaw + player.cameraYaw;
  const p = player.group.position;
  const fx = Math.sin(viewYaw), fz = Math.cos(viewYaw);
  const targetPos = player._camTargetPos;
  const targetLook = player._camTargetLook;

  if (primary) {
    // Vlog: câmera e braços seguem a moto (empinada/leans), então a mão não solta do guidão.
    const posC = Math.cos(player.yaw), posS = Math.sin(player.yaw);
    const lookC = Math.cos(viewYaw), lookS = Math.sin(viewYaw);
    const localPos = player._camLocalPos.set(0, 1.92, 0.32);
    const localLook = player._camLocalLook.set(0, 1.82, 18);
    if (player.bikePivot) {
      localPos.applyEuler(player.bikePivot.rotation);
      localLook.applyEuler(player.bikePivot.rotation);
    }
    targetPos.set(
      p.x + localPos.x * posC + localPos.z * posS,
      p.y + localPos.y,
      p.z - localPos.x * posS + localPos.z * posC
    );
    targetLook.set(
      p.x + localLook.x * lookC + localLook.z * lookS,
      p.y + localLook.y,
      p.z - localLook.x * lookS + localLook.z * lookC
    );
    // Cabeça presa ao corpo: sem atraso, a mão nunca "solta" do guidão ao acelerar.
    player._camPos.copy(targetPos);
    player._camLook.copy(targetLook);
  } else {
    const dist = player.onFoot ? 7 : (player.camMode === 0 ? 9 : 14);
    const height = player.onFoot ? 3.5 : (player.camMode === 0 ? 4.5 : 7);
    const lookAhead = player.onFoot ? 2 : 4;
    targetPos.set(p.x - fx * dist, p.y + height, p.z - fz * dist);
    targetLook.set(
      p.x + fx * lookAhead * 0.55,
      p.y + (player.onFoot ? 1.2 : 1.6),
      p.z + fz * lookAhead * 0.55
    );
    const posAlpha = modeChanged ? 1 : 1 - Math.pow(0.002, step);
    const lookAlpha = modeChanged ? 1 : 1 - Math.pow(0.001, step);
    player._camPos.lerp(targetPos, posAlpha);
    player._camLook.lerp(targetLook, lookAlpha);
  }

  camera.position.copy(player._camPos);
  camera.up.set(0, 1, 0);
  camera.lookAt(player._camLook);
}
