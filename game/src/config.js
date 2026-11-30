// Skyflip Isles — shared constants, tuning and deterministic randomness.

export const WORLD = {
  seed: 20261128,
  half: 16,
  lowerTop: 4,
  upperBottom: 20,
  thick: 4,
};

export const BRIDGE = {
  from: [11.5, 4.4, 8.5],
  to: [-11.5, 19.6, -8.5],
  width: 3,
  spans: 6,
  stub: 0.6,
};

export const TUNE = {
  gravity: 21,
  walk: 5.1,
  sprint: 7.4,
  jump: 7.0,
  flipEvery: 45,
  flipWarning: 5,
  rollSpeed: 3.4,
  lives: 3,
  reach: 6.5,
  eye: 0.72,
  halfWidth: 0.3,
  halfHeight: 0.9,
  hotbar: 8,
  edge: 26,
  killBelow: -12,
  killAbove: 46,
  crystalGoal: 6,
  crystalReach: 1.9,
  mineTime: 0.42,
};

// Small, fast, deterministic PRNG. Returns a function producing values in [0, 1).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
