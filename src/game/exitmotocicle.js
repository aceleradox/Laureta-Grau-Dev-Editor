// Controle de saída da moto e movimentação livre a pé
import { createRagdollState } from './ragdoll@keyframe.js';

export function canExitMotorcycle(player) {
  if (!player) return false;
  if (player.onFoot) return false;
  if (player.knockdown > 0) return false;
  const speedKmh = Math.abs(player.speed || 0) * 3.6;
  return speedKmh < 18;
}

export function exitMotorcycle(player) {
  if (!canExitMotorcycle(player)) return { ok: false, reason: 'Pare a moto para descer' };
  // estaciona a moto no mundo
  player.parkedBike = {
    pos: player.group.position.clone(),
    yaw: player.yaw
  };
  if (player.bikePivot && player.bikePivot.parent === player.group) {
    player.group.remove(player.bikePivot);
    player.scene.add(player.bikePivot);
    player.bikePivot.position.copy(player.parkedBike.pos);
    player.bikePivot.rotation.set(-player.wheelie || 0, player.yaw, 0);
  }
  player.onFoot = true;
  player.riderOnFoot.visible = true;
  if (player.rider) player.rider.visible = false;
  player.speed = 0; player.vx = 0; player.vz = 0; player.footSpeed = 0;
  // Saída estilo GTA IV: o piloto salta e rola no chão (ragdoll@keyframe.js).
  if (player.animations?.ragdoll !== false && player.physics?.dismountRagdoll !== false) {
    const side = (Math.random() < 0.5 ? -1 : 1);
    player.ragdoll = createRagdollState('exit', { side, force: 0.85 });
    player.knockdown = Math.max(player.knockdown || 0, player.ragdoll.duration);
    player.vx = Math.sin(player.yaw) * 2.5 + side * 1.5;
    player.vz = Math.cos(player.yaw) * 2.5;
  }
  return { ok: true };
}

export function enterMotorcycle(player) {
  if (!player || !player.onFoot) return { ok: false, reason: 'Já está na moto' };
  if (player.knockdown > 0) return { ok: false, reason: 'Aguarde levantar' };
  // precisa estar perto da moto estacionada
  if (player.parkedBike && player.bikePivot) {
    const dx = player.group.position.x - player.parkedBike.pos.x;
    const dz = player.group.position.z - player.parkedBike.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 4.5) return { ok: false, reason: 'Volte até a moto para subir' };
    // reanexa
    if (player.bikePivot.parent === player.scene) player.scene.remove(player.bikePivot);
    player.group.add(player.bikePivot);
    player.bikePivot.position.set(0, 0, 0);
    player.bikePivot.rotation.set(0, 0, 0);
    player.group.position.copy(player.parkedBike.pos);
    player.yaw = player.parkedBike.yaw;
  }
  player.onFoot = false;
  player.ragdoll = null;
  player.bikeCrash = null;
  player.jump = null;
  player.grab = null;
  player.grabData = null;
  player.riderOnFoot.position.set(0, 0, 0);
  player.riderOnFoot.rotation.set(0, 0, 0);
  player.riderOnFoot.visible = false;
  player.bikePivot.visible = true;
  if (player.rider) player.rider.visible = true;
  player.speed = 0; player.footSpeed = 0; player.vx = 0; player.vz = 0;
  return { ok: true };
}

export function toggleMotorcycle(player) {
  if (!player) return { ok: false, reason: 'Player inválido' };
  if (player.hidden) {
    player.hidden = false;
    player.group.visible = true;
    return { ok: true, action: 'unhide' };
  }
  if (player.onFoot) return { ...enterMotorcycle(player), action: 'enter' };
  return { ...exitMotorcycle(player), action: 'exit' };
}
