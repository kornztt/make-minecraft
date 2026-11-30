// The game loop: wires the world, the body, the aim, the score and the screens together. Rules live in
// the modules beside this one (world.js, player.js, hud.js); this file sequences them and draws the sky.

import { WORLD, TUNE } from './config.js';
import { BLOCKS, HOTBAR } from './blocks.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';

const THREE = window.THREE;
const canvas = document.getElementById('scene');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0d1a33, 34, 150);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 400);

// ------------------------------------------------------------------ the sky

function skyDome() {
  const sky = document.createElement('canvas');
  sky.width = 2;
  sky.height = 256;
  const ctx = sky.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#05070f');
  grad.addColorStop(0.38, '#0a1430');
  grad.addColorStop(0.62, '#12365e');
  grad.addColorStop(0.82, '#1f5f86');
  grad.addColorStop(1, '#0a1226');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 256);
  const texture = new THREE.CanvasTexture(sky);
  if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(240, 24, 18),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  mesh.renderOrder = -10;
  scene.add(mesh);
}

function starField() {
  const count = 700;
  const positions = new Float32Array(count * 3);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < count; i++) {
    const u = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const r = 195 + rnd() * 30;
    const s = Math.sqrt(1 - u * u);
    positions[i * 3] = Math.cos(a) * s * r;
    positions[i * 3 + 1] = Math.abs(u) * r * 0.9 - 20;
    positions[i * 3 + 2] = Math.sin(a) * s * r;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xdfeeff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -9;
  scene.add(stars);
}

skyDome();
starField();

// ------------------------------------------------------------------ the pieces

const world = new World(scene).generate();
world.rebuild();

const player = new Player(camera, world);
const hud = new Hud(TUNE.crystalGoal, TUNE.lives, TUNE.flipEvery);
const input = new Input(canvas);
const sound = new Sound();

const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
  new THREE.LineBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.6, depthTest: false }),
);
highlight.renderOrder = 3;
highlight.visible = false;
scene.add(highlight);

// Crystals: an octahedron and a soft additive halo, bobbing above their spot.
const crystalGroup = new THREE.Group();
scene.add(crystalGroup);

function haloTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(190, 255, 250, 0.95)');
  grad.addColorStop(0.4, 'rgba(90, 240, 225, 0.4)');
  grad.addColorStop(1, 'rgba(40, 200, 210, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const HALO = haloTexture();
const crystalMeshes = [];

function buildCrystals() {
  for (const old of crystalMeshes) crystalGroup.remove(old);
  crystalMeshes.length = 0;
  world.crystals.forEach((spot, index) => {
    const group = new THREE.Group();
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.34, 0),
      new THREE.MeshBasicMaterial({ color: 0x9dfff5 }),
    );
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.17, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(1.8, 1.8, 1);
    group.add(halo, gem, core);
    group.position.set(spot.x, spot.y, spot.z);
    group.visible = !spot.taken;
    crystalGroup.add(group);
    crystalMeshes.push({ group, spot, base: spot.y, phase: index * 1.1 });
  });
}

buildCrystals();

// ------------------------------------------------------------------ effects

const bursts = [];

function spawnBurst(x, y, z, color) {
  const count = 16;
  const positions = new Float32Array(count * 3);
  const velocities = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = x + (Math.random() - 0.5) * 0.7;
    positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.7;
    positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.7;
    velocities.push(
      new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 4.5, (Math.random() - 0.5) * 4),
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color, size: 0.15, transparent: true, opacity: 1, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  bursts.push({ points, velocities, life: 0.75, max: 0.75 });
}

function updateBursts(dt) {
  const g = player.gravityDown ? -13 : 13;
  for (let i = bursts.length - 1; i >= 0; i--) {
    const burst = bursts[i];
    burst.life -= dt;
    const attr = burst.points.geometry.getAttribute('position');
    for (let j = 0; j < burst.velocities.length; j++) {
      const v = burst.velocities[j];
      v.y += g * dt;
      attr.setXYZ(j, attr.getX(j) + v.x * dt, attr.getY(j) + v.y * dt, attr.getZ(j) + v.z * dt);
    }
    attr.needsUpdate = true;
    burst.points.material.opacity = Math.max(0, burst.life / burst.max);
    if (burst.life <= 0) {
      scene.remove(burst.points);
      burst.points.geometry.dispose();
      burst.points.material.dispose();
      bursts.splice(i, 1);
    }
  }
}

