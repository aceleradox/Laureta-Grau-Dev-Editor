// Detecta compatibilidade gráfica e administra presets para evitar FPS baixo.
const STORAGE_KEY = 'gf_graphics_v2';

export const GRAPHICS_PRESETS = {
  low:    { pixelRatio: 0.65, shadows: false, antialias: false, fog: true, renderDistance: 150, traffic: 4,  police: 5,  maxFps: 45, worldDetail: 0.35, autoQuality: false, preset: 'low' },
  medium: { pixelRatio: 1.0,  shadows: false, antialias: true,  fog: true, renderDistance: 260, traffic: 8,  police: 9,  maxFps: 60, worldDetail: 0.7,  autoQuality: false, preset: 'medium' },
  high:   { pixelRatio: 1.25, shadows: true,  antialias: true,  fog: true, renderDistance: 380, traffic: 12, police: 12, maxFps: 60, worldDetail: 1,    autoQuality: false, preset: 'high' }
};

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

export function getPreset(name) {
  return { ...(GRAPHICS_PRESETS[name] || GRAPHICS_PRESETS.medium) };
}

export function normalizeGraphics(s = {}) {
  return {
    pixelRatio: clamp(Number(s.pixelRatio) || 1, 0.5, 1.5),
    shadows: !!s.shadows,
    antialias: s.antialias !== false,
    fog: s.fog !== false,
    renderDistance: clamp(Number(s.renderDistance) || 260, 80, 500),
    traffic: clamp(Math.round(Number(s.traffic) || 0), 0, 16),
    police: clamp(Math.round(Number(s.police) || 8), 3, 14),
    maxFps: clamp(Math.round(Number(s.maxFps) || 60), 24, 120),
    worldDetail: clamp(Number(s.worldDetail) || 0.7, 0.25, 1),
    autoQuality: false,
    preset: s.preset || 'custom'
  };
}

export function loadGraphicsSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeGraphics(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveGraphicsSettings(settings) {
  try {
    const clean = normalizeGraphics(settings);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return clean;
  } catch {
    return null;
  }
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
  const low = software || info.mobile || info.cores <= 4 || info.memory <= 4 || !info.webgl;
  const high = !low && info.cores >= 8 && info.memory >= 8;
  info.preset = low ? 'low' : high ? 'high' : 'medium';
  info.softwareGpu = software;
  info.settings = getPreset(info.preset);
  return info;
}

export function applyGraphicsPreset(renderer, scene, config, presetSettings, camera = null) {
  if (!presetSettings) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, presetSettings.pixelRatio));
  renderer.shadowMap.enabled = !!presetSettings.shadows;
  if (scene && scene.fog) scene.fog.far = presetSettings.renderDistance;
  if (camera) {
    camera.far = presetSettings.renderDistance + 120;
    camera.updateProjectionMatrix();
  }
  if (config && config.graphics) Object.assign(config.graphics, presetSettings);
}
