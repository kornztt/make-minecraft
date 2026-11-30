// Skyflip Isles — boot, frame loop, state machine and all visual effects.

import { WORLD, TUNE, clamp, mulberry32 } from './config.js';
import { HOTBAR, BLOCKS } from './blocks.js';
import { World, SKY } from './world.js';
import { Player } from './player.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';

const THREE = window.THREE;
const SKY_COLOR = 0x0d1a33;

// ---------------------------------------------------------------- renderer --

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(SKY_COLOR, 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY_COLOR);
scene.fog = new THREE.Fog(SKY_COLOR, 34, 150);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 700);
camera.position.set(0, 12, 34);

// -------------------------------------------------------------------- sky ---

function gradientTexture(stops) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(420, 32, 24),
  new THREE.MeshBasicMaterial({
    map: gradientTexture([
      [0, '#050b16'],
      [0.38, '#0b1a33'],
      [0.62, '#17395c'],
      [0.82, '#2b6180'],
      [1, '#3f7d92'],
    ]),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  })
);
skyDome.rotation.x = Math.PI;
scene.add(skyDome);

const starPositions = new Float32Array(700 * 3);
for (let i = 0; i < 700; i++) {
  const r = 330 + Math.random() * 60;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(Math.random() * 2 - 1);
  starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPositions[i * 3 + 1] = Math.abs(r * Math.cos(phi));
  starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(
  starGeo,
  new THREE.PointsMaterial({ color: 0xdfefff, size: 1.9, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false })
);
scene.add(stars);

// ---------------------------------------------------------------- systems ---

const world = new World(scene);
world.generate();
world.rebuild();

const player = new Player(camera, world);
const hud = new Hud(TUNE.crystalGoal, TUNE.lives, TUNE.flipEvery);
const input = new Input(canvas);
const sound = new Sound();

let state = 'title';
let slot = 0;
let collected = 0;
let lives = TUNE.lives;
let flipClock = TUNE.flipEvery;
let clock = 0;

// --------------------------------------------------------------- aim/crack --

const pick = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
  new THREE.LineBasicMaterial({ color: 0x9ff5ec, transparent: true, opacity: 0.75, fog: false })
);
pick.visible = false;
scene.add(pick);

function crackTexture(stage) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  const rng = mulberry32(9137 + stage * 613);
  g.strokeStyle = 'rgba(6, 10, 18, 0.9)';
  g.lineWidth = 1.4;
  const branches = 2 + stage * 3;
  for (let i = 0; i < branches; i++) {
    let x = size / 2 + (rng() - 0.5) * 6;
    let y = size / 2 + (rng() - 0.5) * 6;
    g.beginPath();
    g.moveTo(x, y);
    const steps = 2 + stage;
    for (let k = 0; k < steps; k++) {
      x += (rng() - 0.5) * 26;
      y += (rng() - 0.5) * 26;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

const crackStages = [0, 1, 2, 3].map(crackTexture);
const crackOverlay = new THREE.Mesh(
  new THREE.BoxGeometry(1.012, 1.012, 1.012),
  new THREE.MeshBasicMaterial({
    map: crackStages[0],
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
);
crackOverlay.visible = false;
scene.add(crackOverlay);

let mining = { target: null, progress: 0 };

// ---------------------------------------------------------------- crystals --

function glowTexture(core, mid) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, core);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const haloTexture = glowTexture('rgba(255,255,255,0.95)', 'rgba(125,227,212,0.55)');
const flashTexture = glowTexture('rgba(255,255,255,1)', 'rgba(255,196,90,0.6)');
const dotTexture = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.7)');

const crystalMeshes = [];

function makeCrystalMesh() {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.5, 0),
    new THREE.MeshBasicMaterial({ color: 0x7de3d4, fog: false })
  );
  shell.scale.set(0.8, 1.35, 0.8);
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })
  );
  core.scale.set(0.8, 1.35, 0.8);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTexture,
      color: 0x9ff5ec,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.75,
      fog: false,
    })
  );
  halo.scale.set(3.1, 3.1, 1);
  group.add(shell, core, halo);
  return group;
}