// ------------------------------------------------------------------ mining wear

// Four crack stages painted on canvas at load: holding the button wears a block through them before
// it breaks. The overlay is a hair bigger than the block, so it hugs every face under the crosshair.
function crackTexture(stage) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  let seed = 5 + stage * 37;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.strokeStyle = 'rgba(6, 12, 20, 0.9)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 2 + stage * 2; i++) {
    let x = 20 + rnd() * 24;
    let y = 20 + rnd() * 24;
    ctx.lineWidth = 1.5 + (stage > 1 ? 1 : 0);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4 + stage; k++) {
      x += (rnd() - 0.5) * 30;
      y += (rnd() - 0.5) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(235, 255, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(1.5, 1.5, 61, 61);
  const texture = new THREE.CanvasTexture(c);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

const crackMats = [0, 1, 2, 3].map(
  (stage) =>
    new THREE.MeshBasicMaterial({
      map: crackTexture(stage),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      side: THREE.DoubleSide,
    }),
);

const crackBox = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), crackMats[0]);
crackBox.visible = false;
scene.add(crackBox);

// ------------------------------------------------------------------ the flip halo

// A tilted ring around the whole isle pair. Its track is always faintly there; the bright arc grows
// as the 45 seconds run down, turns hot for the warning, and flashes white on the flip.
const RING = { inner: 16.2, mid: 16.75, outer: 18.6, segments: 96 };

function ringGeometry(inner, outer, color) {
  const seg = RING.segments;
  const pos = [];
  const col = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * inner, 0, sa * inner, ca * outer, 0, sa * outer);
    col.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }
  for (let i = 0; i < seg; i++) {
    const b = i * 2;
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

const ringGroup = new THREE.Group();
ringGroup.position.set(0.5, 12.3, 0);
ringGroup.rotation.x = -0.34;
scene.add(ringGroup);

const ringBaseMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.36,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});
const ringFillMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});
const ringBase = new THREE.Mesh(ringGeometry(RING.inner, RING.mid, new THREE.Color('#2f86a8')), ringBaseMat);
const ringFillGeo = ringGeometry(RING.mid, RING.outer, new THREE.Color('#63ecff'));
const ringFill = new THREE.Mesh(ringFillGeo, ringFillMat);
ringGroup.add(ringBase, ringFill);

const RING_DIM = new THREE.Color('#0a1e2c');
const RING_COLD = new THREE.Color('#63ecff');
const RING_HOT = new THREE.Color('#ffb45a');
const RING_FLASH = new THREE.Color('#ffffff');
const ringColor = new THREE.Color();

function updateRing(fillFrac, hot, flash) {
  const attr = ringFillGeo.getAttribute('color');
  const base = hot ? RING_HOT : RING_COLD;
  for (let i = 0; i < RING.segments; i++) {
    if (i / RING.segments <= fillFrac) ringColor.copy(base).lerp(RING_FLASH, flash);
    else ringColor.copy(RING_DIM).lerp(RING_FLASH, flash * 0.35);
    attr.setXYZ(i * 2, ringColor.r, ringColor.g, ringColor.b);
    attr.setXYZ(i * 2 + 1, ringColor.r, ringColor.g, ringColor.b);
  }
  attr.needsUpdate = true;
  ringFillMat.opacity = 0.75 + flash * 0.25;
  ringBaseMat.opacity = 0.3 + flash * 0.5;
}

// ------------------------------------------------------------------ motes

const moteBatches = [];

/** Loose sky-dust that rises the way the flip throws it: a burst of light through the void. */
function spawnMotes() {
  const count = 110;
  const positions = new Float32Array(count * 3);
  const velocities = [];
  const up = player.gravityDown ? -1 : 1;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 7 + Math.random() * 11;
    const y = 5 + Math.random() * 14;
    positions[i * 3] = Math.cos(a) * r + 0.5;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(a) * r;
    velocities.push(new THREE.Vector3((Math.random() - 0.5) * 1.4, up * (2.2 + Math.random() * 4.4), (Math.random() - 0.5) * 1.4));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xc8fbff,
    size: 0.19,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  moteBatches.push({ points, velocities, life: 2.6, max: 2.6 });
}

