import * as THREE from 'three';
import { initLaureta, config } from '../../laureta.js';
import { World } from './world.js';
import { Player } from './player.js';
import { PoliceSystem } from './police.js';
import { UI } from './ui.js';
import { WORLD, unitsToKmh } from './constants.js';
import { PauseSystem } from '../../exc.js';
import { VibeCoding } from '../../addons/vibecoding.js';
import { detectGraphicsCompatibility, applyGraphicsPreset, getPreset, loadGraphicsSettings, saveGraphicsSettings } from './graphicsCompat.js';
import { createLensflare } from '../efeitos/lensflare.js';
import { GameAudio } from './audio.js';
import { CITIES, getCity, getCityJob, isCityUnlocked, unlockCity, getStorySave, recordStory } from './cities.js';
import {
  GLOBAL_JOBS, getJobsForCity, jobObjective, jobCareerLevel, getJobSave, selectJob,
  recordJobTask, recordJobCompletion, unlockJob, MAX_JOB_LEVEL, jobXpNeeded,
  recordDrink, getDrinkSave, getFixedPoles, recordPoleFix
} from './jobs.js';
import { ArrestSystem } from './arrest.js';
import { TrafficSystem } from './traffic.js';
import { Establishments } from './establishments.js';
import { Tuning } from '../tunning/tunning.js';
import { MissionManager } from './missions.js';
import { interact } from './interact.js';
import { jobCheckpoints } from './jobCheckpoints.js';
import { cardapio } from '../cardapio.js';
import { MODES } from './modes.js';
import { saveGarage } from './garage.js';
import { loadSave, writeSave, SAVE_KEYS } from './persistent.js';
import {
  clampCameraMode,
  setCameraPerspective,
  syncCameraPerspective,
  cycleCameraPerspective,
  togglePrimaryPerspective
} from './camera@perspectivechange.js';
import { shouldSpeedBlur } from './third@perspective.js';
import {
  loadProgression,
  getLevel,
  getModeXp,
  xpNeededForLevel,
  nextAbility,
  unlockedAbilities,
  MODE_ABILITIES,
  MAX_LEVEL
} from './progression.js';
import { loadObjectives, loadCareerProgress, resetCareerProgress } from './objectives.js';
import { loadGameSub15 } from './sub15.js';

// Carrega game.sub15 (export do DEV Editor) antes de inicializar o jogo.
await loadGameSub15();

// Captura console.error/warn do renderer e envia para o IA agent.
// No Electron o electron-main.js já faz isso; na web este é o caminho único.
function installConsoleCapture() {
  // No Electron real o electron-main.js captura pelo webContents; usar window.electronAPI
  // evita confundir o navegador de testes (que também tem "Electron" no User-Agent).
  if (window.__gfConsoleCapture || window.electronAPI?.version) return;
  window.__gfConsoleCapture = true;
  const send = (level, args) => {
    try {
      const message = args.map(a => {
        if (typeof a === 'string') return a;
        try { return JSON.stringify(a); } catch { return String(a); }
      }).join(' ').slice(0, 1200);
      fetch('/api/ia-agent/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'consolelog', level, file: 'renderer', message })
      }).catch(() => {});
    } catch {}
  };
  const originalError = console.error;
  const originalWarn = console.warn;
  console.error = (...args) => { send('error', args); originalError.apply(console, args); };
  console.warn = (...args) => { send('warn', args); originalWarn.apply(console, args); };
  window.addEventListener('error', e => send('error', [e.message, `${e.filename}:${e.lineno}`]));
  window.addEventListener('unhandledrejection', e => send('error', ['unhandledrejection', e.reason]));
}

