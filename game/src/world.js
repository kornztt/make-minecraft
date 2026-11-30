// Skyflip Isles — voxel world: two mirrored islands, a broken sky-bridge and
// the merged-geometry mesher that turns the block map into one draw call.

import { WORLD, BRIDGE, TUNE, mulberry32 } from './config.js';
import { BLOCKS, buildAtlas } from './blocks.js';

export const AIR = 0;
export const MOSS = 4;
export const FROST = 5;
export const AMBER = 6;
export const GLEAM = 7;
export const BRICK = 8;
export const SKY = 10;

const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.93, tile: 'side' },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.85, tile: 'side' },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0, tile: 'top' },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.68, tile: 'bottom' },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.97, tile: 'side' },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.8, tile: 'side' },
];

const UV_ORDER = [[0, 0], [1, 0], [1, 1], [0, 1]];

export class World {
  constructor(scene) {
    const THREE = window.THREE;
    this.scene = scene;
    this.blocks = new Map();
    this.atlas = buildAtlas(THREE);
    this.material = new THREE.MeshBasicMaterial({
      map: this.atlas.texture,
      vertexColors: true,
      side: THREE.DoubleSide,
      fog: true,
    });
    this.mesh = null;
    this.crystals = [];
    this.crystalSpots = [];
    this.bridge = { from: null, to: null, spans: [[], [], [], [], [], []], anchors: [] };
    this.spawn = { x: 0.5, y: WORLD.lowerTop + 1.2, z: 11.5, yaw: 0, pitch: -0.12 };
    this.rng = mulberry32(WORLD.seed);
    this.wob = 0;
  }

  key(x, y, z) {
    return x + '|' + y + '|' + z;
  }

  get(x, y, z) {
    const v = this.blocks.get(this.key(x, y, z));
    return v === undefined ? AIR : v;
  }

  set(x, y, z, id) {
    const k = this.key(x, y, z);
    if (id === AIR) this.blocks.delete(k);
    else this.blocks.set(k, id);
  }

  isSolid(x, y, z) {
    return this.get(Math.floor(x), Math.floor(y), Math.floor(z)) !== AIR;
  }

  inside(x, z, inset = 0) {
    const cx = x + 0.5;
    const cz = z + 0.5;
    const r = Math.hypot(cx, cz);
    const a = Math.atan2(cz, cx);
    const edge =
      WORLD.half - 1.5 - inset +
      Math.sin(a * 3 + this.wob) * 0.95 +
      Math.sin(a * 5 - this.wob * 1.7) * 0.5 +
      Math.sin(a * 7 + 1.3) * 0.3;
    return r <= edge;
  }

  rise(x, z) {
    return Math.hypot(x + 0.5, z + 0.5) < 3.4 ? 1 : 0;
  }

  surfaceAt(x, z) {
    return WORLD.lowerTop + this.rise(x, z);
  }

  frostBump(x, z) {
    const cx = x + 0.5;
    const cz = z + 0.5;
    for (const c of this.crystalSpots) {
      if (c.upper && Math.hypot(cx - c.x, cz - c.z) < 3.2) return 0;
    }
    const f = Math.sin(cx * 0.55 + 1.3) * Math.cos(cz * 0.47 - 0.6);
    if (f > 0.55) return 2;
    if (f > 0.05) return 1;
    return 0;
  }

  groundKind(r) {
    if (r > 5.5 && Math.sin(r * 1.35 + this.wob) > 0.25) return MOSS;
    return 1;
  }

  generate() {
    this.blocks.clear();
    this.rng = mulberry32(WORLD.seed + 7);
    this.wob = this.rng() * Math.PI * 2;

    const lower = [
      [2.5, 8.4],
      [4.05, 9.1],
      [5.5, 8.6],
    ].map(([a, r]) => {
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      return {
        x,
        z,
        y: this.surfaceAt(Math.floor(x), Math.floor(z)) + 1.15,
        upper: false,
      };
    });

    const upper = [
      [0.9, 9.0],
      [2.9, 8.2],
      [4.6, 9.4],
    ].map(([a, r]) => {
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      return { x, z, y: WORLD.upperBottom - 0.95, upper: true };
    });

    this.crystalSpots = lower.concat(upper);

    const lo = -WORLD.half;
    const hi = WORLD.half;

    for (let x = lo; x < hi; x++) {
      for (let z = lo; z < hi; z++) {
        if (!this.inside(x, z, 0)) continue;
        const cx = x + 0.5;
        const cz = z + 0.5;
        const r = Math.hypot(cx, cz);
        const t = this.surfaceAt(x, z);
        this.set(x, t, z, this.groundKind(r));
        this.set(x, t - 1, z, this.rng() < 0.05 ? GLEAM : 2);
        this.set(x, t - 2, z, this.rng() < 0.04 ? GLEAM : 3);
        this.set(x, t - 3, z, 9);
      }
    }

    for (let x = lo; x < hi; x++) {
      for (let z = lo; z < hi; z++) {
        if (!this.inside(x, z, 0)) continue;
        const b = WORLD.upperBottom;
        this.set(x, b, z, this.rng() < 0.09 ? GLEAM : FROST);
        this.set(x, b + 1, z, 3);
        this.set(x, b + 2, z, this.rng() < 0.06 ? GLEAM : FROST);
        this.set(x, b + 3, z, 9);
      }
    }

    // Frost terraces hanging under the upper island, kept clear of the crystals.
    for (let x = lo; x < hi; x++) {
      for (let z = lo; z < hi; z++) {
        if (!this.inside(x, z, 2)) continue;
        const bump = this.frostBump(x, z);
        for (let i = 1; i <= bump; i++) this.set(x, WORLD.upperBottom - i, z, FROST);
      }
    }

    this.buildSpires();
    this.buildHangingPillars();
    this.buildAmberPillars();
    this.buildRuin();
    this.buildSpikes();
    this.buildArcade();
    this.buildOutcrops();
    this.buildBridge();

    this.crystals = this.crystalSpots.map((c, i) => ({ ...c, index: i }));
  }

