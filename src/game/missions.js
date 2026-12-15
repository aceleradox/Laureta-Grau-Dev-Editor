import { CheckpointTrack } from './checkpoints.js';
import { getMode } from './modes.js';
import { unitsToKmh } from './constants.js';
import { completeObjective } from './objectives.js';
import { getCityStory } from './cities.js';
import { jobCheckpoints } from './jobCheckpoints.js';
import {
  MODE_CONFIG as MODE_GOALS,
  getLevel,
  getModeConfig,
  grantModeXp,
  getModeXp,
  xpNeededForLevel,
  nextAbility,
  MAX_LEVEL
} from './progression.js';

function freshStats() {
  return {
    elapsed: 0,
    distance: 0,
    footDistance: 0,
    cleanDistance: 0,
    wheelie: 0,
    wheelieDistance: 0,
    drift: 0,
    air: 0,
    currentAir: 0,
    maxAir: 0,
    jumps: 0,
    turbo: 0,
    combo: 0,
    nearMiss: 0,
    speedHold: 0,
    survive: 0,
    maxWanted: 0,
    nearCooldown: 0,
    robberies: 0,
    cityExit: 0,
    edgeDistance: 0,
    edgeLimit: 0,
    bait: 0,
    wrongWay: 0,
    scares: 0,
    clashes: 0
  };
}

// Objetivos aleatórios do freeroam — cada concluído dá XP e tuning grátis.
const FREE_POOL = [
  { kind: 'speed', name: 'Arrancada Relâmpago', desc: 'Mantenha velocidade alta por alguns segundos.', hint: 'Segure W e Shift.' },
  { kind: 'distance', name: 'Rolê Longo', desc: 'Percorra distância pela cidade.', hint: 'Explore as ruas ampliadas.' },
  { kind: 'wheelie', name: 'Empinada Free', desc: 'Empine a moto (E) por alguns segundos.', hint: 'Acelere e segure E.' },
  { kind: 'drift', name: 'Derrapagem Free', desc: 'Derrape com Espaço nas curvas.', hint: 'Velocidade acima de 25 km/h.' },
  { kind: 'air', name: 'Voo de Rampa', desc: 'Pule rampas e fique no ar.', hint: 'Use as rampas dos prédios.' },
  { kind: 'jump', name: 'Parkour de Telhado', desc: 'Faça saltos em rampas/tetos.', hint: 'Suba nos prédios pelas rampas.' },
  { kind: 'wrongWay', name: 'Maniac Free', desc: 'Ande na contra-mão.', hint: 'Atenção: NPCs podem denunciar.' },
  { kind: 'nearClash', name: 'Desvio por Pouco', desc: 'Passe rente ao tráfego.', hint: 'Sem bater: só desviar por pouco.' },
  { kind: 'scares', name: 'Satanic Free', desc: 'Assuste pedestres em alta velocidade.', hint: 'Passe perto da calçada acima de 85 km/h.' },
  { kind: 'escape', name: 'Fuga Free', desc: 'Atinja estrelas e zere o procurado.', hint: 'Escape da polícia sem esconderijo.' }
];

function makeFreeObjective(level = 1) {
  const def = FREE_POOL[Math.floor(Math.random() * FREE_POOL.length)];
  const scale = 1 + Math.min(level, 99) * 0.012;
  const target = def.kind === 'speed' ? Math.round(120 + level * 1.5)
    : def.kind === 'distance' ? Math.round(650 * scale)
    : def.kind === 'wrongWay' ? Math.round(8 * scale)
    : def.kind === 'escape' ? 2
    : Math.round(6 * scale);
  return {
    active: true,
    id: 'free',
    ...def,
    target,
    wanted: def.kind === 'escape' ? 2 : 0,
    timeLimit: def.kind === 'escape' ? 150 : 85,
    elapsed: 0,
    reward: 120 + level * 3
  };
}