function buildCrystals() {
  for (const mesh of crystalMeshes) scene.remove(mesh);
  crystalMeshes.length = 0;
  for (const spot of world.crystals) {
    const mesh = makeCrystalMesh();
    mesh.position.set(spot.x, spot.y, spot.z);
    mesh.userData.baseY = spot.y;
    mesh.userData.phase = spot.index * 1.7;
    mesh.userData.index = spot.index;
    scene.add(mesh);
    crystalMeshes.push(mesh);
  }
}

// ----------------------------------------------------------------- effects --

const bursts = [];

function spawnBurst(pos, color, count = 16, speed = 3.2) {
  const positions = new Float32Array(count * 3);
  const velocities = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = pos.x + (Math.random() - 0.5) * 0.4;
    positions[i * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.4;
    positions[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.4;
    const a = Math.random() * Math.PI * 2;
    const el = Math.random() * Math.PI - Math.PI / 2;
    const s = speed * (0.45 + Math.random() * 0.9);
    velocities.push({ x: Math.cos(a) * Math.cos(el) * s, y: Math.sin(el) * s, z: Math.sin(a) * Math.cos(el) * s });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    map: dotTexture,
    size: 0.24,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  bursts.push({ points, velocities, positions, life: 0, ttl: 0.95 });
}

function updateBursts(dt) {
  const gravDir = player.gravityDown ? -1 : 1;
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life += dt;
    if (b.life >= b.ttl) {
      scene.remove(b.points);
      b.points.geometry.dispose();
      b.points.material.dispose();
      bursts.splice(i, 1);
      continue;
    }
    for (let k = 0; k < b.velocities.length; k++) {
      const v = b.velocities[k];
      v.y += gravDir * 9 * dt;
      b.positions[k * 3] += v.x * dt;
      b.positions[k * 3 + 1] += v.y * dt;
      b.positions[k * 3 + 2] += v.z * dt;
    }
    b.points.geometry.attributes.position.needsUpdate = true;
    b.points.material.opacity = 1 - b.life / b.ttl;
  }
}

// Restore flashes -------------------------------------------------------------

const flashes = [];

function spawnFlash(pos, scale = 9, ttl = 0.9) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: flashTexture,
      color: 0xffd27a,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sprite.position.set(pos.x, pos.y, pos.z);
  sprite.scale.set(scale, scale, 1);
  scene.add(sprite);
  flashes.push({ sprite, life: 0, ttl, scale });
}

function updateFlashes(dt) {
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    f.life += dt;
    const p = f.life / f.ttl;
    if (p >= 1) {
      scene.remove(f.sprite);
      f.sprite.material.dispose();
      flashes.splice(i, 1);
      continue;
    }
    const s = f.scale * (0.5 + p * 1.4);
    f.sprite.scale.set(s, s, 1);
    f.sprite.material.opacity = 1 - p;
  }
}

// Flip ring -------------------------------------------------------------------

const RING_RADIUS = 21.5;
const RING_SEGMENTS = 128;
const ringPositions = new Float32Array(RING_SEGMENTS * 3);
for (let i = 0; i < RING_SEGMENTS; i++) {
  const a = (i / RING_SEGMENTS) * Math.PI * 2;
  ringPositions[i * 3] = Math.cos(a) * RING_RADIUS;
  ringPositions[i * 3 + 1] = 0;
  ringPositions[i * 3 + 2] = Math.sin(a) * RING_RADIUS;
}

const ringGroup = new THREE.Group();
ringGroup.position.set(0, 12.4, 0);
ringGroup.rotation.set(0.16, 0, 0.11);
scene.add(ringGroup);

const ringTrackGeo = new THREE.BufferGeometry();
ringTrackGeo.setAttribute('position', new THREE.BufferAttribute(ringPositions.slice(), 3));
const ringTrack = new THREE.LineLoop(
  ringTrackGeo,
  new THREE.LineBasicMaterial({ color: 0x27506b, transparent: true, opacity: 0.55, fog: false })
);
ringGroup.add(ringTrack);

