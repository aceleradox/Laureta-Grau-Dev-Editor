// Dados base da versão 1.1.28: 24 motos, estilos visuais e constantes do mundo.
export const BIKE_DATA = [
  { id: 'start150',    name: 'Start 150',     unlocked: true,  cost: 0,     maxSpeed: 130, accel: 28, brake: 30, turn: 2.20, color: 0xd32f2f, style: 0, tag: 'Naked' },
  { id: 'fan160',      name: 'Fan 160',       unlocked: true,  cost: 0,     maxSpeed: 145, accel: 31, brake: 32, turn: 2.10, color: 0x1976d2, style: 0, tag: 'Naked' },
  { id: 'titan160',    name: 'Titan 160',     unlocked: true,  cost: 0,     maxSpeed: 160, accel: 34, brake: 34, turn: 2.00, color: 0x388e3c, style: 1, tag: 'Naked' },
  { id: 'xre190',      name: 'XRE 190',       unlocked: false, cost: 500,   maxSpeed: 175, accel: 37, brake: 35, turn: 1.95, color: 0xf57c00, style: 3, tag: 'Trail' },
  { id: 'xt660',       name: 'XT 660',        unlocked: false, cost: 700,   maxSpeed: 190, accel: 40, brake: 36, turn: 1.90, color: 0x8bc34a, style: 3, tag: 'Trail' },
  { id: 'cb300',       name: 'CB 300',        unlocked: false, cost: 900,   maxSpeed: 205, accel: 43, brake: 37, turn: 1.85, color: 0x7b1fa2, style: 2, tag: 'Street' },
  { id: 'hornet',      name: 'Hornet',        unlocked: false, cost: 1400,  maxSpeed: 225, accel: 47, brake: 39, turn: 1.75, color: 0xfbc02d, style: 2, tag: 'Street' },
  { id: 'xj6',         name: 'XJ6',           unlocked: false, cost: 1600,  maxSpeed: 240, accel: 50, brake: 40, turn: 1.70, color: 0x00bcd4, style: 4, tag: 'Sport' },
  { id: 's1000',       name: 'S1000 RR',      unlocked: false, cost: 2200,  maxSpeed: 260, accel: 54, brake: 43, turn: 1.60, color: 0xeceff1, style: 6, tag: 'Super' },
  { id: 'cbr600',      name: 'CBR 600',       unlocked: false, cost: 2600,  maxSpeed: 280, accel: 58, brake: 44, turn: 1.55, color: 0xff5252, style: 5, tag: 'Sport' },
  { id: 'r1',          name: 'R1',            unlocked: false, cost: 3200,  maxSpeed: 300, accel: 62, brake: 46, turn: 1.50, color: 0x3f51b5, style: 6, tag: 'Super' },
  { id: 'h2',          name: 'H2',            unlocked: false, cost: 4500,  maxSpeed: 330, accel: 68, brake: 48, turn: 1.45, color: 0x212121, style: 7, tag: 'Hyper' },
  { id: 'biz125',      name: 'Biz 125',       unlocked: false, cost: 5200,  maxSpeed: 115, accel: 30, brake: 34, turn: 2.40, color: 0x26a69a, style: 0, tag: 'Urbana' },
  { id: 'cg160',       name: 'CG 160',        unlocked: false, cost: 6000,  maxSpeed: 150, accel: 36, brake: 36, turn: 2.15, color: 0x455a64, style: 1, tag: 'Urbana' },
  { id: 'fazer250',    name: 'Fazer 250',     unlocked: false, cost: 7000,  maxSpeed: 185, accel: 42, brake: 38, turn: 1.95, color: 0x1565c0, style: 2, tag: 'Street' },
  { id: 'ninja400',    name: 'Ninja 400',     unlocked: false, cost: 8000,  maxSpeed: 215, accel: 49, brake: 41, turn: 1.80, color: 0x1e88e5, style: 5, tag: 'Sport' },
  { id: 'gs500',       name: 'GS 500',        unlocked: false, cost: 9000,  maxSpeed: 200, accel: 45, brake: 39, turn: 1.88, color: 0x6d4c41, style: 4, tag: 'Clássica' },
  { id: 'dr650',       name: 'DR 650',        unlocked: false, cost: 10000, maxSpeed: 210, accel: 47, brake: 40, turn: 1.82, color: 0xd84315, style: 3, tag: 'Trail' },
  { id: 'mt07',        name: 'MT-07',         unlocked: false, cost: 11000, maxSpeed: 235, accel: 53, brake: 42, turn: 1.72, color: 0x00acc1, style: 1, tag: 'Naked' },
  { id: 'z400',        name: 'Z400',          unlocked: false, cost: 12500, maxSpeed: 245, accel: 55, brake: 43, turn: 1.68, color: 0x8e24aa, style: 4, tag: 'Street' },
  { id: 'gsxr750',     name: 'GSX-R 750',     unlocked: false, cost: 14000, maxSpeed: 285, accel: 61, brake: 46, turn: 1.52, color: 0x0d47a1, style: 6, tag: 'Super' },
  { id: 'monster',     name: 'Monster',       unlocked: false, cost: 16000, maxSpeed: 270, accel: 59, brake: 45, turn: 1.58, color: 0xd81b60, style: 1, tag: 'Naked' },
  { id: 'h2r',         name: 'H2R',           unlocked: false, cost: 19000, maxSpeed: 340, accel: 72, brake: 50, turn: 1.40, color: 0x212121, style: 7, tag: 'Hyper' },
  { id: 'hypergp',     name: 'Hyper GP',      unlocked: false, cost: 23000, maxSpeed: 360, accel: 76, brake: 52, turn: 1.36, color: 0xff1744, style: 7, tag: 'Hyper' }
];

