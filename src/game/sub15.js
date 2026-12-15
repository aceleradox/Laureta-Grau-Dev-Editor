import { CITIES } from './cities.js';
import { BIKE_DATA } from './constants.js';
import { POLICE_TYPES } from './police.js';

function hexToInt(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const s = v.trim();
    if (/^#?[0-9a-f]{6}$/i.test(s)) return parseInt(s.replace('#', ''), 16);
  }
  return undefined;
}

export async function loadGameSub15() {
  try {
    const res = await fetch('./game.sub15', { cache: 'no-store' });
    if (!res.ok) return null;
    const sub = await res.json();
    const data = sub?.data || sub || {};

    if (Array.isArray(data.cities) && data.cities.length) {
      CITIES.splice(0, CITIES.length, ...data.cities);
    }

    if (Array.isArray(data.bikes) && data.bikes.length) {
      const normalized = data.bikes.map((b) => ({
        ...b,
        color: hexToInt(b.color) ?? b.color
      }));
      BIKE_DATA.splice(0, BIKE_DATA.length, ...normalized);
    }

    if (Array.isArray(data.police) && data.police.length) {
      const normalized = data.police.map((p) => ({
        ...p,
        color: hexToInt(p.color) ?? p.color,
        top: hexToInt(p.top) ?? p.top,
        siren: hexToInt(p.siren) ?? p.siren
      }));
      POLICE_TYPES.splice(0, POLICE_TYPES.length, ...normalized);
    }

    window.__GAME_SUB15__ = sub;
    window.__GAME_SUB15_DATA__ = data;
    console.log('[game.sub15] carregado', sub?.version || '', data);
    return sub;
  } catch (e) {
    console.warn('[game.sub15] não carregado (ok se não existir)', e?.message || e);
    return null;
  }
}

export function getSub15Data() {
  return (typeof window !== 'undefined' && window.__GAME_SUB15_DATA__) || null;
}