  buildSpires() {
    for (const a of [0.5, 2.0, 4.7]) {
      const r = 12.3;
      const x = Math.round(Math.cos(a) * r);
      const z = Math.round(Math.sin(a) * r);
      if (!this.inside(x, z, 1)) continue;
      const base = this.surfaceAt(x, z) + 1;
      const h = 3 + Math.floor(this.rng() * 3);
      for (let i = 0; i < h; i++) this.set(x, base + i, z, i === h - 1 ? GLEAM : FROST);
    }
  }

  buildHangingPillars() {
    for (const a of [1.15, 3.65]) {
      const r = 10.6;
      const x = Math.round(Math.cos(a) * r);
      const z = Math.round(Math.sin(a) * r);
      if (!this.inside(x, z, 1)) continue;
      const len = 4 + Math.floor(this.rng() * 2);
      for (let i = 1; i <= len; i++) {
        if (i === 2) continue;
        this.set(x, WORLD.upperBottom - i, z, BRICK);
      }
    }
  }

  buildAmberPillars() {
    for (const a of [0.95, 3.35, 5.75]) {
      const r = 6.4;
      const x = Math.round(Math.cos(a) * r);
      const z = Math.round(Math.sin(a) * r);
      if (!this.inside(x, z, 1)) continue;
      const base = this.surfaceAt(x, z) + 1;
      const h = 2 + Math.floor(this.rng() * 2);
      for (let i = 0; i < h; i++) this.set(x, base + i, z, AMBER);
      this.set(x, base + h, z, GLEAM);
    }
  }

  buildRuin() {
    const ox = -9;
    const oz = 3;
    const base = this.surfaceAt(ox, oz) + 1;
    for (let dx = 0; dx < 4; dx++) {
      for (let dz = 0; dz < 3; dz++) {
        const edge = dx === 0 || dx === 3 || dz === 0 || dz === 2;
        if (!edge) continue;
        if (this.rng() < 0.22) continue;
        this.set(ox + dx, base, oz + dz, BRICK);
        if (this.rng() < 0.35) this.set(ox + dx, base + 1, oz + dz, BRICK);
      }
    }
  }

  buildSpikes() {
    for (let i = 0; i < 7; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 9 + this.rng() * 4;
      const x = Math.round(Math.cos(a) * r);
      const z = Math.round(Math.sin(a) * r);
      if (!this.inside(x, z, 1)) continue;
      const base = this.surfaceAt(x, z) + 1;
      const h = 1 + Math.floor(this.rng() * 3);
      for (let k = 0; k < h; k++) this.set(x, base + k, z, FROST);
    }
  }

  buildArcade() {
    const oz = 6;
    for (let bay = 0; bay < 3; bay++) {
      const x0 = -8 + bay * 4;
      if (!this.inside(x0, oz, 2) || !this.inside(x0 + 3, oz, 2)) continue;
      const base = this.surfaceAt(x0, oz) + 1;
      for (let h = 0; h < 3; h++) {
        this.set(x0, base + h, oz, BRICK);
        this.set(x0 + 3, base + h, oz, BRICK);
      }
      for (let dx = 0; dx <= 3; dx++) this.set(x0 + dx, base + 3, oz, BRICK);
    }
  }

  buildOutcrops() {
    for (let i = 0; i < 8; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 4 + this.rng() * 8;
      const x = Math.round(Math.cos(a) * r);
      const z = Math.round(Math.sin(a) * r);
      if (!this.inside(x, z, 1)) continue;
      const y = this.surfaceAt(x, z) + 1;
      this.set(x, y, z, GLEAM);
      if (this.rng() > 0.55) this.set(x + 1, y, z, GLEAM);
      if (this.rng() > 0.75) this.set(x, y + 1, z, GLEAM);
    }
  }

