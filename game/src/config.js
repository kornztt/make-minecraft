// Every number the game is tuned by, in one place. Nothing here touches the DOM.

export const WORLD = {
  seed: 20261128,
  half: 16,        // footprint half-size in blocks
  lowerTop: 4,     // the lower island's walkable surface sits at this y
  upperBottom: 20, // the upper island's lowest block sits here (its ceiling is the underside floor)
  thick: 4,        // how many layers deep each island is
};

// The Sky-Bridge: one broken span of sky-stone that climbs the void, one span restored per crystal.
// It leaves the lower face at the south-east rim and lands on the upper face at the north-west rim,
// cutting the empty air on the diagonal so its whole length reads from almost any angle.
export const BRIDGE = {
  from: [11.5, 4.4, 8.5],    // the lower islet's rim
  to: [-11.5, 19.6, -8.5],   // the upper islet's rim, one storey up
  width: 3,                  // blocks across the deck
  spans: 6,
  stub: 0.6,                 // the fraction of each span that is always there; the rest is the gap
};

export const TUNE = {
  gravity: 21,
  walk: 5.1,
  sprint: 7.4,
  jump: 7.0,
  flipEvery: 45,       // seconds between gravity flips
  flipWarning: 5,      // seconds of countdown before a flip
  rollSpeed: 3.4,      // how fast the view rolls 180 degrees on a flip
  lives: 3,
  reach: 6.5,
  eye: 0.72,           // eye offset from the body centre
  halfWidth: 0.3,
  halfHeight: 0.9,
  hotbar: 8,
  edge: 26,            // horizontal distance past which the sky claims you
  killBelow: -12,
  killAbove: 46,
  crystalGoal: 6,
  crystalReach: 1.9,
  mineTime: 0.42,      // seconds of holding the button to break one block
};

// A small deterministic PRNG so the isles look the same every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