function updateMotes(dt) {
  for (let i = moteBatches.length - 1; i >= 0; i--) {
    const batch = moteBatches[i];
    batch.life -= dt;
    const attr = batch.points.geometry.getAttribute('position');
    for (let j = 0; j < batch.velocities.length; j++) {
      const v = batch.velocities[j];
      v.y *= 1 + dt * 0.6;
      attr.setXYZ(j, attr.getX(j) + v.x * dt, attr.getY(j) + v.y * dt, attr.getZ(j) + v.z * dt);
    }
    attr.needsUpdate = true;
    batch.points.material.opacity = Math.max(0, batch.life / batch.max);
    if (batch.life <= 0) {
      scene.remove(batch.points);
      batch.points.geometry.dispose();
      batch.points.material.dispose();
      moteBatches.splice(i, 1);
    }
  }
}

// ------------------------------------------------------------------ restore flash

const flashes = [];

function spanFlash(point) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: HALO,
      color: 0xbdfaff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.position.set(point.x, point.y, point.z);
  sprite.scale.set(7, 7, 1);
  scene.add(sprite);
  flashes.push({ sprite, life: 1.2, max: 1.2 });
  spawnBurst(point.x, point.y, point.z, new THREE.Color('#c8fbff'));
  spawnBurst(point.x, point.y + 0.5, point.z, new THREE.Color('#ffffff'));
}

function updateFlashes(dt) {
  for (let i = flashes.length - 1; i >= 0; i--) {
    const flash = flashes[i];
    flash.life -= dt;
    const k = Math.max(0, flash.life / flash.max);
    flash.sprite.scale.setScalar(7 + (1 - k) * 7);
    flash.sprite.material.opacity = k;
    if (flash.life <= 0) {
      scene.remove(flash.sprite);
      flash.sprite.material.dispose();
      flashes.splice(i, 1);
    }
  }
}

// ------------------------------------------------------------------ state

let state = 'title';
let lives = TUNE.lives;
let collected = 0;
let flipClock = TUNE.flipEvery;
let slot = 0;
let mineKey = null;
let mineProgress = 0;
let ringFlash = 0;
let winClock = 0;
let titleSpin = 0.6;
let elapsed = 0;

hud.setCrystals(0);
hud.setLives(lives);
hud.setHotbar(slot);
hud.show('title');

function selectSlot(index) {
  slot = ((index % HOTBAR.length) + HOTBAR.length) % HOTBAR.length;
  hud.setHotbar(slot);
  hud.toast(BLOCKS[HOTBAR[slot]].name.toUpperCase());
}

function startGame() {
  world.generate();
  world.rebuild();
  buildCrystals();
  player.respawn(world.spawn);
  lives = TUNE.lives;
  collected = 0;
  flipClock = TUNE.flipEvery;
  mineKey = null;
  mineProgress = 0;
  ringFlash = 0;
  slot = 0;
  state = 'play';
  hud.setCrystals(0);
  hud.setLives(lives);
  hud.setHotbar(slot);
  hud.show(null);
  hud.toast('FIND THE SIX SKY-CRYSTALS');
  sound.unlock();
  input.lock();
}

function pauseGame() {
  if (state !== 'play') return;
  state = 'pause';
  hud.show('pause');
}

function resumeGame() {
  if (state !== 'pause' && state !== 'title') return;
  state = 'play';
  hud.show(null);
  sound.unlock();
  input.lock();
}

function loseLife(reason) {
  lives = Math.max(0, lives - 1);
  hud.setLives(lives);
  hud.pulse();
  sound.hurt();
  if (lives <= 0) {
    state = 'dead';
    hud.setDeadReason(reason);
    hud.show('dead');
    input.unlock();
    return;
  }
  const wasDown = player.gravityDown;
  const spawn = wasDown
    ? world.spawn
    : { x: 0.5, y: WORLD.upperBottom - 1.15, z: 8.5, yaw: 0, pitch: 0.1 };
  player.respawn(spawn);
  player.gravityDown = wasDown;
  if (!wasDown) {
    player.roll = Math.PI;
    player.rollTarget = Math.PI;
    player.syncCamera(0);
  }
  hud.toast('THE SKY SPAT YOU BACK OUT');
}