// Estilos procedurais: emulate silhuetas diferentes sem assets externos.
export const BIKE_STYLES = [
  { wheel: 0.50, body: [0.62, 0.46, 1.80], seat: [0, 1.14, -0.28], tank: [0, 1.14, 0.42, 0.54, 0.36, 0.68], handle: 0.90 },
  { wheel: 0.54, body: [0.70, 0.52, 2.00], seat: [0, 1.22, -0.32], tank: [0, 1.22, 0.45, 0.62, 0.42, 0.75], handle: 1.05 },
  { wheel: 0.56, body: [0.74, 0.54, 2.10], seat: [0, 1.25, -0.35], tank: [0, 1.25, 0.45, 0.66, 0.44, 0.82], handle: 1.12 },
  { wheel: 0.62, body: [0.76, 0.58, 2.12], seat: [0, 1.30, -0.35], tank: [0, 1.28, 0.40, 0.70, 0.50, 0.85], handle: 1.15 },
  { wheel: 0.58, body: [0.78, 0.52, 2.24], seat: [0, 1.24, -0.40], tank: [0, 1.26, 0.50, 0.68, 0.42, 0.88], handle: 1.18 },
  { wheel: 0.59, body: [0.80, 0.50, 2.32], seat: [0, 1.23, -0.44], tank: [0, 1.25, 0.54, 0.70, 0.40, 0.95], handle: 1.22 },
  { wheel: 0.61, body: [0.84, 0.48, 2.42], seat: [0, 1.22, -0.50], tank: [0, 1.25, 0.60, 0.74, 0.38, 1.00], handle: 1.26 },
  { wheel: 0.63, body: [0.88, 0.46, 2.52], seat: [0, 1.20, -0.54], tank: [0, 1.24, 0.64, 0.78, 0.36, 1.06], handle: 1.30 }
];

export const WORLD = {
  tile: 20,
  grid: 24,
  roadEvery: 4,
  mapSize: 20 * 24,
  speedCameraLimit: 90 // km/h
};

export function kmhToUnits(kmh) { return kmh / 3.6 * 0.35; } // escalado para game feel
export function unitsToKmh(u) { return u / 0.35 * 3.6; }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function rand(min, max) { return Math.random() * (max - min) + min; }
export function choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
export function dist2(a, b) { const dx = a.x - b.x, dz = a.z - b.z; return dx*dx + dz*dz; }