export async function startGame() {
  installConsoleCapture();
  // laureta.sub15 + compatibilidade já foram resolvidos ANTES do WebGL em initLaureta().
  const { scene, camera, renderer, graphics: resolvedGraphics, compat } = await initLaureta();
  // Câmera entra na cena para os braços do modo vlog (filhos da câmera) serem renderizados.
  if (!camera.parent) scene.add(camera);
  renderer.domElement.id = 'game-canvas';
  let graphics = resolvedGraphics;
  applyGraphicsPreset(renderer, scene, config, graphics, camera);
  VibeCoding.log('info', 'Compatibilidade gráfica', compat, graphics);

  // Natal: disponível só na build itch.io (patch em build-itch.js); WebappWin fica desligado.
  const christmasAvailable = config.christmas?.available === true;
  const christmasDefault = config.christmas?.default === 'on';
  let christmasOn = christmasAvailable ? loadSave(SAVE_KEYS.christmas, christmasDefault) === true : false;
  const writeChristmas = (on) => { christmasOn = !!on; if (christmasAvailable) writeSave(SAVE_KEYS.christmas, christmasOn); };

  // Uma única função monta as opções repassadas para World/vegetação/estabelecimentos.
  function buildWorldOptions() {
    return {
      ...city,
      worldDetail: graphics.worldDetail,
      detail: graphics.worldDetail,
      vegetation: graphics.vegetationDetail ?? graphics.worldDetail,
      treeDensity: graphics.treeDensity ?? 1,
      bushDensity: graphics.bushDensity ?? 1,
      grassDensity: graphics.grassDensity ?? 1,
      windEvery: graphics.windEvery ?? 2,
      poleLights: graphics.poleLights === true,
      storeDetail: graphics.storeDetail ?? 0.5,
      establishments: graphics.establishments ?? 12,
      christmas: christmasOn
    };
  }
  let worldOptionsKey = '';

  // Qualidade é 100% manual: nenhum sistema altera preset/resolução conforme FPS.

  // Repassa física/animações do laureta.sub15 para o Player.
  function configurePlayer(p) {
    if (!p) return;
    p.rampJump = graphics.rampJump !== false;
    p.camMode = clampCameraMode(graphics.cameraMode || 0);
    p.animations = {
      run: graphics.runAnimation !== false,
      jump: graphics.jumpAnimation !== false,
      ragdoll: graphics.ragdoll !== false,
      grabClimb: graphics.grabClimb !== false
    };
    p.physics = {
      softCollision: graphics.softCollision !== false,
      collisionRagdoll: graphics.collisionRagdoll === true,
      dismountRagdoll: graphics.dismountRagdoll !== false
    };
  }

  // Desbloqueios já conquistados ficam salvos (nível de emprego 1..100 e modo normal).
  const startupLevel = getLevel('normal');
  const startupJobLevel = jobCareerLevel();
  if (startupLevel >= 12 || startupJobLevel >= 12) unlockCity('congresso-nacional');
  if (startupJobLevel >= 3) unlockJob('eletricista');
  if (startupJobLevel >= 8) unlockJob('policial');
  const savedCityId = localStorage.getItem('gf_city') || 'samambaia';
  // Congresso começa bloqueado: se um save antigo apontar para ele sem unlock, volta ao início.
  let currentCityId = isCityUnlocked(getCity(savedCityId), startupLevel) ? savedCityId : 'samambaia';
  let city = getCity(currentCityId);

  const applyFogSettings = () => {
    scene.fog = graphics.fog === false
      ? null
      : new THREE.Fog(city.fog, graphics.fogNear ?? 30, graphics.renderDistance);
  };
  applyFogSettings();
  scene.background = new THREE.Color(city.sky);

  if (graphics.lensflare) {
    try { scene.add(createLensflare()); } catch (e) { VibeCoding.log('warn', 'Lensflare falhou', String(e)); }
  }

  let worldOptions = buildWorldOptions();
  worldOptionsKey = JSON.stringify(worldOptions);
  let world = new World(scene, worldOptions);
  let player = new Player(scene, world);
  configurePlayer(player);
  syncCameraPerspective(player, camera);
  let police = new PoliceSystem(scene, world);
  police.setMaxCars(graphics.police ?? compat.settings.police ?? 4);
  let traffic = new TrafficSystem(scene, world, graphics.traffic || 8, { pedestrianDetail: graphics.pedestrianDetail ?? 1 });
  let establishments = new Establishments(scene, world);
  const arrest = new ArrestSystem(scene);
  const ui = new UI();
  const audio = new GameAudio();
  const interaction = interact;
  interaction.setRadius(4.6);
  // Rádio só toca depois que o jogador ligar explicitamente nas opções.
  const radioAllowed = () => {
    try { return localStorage.getItem('gf_radio_optin') === 'on'; } catch { return false; }
  };
  const keys = new Set();
  let mouseLook = false;
  let rightMouseDown = false;
  PauseSystem.init({
    onToggle: () => {
      keys.clear();
      rightMouseDown = false;
      if (menuOpen || gameOver) return false;
      return true;
    },
    onRestart: () => { restartGame(); },
    onMenu: () => { gameOverEl.classList.add('hidden'); gameOver = false; openMenu(); }
  });

  let bounty = parseInt(localStorage.getItem('gf_bounty') || '0', 10) || 0;
  const saveBounty = () => localStorage.setItem('gf_bounty', String(bounty));
  const addBounty = (n, reason) => { bounty += n; saveBounty(); ui.showMessage(`+${n} Bounty${reason ? ` (${reason})` : ''}`, 1400); };
  const spendBounty = (n) => { if (bounty < n) return false; bounty -= n; saveBounty(); return true; };

  // Menu
  const menuOverlay = document.getElementById('menu-overlay');
  const menuMain = document.getElementById('menu-main');
  const menuBikes = document.getElementById('menu-bikes');
  const menuOptions = document.getElementById('menu-options');
  const menuCity = document.getElementById('menu-city');
  const menuBountyEl = document.getElementById('menu-bounty');
  const menuGarageCountEl = document.getElementById('menu-garage-count');
  const menuGarageBikeEl = document.getElementById('menu-garage-bike');
  const menuModes = document.getElementById('menu-modes');
  const menuCareer = document.getElementById('menu-career');
  const menuJobs = document.getElementById('menu-jobs');
  const gameOverEl = document.getElementById('game-over');
  const gameOverReason = document.getElementById('game-over-reason');
  const gameOverBounty = document.getElementById('game-over-bounty');
  const missionResultEl = document.getElementById('mission-result');
  const missionResultTitle = document.getElementById('mission-result-title');
  const missionResultText = document.getElementById('mission-result-text');
  const btnMissionNext = document.getElementById('btn-mission-next');

  let gameStarted = false;
  let menuOpen = true;
  let gameOver = false;
  let missionResultOpen = false;
  // Declarados antes de missions.init(): resetRunForMode() pode ser chamado durante a inicialização.
  let prevWanted = 0;
  let radarMsg = 'OK';
  let missions = null;
  let currentModeId = 'normal';
  let currentObjective = null;
  let careerProgress = loadCareerProgress();

  // G abre o cardápio só quando não há ação de emprego/assalto em andamento.
  interaction.setBlocked(() => gameOver || menuOpen || missionResultOpen || PauseSystem.isPaused()
    || cardapio.isOpen() || !player?.onFoot
    || !!missions?.job
    || (!!missions?.running && ['assalto', 'historia'].includes(missions.playMode)));

  function refreshInteractTargets() {
    const targets = (establishments?.items || [])
      .filter(e => e.drink && e.npc)
      .map(e => ({
        id: `bebida:${e.name}:${Math.round(e.x)}:${Math.round(e.z)}`,
        x: e.npc.x,
        z: e.npc.z,
        radius: 4.6,
        prompt: `Abrir cardápio — ${e.name}`,
        establishment: e
      }));
    interaction.setTargets(targets);
  }
  refreshInteractTargets();

  function openStoreMenu(alvo) {
    // consume() devolve { target, ctx, distance }; aceita também o target direto.
    const store = alvo?.establishment || alvo?.target?.establishment;
    if (!store) return;
    keys.delete('KeyG');
    keys.delete('KeyE');
    cardapio.open(store, {
      getBounty: () => bounty,
      onBuy: (item, estabelecimento) => {
        if (!spendBounty(item.preco)) return false;
        let detalhe = 'Bom apetite!';
        if (item.categoria === 'Bebidas') {
          const drink = recordDrink(estabelecimento?.name || store.name);
          detalhe = `${drink.count} bebidas salvas`;
        }
        refreshMenuBounty();
        audio.resume().catch(() => {});
        return { detalhe };
      },
      onClose: () => {
        keys.delete('KeyG');
        keys.delete('KeyE');
      }
    });
  }

  const showScreen = (name) => {
    menuMain.classList.toggle('hidden', name !== 'main');
    menuBikes.classList.toggle('hidden', name !== 'bikes');
    menuOptions.classList.toggle('hidden', name !== 'options');
    menuCity.classList.toggle('hidden', name !== 'city');
    menuModes.classList.toggle('hidden', name !== 'modes');
    menuCareer.classList.toggle('hidden', name !== 'career');
    if (menuJobs) menuJobs.classList.toggle('hidden', name !== 'jobs');
  };
  const refreshMenuBounty = () => { if (menuBountyEl) menuBountyEl.textContent = String(bounty); };
  const refreshMenuGarage = () => {
    if (menuGarageCountEl) menuGarageCountEl.textContent = `${player.unlocked.size}/${player.bikes.length}`;
    if (menuGarageBikeEl) menuGarageBikeEl.textContent = player.bike.name;
  };
  refreshMenuBounty();
  refreshMenuGarage();

  function renderBikeList() {
    const list = document.getElementById('bike-list');
    list.innerHTML = '';
    const bountyApi = { get: () => bounty, spend: (n) => spendBounty(n) };
    player.bikes.forEach((b, i) => {
      const unlocked = player.unlocked.has(b.id);
      const active = i === player.currentBikeIndex;
      const canBuy = !unlocked && bounty >= (b.cost || 0);
      const tuned = Tuning.applyToBike(b);
      const el = document.createElement('div');
      el.className = `bike-item ${unlocked ? '' : 'locked'} ${active ? 'active' : ''}`;
      const status = active ? 'Selecionada' : unlocked ? 'Disponível' : `Comprar $${b.cost || 0}`;
      el.innerHTML = `<div><div>${b.name}</div><div class="meta">${Math.round(tuned.maxSpeed)} km/h • ${unlocked ? 'Liberada' : 'Bloqueada'}</div></div><div>${status}</div>`;
      el.onclick = () => {
        if (unlocked) {
          player.setBike(i);
          refreshMenuGarage();
          renderBikeList();
          ui.showMessage(`Moto: ${b.name}`, 900);
          return;
        }
        const cost = b.cost || 0;
        if (bounty < cost) { ui.showMessage(`Bounty insuficiente: $${cost}`, 1200); return; }
        if (!player.unlockBike(i)) return; // unlockBike já salva no localStorage
        spendBounty(cost);
        refreshMenuBounty();
        refreshMenuGarage();
        renderBikeList();
        ui.showMessage(`Moto comprada: ${b.name} • salva na garagem`, 1400);
        audio.unlock();
      };
      if (!unlocked && canBuy) el.style.opacity = '1';
      list.appendChild(el);
    });
    // tuning panel for selected bike
    let tuneWrap = document.getElementById('tuning-wrap');
    if (!tuneWrap) { tuneWrap = document.createElement('div'); tuneWrap.id = 'tuning-wrap'; tuneWrap.style.marginTop = '10px'; list.parentElement.appendChild(tuneWrap); }
    const cur = player.bikes[player.currentBikeIndex];
    if (cur && player.unlocked.has(cur.id)) {
      Tuning.renderPanel(tuneWrap, cur.id, bountyApi, () => { player.setBike(player.currentBikeIndex); refreshMenuBounty(); renderBikeList(); ui.showMessage('Peça instalada!', 900); }, cur.name);
    } else {
      tuneWrap.innerHTML = '<div style="color:#fff;opacity:.7;font:12px Arial;padding:8px">Desbloqueie a moto para tunar.</div>';
    }
  }

  function renderCityList() {
    const list = document.getElementById('city-list');
    if (!list) return;
    list.innerHTML = '';
    const level = getLevel('normal');
    const jobLevel = jobCareerLevel();
    CITIES.forEach(c => {
      const active = c.id === currentCityId;
      const unlocked = isCityUnlocked(c, level);
      const storyDone = getStorySave(c.id).completed;
      const el = document.createElement('div');
      el.className = `bike-item ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
      const meta = unlocked
        ? `Seed ${c.seed} • Grid ${c.grid} • ${c.job?.name || 'sem emprego'}${storyDone ? ' • ✓ história' : ''}`
        : `Bloqueada • nível ${c.unlockLevel || 1} (jogo ${level} / emprego ${jobLevel})`;
      el.innerHTML = `<div><div>${c.name}</div><div class="meta">${meta}</div></div><div>${active ? 'Atual' : unlocked ? 'Selecionar' : '🔒'}</div>`;
      if (unlocked) el.onclick = () => { selectCity(c.id); renderCityList(); renderJobList(); };
      list.appendChild(el);
    });
  }

  // Menu "Empregos": um emprego exclusivo da cidade + Eletricista e Policial por nível.
  function renderJobList() {
    const list = document.getElementById('job-list');
    if (!list) return;
    list.innerHTML = '';
    const career = jobCareerLevel();
    const state = getJobSave();
    const jobs = getJobsForCity(currentCityId, career);
    const info = document.getElementById('job-city-info');
    if (info) info.textContent = `Cidade: ${city.name} • Carreira de empregos Nv ${career}/${MAX_JOB_LEVEL} • sem polícia no turno`;
    jobs.forEach(job => {
      const el = document.createElement('div');
      el.className = `bike-item ${job.locked ? 'locked' : ''} ${state.lastJobId === job.id ? 'active' : ''}`;
      const need = jobXpNeeded(job.level || 1);
      const meta = `${job.icon || '💼'} Nv ${job.level || 1}/${MAX_JOB_LEVEL} • XP ${job.xp || 0}/${need} • ${job.shifts || 0} turnos • ${job.desc}${job.note ? ` • ${job.note}` : ''}`;
      const status = job.locked ? job.lockText : `Trabalhar • $${job.pay || 0}`;
      el.innerHTML = `<div><div>${job.name}</div><div class="meta">${meta}</div></div><div>${status}</div>`;
      if (!job.locked) el.onclick = () => {
        selectJob(job.id);
        startMode('normal', jobObjective(job, city));
      };
      list.appendChild(el);
    });
  }

  function renderModeList() {
    const list = document.getElementById('mode-list');
    if (!list) return;
    list.innerHTML = '';
    MODES.forEach(m => {
      const level = getLevel(m.id);
      const xp = getModeXp(m.id);
      const need = xpNeededForLevel(level);
      const ability = nextAbility(level);
      const unlocked = unlockedAbilities(level);
      const progressText = level >= MAX_LEVEL
        ? `Nv ${level}/${MAX_LEVEL} • Lenda do Grau • ${unlocked.length}/${MODE_ABILITIES.length} desafios`
        : `Nv ${level}/${MAX_LEVEL} • XP ${xp}/${need} • próx: ${ability?.name || '—'}`;
      const el = document.createElement('div');
      el.className = 'bike-item';
      el.innerHTML = `<div><div>${m.icon} ${m.name}</div><div class="meta">${m.desc}<br><span class="mode-level">${progressText}</span></div></div><div>${m.id === 'career' ? 'Abrir' : 'Jogar'}</div>`;
      el.onclick = () => {
        if (m.id === 'career') { renderCareerList(); showScreen('career'); return; }
        startMode(m.id);
      };
      list.appendChild(el);
    });
  }

  function renderCareerList() {
    const list = document.getElementById('objective-list');
    if (!list) return;
    const progressEl = document.getElementById('career-progress');
    careerProgress = loadCareerProgress();
    if (progressEl) progressEl.textContent = `Progresso: ${careerProgress.completed.length}/35 • Próxima: ${careerProgress.current}`;
    list.innerHTML = '';
    const objectives = (missions && missions.objectives) || [];
    objectives.forEach(o => {
      const done = careerProgress.completed.includes(o.id);
      const unlocked = done || o.id <= careerProgress.current;
      const el = document.createElement('div');
      el.className = `bike-item ${done ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
      el.innerHTML = `<div><div>${o.id}. ${o.name}</div><div class="meta">${o.type} • ${o.timeLimit}s • ${o.reward} bounty</div></div><div>${done ? '✓' : unlocked ? 'Jogar' : '🔒'}</div>`;
      if (unlocked) el.onclick = () => startMode('career', o);
      list.appendChild(el);
    });
  }

  function clearWorldObjects() {
    // remove all meshes added by world/establishments/police/player - easiest: rebuild scene objects by removing children except lights we keep?
    // We will keep renderer/scene/camera; rebuild by removing world group objects is hard since world adds directly.
    // Simpler approach: remove all non-light camera helpers? We'll track by removing scene children that are meshes/groups except lensflare maybe.
    const keep = new Set();
    scene.traverse(o => { if (o.isLight) keep.add(o); });
    // remove everything except lights and camera
    const toRemove = [];
    scene.children.forEach(c => { if (!c.isLight && c !== camera) toRemove.push(c); });
    toRemove.forEach(c => scene.remove(c));
    // re-add lensflare (só se a opção estiver ligada)
    if (graphics.lensflare) { try { scene.add(createLensflare()); } catch {} }
  }

  function rebuildWorld(cityId) {
    currentCityId = cityId;
    city = getCity(cityId);
    localStorage.setItem('gf_city', cityId);
    clearWorldObjects();
    applyFogSettings();
    scene.background = new THREE.Color(city.sky);
    worldOptions = buildWorldOptions();
    worldOptionsKey = JSON.stringify(worldOptions);
    world = new World(scene, worldOptions);
    applySavedPoles();
    establishments = new Establishments(scene, world);
    refreshInteractTargets();
    const prevUnlocked = new Set(player.unlocked);
    const prevBike = player.currentBikeIndex;
    scene.remove(player.group);
    player = new Player(scene, world);
    configurePlayer(player);
    player.unlocked = prevUnlocked;
    if (player.bikes[prevBike] && player.unlocked.has(player.bikes[prevBike].id)) player.setBike(prevBike);
    saveGarage(player.unlocked, player.currentBikeIndex);
    refreshMenuGarage();
    police.reset(); sceneRemovePoliceCars();
    police = new PoliceSystem(scene, world);
    police.setMaxCars(graphics.police ?? compat.settings.police ?? 4);
    traffic?.dispose?.();
    traffic = new TrafficSystem(scene, world, graphics.traffic || 8, { pedestrianDetail: graphics.pedestrianDetail ?? 1 });
    traffic.resetStats();
    arrest.reset();
    spawnPlayer();
    ui.showMessage(`Cidade: ${city.name}`, 1500);
  }

  function sceneRemovePoliceCars() { /* police.reset already removes its meshes from old scene refs? reset uses its scene */ }

  // Postes consertados no emprego de eletricista voltam acesos (save por cidade).
  function applySavedPoles() {
    const fixed = getFixedPoles(currentCityId);
    if (!fixed.length || !world?.lightPoles) return;
    for (const pole of world.lightPoles) {
      const done = fixed.some(p => Math.abs(p.x - pole.x) < 0.5 && Math.abs(p.z - pole.z) < 0.5);
      if (!done || pole.fixed) continue;
      pole.fixed = true;
      if (pole.lamp?.material) pole.lamp.material.color.setHex(0xfff8e1);
      if (pole.glow) pole.glow.intensity = 0.7;
    }
  }
  applySavedPoles();

  function spawnPlayer() {
    if (world.spawnPoints.length) {
      const sp = world.spawnPoints[Math.floor(world.spawnPoints.length / 2)];
      player.reset(new THREE.Vector3(sp.x, 0, sp.z));
    } else {
      player.reset(new THREE.Vector3(10, 0, 10));
    }
  }

  function selectCity(cityId) {
    if (cityId === currentCityId) return;
    rebuildWorld(cityId);
  }

  function openMenu() {
    menuOpen = true;
    mouseLook = false;
    if (player) player.mouseLook = false;
    if (keys) keys.clear();
    if (missionResultEl) missionResultEl.classList.add('hidden');
    missionResultOpen = false;
    menuOverlay.classList.remove('hidden');
    refreshMenuBounty(); refreshMenuGarage(); renderBikeList(); renderCityList(); renderModeList(); renderCareerList(); renderJobList();
    showScreen('main');
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function closeMenu() {
    menuOpen = false;
    missionResultOpen = false;
    if (missionResultEl) missionResultEl.classList.add('hidden');
    menuOverlay.classList.add('hidden');
    gameStarted = true;
    if (keys) keys.clear();
    audio.resume().catch(()=>{});
  }

  function resetRunForMode() {
    gameOver = false;
    if (gameOverEl) gameOverEl.classList.add('hidden');
    if (missionResultEl) missionResultEl.classList.add('hidden');
    missionResultOpen = false;
    arrest.reset();
    police.reset();
    sceneRemovePoliceCars();
    police = new PoliceSystem(scene, world);
    police.setMaxCars(graphics.police ?? compat.settings.police ?? 4);
    traffic?.dispose?.();
    traffic = new TrafficSystem(scene, world, graphics.traffic || 8, { pedestrianDetail: graphics.pedestrianDetail ?? 1 });
    traffic.resetStats();
    if (typeof police.setChaseMode === 'function') police.setChaseMode('direct');
    spawnPlayer();
    player.group.visible = true;
    prevWanted = 0;
    radarMsg = 'OK';
  }

  function startMode(modeId, objective = null) {
    currentModeId = modeId;
    currentObjective = objective || null;
    closeMenu();
    if (missions) missions.start(modeId, currentObjective);
    else { resetRunForMode(); ui.showMessage('Modos carregando...', 1200); }
  }

  function showMissionResult(result) {
    missionResultOpen = true;
    if (!missionResultEl) { ui.showMessage(result.reason, 2600); return; }
    const isJob = result.objective?.kind === 'job';
    missionResultTitle.textContent = result.success
      ? (isJob ? 'EMPREGO CONCLUÍDO' : 'MISSÃO COMPLETA')
      : (isJob ? 'EMPREGO FALHOU' : 'MISSÃO FALHOU');
    const xpText = result.xp ? ` • +${result.xp} XP` : '';
    missionResultText.textContent = `${result.reason}${result.reward ? ` • +${result.reward} bounty` : ''}${xpText}`;
    const hasNextCareer = result.success && result.objective && currentModeId === 'career'
      && (missions?.objectives || []).some(o => o.id === result.objective.id + 1);
    if (btnMissionNext) btnMissionNext.style.display = hasNextCareer ? '' : 'none';
    missionResultEl.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    refreshMenuBounty();
    refreshMenuGarage();
    renderModeList();
  }

  function showGameOver(reason) {
    gameOver = true;
    gameOverReason.textContent = reason || 'A polícia te capturou.';
    gameOverBounty.textContent = `Bounty: ${bounty}`;
    gameOverEl.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function restartGame() {
    if (missions && (currentModeId !== 'normal' || currentObjective)) {
      missions.start(currentModeId, currentObjective);
      return;
    }
    resetRunForMode();
    ui.showMessage('Boa sorte! Fuja da polícia.', 1600);
  }

  document.getElementById('btn-start').onclick = () => { startMode('normal'); };
  document.getElementById('btn-bikes').onclick = () => { renderBikeList(); showScreen('bikes'); };
  document.getElementById('btn-options').onclick = () => showScreen('options');
  document.getElementById('btn-city').onclick = () => { renderCityList(); showScreen('city'); };
  const btnJobs = document.getElementById('btn-jobs');
  if (btnJobs) btnJobs.onclick = () => { renderJobList(); showScreen('jobs'); };
  const btnJobsBack = document.getElementById('btn-jobs-back');
  if (btnJobsBack) btnJobsBack.onclick = () => showScreen('main');
  document.getElementById('btn-bikes-back').onclick = () => showScreen('main');
  document.getElementById('btn-options-back').onclick = () => showScreen('main');
  document.getElementById('btn-city-back').onclick = () => showScreen('main');
  document.getElementById('btn-restart').onclick = () => { restartGame(); audio.resume().catch(()=>{}); };
  document.getElementById('btn-menu').onclick = () => { gameOverEl.classList.add('hidden'); gameOver = false; openMenu(); };
  document.getElementById('btn-modes').onclick = () => { renderModeList(); showScreen('modes'); };
  document.getElementById('btn-modes-back').onclick = () => showScreen('main');
  document.getElementById('btn-career').onclick = () => { renderCareerList(); showScreen('career'); };
  document.getElementById('btn-career-back').onclick = () => showScreen('main');
  document.getElementById('btn-career-reset').onclick = () => {
    if (!window.confirm('Zerar o progresso da carreira?')) return;
    careerProgress = resetCareerProgress();
    renderCareerList();
    ui.showMessage('Carreira zerada', 1200);
  };
  if (btnMissionNext) btnMissionNext.onclick = () => {
    const p = loadCareerProgress();
    const next = (missions?.objectives || []).find(o => o.id === p.current);
    if (currentModeId === 'career' && next) startMode('career', next);
    else { missionResultEl.classList.add('hidden'); missionResultOpen = false; openMenu(); }
  };
  const btnMissionRetry = document.getElementById('btn-mission-retry');
  if (btnMissionRetry) btnMissionRetry.onclick = () => {
    if (currentObjective) startMode(currentModeId, currentObjective);
    else startMode(currentModeId);
  };
  const btnMissionMenu = document.getElementById('btn-mission-menu');
  if (btnMissionMenu) btnMissionMenu.onclick = () => openMenu();

  const gfxOptions = {
    quality: document.getElementById('opt-quality'),
    resolution: document.getElementById('opt-resolution'),
    distance: document.getElementById('opt-distance'),
    maxFps: document.getElementById('opt-maxfps'),
    shadows: document.getElementById('opt-shadows'),
    antialias: document.getElementById('opt-antialias'),
    traffic: document.getElementById('opt-traffic'),
    police: document.getElementById('opt-police'),
    detail: document.getElementById('opt-detail'),
    fog: document.getElementById('opt-fog'),
    rampJump: document.getElementById('opt-rampjump'),
    radio: document.getElementById('opt-radio'),
    sens: document.getElementById('opt-sens'),
    camera: document.getElementById('opt-camera'),
    fogNear: document.getElementById('opt-fognear'),
    shadowMapSize: document.getElementById('opt-shadowmap'),
    lensflare: document.getElementById('opt-lensflare'),
    pedestrianDetail: document.getElementById('opt-peds'),
    vegetationDetail: document.getElementById('opt-veg'),
    treeDensity: document.getElementById('opt-trees'),
    bushDensity: document.getElementById('opt-bushes'),
    grassDensity: document.getElementById('opt-grass'),
    windEvery: document.getElementById('opt-wind'),
    poleLights: document.getElementById('opt-polelights'),
    storeDetail: document.getElementById('opt-storedetail'),
    establishments: document.getElementById('opt-stores'),
    hudEvery: document.getElementById('opt-hudevery'),
    minimapEvery: document.getElementById('opt-minimapevery'),
    minimap: document.getElementById('opt-minimap'),
    softCollision: document.getElementById('opt-softcollision'),
    ragdoll: document.getElementById('opt-ragdoll'),
    christmas: document.getElementById('opt-christmas')
  };

  function setGraphicsForm(s) {
    const preset = s.preset && s.preset !== 'custom' ? s.preset : 'custom';
    gfxOptions.quality.value = preset;
    gfxOptions.resolution.value = String(s.pixelRatio);
    gfxOptions.distance.value = String(s.renderDistance);
    gfxOptions.maxFps.value = String(s.maxFps);
    gfxOptions.shadows.value = s.shadows ? 'on' : 'off';
    gfxOptions.antialias.value = s.antialias ? 'on' : 'off';
    gfxOptions.traffic.value = String(s.traffic);
    gfxOptions.police.value = String(s.police);
    gfxOptions.detail.value = String(s.worldDetail);
    if (gfxOptions.fog) gfxOptions.fog.value = s.fog === false ? 'off' : 'on';
    if (gfxOptions.rampJump) gfxOptions.rampJump.value = s.rampJump === false ? 'off' : 'on';
    if (gfxOptions.radio) gfxOptions.radio.value = s.radio === false ? 'off' : 'on';
    if (gfxOptions.sens) gfxOptions.sens.value = String(s.sensitivity || 1);
    if (gfxOptions.camera) gfxOptions.camera.value = String(s.cameraMode ?? 0);
    if (gfxOptions.fogNear) gfxOptions.fogNear.value = String(s.fogNear ?? 30);
    if (gfxOptions.shadowMapSize) gfxOptions.shadowMapSize.value = String(s.shadowMapSize ?? 512);
    if (gfxOptions.lensflare) gfxOptions.lensflare.value = s.lensflare ? 'on' : 'off';
    if (gfxOptions.pedestrianDetail) gfxOptions.pedestrianDetail.value = String(s.pedestrianDetail ?? 1);
    if (gfxOptions.vegetationDetail) gfxOptions.vegetationDetail.value = String(s.vegetationDetail ?? s.worldDetail ?? 0.35);
    if (gfxOptions.treeDensity) gfxOptions.treeDensity.value = String(s.treeDensity ?? 1);
    if (gfxOptions.bushDensity) gfxOptions.bushDensity.value = String(s.bushDensity ?? 1);
    if (gfxOptions.grassDensity) gfxOptions.grassDensity.value = String(s.grassDensity ?? 1);
    if (gfxOptions.windEvery) gfxOptions.windEvery.value = String(s.windEvery ?? 2);
    if (gfxOptions.poleLights) gfxOptions.poleLights.value = s.poleLights ? 'on' : 'off';
    if (gfxOptions.storeDetail) gfxOptions.storeDetail.value = String(s.storeDetail ?? 0.5);
    if (gfxOptions.establishments) gfxOptions.establishments.value = String(s.establishments ?? 12);
    if (gfxOptions.hudEvery) gfxOptions.hudEvery.value = String(s.hudEvery ?? 1);
    if (gfxOptions.minimapEvery) gfxOptions.minimapEvery.value = String(s.minimapEvery ?? 1);
    if (gfxOptions.minimap) gfxOptions.minimap.value = s.minimap !== false ? 'on' : 'off';
    if (gfxOptions.softCollision) gfxOptions.softCollision.value = s.softCollision !== false ? 'on' : 'off';
    if (gfxOptions.ragdoll) gfxOptions.ragdoll.value = s.ragdoll !== false ? 'on' : 'off';
    if (gfxOptions.christmas) gfxOptions.christmas.value = christmasOn ? 'on' : 'off';
  }

  function applyGraphicsOptions(showMsg = true) {
    const beforeKey = JSON.stringify(buildWorldOptions());
    const presetName = gfxOptions.quality.value;
    const next = presetName === 'custom'
      ? { ...graphics }
      : { ...getPreset(presetName), overridesLocalSettings: graphics.overridesLocalSettings !== false, preset: presetName };
    next.pixelRatio = parseFloat(gfxOptions.resolution.value) || next.pixelRatio;
    next.renderDistance = parseFloat(gfxOptions.distance.value) || next.renderDistance;
    next.maxFps = parseFloat(gfxOptions.maxFps.value) || next.maxFps;
    next.shadows = gfxOptions.shadows.value === 'on';
    next.antialias = gfxOptions.antialias.value === 'on';
    next.traffic = parseInt(gfxOptions.traffic.value, 10);
    next.police = parseInt(gfxOptions.police.value, 10);
    next.worldDetail = parseFloat(gfxOptions.detail.value) || next.worldDetail;
    next.autoQuality = false;
    next.fog = gfxOptions.fog ? gfxOptions.fog.value === 'on' : next.fog !== false;
    next.rampJump = gfxOptions.rampJump ? gfxOptions.rampJump.value === 'on' : next.rampJump !== false;
    next.radio = gfxOptions.radio ? gfxOptions.radio.value === 'on' : next.radio !== false;
    next.sensitivity = gfxOptions.sens ? parseFloat(gfxOptions.sens.value) || 1 : 1;
    next.cameraMode = gfxOptions.camera ? clampCameraMode(parseInt(gfxOptions.camera.value, 10)) : (next.cameraMode || 0);
    next.fogNear = parseFloat(gfxOptions.fogNear?.value) || next.fogNear || 30;
    next.shadowMapSize = parseInt(gfxOptions.shadowMapSize?.value, 10) || next.shadowMapSize || 512;
    next.lensflare = gfxOptions.lensflare ? gfxOptions.lensflare.value === 'on' : false;
    next.dynamicResolution = false;
    next.pedestrianDetail = parseFloat(gfxOptions.pedestrianDetail?.value ?? next.pedestrianDetail ?? 1);
    next.vegetationDetail = parseFloat(gfxOptions.vegetationDetail?.value ?? next.vegetationDetail ?? next.worldDetail);
    next.treeDensity = parseFloat(gfxOptions.treeDensity?.value ?? next.treeDensity ?? 1);
    next.bushDensity = parseFloat(gfxOptions.bushDensity?.value ?? next.bushDensity ?? 1);
    next.grassDensity = parseFloat(gfxOptions.grassDensity?.value ?? next.grassDensity ?? 1);
    next.windEvery = parseInt(gfxOptions.windEvery?.value, 10) || next.windEvery || 2;
    next.poleLights = gfxOptions.poleLights ? gfxOptions.poleLights.value === 'on' : false;
    next.storeDetail = parseFloat(gfxOptions.storeDetail?.value ?? next.storeDetail ?? 0.5);
    next.establishments = parseInt(gfxOptions.establishments?.value, 10) || next.establishments || 12;
    next.hudEvery = parseInt(gfxOptions.hudEvery?.value, 10) || next.hudEvery || 1;
    next.minimapEvery = parseInt(gfxOptions.minimapEvery?.value, 10) || next.minimapEvery || 1;
    next.minimap = gfxOptions.minimap ? gfxOptions.minimap.value !== 'off' : true;
    next.softCollision = gfxOptions.softCollision ? gfxOptions.softCollision.value !== 'off' : true;
    next.ragdoll = gfxOptions.ragdoll ? gfxOptions.ragdoll.value !== 'off' : true;
    next.preset = presetName;
    writeChristmas(christmasAvailable && gfxOptions.christmas?.value === 'on');
    graphics = saveGraphicsSettings(next) || next;
    applyGraphicsPreset(renderer, scene, config, graphics, camera);
    applyFogSettings();
    configurePlayer(player);
    syncCameraPerspective(player, camera);
    updateSpeedBlur();
    audio.setRadio(radioAllowed() && graphics.radio !== false);
    police.setMaxCars(graphics.police);
    if (JSON.stringify(buildWorldOptions()) !== beforeKey) rebuildWorld(currentCityId);
    if (showMsg) ui.showMessage('Configurações salvas. Antialias pode exigir reiniciar.', 1300);
  }

  if (gfxOptions.christmas) {
    const wrap = document.getElementById('opt-christmas-wrap');
    if (wrap) wrap.style.display = christmasAvailable ? '' : 'none';
    gfxOptions.christmas.value = christmasOn ? 'on' : 'off';
  }

  if (gfxOptions.quality) {
    if (![...gfxOptions.quality.options].some(o => o.value === 'ultra')) {
      const ultra = document.createElement('option');
      ultra.value = 'ultra'; ultra.textContent = 'Ultra (máx. FPS)';
      gfxOptions.quality.insertBefore(ultra, gfxOptions.quality.firstChild);
    }
    if (compat.electron && ![...gfxOptions.quality.options].some(o => o.value === 'electron')) {
      const opt = document.createElement('option');
      opt.value = 'electron';
      opt.textContent = 'Electron (máx. FPS)';
      gfxOptions.quality.insertBefore(opt, gfxOptions.quality.firstChild);
    }
    setGraphicsForm(graphics);
    gfxOptions.quality.onchange = () => {
      if (gfxOptions.quality.value !== 'custom') setGraphicsForm(getPreset(gfxOptions.quality.value));
      applyGraphicsOptions(false);
      ui.showMessage(`Preset: ${gfxOptions.quality.value}`, 900);
    };
    ['resolution','distance','fogNear','shadowMapSize','maxFps','shadows','antialias','traffic','police','detail','pedestrianDetail','vegetationDetail','treeDensity','bushDensity','grassDensity','windEvery','poleLights','storeDetail','establishments','hudEvery','minimapEvery','minimap','softCollision','ragdoll','lensflare','christmas','fog','rampJump','radio','sens','camera'].forEach(k => {
      if (!gfxOptions[k]) return;
      const handler = () => {
        if (k === 'radio') {
          try { localStorage.setItem('gf_radio_optin', gfxOptions.radio?.value === 'on' ? 'on' : 'off'); } catch {}
        }
        gfxOptions.quality.value = 'custom';
        applyGraphicsOptions();
      };
      gfxOptions[k].onchange = handler;
      if (gfxOptions[k].type === 'range') gfxOptions[k].oninput = handler;
    });
  }

  const soundOn = localStorage.getItem('gf_sound') !== 'off';
  const soundSelect = document.getElementById('opt-sound');
  if (soundSelect) {
    soundSelect.value = soundOn ? 'on' : 'off';
    soundSelect.onchange = (e) => {
      const on = e.target.value === 'on';
      audio.setSound(on);
      if (on) audio.resume().catch(() => {});
      try { localStorage.setItem('gf_sound', on ? 'on' : 'off'); } catch {}
    };
  }
  audio.setSound(soundOn);
  audio.setRadio(radioAllowed() && graphics.radio !== false);

  spawnPlayer();

  const checkpointIds = [
    ...CITIES.map(cityDef => getCityJob(cityDef.id)?.id),
    ...GLOBAL_JOBS.map(job => job.id),
    'assalto', 'historia', 'levelup'
  ];
  await jobCheckpoints.init(checkpointIds);

  missions = new MissionManager({
    scene,
    ui,
    loadObjectives,
    get world() { return world; },
    get player() { return player; },
    get police() { return police; },
    get establishments() { return establishments; },
    get traffic() { return traffic; },
    addBounty,
    resetRun: () => resetRunForMode(),
    onPoleFixed: (cityId, x, z) => recordPoleFix(cityId, x, z),
    onJobTask: (jobId) => {
      const p = recordJobTask(jobId);
      if (jobCareerLevel() >= 3) unlockJob('eletricista');
      if (jobCareerLevel() >= 8) unlockJob('policial');
      if (jobCareerLevel() >= 12) unlockCity('congresso-nacional');
      if (p.leveled) ui.showMessage(`Emprego subiu para o nível ${p.jobLevel}/${MAX_JOB_LEVEL}!`, 1800);
    },
    onResult: (result) => {
      if (result.success && result.objective?.kind === 'job') {
        const p = recordJobCompletion(result.objective.jobId, result.reward, result.objective.target);
        if (jobCareerLevel() >= 3) unlockJob('eletricista');
        if (jobCareerLevel() >= 8) unlockJob('policial');
        if (jobCareerLevel() >= 12) unlockCity('congresso-nacional');
        if (p.leveled) ui.showMessage(`Emprego ${result.objective.jobId} agora é nível ${p.jobLevel}/${MAX_JOB_LEVEL}!`, 2200);
      }
      if (result.objective?.kind === 'story' || currentModeId === 'historia') {
        recordStory(currentCityId, result.success);
      }
      renderJobList();
      renderCityList();
      showMissionResult(result);
    },
    onLevelUp: (progression) => {
      if (progression.level >= 12) unlockCity('congresso-nacional');
      const bike = player.bikes[player.currentBikeIndex];
      const tuned = bike ? Tuning.tuneForLevel(bike.id, progression.level) : null;
      if (tuned?.ok) {
        player.setBike(player.currentBikeIndex);
        ui.showMessage(`Nv ${progression.level}/${MAX_LEVEL} • tuning grátis: ${tuned.part.name}!`, 1900);
      } else {
        ui.showMessage(`Nv ${progression.level}/${MAX_LEVEL} • moto turbinada pelo nível!`, 1600);
      }
      audio.unlock();
      refreshMenuGarage();
    }
  });
  await missions.init();
  if (typeof police.setChaseMode === 'function') police.setChaseMode('direct');
  refreshMenuGarage();
  renderModeList();
  renderCareerList();

  const input = { forward:false, back:false, left:false, right:false, brake:false, boost:false, wheelie:false, jump:false, interact:false };

  // Blur leve só na terceira pessoa e só enquanto acelera (Shift + frente).
  function updateSpeedBlur(forceOff = false) {
    const canvas = renderer.domElement;
    if (!canvas) return;
    const on = !forceOff && !menuOpen && !gameOver && !missionResultOpen &&
      !PauseSystem.isPaused() && shouldSpeedBlur(player, input);
    canvas.classList.toggle('gf-speed-blur', on);
  }

  const afterCameraChange = () => {
    if (gfxOptions.camera) gfxOptions.camera.value = String(player.camMode);
    graphics.cameraMode = player.camMode;
    try { saveGraphicsSettings(graphics); } catch {}
    updateSpeedBlur();
    const names = ['Câmera perto', 'Câmera longe', 'Câmera primeira pessoa (vlog)'];
    ui.showMessage(names[player.camMode], 1100);
  };

  const setCameraMode = (mode) => {
    setCameraPerspective(player, camera, mode);
    afterCameraChange();
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyC') { cycleCameraPerspective(player, camera); afterCameraChange(); }
    if (e.code === 'KeyV') { togglePrimaryPerspective(player, camera); afterCameraChange(); }
    if (e.code === 'KeyM') {
      mouseLook = !mouseLook;
      if (player) player.mouseLook = mouseLook;
      if (menuOpen && document.pointerLockElement) document.exitPointerLock();
      ui.showMessage(mouseLook ? 'Câmera com mouse ativada' : 'Setas liberadas', 1100);
    }
    if (e.code === 'KeyR') { spawnPlayer(); ui.showMessage('Resetado', 900); }
    if (e.code === 'KeyF') {
      if (gameOver || menuOpen || PauseSystem.isPaused()) return;
      if (player.hidden) {
        player.hidden = false;
        player.group.visible = true;
        if (!player.onFoot) police.onPlayerMounted();
        ui.showMessage('Você saiu do esconderijo!', 1200);
      } else if (player.onFoot) {
        const spot = establishments.canHideAt(player.group.position.x, player.group.position.z);
        if (spot && police.wantedLevel > 0) {
          player.hidden = true;
          player.vx = 0; player.vz = 0; player.footSpeed = 0;
          player.group.visible = false;
          police.reset();
          prevWanted = 0;
          addBounty(150, 'esconderijo');
          ui.showMessage(`Escondido em ${spot.name}! Você escapou!`, 2200);
        } else {
          const ok = player.toggleMount();
          if (ok) {
            police.onPlayerMounted();
            ui.showMessage(police.wantedLevel > 0 ? 'Voltou para a moto! Perseguição retomada!' : 'Voltou para a moto!', 1400);
          } else ui.showMessage(player.lastMountMsg || 'Volte até a moto para subir', 1200);
        }
      } else {
        const ok = player.toggleMount();
        if (ok) {
          police.onPlayerDismounted(player);
          ui.showMessage('A pé - fuja para um estabelecimento!', 1200);
        } else ui.showMessage('Pare a moto para descer', 900);
      }
    }
    const bikeDigit = /^Digit([0-9])$/.exec(e.code);
    if (bikeDigit) {
      const idx = bikeDigit[1] === '0' ? 9 : parseInt(bikeDigit[1], 10) - 1;
      const ok = player.setBike(idx);
      ui.showMessage(ok ? `Moto: ${player.bike.name}` : `Moto bloqueada: ${player.bikes[idx]?.name || ''}`, 1200);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); rightMouseDown = false; });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) { keys.clear(); rightMouseDown = false; }
  });

  window.addEventListener('mousemove', (e) => {
    if (!gameStarted || menuOpen || PauseSystem.isPaused() || gameOver || missionResultOpen) return;
    if (!mouseLook && !rightMouseDown) return;
    const sens = clamp((graphics.sensitivity || 1), 0.5, 2);
    player.cameraYaw = (player.cameraYaw || 0) + (e.movementX || 0) * 0.0025 * sens;
  });

  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (PauseSystem.isPaused() || menuOpen || gameOver || missionResultOpen) return;
    if (e.button === 2) {
      rightMouseDown = true;
      try {
        const lock = renderer.domElement.requestPointerLock();
        if (lock && typeof lock.catch === 'function') lock.catch(() => {});
      } catch {}
      return;
    }
    if (e.button === 0) {
      audio.resume().catch(()=>{});
      const res = arrest.registerClick();
      if (res === 'broken') {
        audio.unlock();
        ui.showMessage('Você resistiu ao taser! Corra!', 1600);
      }
    }
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 2) rightMouseDown = false; });

  renderer.domElement.addEventListener('click', () => {
    audio.resume().catch(()=>{});
    if (PauseSystem.isPaused() || menuOpen || gameOver || missionResultOpen) return;
    try {
      const lock = renderer.domElement.requestPointerLock();
      if (lock && typeof lock.catch === 'function') lock.catch(() => {});
    } catch {}
  });

  function syncInput() {
    input.forward = keys.has('KeyW') || keys.has('ArrowUp');
    input.back = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    const space = keys.has('Space');
    const onRamp = !player.onFoot && player.rampJump !== false
      && typeof world.isOnRamp === 'function'
      && world.isOnRamp(player.group.position.x, player.group.position.z);
    input.jump = space && (player.onFoot || onRamp);
    input.brake = !player.onFoot && space && !onRamp;
    input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.wheelie = keys.has('KeyE');
    input.interact = keys.has('KeyG');
  }

  let radarTimer = 0;
  function checkSpeedCameras() {
    if (!police.enabled) return;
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
          audio.radar();
          VibeCoding.log('warn', 'Pardal disparou', { speedKmh: Math.round(speedKmh), wanted: res.level });
        } else if (cam.cooldown <= 0) {
          cam.cooldown = 2;
          radarMsg = `${Math.round(speedKmh)}km/h`;
          radarTimer = 1.2;
        }
      }
    }
  }

  function checkRedLights() {
    if (!police.enabled || player.onFoot || player.hidden) return;
    const speedKmh = unitsToKmh(Math.abs(player.speed));
    if (speedKmh < 15) return;
    const p = player.group.position;
    for (const tl of world.trafficLights) {
      if (tl.state !== 'red') continue;
      if ((tl.violationCooldown || 0) > 0) continue;
      const dx = p.x - tl.x, dz = p.z - tl.z;
      if (dx*dx + dz*dz < 8*8) {
        tl.violationCooldown = 6;
        const res = police.addWanted(1, 'sinal-vermelho');
        ui.showMessage(`Furou sinal vermelho! +1 estrela (${res.level}★)`, 1800);
        audio.radar();
        VibeCoding.log('warn', 'Sinal vermelho furado', { wanted: res.level });
      }
    }
  }

  function checkHideout() {
    if (!player.onFoot || player.hidden) return;
    const spot = establishments.canHideAt(player.group.position.x, player.group.position.z);
    if (spot) {
      ui.showMessage(`Pressione F para entrar em ${spot.name}`, 300);
      if (keys.has('KeyF')) {
        // handled in keydown, but also allow here as fallback? keydown toggles; better use a flag
      }
    }
  }

  // (F key handled in main keydown)

  const game = {
    scene,
    camera,
    renderer,
    get world() { return world; },
    get player() { return player; },
    get police() { return police; },
    get establishments() { return establishments; },
    get missions() { return missions; },
    get progression() { return loadProgression(); },
    get jobSave() { return getJobSave(); },
    get garage() { return { unlocked: [...player.unlocked], selected: player.currentBikeIndex }; },
    ui,
    compat,
    modes: MODES,
    paused: false,
    fps: 0,
    version: '1.1.28'
  };
  window.__GAME__ = game;
  VibeCoding.initAddons(game);

  ui.showMessage('Laureta Grau • Clique para jogar', 2600);

  let last = performance.now();
  let fpsFrames = 0, fpsTime = 0;
  let clockDelta = 0;
  let hudTick = 0, minimapTick = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const frameInterval = 1000 / Math.max(24, graphics.maxFps || 60);
    const elapsed = now - last;
    if (elapsed < frameInterval) return;
    last = now;
    clockDelta = Math.min(0.05, elapsed / 1000);

    if (gameOver || missionResultOpen || menuOpen || PauseSystem.isPaused() || cardapio.isOpen()) {
      ui.showInteractPrompt('');
      updateSpeedBlur(true);
      renderer.render(scene, camera);
      return;
    }

    syncInput();
    interaction.update(player.group.position, { ui, player, missions, establishments, audio });
    const used = interaction.consume();
    if (used?.target) openStoreMenu(used.target);
    ui.showInteractPrompt(interaction.getPrompt() || (missions?.jobNear
      ? `[G] ${missions.job.jobAction || 'Trabalhar'} — checkpoint ${missions.jobWorked}/${missions.jobStations.length}`
      : ''));
    world.update(clockDelta);
    player.update(clockDelta, input);
    checkSpeedCameras();
    checkRedLights();
    police.update(clockDelta, player, ui, arrest, audio);
    arrest.update(clockDelta, player, police);
    traffic?.update(clockDelta, player, police, ui, audio);
    if (missions) missions.update(clockDelta, input);

    if (arrest.gameOver) {
      showGameOver('A polícia te cercou e você foi capturado!');
    }

    // check hide prompt
    if (player.onFoot && !player.hidden && police.wantedLevel > 0) {
      const spot = establishments.canHideAt(player.group.position.x, player.group.position.z);
      if (spot) ui.showMessage(`F: entrar em ${spot.name} para se esconder`, 250);
    }

    // bounty e XP por escapar (no freeroam, escapar conta como missão concluída)
    if (prevWanted > 0 && police.wantedLevel === 0 && !player.hidden) {
      addBounty(prevWanted * 100, 'fuga');
      if (currentModeId === 'normal' && !currentObjective && missions && typeof missions.awardXp === 'function') {
        const p = missions.awardXp(100);
        const ability = p.unlocked[0];
        ui.showMessage(ability
          ? `Nv ${p.level}/${MAX_LEVEL} • ${ability.name} desbloqueado!`
          : `XP de fuga • Nv ${p.level}/${MAX_LEVEL}`, 1800);
        renderModeList();
      }
    }
    prevWanted = police.wantedLevel;

    if (player.crashed > 0.55) audio.crash();
    const speedRatio = Math.min(1, Math.abs(player.onFoot ? (player.footSpeed||0)/6 : player.speed) / (player.onFoot ? 1 : 30));
    const footMoving = player.onFoot && Math.abs(player.footSpeed || 0) > 0.5;
    audio.update(speedRatio, police.wantedLevel, {
      skid: player.skid > 0.2,
      boost: input.boost,
      onFoot: player.onFoot,
      footMoving,
      running: input.boost,
      dt: clockDelta
    });

    player.updateCamera(camera, clockDelta);
    updateSpeedBlur();
    // HUD/minimapa são caros em canvas 2D: atualizam a cada N frames (opções gráficas).
    const hudEvery = Math.max(1, graphics.hudEvery || 1);
    const minimapEvery = Math.max(1, graphics.minimapEvery || 1);
    if (++hudTick % hudEvery === 0) {
      ui.updateHUD({
        speed: player.onFoot ? Math.abs(player.footSpeed || 0) * 3.6 / 3.6 : Math.abs(player.speed),
        bikeName: player.bike.name,
        wanted: police.wantedLevel,
        radar: radarMsg,
        bounty,
        escape: police.escapeProgress,
        proximity: police.proximity,
        capture: arrest.getProgress(),
        onFoot: player.onFoot
      });
      ui.updateTaser(arrest.getTaserState());
      if (missions) ui.updateModeHud(missions.getHud());
    }
    if (graphics.minimap !== false && ++minimapTick % minimapEvery === 0) {
      ui.drawMinimap(player, police.cars, world, establishments, missions?.track, missions?.jobStations);
    }
    VibeCoding.update(game, clockDelta);

    fpsTime += clockDelta; fpsFrames++;
    if (fpsTime >= 1) {
      // FPS é apenas informativo: a qualidade nunca é alterada automaticamente.
      game.fps = fpsFrames;
      fpsFrames = 0; fpsTime = 0;
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
