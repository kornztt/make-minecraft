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
const hud = new Hud(TUNE.crystalGoal, TUNE.lives);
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

// ------------------------------------------------------------------ state

let state = 'title';
let lives = TUNE.lives;
let collected = 0;
let flipClock = TUNE.flipEvery;
let slot = 0;
let mineClock = 0;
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
  mineClock = 0;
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
  hud.setWinText(`All six crystals gathered with ${lives} ${lives === 1 ? 'life' : 'lives'} to spare.`);
  hud.show('won');
  hud.pulse();
  sound.win();
  input.unlock();
}

function flipGravity() {
  player.flipGravity();
  flipClock = TUNE.flipEvery;
  sound.flip();
  hud.pulse();
  hud.toast(player.gravityDown ? 'GRAVITY PULLS DOWN' : 'GRAVITY PULLS UP');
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

function mine() {
  const hit = targetCell();
  if (!hit || !hit.id) return;
  world.set(hit.x, hit.y, hit.z, 0);
  world.rebuild();
  spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, new THREE.Color(BLOCKS[hit.id] ? BLOCKS[hit.id].ui : '#ffffff'));
  sound.mine();
  mineClock = TUNE.mineCooldown;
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
  if (collected >= TUNE.crystalGoal) winGame();
  else hud.toast(`SKY-CRYSTAL ${collected} / ${TUNE.crystalGoal}`);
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

  mineClock = Math.max(0, mineClock - dt);
  if (input.mineHeld && mineClock === 0) mine();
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
}

function updateTitle(dt) {
  titleSpin += dt * 0.06;
  const radius = 31;
  camera.position.set(Math.cos(titleSpin) * radius, 12 + Math.sin(titleSpin * 0.7) * 2, Math.sin(titleSpin) * radius);
  camera.lookAt(0, 11.5, 0);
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

  spinCrystals(dt);
  updateBursts(dt);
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