function winGame() {
  state = 'won';
  winClock = 0;
  hud.setWinText(
    `The Sky-Bridge stands whole — all six spans lit — with ${lives} ${lives === 1 ? 'life' : 'lives'} to spare.`,
  );
  hud.show('won');
  hud.pulse();
  sound.win();
  input.unlock();
}

function flipGravity() {
  player.flipGravity();
  flipClock = TUNE.flipEvery;
  ringFlash = 1;
  sound.flip();
  hud.pulse();
  hud.toast(player.gravityDown ? 'GRAVITY PULLS DOWN' : 'GRAVITY PULLS UP');
  spawnMotes();
}

// ------------------------------------------------------------------ actions

const aim = new THREE.Vector3();

function targetCell() {
  camera.getWorldDirection(aim);
  const hit = world.raycast(camera.position, aim, TUNE.reach);
  if (!hit) return null;
  const id = world.get(hit.x, hit.y, hit.z);
  return { ...hit, id };
}

function breakBlock(hit) {
  world.set(hit.x, hit.y, hit.z, 0);
  world.rebuild();
  spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, new THREE.Color(BLOCKS[hit.id] ? BLOCKS[hit.id].ui : '#ffffff'));
  sound.mine();
}

function stopMining() {
  mineKey = null;
  mineProgress = 0;
  crackBox.visible = false;
}

/** Hold the button on a block: cracks build up over TUNE.mineTime, then it breaks. */
function mineTick(dt) {
  const hit = targetCell();
  if (!hit || !hit.id) {
    stopMining();
    return;
  }
  const key = `${hit.x}|${hit.y}|${hit.z}`;
  if (key !== mineKey) {
    mineKey = key;
    mineProgress = 0;
  }
  mineProgress += dt;
  const frac = Math.min(1, mineProgress / TUNE.mineTime);
  const stage = Math.min(crackMats.length - 1, Math.floor(frac * crackMats.length));
  crackBox.material = crackMats[stage];
  crackBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  crackBox.visible = true;
  if (frac >= 1) {
    mineKey = null;
    mineProgress = 0;
    crackBox.visible = false;
    breakBlock(hit);
  }
}

function place() {
  const hit = targetCell();
  if (!hit) return;
  const x = hit.x + hit.nx;
  const y = hit.y + hit.ny;
  const z = hit.z + hit.nz;
  if (world.isSolid(x, y, z)) return;
  if (player.blocksBody(x, y, z)) return;
  const id = HOTBAR[slot];
  world.set(x, y, z, id);
  world.rebuild();
  sound.place();
}

function collect(spot, index) {
  spot.taken = true;
  if (crystalMeshes[index]) crystalMeshes[index].group.visible = false;
  collected += 1;
  hud.setCrystals(collected);
  hud.pulse();
  sound.collect();
  spawnBurst(spot.x, spot.y, spot.z, new THREE.Color('#8ffff0'));

  // The crystal pays for a span: the gap fills with sky-stone in a flash of light.
  const span = world.restoreSpan(collected - 1);
  if (span) {
    world.rebuild();
    spanFlash(span);
    hud.toast(`BRIDGE SPAN ${collected} / ${TUNE.crystalGoal} RESTORED`);
  } else if (collected < TUNE.crystalGoal) {
    hud.toast(`SKY-CRYSTAL ${collected} / ${TUNE.crystalGoal}`);
  }
  if (collected >= TUNE.crystalGoal) winGame();
}

// ------------------------------------------------------------------ keyboard

input.onAnyKey = (code) => {
  if (state !== 'play') return;
  if (code.startsWith('Digit')) {
    const n = Number(code.slice(5));
    if (n >= 1 && n <= HOTBAR.length) selectSlot(n - 1);
  }
};

input.onLock = (locked) => {
  if (locked && (state === 'pause' || state === 'title')) {
    state = 'play';
    hud.show(null);
  } else if (!locked && state === 'play') {
    pauseGame();
  }
};

