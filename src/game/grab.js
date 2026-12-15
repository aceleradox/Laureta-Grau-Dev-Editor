// grab.js — detecção de bordas e subida em telhado de casa/prédio baixo.
// O jogador a pé aperta Espaço perto da parede: o keyframe faz o "vault".
import { createGrabState, sampleGrab, lerp } from './grab@keyframe.js';

const REACH = 2.4;       // distância máxima até a borda
const MAX_CLIMB = 5.4;   // altura máxima que o personagem alcança
const INSET = 1.15;      // quanto entra no telhado depois de subir

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export class GrabSystem {
  constructor(world) {
    this.world = world;
  }

  // Encontra a borda mais próxima de um colisor escalável.
  findLedge(player) {
    const world = this.world;
    if (!world?.colliders || !player?.group) return null;
    const px = player.group.position.x;
    const pz = player.group.position.z;
    const py = player.y || 0;
    let best = null;
    let bestScore = Infinity;

    for (const c of world.colliders) {
      if (!c.climbable) continue;
      const top = Number(c.roofY || c.h || 0);
      const dh = top - py;
      if (dh < 0.35 || dh > MAX_CLIMB) continue;
      const minX = c.x - c.w / 2, maxX = c.x + c.w / 2;
      const minZ = c.z - c.d / 2, maxZ = c.z + c.d / 2;
      const nx = clamp(px, minX, maxX);
      const nz = clamp(pz, minZ, maxZ);
      const dx = px - nx, dz = pz - nz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08 || dist > REACH) continue;
      const score = dist + Math.abs(dh) * 0.08;
      if (score >= bestScore) continue;
      bestScore = score;
      const ux = dx / dist, uz = dz / dist; // aponta para fora; para dentro é -ux/-uz
      best = {
        collider: c,
        fromX: px, fromZ: pz, fromY: py,
        edgeX: nx, edgeZ: nz,
        targetX: clamp(nx - ux * INSET, minX + 0.7, maxX - 0.7),
        targetZ: clamp(nz - uz * INSET, minZ + 0.7, maxZ - 0.7),
        top
      };
    }
    return best;
  }

  start(player, ledge) {
    if (!player || !ledge) return false;
    player.grab = createGrabState(0.95 + Math.min(0.45, (ledge.top - ledge.fromY) * 0.08));
    player.grabData = ledge;
    player.grabCooldown = 0.75;
    player.ragdoll = null;
    player.knockdown = 0;
    player.vx = 0; player.vz = 0; player.vy = 0;
    player.footSpeed = 0;
    player.onGround = false;
    player.yaw = Math.atan2(ledge.targetX - ledge.edgeX, ledge.targetZ - ledge.edgeZ);
    return true;
  }

  update(player, dt) {
    if (!player?.grab || !player.grabData) return false;
    const ledge = player.grabData;
    const pose = sampleGrab(player.grab, dt);
    if (!pose) return false;

    const slide = clamp(pose.slide ?? 0, 0, 1);
    const lift = clamp(pose.lift ?? 0, 0, 1);
    player.group.position.x = lerp(ledge.fromX, ledge.edgeX, slide);
    player.group.position.z = lerp(ledge.fromZ, ledge.edgeZ, slide);
    player.y = lerp(ledge.fromY, ledge.top, lift);
    player.group.position.y = player.y;
    player.group.rotation.y = player.yaw;

    if (player.riderOnFoot) {
      player.riderOnFoot.position.y = pose.crouch || 0;
      player.riderOnFoot.rotation.set((pose.pitch || 0) * 0.45, 0, 0);
    }
    if (player.legL) player.legL.rotation.x = pose.legL || 0;
    if (player.legR) player.legR.rotation.x = pose.legR || 0;
    if (player.armL) player.armL.rotation.x = pose.armL || 0;
    if (player.armR) player.armR.rotation.x = pose.armR || 0;

    if (pose.done) {
      player.group.position.x = ledge.targetX;
      player.group.position.z = ledge.targetZ;
      player.y = ledge.top;
      player.group.position.y = player.y;
      player.vy = 0;
      player.onGround = true;
      player.grab = null;
      player.grabData = null;
      if (player.riderOnFoot) {
        player.riderOnFoot.position.y = 0;
        player.riderOnFoot.rotation.set(0, 0, 0);
      }
    }
    return true;
  }
}
