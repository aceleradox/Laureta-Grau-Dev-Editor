import * as THREE from 'three';
import { initLaureta, config } from '../../laureta.js';
import { World } from './world.js';
import { Player } from './player.js';
import { PoliceSystem } from './police.js';
import { UI } from './ui.js';
import { WORLD, unitsToKmh } from './constants.js';
import { PauseSystem } from '../../exc.js';
import { VibeCoding } from '../../addons/vibecoding.js';
import { detectGraphicsCompatibility, applyGraphicsPreset } from './graphicsCompat.js';
import { createLensflare } from '../efeitos/lensflare.js';

export async function startGame() {
  const { scene, camera, renderer } = await initLaureta();
  const compat = detectGraphicsCompatibility();
  applyGraphicsPreset(renderer, scene, config, compat.settings);
  VibeCoding.log('info', 'Compatibilidade gráfica', compat);

  // Lighting tweak
  scene.fog = new THREE.Fog(0x87ceeb, 30, compat.settings.renderDistance);
  scene.background = new THREE.Color(0x87ceeb);

  // Lensflare
  try { scene.add(createLensflare()); } catch (e) { VibeCoding.log('warn', 'Lensflare falhou', String(e)); }

  const world = new World(scene);
  const player = new Player(scene, world);
  const police = new PoliceSystem(scene, world);
  police.setMaxCars(compat.settings.police || 12);
  const ui = new UI();
  PauseSystem.init();

  // initial spawn on a road
  if (world.spawnPoints.length) {
    const sp = world.spawnPoints[Math.floor(world.spawnPoints.length / 2)];
    player.group.position.set(sp.x, 0, sp.z);
  }

  const input = { forward:false, back:false, left:false, right:false, brake:false, boost:false, wheelie:false };
  const keys = new Set();

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'KeyC') { player.camMode = (player.camMode + 1) % 2; ui.showMessage(player.camMode ? 'Câmera longe' : 'Câmera perto', 900); }
    if (e.code === 'KeyR') { player.reset(player.group.position.clone()); ui.showMessage('Moto resetada', 900); }
    if (e.code >= 'Digit1' && e.code <= 'Digit7') {
      const idx = parseInt(e.code.slice(-1), 10) - 1;
      const ok = player.setBike(idx);
      ui.showMessage(ok ? `Moto: ${player.bike.name}` : `Moto bloqueada: ${player.bikes[idx].name}`, 1200);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  renderer.domElement.addEventListener('click', () => {
    if (!PauseSystem.isPaused()) renderer.domElement.requestPointerLock();
  });

  function syncInput() {
    input.forward = keys.has('KeyW') || keys.has('ArrowUp');
    input.back = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.brake = keys.has('Space');
    input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.wheelie = keys.has('KeyE');
  }

  let radarMsg = 'OK';
  let radarTimer = 0;
  function checkSpeedCameras() {
    radarTimer -= clockDelta;
    if (radarTimer <= 0 && radarMsg !== 'OK') radarMsg = 'OK';
    const p = player.group.position;
    const speedKmh = unitsToKmh(Math.abs(player.speed));
    for (const cam of world.speedCameras) {
      const dx = p.x - cam.x, dz = p.z - cam.z;
      if (dx*dx + dz*dz < cam.radius * cam.radius) {
        if (cam.cooldown <= 0 && speedKmh > WORLD.speedCameraLimit) {
          cam.cooldown = 4;
          const res = police.addWanted(1, 'pardal');
          radarMsg = `MULTADO ${Math.round(speedKmh)}km/h`;
          radarTimer = 3;
          ui.showMessage(`PARDAL! +1 estrela (${res.level}★)`, 2000);
          VibeCoding.log('warn', 'Pardal disparou', { speedKmh: Math.round(speedKmh), wanted: res.level });
          const unlocked = player.unlockByWanted(res.level);
          if (unlocked) ui.showMessage(`Moto desbloqueada: ${unlocked}`, 2200);
        } else if (cam.cooldown <= 0) {
          cam.cooldown = 2;
          radarMsg = `${Math.round(speedKmh)}km/h`;
          radarTimer = 1.2;
        }
      }
    }
  }

  // expose for debug / MCP
  const game = { scene, camera, renderer, world, player, police, ui, compat, paused: false, fps: 0 };
  window.__GAME__ = game;
  VibeCoding.initAddons(game);

  ui.showMessage('Clique para jogar • WASD para pilotar', 2600);

  let last = performance.now();
  let accFps = 0, fpsFrames = 0, fpsTime = 0;
  let clockDelta = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    clockDelta = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (PauseSystem.isPaused()) {
      renderer.render(scene, camera);
      return;
    }

    syncInput();
    world.update(clockDelta);
    player.update(clockDelta, input);
    checkSpeedCameras();
    police.update(clockDelta, player, ui);

    // unlock bikes by wanted progression
    const unlocked = player.unlockByWanted(police.wantedLevel);
    if (unlocked) ui.showMessage(`Moto desbloqueada: ${unlocked}`, 2200);

    player.updateCamera(camera, clockDelta);
    ui.updateHUD({
      speed: Math.abs(player.speed),
      bikeName: player.bike.name,
      wanted: police.wantedLevel,
      radar: radarMsg
    });
    ui.drawMinimap(player, police.cars, world);
    VibeCoding.update(game, clockDelta);

    // fps
    fpsTime += clockDelta; fpsFrames++;
    if (fpsTime >= 1) { game.fps = fpsFrames; fpsFrames = 0; fpsTime = 0; }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
