export const BIKE_DATA = [
  { id: 'start150', name: 'Start 150', unlocked: true,  cost: 0,    maxSpeed: 130, accel: 28, brake: 30, turn: 2.2,  color: 0xd32f2f },
  { id: 'fan160',   name: 'Fan 160',   unlocked: true,  cost: 0,    maxSpeed: 145, accel: 31, brake: 32, turn: 2.1,  color: 0x1976d2 },
  { id: 'titan160', name: 'Titan 160', unlocked: true,  cost: 0,    maxSpeed: 160, accel: 34, brake: 34, turn: 2.0,  color: 0x388e3c },
  { id: 'xre190',   name: 'XRE 190',   unlocked: false, cost: 500,  maxSpeed: 175, accel: 37, brake: 35, turn: 1.95, color: 0xf57c00 },
  { id: 'xt660',    name: 'XT 660',    unlocked: false, cost: 700,  maxSpeed: 190, accel: 40, brake: 36, turn: 1.9,  color: 0x8bc34a },
  { id: 'cb300',    name: 'CB 300',    unlocked: false, cost: 900,  maxSpeed: 205, accel: 43, brake: 37, turn: 1.85, color: 0x7b1fa2 },
  { id: 'hornet',   name: 'Hornet',    unlocked: false, cost: 1400, maxSpeed: 225, accel: 47, brake: 39, turn: 1.75, color: 0xfbc02d },
  { id: 'xj6',      name: 'XJ6',       unlocked: false, cost: 1600, maxSpeed: 240, accel: 50, brake: 40, turn: 1.7,  color: 0x00bcd4 },
  { id: 's1000',    name: 'S1000 RR',  unlocked: false, cost: 2200, maxSpeed: 260, accel: 54, brake: 43, turn: 1.6,  color: 0xeceff1 },
  { id: 'cbr600',   name: 'CBR 600',   unlocked: false, cost: 2600, maxSpeed: 280, accel: 58, brake: 44, turn: 1.55, color: 0xff5252 },
  { id: 'r1',       name: 'R1',        unlocked: false, cost: 3200, maxSpeed: 300, accel: 62, brake: 46, turn: 1.5,  color: 0x3f51b5 },
  { id: 'h2',       name: 'H2',        unlocked: false, cost: 4500, maxSpeed: 330, accel: 68, brake: 48, turn: 1.45, color: 0x212121 },
];

export const WORLD = {
  tile: 20,
  grid: 24,
  roadEvery: 4,
  mapSize: 20 * 24,
  speedCameraLimit: 90, // km/h
};

export function kmhToUnits(kmh) { return kmh / 3.6 * 0.35; } // scaled for game feel
export function unitsToKmh(u) { return u / 0.35 * 3.6; }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function rand(min, max) { return Math.random() * (max - min) + min; }
export function choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
export function dist2(a, b) { const dx = a.x - b.x, dz = a.z - b.z; return dx*dx + dz*dz; }
