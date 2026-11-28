// The voxel world: two mirrored island faces in one block grid, the merged mesh drawn from it, and the
// ray that mining and placing aim with. Blocks are stored sparsely by integer cell.

import { WORLD, TUNE, mulberry32 } from './config.js';
import { BLOCKS, buildAtlas } from './blocks.js';

const THREE = window.THREE;

// Corner order is fixed: 0(bottom-left) 1(top-left) 2(bottom-right) 3(top-right) of each face, with the
// matched texture coordinates (0,0) (0,1) (1,0) (1,1), so side faces keep their grain upright.
const FACES = [
  { d: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 0, 1], [1, 1, 1]], shade: 0.92 },
  { d: [-1, 0, 0], c: [[0, 0, 0], [0, 1, 0], [0, 0, 1], [0, 1, 1]], shade: 0.8 },
  { d: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 0], [1, 1, 1]], shade: 1.0 },
  { d: [0, -1, 0], c: [[0, 0, 0], [0, 0, 1], [1, 0, 0], [1, 0, 1]], shade: 0.68 },
  { d: [0, 0, 1], c: [[0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 1]], shade: 0.97 },
  { d: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 0]], shade: 0.86 },
];

export const AIR = 0;
export const MOSS = 4;
export const FROST = 5;
export const AMBER = 6;
export const GLEAM = 7;
export const BRICK = 8;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.blocks = new Map();
    this.crystals = [];
    this.spawn = { x: 0.5, y: WORLD.lowerTop + 1.2, z: 11.5, yaw: 0, pitch: -0.12 };
    this.atlas = buildAtlas(THREE);
    this.material = new THREE.MeshBasicMaterial({
      map: this.atlas.texture,
      vertexColors: true,
      side: THREE.DoubleSide,
      fog: true,
    });
    this.mesh = null;
  }

  static key(x, y, z) {
    return `${x}|${y}|${z}`;
  }

  get(x, y, z) {
    const v = this.blocks.get(World.key(x, y, z));
    return v === undefined ? AIR : v;
  }

  set(x, y, z, id) {
    const k = World.key(x, y, z);
    if (id === AIR) this.blocks.delete(k);
    else this.blocks.set(k, id);
  }

  isSolid(x, y, z) {
    return this.get(x, y, z) !== AIR;
  }

  // ---------------------------------------------------------------- generation

  /** The shoreline of the lower island: a wobbly disc, deterministic. */
  inside(x, z, inset = 0) {
    const dx = x + 0.5;
    const dz = z + 0.5;
    const r = Math.hypot(dx, dz);
    const a = Math.atan2(dz, dx);
    const rim = WORLD.half - 1.5 - inset + 2.4 * Math.sin(a * 3 + 0.6) + 1.2 * Math.sin(a * 5 - 1.2) + 0.7 * Math.sin(a * 7 + 2.2);
    return r <= rim;
  }

  /** How far the surface of the lower island rises at this column (0 or 1). */
  rise(x, z) {
    const r = Math.hypot(x + 0.5, z + 0.5);
    return r < 3.4 ? 1 : 0;
  }

  /**
   * One-block terraces under the frost face, so its ground undulates instead of tiling flat. Blobs come
   * from three offset sine fields; the walking line stays clear where crystals hang and spikes drop.
   */
  frostBump(x, z) {
    const dx = x + 0.5;
    const dz = z + 0.5;
    if (!this.inside(x, z, 1.5)) return 0;
    const n =
      Math.sin(dx * 0.55 + 1.1) * 0.9 +
      Math.sin(dz * 0.48 - 0.6) * 0.9 +
      Math.sin((dx - dz) * 0.31 + 2.4) * 0.7;
    if (n <= 0.95) return 0;
    for (const [px, pz] of [[5.5, 6.5], [-8.5, -3.5], [2.5, -11.5], [6, 9], [-4, -6], [11, 1], [0.5, 8.5]]) {
      if (Math.hypot(dx - px, dz - pz) < 2.2) return 0;
    }
    return 1;
  }

  /** The y a player's feet rest on above the lower island at this column. */
  surfaceAt(x, z) {
    return WORLD.lowerTop + this.rise(x, z);
  }

  generate() {
    this.blocks.clear();
    this.crystals = [];
    const rnd = mulberry32(WORLD.seed);
    const H = WORLD.half;
    const low = WORLD.lowerTop;
    const up = WORLD.upperBottom;

    for (let x = -H; x <= H; x++) {
      for (let z = -H; z <= H; z++) {
        if (!this.inside(x, z)) continue;
        const top = low - 1 + this.rise(x, z);
        const r = Math.hypot(x + 0.5, z + 0.5);
        // Four layers of the lower island, grass to voidstone.
        this.set(x, top, z, r > 10.5 ? MOSS : 1);
        this.set(x, top - 1, z, 2);
        this.set(x, top - 2, z, rnd() < 0.05 ? GLEAM : 2);
        this.set(x, top - 3, z, 3);
        this.set(x, top - 4, z, 9);

        // The mirrored upper island, upside down, its underside a walkable frost ceiling.
        this.set(x, up, z, rnd() < 0.07 ? GLEAM : FROST);
        this.set(x, up + 1, z, 3);
        this.set(x, up + 2, z, rnd() < 0.09 ? GLEAM : 3);
        this.set(x, up + 3, z, FROST);
        this.set(x, up + 4, z, 9);

        // A terrace hanging one block lower: the frost face reads as rolling ground, not a flat sheet.
        if (this.frostBump(x, z)) this.set(x, up - 1, z, rnd() < 0.12 ? GLEAM : FROST);
      }
    }

    // Landmarks worth crossing the island for: amber pillars with a gleam crown.
    const pillars = [[8, -6], [-7, 4], [3, 9]];
    for (const [px, pz] of pillars) {
      const base = this.surfaceAt(px, pz);
      for (let k = 0; k < 4; k++) this.set(px, base + k, pz, AMBER);
      this.set(px, base + 4, pz, GLEAM);
      this.set(px + 1, base + 3, pz, AMBER);
      this.set(px, base + 3, pz + 1, AMBER);
    }

    // A little ruin on the far side.
    for (let x = -11; x <= -8; x++) {
      for (let z = -9; z <= -7; z++) {
        const base = this.surfaceAt(x, z);
        this.set(x, base, z, BRICK);
        if ((x === -11 || x === -8) && z !== -8) this.set(x, base + 1, z, BRICK);
      }
    }

    // Frost spikes hanging from the upper island, so its underside reads as a place.
    const spikes = [[6, 9], [-4, -6], [11, 1]];
    for (const [sx, sz] of spikes) {
      for (let k = 1; k <= 3; k++) this.set(sx, up - k, sz, FROST);
      this.set(sx, up - 4, sz, GLEAM);
    }

    // A three-bay brick arcade on the frost face: pillars to walk between, a lintel over the head.
    const arcadeZ = 11;
    for (const px of [-5, -3, -1]) {
      for (let k = 1; k <= 3; k++) this.set(px, up - k, arcadeZ, BRICK);
    }
    for (let x = -5; x <= -1; x++) this.set(x, up - 4, arcadeZ, BRICK);

    // Gleam outcrops growing out of the frost: clusters to catch the eye across the ceiling.
    const outcrops = [[9, -2], [-11, 8], [3, 13]];
    for (const [ox, oz] of outcrops) {
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (this.isSolid(ox + dx, up, oz + dz)) this.set(ox + dx, up - 1, oz + dz, GLEAM);
      }
      this.set(ox, up - 2, oz, GLEAM);
    }

    // Six crystals: three floating over the lower face, three hanging under the upper one.
    const lowSpots = [[7.5, -4.5], [-6.5, 6.5], [0.5, 6.5]];
    for (const [cx, cz] of lowSpots) {
      this.crystals.push({ x: cx, y: this.surfaceAt(Math.floor(cx), Math.floor(cz)) + 1.15, z: cz, taken: false, face: 'lower' });
    }
    const upSpots = [[5.5, 6.5], [-8.5, -3.5], [2.5, -11.5]];
    for (const [cx, cz] of upSpots) {
      this.crystals.push({ x: cx, y: up - 0.95, z: cz, taken: false, face: 'upper' });
    }
    return this;
  }

  // ---------------------------------------------------------------- rendering

  /** Rebuild the one merged mesh: only faces whose neighbour is empty are emitted. */
  rebuild() {
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const uvRect = this.atlas.uv;

    for (const [key, id] of this.blocks) {
      const def = BLOCKS[id];
      if (!def) continue;
      const parts = key.split('|');
      const x = +parts[0];
      const y = +parts[1];
      const z = +parts[2];
      for (const face of FACES) {
        const nx = x + face.d[0];
        const ny = y + face.d[1];
        const nz = z + face.d[2];
        if (this.isSolid(nx, ny, nz)) continue;
        const tile = face.d[1] > 0 ? def.top : face.d[1] < 0 ? def.bottom : def.side;
        const rect = uvRect[tile];
        const base = positions.length / 3;
        for (let i = 0; i < 4; i++) {
          const c = face.c[i];
          positions.push(x + c[0], y + c[1], z + c[2]);
          uvs.push(i === 2 || i === 3 ? rect.u1 : rect.u0, i === 1 || i === 3 ? rect.v1 : rect.v0);
          const s = face.shade;
          colors.push(s, s, s);
        }
        indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    if (this.mesh) {
      const old = this.mesh.geometry;
      this.mesh.geometry = geometry;
      old.dispose();
    } else {
      this.mesh = new THREE.Mesh(geometry, this.material);
      this.mesh.frustumCulled = false;
      this.scene.add(this.mesh);
    }
    return this.mesh;
  }

  // ---------------------------------------------------------------- aiming

  /**
   * Step a ray through the block grid and return the first solid cell it enters, with the face it came
   * through. Null when nothing is hit within `maxDist`.
   */
  raycast(origin, dir, maxDist = TUNE.reach) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = Math.sign(dir.x);
    const stepY = Math.sign(dir.y);
    const stepZ = Math.sign(dir.z);
    const invX = stepX === 0 ? Infinity : Math.abs(1 / dir.x);
    const invY = stepY === 0 ? Infinity : Math.abs(1 / dir.y);
    const invZ = stepZ === 0 ? Infinity : Math.abs(1 / dir.z);
    const boundary = (o, cell, step) => (step > 0 ? cell + 1 - o : o - cell);
    let tMaxX = stepX === 0 ? Infinity : boundary(origin.x, x, stepX) * invX;
    let tMaxY = stepY === 0 ? Infinity : boundary(origin.y, y, stepY) * invY;
    let tMaxZ = stepZ === 0 ? Infinity : boundary(origin.z, z, stepZ) * invZ;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let t = 0;

    for (let guard = 0; guard < 512; guard++) {
      if (this.isSolid(x, y, z)) return { x, y, z, nx, ny, nz, dist: t };
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        t = tMaxX;
        tMaxX += invX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        t = tMaxY;
        tMaxY += invY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        z += stepZ;
        t = tMaxZ;
        tMaxZ += invZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
      if (t > maxDist) return null;
    }
    return null;
  }
}
