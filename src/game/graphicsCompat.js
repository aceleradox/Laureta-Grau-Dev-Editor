// Detecta compatibilidade gráfica e administra presets para evitar FPS baixo.
// A config de arquivo (laureta.sub15) agora é a fonte principal das opções de performance.
const WEB_STORAGE_KEY = 'gf_graphics_v2';
const ELECTRON_STORAGE_KEY = 'gf_graphics_electron';

export function isElectron() {
  return /Electron/i.test(typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
}

function storageKey() {
  return isElectron() ? ELECTRON_STORAGE_KEY : WEB_STORAGE_KEY;
}

// Config injetada pelo launcher electronlowend.js via preload (window.electronAPI.lowEnd).
export function getInjectedLowEnd() {
  try {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    return api && api.lowEnd ? api.lowEnd : null;
  } catch {
    return null;
  }
}

export const GRAPHICS_PRESETS = {
  // Preset dedicado ao Electron: o renderer é criado com ele antes do WebGL iniciar,
  // então antialias/resolução já nascem leves (não dá para mudar o antialias depois).
  electron: { pixelRatio: 0.4, shadows: false, antialias: false, fog: true, rampJump: true, radio: false, sensitivity: 1, cameraMode: 0, renderDistance: 75, traffic: 1, police: 3, maxFps: 30, worldDetail: 0.18, vegetationDetail: 0.18, windEvery: 4, poleLights: false, storeDetail: 0.2, establishments: 7, minimapEvery: 3, hudEvery: 2, softCollision: true, collisionRagdoll: true, dismountRagdoll: true, runAnimation: true, jumpAnimation: true, ragdoll: true, grabClimb: true, autoQuality: false, preset: 'electron' },
  ultra:    { pixelRatio: 0.35, shadows: false, antialias: false, fog: true, rampJump: true, radio: false, sensitivity: 1, cameraMode: 0, renderDistance: 60, traffic: 0, police: 2, maxFps: 24, worldDetail: 0.15, vegetationDetail: 0.12, windEvery: 6, poleLights: false, storeDetail: 0.15, establishments: 6, minimapEvery: 4, hudEvery: 3, softCollision: true, collisionRagdoll: true, dismountRagdoll: true, runAnimation: true, jumpAnimation: true, ragdoll: true, grabClimb: true, autoQuality: false, preset: 'ultra' },
  low:      { pixelRatio: 0.45, shadows: false, antialias: false, fog: true, rampJump: true, radio: false, sensitivity: 1, cameraMode: 0, renderDistance: 85, traffic: 1, police: 3, maxFps: 30, worldDetail: 0.18, vegetationDetail: 0.2, windEvery: 4, poleLights: false, storeDetail: 0.25, establishments: 8, minimapEvery: 3, hudEvery: 2, softCollision: true, collisionRagdoll: true, dismountRagdoll: true, runAnimation: true, jumpAnimation: true, ragdoll: true, grabClimb: true, autoQuality: false, preset: 'low' },
  medium:   { pixelRatio: 0.8, shadows: false, antialias: false, fog: true, rampJump: true, radio: false, sensitivity: 1, cameraMode: 0, renderDistance: 180, traffic: 5, police: 6, maxFps: 45, worldDetail: 0.5, vegetationDetail: 0.45, windEvery: 2, poleLights: false, storeDetail: 0.5, establishments: 12, minimapEvery: 2, hudEvery: 1, softCollision: true, collisionRagdoll: true, dismountRagdoll: true, runAnimation: true, jumpAnimation: true, ragdoll: true, grabClimb: true, autoQuality: false, preset: 'medium' },
  high:     { pixelRatio: 1.0, shadows: true, antialias: true, fog: true, rampJump: true, radio: false, sensitivity: 1, cameraMode: 0, renderDistance: 300, traffic: 9, police: 10, maxFps: 60, worldDetail: 0.85, vegetationDetail: 0.8, windEvery: 1, poleLights: true, storeDetail: 0.85, establishments: 18, minimapEvery: 1, hudEvery: 1, softCollision: true, collisionRagdoll: true, dismountRagdoll: true, runAnimation: true, jumpAnimation: true, ragdoll: true, grabClimb: true, autoQuality: false, preset: 'high' }
};

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

// Valores adicionais compartilhados por todos os presets (qualidade manual).
const PRESET_EXTRAS = {
  fogNear: 20,
  shadowMapSize: 512,
  lensflare: false,
  dynamicResolution: false,
  minimap: true,
  pedestrianDetail: 1,
  treeDensity: 1,
  bushDensity: 1,
  grassDensity: 1,
  overridesLocalSettings: false
};

export function getPreset(name) {
  const preset = GRAPHICS_PRESETS[name] || GRAPHICS_PRESETS.medium;
  return {
    ...PRESET_EXTRAS,
    ...preset,
    // Presets leves também reduzem pedestres/vegetação automaticamente.
    pedestrianDetail: preset.pedestrianDetail ?? (preset.preset === 'ultra' ? 0 : preset.preset === 'electron' || preset.preset === 'low' ? 0.3 : 1),
    treeDensity: preset.treeDensity ?? (preset.preset === 'ultra' ? 0.2 : preset.preset === 'electron' || preset.preset === 'low' ? 0.5 : 1),
    bushDensity: preset.bushDensity ?? (preset.preset === 'ultra' ? 0.15 : preset.preset === 'electron' || preset.preset === 'low' ? 0.4 : 1),
    grassDensity: preset.grassDensity ?? (preset.preset === 'ultra' ? 0.15 : preset.preset === 'electron' || preset.preset === 'low' ? 0.3 : 1)
  };
}

export function normalizeGraphics(s = {}) {
  return {
    pixelRatio: clamp(Number(s.pixelRatio ?? 0.65), 0.35, 1.5),
    shadows: !!s.shadows,
    antialias: s.antialias === true,
    fog: s.fog !== false,
    rampJump: s.rampJump !== false,
    radio: s.radio === true,
    sensitivity: clamp(Number(s.sensitivity) || 1, 0.5, 2),
    cameraMode: clamp(Math.round(Number(s.cameraMode) || 0), 0, 2),
    renderDistance: clamp(Number(s.renderDistance ?? 120), 60, 500),
    fogNear: clamp(Number(s.fogNear ?? 20), 5, 200),
    shadowMapSize: clamp(Math.round(Number(s.shadowMapSize ?? 512)), 256, 2048),
    lensflare: s.lensflare === true,
    dynamicResolution: false,
    minimap: s.minimap !== false,
    traffic: clamp(Math.round(Number(s.traffic ?? 4)), 0, 16),
    pedestrianDetail: clamp(Number(s.pedestrianDetail ?? 1), 0, 1.5),
    police: clamp(Math.round(Number(s.police ?? 4)), 0, 14),
    maxFps: clamp(Math.round(Number(s.maxFps ?? 45)), 24, 120),
    worldDetail: clamp(Number(s.worldDetail ?? 0.35), 0.15, 1),
    vegetationDetail: clamp(Number(s.vegetationDetail ?? s.worldDetail ?? 0.35), 0.1, 1),
    treeDensity: clamp(Number(s.treeDensity ?? 1), 0, 2),
    bushDensity: clamp(Number(s.bushDensity ?? 1), 0, 2),
    grassDensity: clamp(Number(s.grassDensity ?? 1), 0, 2),
    windEvery: clamp(Math.round(Number(s.windEvery ?? 2)), 1, 8),
    poleLights: s.poleLights === true,
    storeDetail: clamp(Number(s.storeDetail ?? s.worldDetail ?? 0.35), 0.15, 1),
    establishments: clamp(Math.round(Number(s.establishments ?? 12)), 6, 22),
    minimapEvery: clamp(Math.round(Number(s.minimapEvery ?? 2)), 1, 5),
    hudEvery: clamp(Math.round(Number(s.hudEvery ?? 1)), 1, 5),
    softCollision: s.softCollision !== false,
    collisionRagdoll: s.collisionRagdoll === true,
    dismountRagdoll: s.dismountRagdoll !== false,
    runAnimation: s.runAnimation !== false,
    jumpAnimation: s.jumpAnimation !== false,
    ragdoll: s.ragdoll !== false,
    grabClimb: s.grabClimb !== false,
    overridesLocalSettings: s.overridesLocalSettings === true,
    autoQuality: false,
    preset: s.preset || 'custom'
  };
}

export function loadGraphicsSettings() {
  try {
    // Launcher low-end sempre força o preset, ignorando qualquer config salva.
    const injected = getInjectedLowEnd();
    if (injected) return normalizeGraphics({ ...getPreset('electron'), ...injected, preset: 'electron' });
    // Electron usa uma chave própria: a config da web não pode deixar o EXE pesado.
    const raw = localStorage.getItem(storageKey());
    if (!raw) return null;
    return normalizeGraphics(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveGraphicsSettings(settings) {
  try {
    const clean = normalizeGraphics(settings);
    localStorage.setItem(storageKey(), JSON.stringify(clean));
    return clean;
  } catch {
    return null;
  }
}

// Une arquivo (laureta.sub15), compatibilidade e localStorage numa única config.
// Quando overridesLocalSettings=true, o arquivo manda — ideal para corrigir lag
// sem depender de um save antigo com qualidade alta.
export function resolveGraphicsSettings(config = {}) {
  const compat = detectGraphicsCompatibility();
  const injected = getInjectedLowEnd();
  const file = config && typeof config === 'object' ? (config.graphics || {}) : {};
  const physics = config?.physics || {};
  const animation = config?.animation || {};
  const base = injected ? getPreset('electron') : getPreset(compat.preset);
  const fileMerged = {
    ...base,
    ...file,
    softCollision: physics.softCollision ?? file.softCollision ?? base.softCollision,
    collisionRagdoll: physics.collisionRagdoll ?? file.collisionRagdoll ?? base.collisionRagdoll,
    dismountRagdoll: physics.dismountRagdoll ?? file.dismountRagdoll ?? base.dismountRagdoll,
    runAnimation: animation.run ?? file.runAnimation ?? base.runAnimation,
    jumpAnimation: animation.jump ?? file.jumpAnimation ?? base.jumpAnimation,
    ragdoll: animation.ragdoll ?? file.ragdoll ?? base.ragdoll,
    grabClimb: animation.grabClimb ?? file.grabClimb ?? base.grabClimb
  };
  const saved = injected ? null : loadGraphicsSettings();
  const merged = file.overridesLocalSettings === true
    ? fileMerged
    : { ...fileMerged, ...(saved || {}) };
  return { compat, settings: normalizeGraphics(merged) };
}

export function detectGraphicsCompatibility() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  const info = {
    webgl: !!gl,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    cores: navigator.hardwareConcurrency || 4,
    memory: navigator.deviceMemory || 4,
    mobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent),
    electron: isElectron(),
    vendor: 'unknown',
    renderer: 'unknown',
    preset: 'medium'
  };

  if (gl) {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      info.vendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || info.vendor;
      info.renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || info.renderer;
    }
  }

  const gpuText = String(info.renderer || '').toLowerCase();
  const software = /swiftshader|software|llvmpipe|basic render|microsoft basic/.test(gpuText);
  // No Electron o padrão é o preset exclusivo e leve (chave gf_graphics_electron).
  // A escolha do jogador fica salva só nessa chave, separada da versão web.
  const low = software || info.mobile || info.cores <= 4 || info.memory <= 4 || !info.webgl;
  const high = !low && !info.electron && info.cores >= 8 && info.memory >= 8;
  info.preset = getInjectedLowEnd() ? 'electron' : info.electron ? 'electron' : low ? 'low' : high ? 'high' : 'medium';
  info.softwareGpu = software;
  info.settings = getPreset(info.preset);
  return info;
}

export function applyGraphicsPreset(renderer, scene, config, presetSettings, camera = null) {
  if (!presetSettings) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, presetSettings.pixelRatio));
  renderer.shadowMap.enabled = !!presetSettings.shadows;
  if (scene && scene.fog) {
    scene.fog.far = presetSettings.renderDistance;
    if (Number.isFinite(presetSettings.fogNear)) scene.fog.near = presetSettings.fogNear;
  }
  if (scene && presetSettings.shadowMapSize) {
    const size = clamp(Math.round(presetSettings.shadowMapSize), 256, 2048);
    scene.traverse(o => {
      if (!o.isLight || !o.shadow?.mapSize) return;
      o.shadow.mapSize.set(size, size);
      if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
    });
  }
  if (camera) {
    camera.far = presetSettings.renderDistance + 120;
    camera.updateProjectionMatrix();
  }
  if (config && config.graphics) Object.assign(config.graphics, presetSettings);
}
