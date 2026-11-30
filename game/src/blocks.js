// Skyflip Isles — block catalogue and the procedural texture atlas.
// Every tile is painted with the 2D canvas API from a seeded PRNG, so the
// atlas is byte-for-byte the same on every load and needs no image files.

import { mulberry32 } from './config.js';

export const HOTBAR = [1, 2, 3, 4, 5, 6, 7, 8];

export const BLOCKS = [
  { id: 0, name: 'Air', top: null, side: null, bottom: null, ui: null },
  { id: 1, name: 'Turf', top: 'turfTop', side: 'turfSide', bottom: 'soil', ui: 'turfTop' },
  { id: 2, name: 'Soil', top: 'soil', side: 'soil', bottom: 'soil', ui: 'soil' },
  { id: 3, name: 'Stone', top: 'stone', side: 'stone', bottom: 'stone', ui: 'stone' },
  { id: 4, name: 'Moss', top: 'moss', side: 'moss', bottom: 'moss', ui: 'moss' },
  { id: 5, name: 'Frost', top: 'frost', side: 'frost', bottom: 'frost', ui: 'frost' },
  { id: 6, name: 'Amber', top: 'amber', side: 'amber', bottom: 'amber', ui: 'amber' },
  { id: 7, name: 'Gleam', top: 'gleam', side: 'gleam', bottom: 'gleam', ui: 'gleam' },
  { id: 8, name: 'Brick', top: 'brick', side: 'brick', bottom: 'brick', ui: 'brick' },
  { id: 9, name: 'Voidstone', top: 'voidstone', side: 'voidstone', bottom: 'voidstone', ui: 'voidstone' },
  { id: 10, name: 'Sky-stone', top: 'skystone', side: 'skystone', bottom: 'skystone', ui: 'skystone' },
];

const TILE_SIZE = 32;
const ATLAS_COLS = 8;
const ATLAS_ROWS = 8;
const ATLAS_SIZE = TILE_SIZE * ATLAS_COLS;

function hashName(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function speckle(ctx, rng, count, colors, size) {
  for (let i = 0; i < count; i++) {
    const c = colors[(rng() * colors.length) | 0];
    const s = size || 1 + ((rng() * 2) | 0);
    box(ctx, c, (rng() * TILE_SIZE) | 0, (rng() * TILE_SIZE) | 0, s, s);
  }
}

function paintTurfTop(ctx, s, rng) {
  box(ctx, '#4f8b3f', 0, 0, s, s);
  speckle(ctx, rng, 90, ['#5d9c49', '#467d38', '#6aa855', '#3f7233'], 2);
  for (let i = 0; i < 16; i++) {
    const x = (rng() * s) | 0;
    const y = (rng() * s) | 0;
    ctx.strokeStyle = rng() > 0.5 ? '#7cbf63' : '#39702e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y + 0.5);
    ctx.lineTo(x + 0.5 + (rng() * 4 - 2), y + 0.5 - 3 - rng() * 3);
    ctx.stroke();
  }
}

function paintTurfSide(ctx, s, rng) {
  box(ctx, '#6b4a30', 0, 0, s, s);
  speckle(ctx, rng, 80, ['#74512f', '#5c3f27', '#835c38'], 2);
  box(ctx, '#4f8b3f', 0, 0, s, 4);
  box(ctx, '#5d9c49', 0, 4, s, 2);
  for (let x = 0; x < s; x += 2) {
    const drip = 2 + ((rng() * 4) | 0);
    box(ctx, rng() > 0.5 ? '#4f8b3f' : '#467d38', x, 4, 2, drip);
  }
  for (let i = 0; i < 10; i++) {
    box(ctx, '#3e2a1a', (rng() * s) | 0, 10 + ((rng() * 20) | 0), 2, 2);
  }
}

function paintSoil(ctx, s, rng) {
  box(ctx, '#6a4a30', 0, 0, s, s);
  speckle(ctx, rng, 120, ['#74532f', '#5a3d26', '#7f5c38', '#4c3320'], 2);
  for (let i = 0; i < 6; i++) {
    const x = (rng() * (s - 4)) | 0;
    const y = (rng() * (s - 4)) | 0;
    box(ctx, '#8d8a80', x, y, 3, 2);
    box(ctx, '#6f6c63', x, y + 2, 3, 1);
  }
}

function paintStone(ctx, s, rng) {
  box(ctx, '#8a8f98', 0, 0, s, s);
  speckle(ctx, rng, 110, ['#949aa3', '#7d828b', '#a0a6ae', '#6f747d'], 3);
  ctx.strokeStyle = '#5d626b';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    let x = (rng() * s) | 0;
    let y = (rng() * s) | 0;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y + 0.5);
    for (let k = 0; k < 3; k++) {
      x += (rng() * 10 - 5) | 0;
      y += (rng() * 10 - 5) | 0;
      ctx.lineTo(x + 0.5, y + 0.5);
    }
    ctx.stroke();
  }
}

