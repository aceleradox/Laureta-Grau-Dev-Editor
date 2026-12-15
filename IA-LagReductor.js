/**
 * IA-LagReductor.js — DESATIVADO PERMANENTEMENTE.
 *
 * A qualidade gráfica do Laureta Grau é 100% manual. Este módulo existe apenas
 * para manter compatibilidade com imports antigos: nenhuma função aqui altera
 * preset, resolução, pixelRatio, fog ou qualquer outra opção conforme o FPS.
 *
 * API mantida (inerte): profilePc, buildLagPlan, applyLagPlan,
 * createLagReductor, diagnose.
 */

export const LAG_THRESHOLD_FPS = 20;
export const DISABLED = true;

/** Só informa o perfil; não habilita nenhuma redução automática. */
export function profilePc(compat = {}) {
  return {
    tier: 'disabled',
    cores: Number(compat.cores) || 0,
    memory: Number(compat.memory) || 0,
    software: false,
    mobile: false,
    electron: compat.electron === true,
    renderer: String(compat.renderer || 'unknown'),
    reasons: ['qualidade manual']
  };
}

/** Não gera mais planos de queda de qualidade. */
export function buildLagPlan() {
  return null;
}

/** Devolve a configuração intacta (sem dynamicResolution/autoQuality forçados). */
export function applyLagPlan(settings = {}) {
  return { ...settings };
}

/** Observador inerte: observe() nunca dispara ajuste nenhum. */
export function createLagReductor() {
  const state = { enabled: false, disabled: true, lowSeconds: 0, level: 0 };
  return {
    observe: () => null,
    reset: () => {},
    state,
    profilePc: () => profilePc(),
    get level() { return 0; }
  };
}

/** Diagnóstico informativo, sem recomendação de queda de qualidade. */
export function diagnose(compat = {}, fps = 0, settings = {}) {
  return {
    disabled: true,
    pc: profilePc(compat),
    fps: Number(fps) || 0,
    belowThreshold: false,
    threshold: LAG_THRESHOLD_FPS,
    recommendation: null,
    current: {
      pixelRatio: settings.pixelRatio,
      renderDistance: settings.renderDistance,
      traffic: settings.traffic,
      police: settings.police
    }
  };
}

if (typeof window !== 'undefined') {
  window.IA_LagReductor = {
    DISABLED, LAG_THRESHOLD_FPS, profilePc, buildLagPlan,
    applyLagPlan, createLagReductor, diagnose
  };
}

export default {
  DISABLED, LAG_THRESHOLD_FPS, profilePc, buildLagPlan,
  applyLagPlan, createLagReductor, diagnose
};