  buildBridge() {
    const THREE = window.THREE;
    const A = new THREE.Vector3().fromArray(BRIDGE.from);
    const B = new THREE.Vector3().fromArray(BRIDGE.to);
    const delta = B.clone().sub(A);
    const length = delta.length();
    const flat = new THREE.Vector3(delta.x, 0, delta.z).normalize();
    const perp = new THREE.Vector3(-flat.z, 0, flat.x);

    this.bridge = {
      from: A.clone(),
      to: B.clone(),
      spans: Array.from({ length: BRIDGE.spans }, () => []),
      anchors: [],
    };

    const seen = new Set();
    const steps = Math.ceil(length * 4);
    const halfWidth = (BRIDGE.width - 1) / 2;

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const p = A.clone().addScaledVector(delta, u);
      const span = Math.min(BRIDGE.spans - 1, Math.floor(u * BRIDGE.spans));
      const local = u * BRIDGE.spans - span;
      const landing = u < 0.09 || u > 0.91;
      const deck = landing ? halfWidth + 1 : halfWidth;

      for (let w = -deck - 1; w <= deck + 1; w++) {
        const cw = Math.abs(w);
        let dy = null;
        if (cw <= deck) dy = 0;
        else if (cw === deck + 1) dy = 1;
        if (dy === null) continue;

        const cx = Math.round(p.x + perp.x * w);
        const cy = Math.floor(p.y) + dy;
        const cz = Math.round(p.z + perp.z * w);
        const k = cx + '|' + cy + '|' + cz;
        if (seen.has(k)) continue;
        seen.add(k);

        if (local <= BRIDGE.stub) this.set(cx, cy, cz, SKY);
        else this.bridge.spans[span].push({ x: cx, y: cy, z: cz });
      }
    }

    for (const [pt, side] of [[A, 1], [B, -1]]) {
      const x = Math.round(pt.x) + side;
      const z = Math.round(pt.z) - side;
      const y = Math.floor(pt.y) + 1;
      this.set(x, y, z, GLEAM);
      this.bridge.anchors.push({ x, y, z });
    }
  }

  restoreSpan(i) {
    const cells = this.bridge.spans[i];
    if (!cells || cells.length === 0) return null;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const c of cells) {
      this.set(c.x, c.y, c.z, SKY);
      sx += c.x;
      sy += c.y;
      sz += c.z;
    }
    return {
      x: sx / cells.length + 0.5,
      y: sy / cells.length + 0.5,
      z: sz / cells.length + 0.5,
    };
  }

  bridgeFocus() {
    const f = this.bridge.from;
    const t = this.bridge.to;
    if (!f || !t) return { x: 0, y: 12, z: 0 };
    return { x: (f.x + t.x) / 2, y: (f.y + t.y) / 2, z: (f.z + t.z) / 2 };
  }

  rebuild() {
    const THREE = window.THREE;
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    this.blocks.forEach((id, k) => {
      const block = BLOCKS[id];
      if (!block || !block.top) return;
      const p1 = k.indexOf('|');
      const p2 = k.indexOf('|', p1 + 1);
      const x = +k.slice(0, p1);
      const y = +k.slice(p1 + 1, p2);
      const z = +k.slice(p2 + 1);

      for (const face of FACES) {
        const [nx, ny, nz] = face.n;
        if (this.get(x + nx, y + ny, z + nz) !== AIR) continue;
        const rect = this.atlas.uv[block[face.tile]];
        if (!rect) continue;
        const base = positions.length / 3;
        for (let i = 0; i < 4; i++) {
          const c = face.c[i];
          positions.push(x + c[0], y + c[1], z + c[2]);
          const o = UV_ORDER[i];
          uvs.push(o[0] ? rect.u1 : rect.u0, o[1] ? rect.v1 : rect.v0);
          colors.push(face.shade, face.shade, face.shade);
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);

    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
    }
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    return this.mesh;
  }

  raycast(origin, dir, maxDist = TUNE.reach) {
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;

    const invX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const invY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const invZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;

    let tMaxX = dx !== 0 ? (stepX > 0 ? x + 1 - origin.x : origin.x - x) * invX : Infinity;
    let tMaxY = dy !== 0 ? (stepY > 0 ? y + 1 - origin.y : origin.y - y) * invY : Infinity;
    let tMaxZ = dz !== 0 ? (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * invZ : Infinity;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;

    for (let guard = 0; guard < 256; guard++) {
      if (this.isSolid(x, y, z)) return { x, y, z, nx, ny, nz, dist };
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        dist = tMaxX;
        tMaxX += invX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        dist = tMaxY;
        tMaxY += invY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        z += stepZ;
        dist = tMaxZ;
        tMaxZ += invZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
      if (dist > maxDist) break;
    }
    return null;
  }
}