function paintMoss(ctx, s, rng) {
  box(ctx, '#3f7a46', 0, 0, s, s);
  for (let i = 0; i < 26; i++) {
    const r = 2 + rng() * 4;
    ctx.fillStyle = rng() > 0.5 ? '#4f9152' : '#346b3c';
    ctx.beginPath();
    ctx.arc(rng() * s, rng() * s, r, 0, Math.PI * 2);
    ctx.fill();
  }
  speckle(ctx, rng, 50, ['#5ea35e', '#2b5d33'], 1);
}

function paintFrost(ctx, s, rng) {
  box(ctx, '#b9dcef', 0, 0, s, s);
  speckle(ctx, rng, 80, ['#dceffb', '#a3c9df', '#cbe6f4'], 2);
  for (let i = 0; i < 9; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const w = 3 + rng() * 5;
    ctx.fillStyle = '#f6fcff';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w * 0.5, y - w);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    box(ctx, '#a6cde1', (rng() * s) | 0, (rng() * s) | 0, 4, 1);
  }
}

function paintAmber(ctx, s, rng) {
  box(ctx, '#a9713a', 0, 0, s, s);
  for (let x = 0; x < s; x += 3) {
    ctx.fillStyle = rng() > 0.5 ? '#bd8145' : '#94602d';
    ctx.fillRect(x, 0, 2, s);
  }
  for (let i = 0; i < 20; i++) {
    box(ctx, '#7d4f27', (rng() * s) | 0, (rng() * s) | 0, 1, 3 + ((rng() * 6) | 0));
  }
  for (let i = 0; i < 6; i++) {
    box(ctx, '#d59a56', (rng() * s) | 0, (rng() * s) | 0, 2, 2);
  }
}

function paintGleam(ctx, s, rng) {
  box(ctx, '#2d6f74', 0, 0, s, s);
  speckle(ctx, rng, 60, ['#357f83', '#28636a'], 3);
  for (let i = 0; i < 5; i++) {
    const x = 8 + rng() * (s - 16);
    const y = 8 + rng() * (s - 16);
    const r = 4 + rng() * 5;
    ctx.fillStyle = '#57d6c9';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9ff5ec';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  for (let i = 0; i < 10; i++) {
    box(ctx, '#ffffff', (rng() * s) | 0, (rng() * s) | 0, 2, 2);
  }
}

function paintBrick(ctx, s, rng) {
  box(ctx, '#4a3160', 0, 0, s, s);
  const h = 8;
  for (let row = 0; row < s / h; row++) {
    const offset = row % 2 === 0 ? 0 : 8;
    for (let x = -8; x < s; x += 16) {
      ctx.fillStyle = '#6b4a86';
      ctx.fillRect(x + offset + 1, row * h + 1, 14, h - 2);
      ctx.fillStyle = '#7e5a9c';
      ctx.fillRect(x + offset + 1, row * h + 1, 14, 1);
    }
  }
  speckle(ctx, rng, 40, ['#5a3d73', '#8a66a8'], 1);
}

function paintSkystone(ctx, s, rng) {
  box(ctx, '#7cc3c4', 0, 0, s, s);
  speckle(ctx, rng, 70, ['#8fd2d2', '#68aeaf', '#a7e2df'], 3);
  ctx.strokeStyle = '#e0b964';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, (rng() * s) | 0);
  ctx.bezierCurveTo(10, rng() * s, 22, rng() * s, s - 2, (rng() * s) | 0);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    box(ctx, '#ffffff', (rng() * s) | 0, (rng() * s) | 0, 2, 1);
  }
}

function paintVoidstone(ctx, s, rng) {
  box(ctx, '#2a1e3d', 0, 0, s, s);
  speckle(ctx, rng, 60, ['#33254a', '#221833', '#3b2c56'], 3);
  for (let i = 0; i < 18; i++) {
    const x = rng() * s;
    const y = rng() * s;
    box(ctx, rng() > 0.6 ? '#c9b8ff' : '#8f7fd1', x, y, 1, 1);
    if (rng() > 0.7) box(ctx, '#e8ddff', x + 1, y, 1, 1);
  }
}

const TILES = [
  ['turfTop', paintTurfTop],
  ['turfSide', paintTurfSide],
  ['soil', paintSoil],
  ['stone', paintStone],
  ['moss', paintMoss],
  ['frost', paintFrost],
  ['amber', paintAmber],
  ['gleam', paintGleam],
  ['brick', paintBrick],
  ['skystone', paintSkystone],
  ['voidstone', paintVoidstone],
];

export function buildAtlas(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const uv = {};
  TILES.forEach(([name, paint], index) => {
    const col = index % ATLAS_COLS;
    const row = (index / ATLAS_COLS) | 0;
    const x = col * TILE_SIZE;
    const y = row * TILE_SIZE;
    const rng = mulberry32(hashName(name) ^ 0x5f3a91);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.clip();
    paint(ctx, TILE_SIZE, rng);
    ctx.restore();
    uv[name] = {
      u0: x / ATLAS_SIZE,
      u1: (x + TILE_SIZE) / ATLAS_SIZE,
      v0: 1 - (y + TILE_SIZE) / ATLAS_SIZE,
      v1: 1 - y / ATLAS_SIZE,
    };
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.MipmapLinearFilter;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return { texture, uv };
}
