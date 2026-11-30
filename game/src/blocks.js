// Block kinds and the one procedural texture atlas they share. Every tile is painted here with the
// canvas 2D API at load time, so the game carries no image files and requests nothing.

const TILE = 32;
const COLS = 8;
const ROWS = 8;

/** Paint one 32x32 tile at the atlas cell (col,row). */
function cell(ctx, col, row, paint) {
  ctx.save();
  ctx.translate(col * TILE, row * TILE);
  ctx.beginPath();
  ctx.rect(0, 0, TILE, TILE);
  ctx.clip();
  paint(ctx, TILE);
  ctx.restore();
}

/** Scatter `n` small squares of the given colours over the tile. */
function speckle(ctx, size, n, colors, rnd, minPx = 2, maxPx = 4) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[(rnd() * colors.length) | 0];
    const px = minPx + ((rnd() * (maxPx - minPx + 1)) | 0);
    ctx.fillRect((rnd() * size) | 0, (rnd() * size) | 0, px, px);
  }
}

const PAINTERS = {
  turfTop(ctx, s) {
    const rnd = seeded(11);
    ctx.fillStyle = '#4fae55';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 90, ['#59bb5e', '#46a04c', '#67c96b', '#3f9446'], rnd, 2, 4);
    ctx.strokeStyle = 'rgba(160, 235, 150, 0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const x = (rnd() * s) | 0;
      const y = (rnd() * s) | 0;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, y);
      ctx.lineTo(x + 0.5, y - 3 - rnd() * 3);
      ctx.stroke();
    }
  },
  turfSide(ctx, s) {
    const rnd = seeded(12);
    ctx.fillStyle = '#7d5537';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 70, ['#8a603e', '#6b472d', '#96694a', '#5d3d27'], rnd, 2, 4);
    ctx.fillStyle = '#4fae55';
    ctx.fillRect(0, 0, s, 9);
    ctx.fillStyle = '#59bb5e';
    ctx.fillRect(0, 0, s, 4);
    for (let i = 0; i < 18; i++) {
      const x = (rnd() * s) | 0;
      const h = 2 + rnd() * 5;
      ctx.fillStyle = rnd() > 0.5 ? '#4fae55' : '#3f9446';
      ctx.fillRect(x, 8, 2, h | 0);
    }
  },
  soil(ctx, s) {
    const rnd = seeded(21);
    ctx.fillStyle = '#7a5233';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 110, ['#6a4629', '#86593a', '#91664a', '#5b3a22'], rnd, 2, 4);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#a07853';
      const x = 3 + rnd() * (s - 8);
      const y = 3 + rnd() * (s - 8);
      ctx.fillRect(x | 0, y | 0, 3, 2);
    }
  },
  stone(ctx, s) {
    const rnd = seeded(31);
    ctx.fillStyle = '#8b909a';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#828793' : '#979ca6';
      const w = 5 + rnd() * 9;
      const h = 4 + rnd() * 7;
      ctx.fillRect((rnd() * (s - w)) | 0, (rnd() * (s - h)) | 0, w | 0, h | 0);
    }
    ctx.strokeStyle = 'rgba(90, 96, 106, 0.8)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo((rnd() * s) | 0, (rnd() * s) | 0);
      ctx.lineTo((rnd() * s) | 0, (rnd() * s) | 0);
      ctx.stroke();
    }
  },
  moss(ctx, s) {
    const rnd = seeded(41);
    ctx.fillStyle = '#2f7d4b';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#3f9159' : '#276a3e';
      ctx.beginPath();
      ctx.arc(rnd() * s, rnd() * s, 3 + rnd() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, s, 40, ['#4aa568', '#1f5c34'], rnd, 2, 3);
  },
  frost(ctx, s) {
    const rnd = seeded(51);
    ctx.fillStyle = '#bcdcef';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = rnd() > 0.4 ? '#dceffb' : '#a5c9e0';
      ctx.beginPath();
      const x = rnd() * s;
      const y = rnd() * s;
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 4, y + 4);
      ctx.lineTo(x - 4, y + 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const x = (rnd() * s) | 0;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 6, s);
      ctx.stroke();
    }
  },
  amber(ctx, s) {
    const rnd = seeded(61);
    ctx.fillStyle = '#c1853c';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 9; i++) {
      const x = (rnd() * s) | 0;
      ctx.fillStyle = rnd() > 0.5 ? '#a76d2c' : '#d89b4e';
      ctx.fillRect(x, 0, 1 + ((rnd() * 2) | 0), s);
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#8d5a22';
      ctx.beginPath();
      ctx.ellipse(rnd() * s, rnd() * s, 3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, s, 24, ['#e0ab60', '#b57c34'], rnd, 1, 2);
  },
  gleam(ctx, s) {
    const rnd = seeded(71);
    ctx.fillStyle = '#17c9bb';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = rnd() > 0.4 ? '#63f6e6' : '#8ffcf0';
      const x = rnd() * s;
      const y = rnd() * s;
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 8);
      ctx.lineTo(x - 6, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 10; i++) ctx.fillRect((rnd() * s) | 0, (rnd() * s) | 0, 2, 2);
    ctx.strokeStyle = 'rgba(10, 110, 108, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, s - 1, s - 1);
  },
  brick(ctx, s) {
    const rnd = seeded(81);
    ctx.fillStyle = '#6a4a9f';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#452f6e';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row++) {
      const y = row * 8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
      const offset = row % 2 === 0 ? 0 : 8;
      for (let x = offset; x < s; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, y);
        ctx.lineTo(x + 0.5, y + 8);
        ctx.stroke();
      }
    }
    speckle(ctx, s, 28, ['#7e5ab8', '#5a3d8a'], rnd, 1, 2);
  },
  // The bridge's own stone: pale sea-glass blocks cut by a gold seam and a scatter of lit specks,
  // bright enough to read as a structure at any distance in the dark sky.
  skystone(ctx, s) {
    const rnd = seeded(101);
    ctx.fillStyle = '#cfe9f4';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#bcdcec' : '#e4f5fb';
      const w = 4 + rnd() * 8;
      const h = 4 + rnd() * 6;
      ctx.fillRect((rnd() * (s - w)) | 0, (rnd() * (s - h)) | 0, w | 0, h | 0);
    }
    ctx.strokeStyle = '#f2c86a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 5 + rnd() * 8);
    ctx.lineTo(s * 0.4, s * 0.5);
    ctx.lineTo(s, 10 + rnd() * 10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) ctx.strokeRect(2 + rnd() * (s - 8), 2 + rnd() * (s - 8), 3, 3);
    ctx.fillStyle = 'rgba(120, 240, 255, 0.7)';
    for (let i = 0; i < 14; i++) ctx.fillRect((rnd() * s) | 0, (rnd() * s) | 0, 2, 2);
  },
  voidstone(ctx, s) {
    const rnd = seeded(91);
    ctx.fillStyle = '#241f3a';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 60, ['#2d2748', '#1b172c', '#3a3259'], rnd, 2, 5);
    ctx.fillStyle = 'rgba(180, 200, 255, 0.55)';
    for (let i = 0; i < 6; i++) ctx.fillRect((rnd() * s) | 0, (rnd() * s) | 0, 1, 1);
  },
};