const ringArcGeo = new THREE.BufferGeometry();
ringArcGeo.setAttribute('position', new THREE.BufferAttribute(ringPositions.slice(), 3));
const ringArcMat = new THREE.PointsMaterial({
  color: 0x7de3d4,
  map: dotTexture,
  size: 0.42,
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  fog: false,
});
const ringArc = new THREE.Points(ringArcGeo, ringArcMat);
ringGroup.add(ringArc);

let ringFlash = 0;

function updateRing(dt) {
  const progress = state === 'play' ? clamp(1 - flipClock / TUNE.flipEvery, 0, 1) : state === 'title' ? 0.34 : 1;
  ringArc.geometry.setDrawRange(0, Math.max(1, Math.floor(progress * RING_SEGMENTS)));
  const warning = state === 'play' && flipClock <= TUNE.flipWarning;
  if (ringFlash > 0) {
    ringFlash -= dt;
    ringArcMat.color.setHex(0xffffff);
    ringArcMat.size = 0.8;
    ringArcMat.opacity = 1;
  } else {
    ringArcMat.color.setHex(warning ? 0xffb04a : 0x7de3d4);
    ringArcMat.size = warning ? 0.62 : 0.42;
    ringArcMat.opacity = 0.95;
  }
}

// Flip motes ------------------------------------------------------------------

const MOTE_COUNT = 110;
const motePositions = new Float32Array(MOTE_COUNT * 3);
const motes = [];
for (let i = 0; i < MOTE_COUNT; i++) {
  motes.push({ x: 0, y: 0, z: 0, vy: 0, drift: 0 });
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
const moteMat = new THREE.PointsMaterial({
  color: 0xbdf7ff,
  map: dotTexture,
  size: 0.38,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  fog: false,
});
const motePoints = new THREE.Points(moteGeo, moteMat);
scene.add(motePoints);
let moteLife = 0;
let moteTtl = 3.4;

function spawnMotes() {
  for (let i = 0; i < MOTE_COUNT; i++) {
    const m = motes[i];
    const a = Math.random() * Math.PI * 2;
    const r = 3 + Math.random() * 13;
    m.x = Math.cos(a) * r;
    m.z = Math.sin(a) * r;
    m.y = 2 + Math.random() * 18;
    m.vy = 1.4 + Math.random() * 2.6;
    m.drift = Math.random() * Math.PI * 2;
    motePositions[i * 3] = m.x;
    motePositions[i * 3 + 1] = m.y;
    motePositions[i * 3 + 2] = m.z;
  }
  moteGeo.attributes.position.needsUpdate = true;
  moteLife = moteTtl;
  moteMat.opacity = 0.95;
}

function updateMotes(dt) {
  if (moteLife <= 0) {
    moteMat.opacity = 0;
    return;
  }
  moteLife -= dt;
  const p = Math.max(0, moteLife / moteTtl);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const m = motes[i];
    m.drift += dt * 1.4;
    m.y += m.vy * dt;
    motePositions[i * 3] = m.x + Math.sin(m.drift) * 0.6;
    motePositions[i * 3 + 1] = m.y;
    motePositions[i * 3 + 2] = m.z + Math.cos(m.drift) * 0.6;
  }
  moteGeo.attributes.position.needsUpdate = true;
  moteMat.opacity = 0.85 * p;
}

// ------------------------------------------------------------- state logic --

function faceSpawn() {
  const s = world.spawn;
  if (player.gravityDown) return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch };
  return { x: s.x, y: WORLD.upperBottom - 1.15, z: s.z, yaw: s.yaw, pitch: 0.14 };
}

function refreshHud() {
  hud.setCrystals(collected);
  hud.setLives(lives);
  hud.setFlip(flipClock, player.gravityDown, false);
}

function startGame() {
  world.generate();
  world.rebuild();
  buildCrystals();
  collected = 0;
  lives = TUNE.lives;
  flipClock = TUNE.flipEvery;
  mining = { target: null, progress: 0 };
  crackOverlay.visible = false;
  player.respawn(world.spawn);
  hud.setHotbar(slot);
  refreshHud();
  hud.show(null);
  hud.toast('FIND THE SIX SKY-CRYSTALS');
  sound.unlock();
  state = 'play';
  try {
    input.lock();
  } catch (err) {
    /* pointer lock can be refused; the game still runs */
  }
}