function fmtTime(sec) {
  if (sec == null) return '--:--';
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export class MissionManager {
  constructor(ctx) {
    this.ctx = ctx;
    this.track = new CheckpointTrack(ctx.scene);
    this.objectives = [];
    this.modeId = 'normal';
    this.playMode = 'normal';
    this.objective = null;
    this.running = false;
    this.result = null;
    this.stats = freshStats();
    this.lastPos = null;
    this.timeLeft = null;
    this.checkpointTarget = 0;
    this.goalTarget = 0;
    this.robberyTarget = 3;
    this.startWanted = 0;
    this.lastSpeed = 0;
    this.robbedStores = new Set();
    this.robberyCooldown = 0;
    this.deliveryPicked = false;
    this.level = 1;
    this.levelStart = 1;
    this.levelupXp = 0;
    this.levelupTick = 0;
    this.modeConfig = MODE_GOALS.normal;
    this.freeRandom = null;
    this.story = null;
    this.prevWanted = 0;
    this.job = null;
    this.jobStations = [];
    this.jobWorked = 0;
    this.jobNear = null;
    this.checkpoints = jobCheckpoints;
    this._interactHeld = false;
    this.alarmDelay = 0;
    this.alarmTriggered = false;
    this.savedMaxCars = null;
    this.cityId = 'samambaia';
  }

  async init() {
    try { this.objectives = await this.ctx.loadObjectives ? await this.ctx.loadObjectives() : []; }
    catch { this.objectives = []; }
    return this.objectives;
  }

  stop() {
    this.running = false;
    this.result = null;
    this.track.clear();
    const police = this.ctx.police;
    if (police && police.enabled === false) {
      police.enabled = true;
      if (this.savedMaxCars != null) police.setMaxCars(this.savedMaxCars);
    }
    this.savedMaxCars = null;
    if (this.ctx.player && typeof this.ctx.player.setPassenger === 'function') this.ctx.player.setPassenger(false);
  }

  start(modeId = 'normal', objective = null) {
    this.stop();
    const mode = getMode(modeId);
    this.modeId = modeId;
    this.objective = objective ? { ...objective } : null;
    this.playMode = this.objective?.mode || (modeId === 'career' ? 'normal' : modeId);
    const playDef = getMode(this.playMode);
    const goal = MODE_GOALS[this.playMode] || {};
    this.level = getLevel(modeId);
    this.levelStart = this.level;
    this.levelupXp = 0;
    this.levelupTick = 0;
    this.modeConfig = getModeConfig(modeId, this.level);
    this.freeRandom = modeId === 'normal' && !objective ? makeFreeObjective(this.level) : null;
    this.cityId = this.ctx.world?.opts?.id || localStorage.getItem('gf_city') || 'samambaia';
    const cityStory = getCityStory(this.cityId);
    this.story = this.playMode === 'historia'
      ? { stage: 0, message: cityStory.stages[0], data: cityStory }
      : null;
    this.job = this.objective?.kind === 'job' ? this.objective : null;
    this.jobStations = [];
    this.jobWorked = 0;
    this.jobNear = null;
    this.checkpoints = jobCheckpoints;
    this._interactHeld = false;
    this.alarmDelay = 0;
    this.alarmTriggered = false;
    this.savedMaxCars = this.ctx.police?.maxCars ?? null;
    if (this.ctx.traffic && typeof this.ctx.traffic.resetStats === 'function') this.ctx.traffic.resetStats();

    this.running = true;
    this.result = null;
    this.stats = freshStats();
    this.robbedStores = new Set();
    this.robberyCooldown = 0;
    this.deliveryPicked = false;
    this.timeLeft = this.objective?.timeLimit ?? this.modeConfig.timeLimit ?? (modeId === 'normal' ? null : 180);
    this.startWanted = this.objective?.wanted ?? this.modeConfig.wanted ?? playDef.wanted ?? 0;
    this.goalTarget = this.objective?.target ?? this.modeConfig.target ?? goal.target ?? 0;
    this.checkpointTarget = this.objective?.checkpoints ?? this.modeConfig.checkpoints ?? goal.target ?? 0;
    const storeCount = this.ctx.establishments?.items?.length || this.goalTarget || 3;
    this.robberyTarget = Math.max(1, Math.min(this.goalTarget || 3, storeCount));

    if (typeof this.ctx.resetRun === 'function') this.ctx.resetRun();

    const player = this.ctx.player;
    const police = this.ctx.police;
    if (!player || !police) return;
    player.level = this.level;
    this.prevWanted = police.wantedLevel || 0;

    // Turno de emprego: nenhuma polícia na cidade.
    const noPolice = !!this.objective?.noPolice || !!this.job;
    if (noPolice) {
      police.enabled = false;
      police.reset();
      police.setMaxCars(0);
    } else {
      police.enabled = true;
    }

    if ((playDef.foot || this.objective?.foot) && !player.onFoot) player.toggleMount();
    if (typeof player.setPassenger === 'function') {
      const accomplice = this.playMode === 'assalto' || this.playMode === 'historia';
      player.passengerRole = accomplice ? 'accomplice' : 'garupa';
      player.setPassenger(this.playMode === 'garupa' || accomplice);
    }

    if (!noPolice && typeof police.setChaseMode === 'function') {
      police.setChaseMode('direct', (goal.aggression ?? 1) * (this.modeConfig.aggressionMult ?? 1));
    }
    if (!noPolice && this.startWanted > 0) police.addWanted(this.startWanted, 'missão');
    if (goal.hardcore) {
      if (typeof police.setMaxCars === 'function') police.setMaxCars(Math.max(police.maxCars || 0, 18));
      police.wantedTimer = 18;
    }

    // Modo assalto começa com zero estrelas e sem polícia até o alarme tocar.
    if (this.objective?.kind === 'assalto' || this.playMode === 'assalto') {
      this.startWanted = 0;
      this.prevWanted = 0;
      if (!noPolice) {
        police.wantedLevel = 0;
        police.wantedTimer = 0;
        police.setMaxCars(0);
      }
    }

    if (this.checkpointTarget > 0) {
      this.track.create(this.checkpointTarget, this.ctx.world, player.group.position, {
        foot: playDef.foot || this.objective?.foot,
        radius: playDef.foot || this.objective?.foot ? 4.5 : 6
      });
    }

    if (this.job) this._prepareJobStations();

    const w = this.ctx.world;
    if (w && w.spawnPoints && w.spawnPoints.length) {
      const sp = w.spawnPoints[Math.floor(w.spawnPoints.length / 2)];
      this.lastPos = player.group.position.clone ? player.group.position.clone() : { x: sp.x, y: 0, z: sp.z };
    } else {
      this.lastPos = player.group.position.clone ? player.group.position.clone() : { x: 0, y: 0, z: 0 };
    }

    const label = this.job
      ? `Emprego: ${this.job.name} — ${this.job.jobPlace || this.job.jobId}`
      : this.objective ? `Missão ${this.objective.id}: ${this.objective.name}` : mode.name;
    const ability = nextAbility(this.level);
    const extra = this.freeRandom
      ? ` • Objetivo: ${this.freeRandom.name}`
      : this.story ? ` • ${this.story.message}`
      : this.job ? ' • sem polícia neste turno' : '';
    this.ctx.ui?.showMessage(`${label} • Nv ${this.level}/${MAX_LEVEL} — BOA SORTE!${extra}${ability ? ` • próx: ${ability.name}` : ''}`, 2800);
    if (this.job || this.story) {
      this.ctx.ui?.showMessage(
        this.job ? `${this.job.desc} Pressione G perto do local.` : `${cityStory.title}: ${this.story.message}`,
        3600
      );
    }
  }

  _prepareJobStations() {
    const job = this.job;
    if (!job) return;
    const world = this.ctx.world;
    const target = Math.max(1, job.target || 3);
    if (job.jobKind === 'electric') {
      const poles = (world?.lightPoles || []).filter(p => !p.fixed);
      // Embaralha para o turno não ser sempre nos mesmos postes.
      for (let i = poles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [poles[i], poles[j]] = [poles[j], poles[i]];
      }
      this.jobStations = poles.slice(0, Math.min(target, poles.length)).map(p => ({ kind: 'pole', ref: p, x: p.x, z: p.z, done: false }));
    } else if (job.jobKind === 'patrol') {
      const n = Math.min(target, 6);
      this.checkpointTarget = n;
      this.track.create(n, world, this.ctx.player.group.position, { foot: false, radius: 7 });
      this.jobStations = [];
    } else {
      const items = (this.ctx.establishments?.items || []).filter(e => e.work);
      const preferred = this.ctx.establishments?.findByName(job.jobPlace);
      const ordered = [];
      if (preferred) ordered.push(preferred);
      for (const e of items) if (e !== preferred) ordered.push(e);
      this.jobStations = ordered.slice(0, Math.min(target, ordered.length)).map(e => ({ kind: 'store', ref: e, x: e.x, z: e.z, done: false }));
    }
    this._hydrateJobCheckpoints();
  }

  _stationKey(st) {
    const ref = st.ref || {};
    const x = Number(st.x || 0).toFixed(1), z = Number(st.z || 0).toFixed(1);
    return String(ref.name ? `${ref.name}:${x}:${z}` : `${st.kind || 'cp'}:${x}:${z}`);
  }

  // Carrega os checkpoints salvos: o jogador nunca perde o progresso ao trocar de emprego.
  _hydrateJobCheckpoints() {
    const id = this.job?.jobId;
    if (!id || !this.jobStations.length) return;
    this.checkpoints.setTotal(id, this.jobStations.length);
    for (const st of this.jobStations) {
      st.key = this._stationKey(st);
      st.done = this.checkpoints.isDone(id, st.key);
      st.visited = st.done || this.checkpoints.isVisited(id, st.key);
    }
    this.jobWorked = this.jobStations.filter(s => s.done).length;
  }

  fail(reason) {
    this.finish(false, reason || 'Missão falhou');
  }

  finish(success, reason) {
    if (this.result || !this.running) return;
    this.running = false;
    // Fim do turno: a polícia volta a existir, inclusive depois de um emprego.
    const police = this.ctx.police;
    if (police) {
      police.enabled = true;
      if (this.savedMaxCars != null) police.setMaxCars(this.savedMaxCars);
      this.savedMaxCars = null;
    }
    const baseReward = this.objective?.reward ?? MODE_GOALS[this.playMode]?.reward ?? 0;
    const reward = success ? Math.round(baseReward * (this.modeConfig?.rewardMult ?? 1)) : 0;

    // XP por missão: vitória vale mais; falha ainda rende um pouco de progresso.
    const progression = grantModeXp(this.modeId, success ? 100 : 25);
    this.level = progression.level;
    this._notifyLevel(progression);
    const abilities = progression.unlocked.map(a => a.name).join(', ');
    const levelText = ` • Nv ${progression.level}/${MAX_LEVEL}${progression.leveled ? ` ↑ ${abilities}` : ''}`;
    const finalReason = `${reason || (success ? 'Missão completa' : 'Missão falhou')}${levelText}`;

    if (success && reward > 0 && typeof this.ctx.addBounty === 'function') {
      this.ctx.addBounty(reward, this.objective ? `missão ${this.objective.id}` : 'modo');
    }
    if (success && this.objective && this.modeId === 'career') {
      completeObjective(this.objective.id, this.objectives.length || 35);
    }

    this.result = {
      success,
      reason: finalReason,
      reward,
      xp: success ? 100 : 25,
      progression,
      objective: this.objective,
      mode: getMode(this.modeId),
      level: progression.level,
      elapsed: this.stats.elapsed
    };

    if (typeof this.ctx.onResult === 'function') this.ctx.onResult(this.result);
    else this.ctx.ui?.showMessage(`${success ? 'MISSÃO COMPLETA' : 'MISSÃO FALHOU'}: ${finalReason}`, 2600);
  }

  _notifyLevel(progression) {
    if (this.ctx.player) this.ctx.player.level = progression.level;
    if (progression.leveled && typeof this.ctx.onLevelUp === 'function') this.ctx.onLevelUp(progression);
  }

  // XP fora de missão: usado quando o freeroam escapa de uma perseguição.
  awardXp(amount = 100) {
    const progression = grantModeXp(this.modeId, amount);
    this.level = progression.level;
    this.modeConfig = getModeConfig(this.modeId, progression.level);
    this._notifyLevel(progression);
    return progression;
  }

  update(dt, input = {}) {
    if (!this.running || this.result) return;
    const player = this.ctx.player;
    const police = this.ctx.police;
    if (!player || !police) return;

    const s = this.stats;
    const p = player.group.position;
    s.elapsed += dt;
    s.nearCooldown = Math.max(0, s.nearCooldown - dt);

    if (this.timeLeft != null) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) { this.fail('Tempo esgotado'); return; }
    }

    const moved = this.lastPos ? Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z) : 0;
    this.lastPos = p.clone ? p.clone() : { x: p.x, y: p.y, z: p.z };
    const speedKmh = player.onFoot
      ? unitsToKmh(Math.abs(player.footSpeed || 0))
      : unitsToKmh(Math.abs(player.speed || 0));
    this.lastSpeed = speedKmh;

    if (!player.hidden) {
      if (player.onFoot) s.footDistance += moved;
      else s.distance += moved;

      if (player.wheelie > 0.35) {
        s.wheelie += dt;
        s.wheelieDistance += moved;
        s.combo += dt * 10;
      }
      if (player.skid > 0.25) { s.drift += dt; s.combo += dt * 8; }
      if (!player.onGround) {
        s.air += dt;
        s.currentAir += dt;
        s.maxAir = Math.max(s.maxAir, s.currentAir);
        s.combo += dt * 12;
      } else {
        if (player.onFoot && s.currentAir > 0.18) s.jumps++;
        s.currentAir = 0;
      }
      if (input.boost && !player.onFoot) s.turbo += dt;
      s.maxWanted = Math.max(s.maxWanted, police.wantedLevel || 0);

      const speedTarget = this.objective?.target || 0;
      if (speedTarget > 0 && speedKmh >= speedTarget) s.speedHold += dt;

      const cleanObjective = this.objective?.kind === 'clean';
      if (cleanObjective && (police.wantedLevel > 0 || player.crashed > 0.2)) s.cleanDistance = 0;
      else s.cleanDistance += moved;

      if (police.wantedLevel > 0 && s.maxWanted >= (this.objective?.wanted || 1)) s.survive += dt;

      if (this.objective?.kind === 'nearmiss' && s.nearCooldown <= 0) {
        const d = police.nearestDist ?? Infinity;
        if (d > 3 && d < 7) { s.nearMiss++; s.nearCooldown = 1.1; }
      }
    }

    this.robberyCooldown = Math.max(0, this.robberyCooldown - dt);
    const traffic = this.ctx.traffic?.stats || {};
    s.wrongWay = traffic.wrongWay || 0;
    s.scares = traffic.scares || 0;
    s.clashes = traffic.nearClash || 0;
    if (police.wantedLevel > this.prevWanted) s.bait += police.wantedLevel - this.prevWanted;
    this.prevWanted = police.wantedLevel || 0;

    const interactPressed = !!input.interact && !this._interactHeld;
    this._interactHeld = !!input.interact;

    // Assalto: o primeiro alarme não chama a polícia na hora.
    if (this.alarmDelay > 0) {
      this.alarmDelay = Math.max(0, this.alarmDelay - dt);
      if (this.alarmDelay === 0 && !this.job) {
        this.alarmTriggered = true;
        police.enabled = true;
        if (this.savedMaxCars != null) police.setMaxCars(this.savedMaxCars);
        const res = police.addWanted(1, 'alarme');
        this.ctx.ui?.showMessage(`A polícia chegou! ${res.level}★ — FUJA!`, 2400);
      }
    }

    if (this._levelupActive()) {
      this._updateLevelUp(dt, speedKmh);
      if (this.result) return;
    }

    this._checkCheckpoints(dt, speedKmh);
    if (this.job) this._updateJob(dt, interactPressed);
    else if (!this._levelupActive()) {
      this._checkModeEvents(speedKmh, interactPressed);
      this._checkGoal(speedKmh);
    }
    if (this.freeRandom?.active) this._updateFreeRandom(dt, speedKmh);
  }

  _updateJob(dt, interactPressed) {
    const job = this.job;
    if (!job) return;
    const player = this.ctx.player;
    const target = this.jobWorked || 0;
    if (job.jobKind === 'patrol') return; // rondas usam checkpoints

    let nearest = null, bestD = Infinity;
    for (const st of this.jobStations) {
      if (st.done) continue;
      const dx = player.group.position.x - st.x;
      const dz = player.group.position.z - st.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; nearest = st; }
    }
    this.jobNear = bestD < 6.5 * 6.5 ? nearest : null;
    if (!nearest || !this.jobNear) return;
    if (nearest.key && !nearest.visited) {
      nearest.visited = true;
      this.checkpoints.visit(job.jobId, nearest.key, nearest.ref?.name || job.jobPlace || 'posto');
      this.ctx.ui?.showMessage(`Checkpoint marcado: ${nearest.ref?.name || job.jobPlace || 'posto'} — pressione G para trabalhar`, 1800);
    }
    this.ctx.ui?.showMessage(`${job.jobAction || 'Trabalhar'}: pressione G (${target}/${this.jobStations.length})`, 220);
    if (!interactPressed) return;

    nearest.done = true;
    this.jobWorked++;
    if (nearest.key) this.checkpoints.mark(job.jobId, nearest.key, nearest.ref?.name || job.jobPlace || 'checkpoint');
    if (typeof this.ctx.onJobTask === 'function') this.ctx.onJobTask(job.jobId);
    if (nearest.kind === 'pole' && nearest.ref) {
      nearest.ref.fixed = true;
      if (typeof this.ctx.onPoleFixed === 'function') this.ctx.onPoleFixed(this.cityId, nearest.ref.x, nearest.ref.z);
      if (nearest.ref.lamp?.material) nearest.ref.lamp.material.color.setHex(0xfff8e1);
      if (nearest.ref.glow) nearest.ref.glow.intensity = 0.7;
      this.ctx.ui?.showMessage(`Poste consertado! (${this.jobWorked}/${this.jobStations.length})`, 1400);
    } else {
      this.ctx.ui?.showMessage(`${job.jobAction || 'Trabalho'} concluído em ${nearest.ref?.name || 'local'} (${this.jobWorked}/${this.jobStations.length})`, 1600);
    }
    if (this.jobWorked >= this.jobStations.length) {
      this.finish(true, `${this.jobWorked} tarefas de ${job.name} concluídas`);
    }
  }

  _levelupActive() {
    const kind = this.objective?.kind || MODE_GOALS[this.playMode]?.kind;
    return kind === 'levelup';
  }

  // Modo "Upar de Nível": XP vem de manobras e velocidade, salvo aos poucos.
  _updateLevelUp(dt, speedKmh = 0) {
    const player = this.ctx.player;
    const xpMode = MODE_GOALS[this.playMode]?.kind === 'levelup' ? this.playMode : this.modeId;
    const rate = 3
      + Math.min(8, Math.max(0, speedKmh) / 35)
      + ((player?.wheelie || 0) > 0.35 ? 6 : 0)
      + ((player?.skid || 0) > 0.25 ? 5 : 0)
      + (!player?.onGround ? 4 : 0)
      + (this.ctx.police?.wantedLevel > 0 ? 3 : 0);
    this.levelupXp += rate * dt;
    this.levelupTick += dt;
    if (this.levelupTick < 1.5) return;
    this.levelupTick = 0;
    const amount = Math.floor(this.levelupXp);
    if (amount <= 0) return;
    this.levelupXp -= amount;
    const progress = grantModeXp(xpMode, amount);
    this.level = progress.level;
    this.modeConfig = getModeConfig(this.modeId, this.level);
    this._notifyLevel(progress);
    this.checkpoints.mark('levelup', `level-${progress.level}`, `Nível ${progress.level}`);
    if (progress.leveled) {
      const ability = progress.unlocked.map(a => a.name).join(', ');
      this.ctx.ui?.showMessage(`Nível ${progress.level}/${MAX_LEVEL}!${ability ? ` ${ability} desbloqueado` : ''}`, 2200);
    }
    const target = Math.max(1, this.objective?.levelTarget || this.modeConfig.levelTarget || 1);
    if (progress.level >= this.levelStart + target) {
      this.finish(true, `Subiu ${progress.level - this.levelStart} nível(eis) em modo Upar de Nível`);
    }
  }

  _updateFreeRandom(dt, speedKmh) {
    const f = this.freeRandom;
    const s = this.stats;
    f.elapsed += dt;
    if (f.elapsed >= f.timeLimit) {
      this.ctx.ui?.showMessage(`Objetivo falhou: ${f.name}. Próximo objetivo chegando...`, 1800);
      this.freeRandom = makeFreeObjective(this.level);
      return;
    }
    let progress = 0;
    switch (f.kind) {
      case 'speed': progress = s.speedHold; break;
      case 'distance': progress = s.distance; break;
      case 'wheelie': progress = s.wheelie; break;
      case 'drift': progress = s.drift; break;
      case 'air': progress = s.air; break;
      case 'jump': progress = s.jumps; break;
      case 'wrongWay': progress = s.wrongWay; break;
      case 'nearClash': progress = s.clashes; break;
      case 'scares': progress = s.scares; break;
      case 'escape': progress = (this.ctx.police?.wantedLevel || 0) === 0 && s.maxWanted >= f.wanted ? 1 : 0; break;
      default: progress = 0;
    }
    if (progress < f.target && f.kind !== 'escape') return;
    f.active = false;
    const progression = this.awardXp(120 + this.level * 2);
    if (typeof this.ctx.addBounty === 'function') this.ctx.addBounty(f.reward, 'objetivo free');
    this.ctx.ui?.showMessage(
      `${f.name} concluído! +${f.reward} bounty • Nv ${progression.level}/${MAX_LEVEL}${progression.leveled ? ' • moto turbinada!' : ''}`,
      2800
    );
    this.freeRandom = makeFreeObjective(this.level);
  }

  // Eventos dos modos novos: assalto a pé com alarme atrasado e fuga para a borda do mapa.
  _checkModeEvents(speedKmh, interactPressed = false) {
    const playMode = this.playMode;
    const player = this.ctx.player;
    const police = this.ctx.police;
    const goal = MODE_GOALS[playMode] || {};
    const kind = this.objective?.kind || goal.kind;
    const isRobbery = kind === 'assalto' || kind === 'story';

    if (isRobbery && this.robberyCooldown <= 0 && !player.hidden && player.onFoot && interactPressed) {
      const target = this.robberyTarget || this.goalTarget || 3;
      const stores = this.ctx.establishments?.items || [];
      for (const store of stores) {
        const key = `${store.name}:${store.x}:${store.z}`;
        if (this.robbedStores.has(key)) continue;
        const dx = player.group.position.x - store.x;
        const dz = player.group.position.z - store.z;
        const r = (store.radius || 2.2) + 4;
        if (dx * dx + dz * dz <= r * r) {
          this.robbedStores.add(key);
          this.stats.robberies++;
          this.checkpoints.mark(this.playMode === 'historia' ? 'historia' : 'assalto', key, store.name);
          this.robberyCooldown = 1.2;
          if (typeof this.ctx.addBounty === 'function') this.ctx.addBounty(60, 'assalto');
          // O alarme não chama a polícia imediatamente: o jogador tem ~8s de vantagem.
          if (this.alarmDelay <= 0 && !this.alarmTriggered) {
            this.alarmDelay = 8;
            this.ctx.ui?.showMessage('Alarme disparado! A polícia chega em alguns segundos — FUJA!', 2600);
          }
          this.ctx.ui?.showMessage(`Assalto: ${store.name} (${this.stats.robberies}/${target}) — FUJA!`, 2200);
          break;
        }
      }
    }

    if (kind === 'wrongWay' || kind === 'scares') {
      const target = this.goalTarget || goal.target || 8;
      const value = kind === 'wrongWay' ? this.stats.wrongWay : this.stats.scares;
      if (kind === 'wrongWay' && value >= target) this.finish(true, `${Math.floor(value)}s na contra-mão`);
      if (kind === 'scares' && value >= target) this.finish(true, `${Math.floor(value)} pedestres assustados`);
    }

    if (kind === 'bait') {
      const target = this.goalTarget || goal.target || 5;
      if (this.stats.bait >= target) this.finish(true, `${this.stats.bait} provocações policiais`);
    }

    if (kind === 'story' && this.story) {
      const stages = this.story.data?.stages || [];
      if (this.story.stage === 0 && this.stats.robberies >= 1) {
        this.story.stage = 1;
        this.story.message = stages[1] || '2/3: provoque o trânsito (near clash ou susto)';
        this.ctx.ui?.showMessage(`${this.story.data?.title || 'História'}: loja assaltada! ${this.story.message}`, 2600);
      }
      if (this.story.stage === 1 && (this.stats.clashes >= 1 || this.stats.scares >= 1)) {
        this.story.stage = 2;
        this.story.message = stages[2] || '3/3: fuja e zere as estrelas';
        this.ctx.ui?.showMessage(`Caos na rua! ${this.story.message}`, 2600);
      }
      if (this.story.stage === 2 && this.stats.maxWanted > 0 && police.wantedLevel === 0 && speedKmh > 20) {
        this.finish(true, `História concluída: ${this.story.data?.title || 'assalto, caos e fuga'}!`);
      }
    }

    if (kind === 'cityEscape') {
      const half = (this.ctx.world?.mapSize || 440) / 2;
      const limit = Math.max(60, half - 10);
      const p = player.group.position;
      this.stats.edgeDistance = Math.max(Math.abs(p.x), Math.abs(p.z));
      this.stats.edgeLimit = limit;
      if (this.stats.edgeDistance >= limit) this.stats.cityExit = 1;
    }
  }

  _checkCheckpoints(dt, speedKmh) {
    if (!this.track.active || !this.track.points.length) return;
    const minSpeed = this.objective?.minSpeed || 0;
    const canHit = minSpeed <= 0 || speedKmh >= minSpeed;
    const hit = this.track.update(dt, this.ctx.player.group.position, canHit);
    if (!hit) return;
    if (this.playMode === 'entrega' && !this.deliveryPicked) {
      this.deliveryPicked = true;
      this.ctx.ui?.showMessage('Pacote coletado! Faça as entregas nos anéis amarelos.', 2200);
    }
    if (this.job?.jobKind === 'patrol' && this.job.jobId) {
      this.checkpoints.mark(this.job.jobId, `ronda-${hit.hits}`, 'Patrulha');
    }
    if (hit.hits >= this.checkpointTarget) {
      const extra = this.objective?.turboTarget || 0;
      if (extra > 0 && this.stats.turbo < extra) return;
      const reason = this.job?.jobKind === 'patrol'
        ? `${hit.hits} rondas de patrulha concluídas`
        : this.playMode === 'entrega'
          ? `${Math.max(0, hit.hits - 1)} entregas concluídas`
          : `${hit.hits} checkpoints concluídos`;
      this.finish(true, reason);
    }
  }

  _checkGoal(speedKmh) {
    const obj = this.objective;
    const goal = MODE_GOALS[this.playMode] || {};
    const kind = obj?.kind || goal.kind;
    const target = obj?.target ?? goal.target ?? 0;
    const s = this.stats;

    switch (kind) {
      case 'speed':
        if (obj && s.speedHold >= (obj.hold || 3)) this.finish(true, `Velocidade mantida: ${Math.round(speedKmh)} km/h`);
        break;
      case 'distance':
        if (obj?.foot ? s.footDistance >= target : s.distance >= target) this.finish(true, `${Math.round(target)} m percorridos`);
        break;
      case 'clean':
        if (s.cleanDistance >= target) this.finish(true, 'Corrida limpa concluída');
        break;
      case 'wheelie':
        if (s.wheelie >= target) this.finish(true, `${Math.round(s.wheelie)}s empinado`);
        break;
      case 'wheelieDistance':
        if (s.wheelieDistance >= target) this.finish(true, `${Math.round(s.wheelieDistance)} m empinando`);
        break;
      case 'drift':
        if (s.drift >= target) this.finish(true, `${Math.round(s.drift)}s derrapando`);
        break;
      case 'air':
        if (s.air >= target) this.finish(true, `${Math.round(s.air)}s no ar`);
        break;
      case 'longAir':
        if (s.maxAir >= target) this.finish(true, `Salto de ${s.maxAir.toFixed(1)}s`);
        break;
      case 'jump':
        if (s.jumps >= target) this.finish(true, `${s.jumps} saltos`);
        break;
      case 'wanted':
        if (this.ctx.police.wantedLevel >= target) this.finish(true, `${target} estrelas atingidas`);
        break;
      case 'survive':
        if (s.survive >= target) this.finish(true, `${Math.round(s.survive)}s sobreviveu`);
        break;
      case 'nearmiss':
        if (s.nearMiss >= target) this.finish(true, `${s.nearMiss} desvios por pouco`);
        break;
      case 'wrongWay':
        if (s.wrongWay >= target) this.finish(true, `${Math.floor(s.wrongWay)}s na contra-mão`);
        break;
      case 'scares':
        if (s.scares >= target) this.finish(true, `${s.scares} pedestres assustados`);
        break;
      case 'bait':
        if (s.bait >= target) this.finish(true, `${s.bait} provocações policiais`);
        break;
      case 'story':
        // concluído em _checkModeEvents
        break;
      case 'turbo':
        if (s.turbo >= target) this.finish(true, `${Math.round(s.turbo)}s de turbo`);
        break;
      case 'combo':
        if (s.combo >= target) this.finish(true, `${Math.round(s.combo)} pontos de manobras`);
        break;
      case 'escape':
        if (s.maxWanted >= target && this.ctx.police.wantedLevel === 0 && !this.ctx.player.hidden) {
          this.finish(true, `Fugiu de ${target} estrelas`);
        }
        break;
      case 'assalto': {
        const stores = this.robberyTarget || target;
        if (s.robberies >= stores && this.alarmTriggered && this.ctx.police.wantedLevel === 0) {
          this.finish(true, `${s.robberies} lojas assaltadas e fuga concluída`);
        }
        break;
      }
      case 'cityEscape':
        if (s.cityExit >= 1) this.finish(true, 'Você fugiu da cidade');
        break;
      case 'legend': {
        const cpOk = this.track.hits >= this.checkpointTarget;
        const escapeOk = s.maxWanted >= target && this.ctx.police.wantedLevel === 0;
        const wheelieOk = s.wheelie >= (obj?.wheelieTarget || 8);
        const driftOk = s.drift >= (obj?.driftTarget || 8);
        if (cpOk && escapeOk && wheelieOk && driftOk) this.finish(true, 'Lenda do Grau desbloqueada!');
        break;
      }
      case 'checkpoints':
        // concluído em _checkCheckpoints
        break;
      default:
        break;
    }
  }

  _freeProgressValue(kind) {
    const s = this.stats;
    switch (kind) {
      case 'speed': return s.speedHold;
      case 'distance': return s.distance;
      case 'wheelie': return s.wheelie;
      case 'drift': return s.drift;
      case 'air': return s.air;
      case 'jump': return s.jumps;
      case 'wrongWay': return s.wrongWay;
      case 'nearClash': return s.clashes;
      case 'scares': return s.scares;
      case 'escape': return (s.maxWanted >= (this.freeRandom?.wanted || 2) && this.ctx.police?.wantedLevel === 0) ? 1 : 0;
      default: return 0;
    }
  }

  getFreeHudProgress(speedKmh = 0) {
    const f = this.freeRandom;
    if (!f) return '';
    const value = this._freeProgressValue(f.kind);
    const unit = f.kind === 'speed' ? ' km/h mantidos'
      : f.kind === 'distance' ? ' m'
      : ['wrongWay', 'wheelie', 'drift', 'air'].includes(f.kind) ? 's'
      : '';
    const shown = f.kind === 'escape' ? (value ? 'OK' : `${f.wanted}★ → 0★`) : `${Math.floor(value)}${unit} / ${f.target}${unit}`;
    return `${shown} • ${Math.round(speedKmh)} km/h`;
  }

  getHud() {
    const mode = getMode(this.modeId);
    const visible = this.running && (this.modeId !== 'normal' || !!this.objective || !!this.freeRandom?.active);
    if (!visible) return { visible: false };
    const obj = this.objective;
    const goal = MODE_GOALS[this.playMode] || {};
    const kind = obj?.kind || goal.kind;
    const target = this.goalTarget || obj?.target || goal.target || 0;
    const s = this.stats;
    const wanted = this.ctx.police?.wantedLevel || 0;

    let progress = '';
    switch (kind) {
      case 'levelup': {
        const lvTarget = Math.max(1, obj?.levelTarget || goal.levelTarget || 1);
        const gained = Math.max(0, this.level - this.levelStart);
        progress = `Níveis ${gained}/${lvTarget} • Nv ${this.level}/${MAX_LEVEL} • XP ${Math.floor(this.levelupXp)}`;
        break;
      }
      case 'job': {
        const saved = this.job?.jobId ? this.checkpoints.get(this.job.jobId).completed.length : 0;
        progress = this.job?.jobKind === 'patrol'
          ? `${this.track.hits} / ${this.checkpointTarget} rondas`
          : `${this.jobWorked} / ${this.jobStations.length || target} tarefas • sem polícia`;
        progress += ` • checkpoints salvos ${saved}`;
        break;
      }
      case 'speed': progress = `${Math.round(this.lastSpeed || 0)} / ${target} km/h • ${Math.floor(s.speedHold)}s`; break;
      case 'distance': progress = `${Math.round(obj?.foot ? s.footDistance : s.distance)} / ${target} m`; break;
      case 'clean': progress = `${Math.round(s.cleanDistance)} / ${target} m (sem batidas)`; break;
      case 'wheelie': progress = `${s.wheelie.toFixed(1)} / ${target}s`; break;
      case 'wheelieDistance': progress = `${Math.round(s.wheelieDistance)} / ${target} m`; break;
      case 'drift': progress = `${s.drift.toFixed(1)} / ${target}s`; break;
      case 'air': progress = `${s.air.toFixed(1)} / ${target}s`; break;
      case 'longAir': progress = `${s.maxAir.toFixed(1)} / ${target}s`; break;
      case 'jump': progress = `${s.jumps} / ${target}`; break;
      case 'wanted': progress = `${wanted} / ${target} ★`; break;
      case 'survive': progress = `${Math.floor(s.survive)} / ${target}s`; break;
      case 'nearmiss': progress = `${s.nearMiss} / ${target}`; break;
      case 'turbo': progress = `${s.turbo.toFixed(1)} / ${target}s`; break;
      case 'combo': progress = `${Math.round(s.combo)} / ${target} pts`; break;
      case 'wrongWay': progress = `${Math.floor(s.wrongWay)} / ${target}s na contra-mão`; break;
      case 'scares': progress = `${s.scares} / ${target} sustos`; break;
      case 'bait': progress = `${s.bait} / ${target} provocações • ${wanted}★`; break;
      case 'story': progress = this.story?.message || `${this.stats.robberies} ações`; break;
      case 'escape': progress = `máx ${s.maxWanted}★ • agora ${wanted}★`; break;
      case 'assalto': progress = `Lojas ${s.robberies}/${this.robberyTarget || target} • salvos ${this.checkpoints.get('assalto').completed.length} • ${wanted}★ ${wanted > 0 ? '— FUJA' : '— fuga OK'}`; break;
      case 'cityEscape': progress = `Borda ${Math.round(s.edgeDistance)}/${Math.round(s.edgeLimit || 1)} m`; break;
      case 'legend': progress = `CP ${this.track.hits}/${this.checkpointTarget} • fogem ${s.maxWanted}★ • empina ${Math.floor(s.wheelie)}s • drift ${Math.floor(s.drift)}s`; break;
      case 'checkpoints':
      default:
        if (this.playMode === 'entrega') {
          const deliveries = Math.max(0, this.track.hits - (this.deliveryPicked ? 1 : 0));
          progress = `${this.deliveryPicked ? 'Pacote ✓' : 'Buscar pacote'} • entregas ${deliveries}/${Math.max(0, this.checkpointTarget - 1)}`;
        } else {
          progress = `Checkpoints ${this.track.hits} / ${this.checkpointTarget}`;
        }
        break;
    }

    if (this.checkpointTarget > 0 && kind !== 'legend' && this.playMode !== 'entrega') {
      progress += ` • anel ${this.track.index + 1}`;
    }

    let objectiveText = obj?.desc || mode.desc;
    if (kind === 'job' && this.job) objectiveText = `${this.job.name}: ${this.job.jobPlace || this.job.jobAction || 'trabalhe'}`;
    if (!obj && kind === 'assalto') objectiveText = `Desça da moto (F), assalte ${this.robberyTarget} lojas com G e fuja`;
    if (!obj && kind === 'cityEscape') objectiveText = 'Escape até a borda do mapa';
    if (!obj && this.playMode === 'entrega') objectiveText = `Pegue o pacote e faça ${Math.max(0, this.checkpointTarget - 1)} entregas`;
    if (!obj && this.playMode === 'fuga-impossivel') objectiveText = 'Hardcore: escape de 5★ sem ser preso';
    if (!obj && kind === 'wrongWay') objectiveText = 'Maniac: ande na contra-mão e faça desvios por pouco';
    if (!obj && kind === 'scares') objectiveText = 'Satanic: corra em alta velocidade e provoque os NPCs';
    if (!obj && kind === 'bait') objectiveText = 'CopBait: provoque a polícia e sobreviva';
    if (!obj && kind === 'story') objectiveText = 'História: assalto, caos de rua e fuga';
    if (!obj && kind === 'levelup') objectiveText = 'Ganhe XP correndo, empinando, derrapando e fugindo da polícia';

    let hint = obj?.hint || '';
    if (!hint && kind === 'assalto') hint = 'Desça da moto (F) e pressione G na loja. O alarme demora a chamar a polícia.';
    if (kind === 'job' && this.job) hint = `Pressione G em ${this.job.jobPlace || 'cada posto'} — nenhuma polícia neste turno.`;
    if (!hint && kind === 'cityEscape') hint = 'Vá até a borda do mapa antes do tempo acabar.';
    if (!hint && this.playMode === 'entrega') hint = '1º anel: pegar o pacote • demais: entregar.';
    if (!hint && this.playMode === 'fuga-impossivel') hint = '5★ fixas: fuja até as estrelas zerarem sem usar esconderijo.';
    if (!hint && kind === 'wrongWay') hint = 'O trânsito pode denunciar. Desvie por pouco sem bater.';
    if (!hint && kind === 'scares') hint = 'Passe perto dos pedestres acima de 85 km/h.';
    if (!hint && kind === 'bait') hint = 'Deixe a polícia te ver, junte estrelas e não seja preso.';
    if (!hint && kind === 'story') hint = this.story?.message || 'Três ações de rua em sequência.';
    if (!hint && kind === 'levelup') hint = 'Cada manobra vira XP; ao subir de nível a moto é turbinada.';
    if (this.freeRandom?.active && this.modeId === 'normal') {
      objectiveText = `Objetivo aleatório: ${this.freeRandom.name} — ${this.freeRandom.desc}`;
      hint = this.freeRandom.hint;
      progress = this.getFreeHudProgress(this.lastSpeed || 0);
    } else if (!hint && this.modeId === 'normal') hint = 'Fuja da polícia: escapar também dá XP no Freeroam.';

    let progressBar = this.track.active ? this.track.progress : Math.min(1, s.elapsed / Math.max(1, target || 60));
    if (kind === 'levelup') {
      const need = xpNeededForLevel(this.level);
      progressBar = Math.min(1, (getModeXp(this.modeId) + Math.floor(this.levelupXp)) / Math.max(1, need));
    }
    if (kind === 'job') progressBar = Math.min(1, (this.job?.jobKind === 'patrol' ? this.track.hits : this.jobWorked) / Math.max(1, this.jobStations.length || this.checkpointTarget || target || 1));
    if (kind === 'assalto') progressBar = Math.min(1, s.robberies / Math.max(1, this.robberyTarget || target || 1));
    if (kind === 'cityEscape') progressBar = Math.min(1, s.edgeDistance / Math.max(1, s.edgeLimit || 1));
    if (kind === 'escape') progressBar = Math.min(1, s.maxWanted / Math.max(1, target || 1));
    if (this.freeRandom?.active) {
      progressBar = Math.min(1, this._freeProgressValue(this.freeRandom.kind) / Math.max(1, this.freeRandom.target));
    }

    return {
      visible: true,
      title: `${obj ? `${obj.id}. ${obj.name}` : mode.name} • Nv ${this.level}/${MAX_LEVEL}`,
      objective: objectiveText,
      hint,
      progress,
      timer: this.freeRandom?.active
        ? fmtTime(this.freeRandom.timeLimit - this.freeRandom.elapsed)
        : (this.timeLeft != null ? fmtTime(this.timeLeft) : fmtTime(s.elapsed)),
      timerLabel: this.freeRandom?.active ? 'Objetivo' : (this.timeLeft != null ? 'Restante' : 'Tempo'),
      progressBar
    };
  }
}