/** A tiny per-tile PRNG so the atlas is identical on every load. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// id 0 is air. Each block names the tile it uses on its top, sides and bottom.
export const BLOCKS = [
  null,
  { id: 1, name: 'Turf', top: 'turfTop', side: 'turfSide', bottom: 'soil', ui: '#4fae55' },
  { id: 2, name: 'Soil', top: 'soil', side: 'soil', bottom: 'soil', ui: '#7a5233' },
  { id: 3, name: 'Stone', top: 'stone', side: 'stone', bottom: 'stone', ui: '#8b909a' },
  { id: 4, name: 'Moss', top: 'moss', side: 'moss', bottom: 'moss', ui: '#2f7d4b' },
  { id: 5, name: 'Frost', top: 'frost', side: 'frost', bottom: 'frost', ui: '#bcdcef' },
  { id: 6, name: 'Amber', top: 'amber', side: 'amber', bottom: 'amber', ui: '#c1853c' },
  { id: 7, name: 'Gleam', top: 'gleam', side: 'gleam', bottom: 'gleam', ui: '#17c9bb' },
  { id: 8, name: 'Brick', top: 'brick', side: 'brick', bottom: 'brick', ui: '#6a4a9f' },
  { id: 9, name: 'Voidstone', top: 'voidstone', side: 'voidstone', bottom: 'voidstone', ui: '#241f3a' },
  { id: 10, name: 'Sky-stone', top: 'skystone', side: 'skystone', bottom: 'skystone', ui: '#cfe9f4' },
];

/** The eight kinds the hotbar offers, in slot order. */
export const HOTBAR = [1, 2, 3, 4, 5, 6, 7, 8];

const TILE_NAMES = Object.keys(PAINTERS);

/** Draw the shared atlas once and hand back a texture plus the UV rect of every tile name. */
export function buildAtlas(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * COLS;
  canvas.height = TILE * ROWS;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const uv = {};
  TILE_NAMES.forEach((name, i) => {
    const col = i % COLS;
    const row = (i / COLS) | 0;
    cell(ctx, col, row, PAINTERS[name]);
    uv[name] = {
      u0: col / COLS,
      u1: (col + 1) / COLS,
      v0: 1 - (row + 1) / ROWS,
      v1: 1 - row / ROWS,
    };
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  if ('encoding' in texture && THREE.sRGBEncoding !== undefined) texture.encoding = THREE.sRGBEncoding;
  texture.needsUpdate = true;
  return { texture, uv };
}