canvas.addEventListener('mousedown', () => {
  if (state === 'play' && !input.locked) input.lock();
});

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', resumeGame);
document.getElementById('btn-retry').addEventListener('click', startGame);
document.getElementById('btn-again').addEventListener('click', startGame);

// ------------------------------------------------------------------ update

function updatePlay(dt) {
  const look = input.takeLook();
  // Arrow keys are a keyboard fallback for the mouse: they turn the view at a steady rate.
  const turn = (input.down('ArrowRight') ? 1 : 0) - (input.down('ArrowLeft') ? 1 : 0);
  const tilt = (input.down('ArrowDown') ? 1 : 0) - (input.down('ArrowUp') ? 1 : 0);
  look.dx += turn * 950 * dt;
  look.dy += tilt * 950 * dt;
  player.update(dt, input.move(), look);

  const wheel = input.takeWheel();
  if (wheel !== 0) selectSlot(slot + Math.sign(wheel));

  if (input.mineHeld) mineTick(dt);
  else if (mineKey !== null) stopMining();
  if (input.takePlace()) place();

  flipClock -= dt;
  if (flipClock <= 0) flipGravity();
  const warning = flipClock <= TUNE.flipWarning;

  const hit = targetCell();
  if (hit) {
    highlight.visible = true;
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  } else {
    highlight.visible = false;
  }

  world.crystals.forEach((spot, index) => {
    if (spot.taken) return;
    const dx = spot.x - player.pos.x;
    const dy = spot.y - player.pos.y;
    const dz = spot.z - player.pos.z;
    if (dx * dx + dy * dy + dz * dz < TUNE.crystalReach * TUNE.crystalReach) collect(spot, index);
  });

  if (
    player.pos.y < TUNE.killBelow ||
    player.pos.y > TUNE.killAbove ||
    Math.abs(player.pos.x) > TUNE.edge ||
    Math.abs(player.pos.z) > TUNE.edge
  ) {
    loseLife(player.pos.y > TUNE.killAbove ? 'You drifted into the open sky.' : 'You fell out of the isles.');
  }

  hud.setFlip(flipClock, player.gravityDown, warning);
  updateRing(1 - flipClock / TUNE.flipEvery, warning, ringFlash);
}

// The title drifts across one good quadrant rather than orbiting all the way round, so both isles and
// the bridge stay in frame the whole time.
function updateTitle(dt) {
  titleSpin += dt * 0.04;
  const a = -Math.PI * 0.75 + Math.sin(titleSpin * 0.6) * 0.45;
  const radius = 27;
  camera.position.set(Math.cos(a) * radius + 0.5, 14.5 + Math.sin(titleSpin * 0.9) * 1.2, Math.sin(a) * radius - 2);
  camera.lookAt(0.5, 10.2, -2);
  updateRing(1 - flipClock / TUNE.flipEvery, false, ringFlash);
}

/** The win screen turns slowly around the finished bridge so its whole length stays in frame. */
function updateWin(dt) {
  winClock += dt;
  const focus = world.bridgeFocus();
  const a = winClock * 0.16 + 0.7;
  camera.position.set(focus.x + Math.cos(a) * 26, focus.y + 4 + Math.sin(winClock * 0.5) * 1.5, focus.z + Math.sin(a) * 26);
  camera.lookAt(focus.x, focus.y, focus.z);
}

function spinCrystals(dt) {
  elapsed += dt;
  for (const entry of crystalMeshes) {
    entry.group.position.y = entry.base + Math.sin(elapsed * 1.8 + entry.phase) * 0.13;
    entry.group.rotation.y += dt * 1.4;
  }
}

const clock = new THREE.Clock();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state === 'play') updatePlay(dt);
  else if (state === 'title') updateTitle(dt);
  else if (state === 'won') updateWin(dt);

  if (ringFlash > 0) ringFlash = Math.max(0, ringFlash - dt * 1.4);

  spinCrystals(dt);
  updateBursts(dt);
  updateMotes(dt);
  updateFlashes(dt);
  hud.tick(dt);
  if (state !== 'play' && state !== 'title') highlight.visible = false;

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

frame();