function pauseGame() {
  if (state !== 'play') return;
  state = 'pause';
  hud.show('pause');
  input.unlock();
}

function resumeGame() {
  if (state !== 'pause') return;
  state = 'play';
  hud.show(null);
  try {
    input.lock();
  } catch (err) {
    /* ignore */
  }
}

function loseLife(reason) {
  lives -= 1;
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
  hud.toast(reason);
  player.respawn(faceSpawn());
  mining = { target: null, progress: 0 };
  crackOverlay.visible = false;
}

function winGame() {
  state = 'won';
  const spare = lives === 1 ? '1 life' : lives + ' lives';
  hud.setWinText('The Sky-Bridge stands whole — all six spans lit — with ' + spare + ' to spare.');
  hud.show('won');
  hud.setCrystals(collected);
  input.unlock();
  sound.win();
}

function flipGravity() {
  player.flipGravity();
  flipClock = TUNE.flipEvery;
  ringFlash = 0.45;
  sound.flip();
  spawnMotes();
  hud.toast(player.gravityDown ? 'GRAVITY DOWN' : 'GRAVITY UP');
}

function collectCrystal(mesh) {
  scene.remove(mesh);
  const at = crystalMeshes.indexOf(mesh);
  if (at >= 0) crystalMeshes.splice(at, 1);
  collected += 1;
  hud.setCrystals(collected);
  hud.pulse();
  sound.collect();
  spawnBurst(mesh.position, 0xbdf7ff, 22, 4.2);
  const mid = world.restoreSpan(collected - 1);
  world.rebuild();
  if (mid) {
    spawnFlash(mid, 11, 1.0);
    spawnBurst(mid, 0xffd27a, 26, 5);
  }
  hud.toast('BRIDGE SPAN ' + collected + ' / ' + TUNE.crystalGoal + ' RESTORED');
  if (collected >= TUNE.crystalGoal) winGame();
}

// ------------------------------------------------------------ play update --

const forwardDir = new THREE.Vector3();

function updatePlay(dt) {
  const look = input.takeLook();
  const intent = input.move();

  const wheel = input.takeWheel();
  if (wheel) {
    slot = ((slot + (wheel > 0 ? 1 : -1)) % HOTBAR.length + HOTBAR.length) % HOTBAR.length;
    hud.setHotbar(slot);
  }

  player.update(dt, intent, look);

  let arrowYaw = 0;
  let arrowPitch = 0;
  if (input.down('ArrowLeft')) arrowYaw += 1;
  if (input.down('ArrowRight')) arrowYaw -= 1;
  if (input.down('ArrowUp')) arrowPitch += 1;
  if (input.down('ArrowDown')) arrowPitch -= 1;
  if (arrowYaw || arrowPitch) {
    player.yaw += arrowYaw * 2.1 * dt;
    player.pitch = clamp(player.pitch + arrowPitch * 1.7 * dt, -1.5, 1.5);
  }

  player.syncCamera(dt);

  flipClock -= dt;
  if (flipClock <= 0) flipGravity();
  hud.setFlip(Math.max(0, flipClock), player.gravityDown, flipClock <= TUNE.flipWarning);

  forwardDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const hit = world.raycast(camera.position, forwardDir);

  if (hit) {
    pick.visible = true;
    pick.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  } else {
    pick.visible = false;
  }

  if (input.mineHeld && hit) {
    if (!mining.target || mining.target.x !== hit.x || mining.target.y !== hit.y || mining.target.z !== hit.z) {
      mining.target = { x: hit.x, y: hit.y, z: hit.z };
      mining.progress = 0;
    }
    mining.progress += dt;
    const stage = Math.min(3, Math.floor((mining.progress / TUNE.mineTime) * 4));
    crackOverlay.material.map = crackStages[stage];
    crackOverlay.material.needsUpdate = true;
    crackOverlay.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    crackOverlay.visible = true;
    if (mining.progress >= TUNE.mineTime) {
      const broken = world.get(hit.x, hit.y, hit.z);
      const center = { x: hit.x + 0.5, y: hit.y + 0.5, z: hit.z + 0.5 };
      world.set(hit.x, hit.y, hit.z, 0);
      world.rebuild();
      sound.mine();
      spawnBurst(center, broken === SKY ? 0xb9e3dd : 0x9fb6c9, 16, 3.4);
      mining = { target: null, progress: 0 };
      crackOverlay.visible = false;
      pick.visible = false;
    }
  } else {
    mining = { target: null, progress: 0 };
    crackOverlay.visible = false;
  }

  if (input.takePlace() && hit) {
    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    const id = HOTBAR[slot];
    if (world.get(px, py, pz) === 0 && !player.blocksBody(px, py, pz)) {
      world.set(px, py, pz, id);
      world.rebuild();
      sound.place();
    }
  }

  const px = player.pos.x;
  const py = player.pos.y;
  const pz = player.pos.z;
  for (const mesh of crystalMeshes.slice()) {
    const d = Math.hypot(mesh.position.x - px, mesh.position.y - py, mesh.position.z - pz);
    if (d < TUNE.crystalReach) {
      collectCrystal(mesh);
      break;
    }
  }

  if (player.pos.y < TUNE.killBelow) loseLife('You fell out of the isles.');
  else if (player.pos.y > TUNE.killAbove) loseLife('The sky threw you loose.');
}

const titleAim = new THREE.Vector3();
const titleAxis = new THREE.Vector3(0, 1, 0);
const titleTarget = new THREE.Vector3();

function updateTitle(dt) {
  clock += dt;
  const a = 0.58 + Math.sin(clock * 0.1) * 0.13;
  const r = 49;
  camera.up.set(0, 1, 0);
  camera.position.set(Math.cos(a) * r, 17.5 + Math.sin(clock * 0.17) * 1.6, Math.sin(a) * r);
  titleAim.set(-camera.position.x, 11.5 - camera.position.y, -camera.position.z).normalize();
  titleAim.applyAxisAngle(titleAxis, 0.18);
  titleTarget.copy(camera.position).addScaledVector(titleAim, 60);
  camera.lookAt(titleTarget);
}

function updateWin(dt) {
  clock += dt;
  const focus = world.bridgeFocus();
  const a = clock * 0.16;
  const r = 22;
  camera.up.set(0, 1, 0);
  camera.position.set(focus.x + Math.cos(a) * r, focus.y + 3 + Math.sin(a * 0.8) * 2.5, focus.z + Math.sin(a) * r);
  camera.lookAt(focus.x, focus.y, focus.z);
}

function animateCrystals(dt) {
  for (const mesh of crystalMeshes) {
    mesh.rotation.y += dt * 0.9;
    mesh.position.y = mesh.userData.baseY + Math.sin(clock * 1.7 + mesh.userData.phase) * 0.16;
  }
}

// -------------------------------------------------------------- frame loop --

let last = performance.now();

function step(dt) {
  clock += dt;
  hud.tick(dt);
  updateRing(dt);
  updateBursts(dt);
  updateMotes(dt);
  updateFlashes(dt);
  animateCrystals(dt);

  if (state === 'play') updatePlay(dt);
  else if (state === 'title') updateTitle(dt);
  else if (state === 'won') updateWin(dt);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- controls --

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-retry').addEventListener('click', startGame);
document.getElementById('btn-again').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', resumeGame);

window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape') {
    if (state === 'play') pauseGame();
    else if (state === 'pause') resumeGame();
    return;
  }
  if (state !== 'play') return;
  if (event.code.startsWith('Digit')) {
    const n = Number(event.code.slice(5));
    if (n >= 1 && n <= HOTBAR.length) {
      slot = n - 1;
      hud.setHotbar(slot);
    }
  }
});

canvas.addEventListener('click', () => {
  if (state === 'play' && !input.locked) {
    try {
      input.lock();
    } catch (err) {
      /* ignore */
    }
  }
});

input.onLock = (locked) => {
  if (!locked && state === 'play') pauseGame();
};
input.onAnyKey = () => sound.unlock();


// -------------------------------------------------------------------- boot --

buildCrystals();
hud.setHotbar(slot);
refreshHud();
hud.show('title');
requestAnimationFrame(frame);
