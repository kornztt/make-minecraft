// The first-person body: movement, gravity in either direction, block collision, and the camera's
// look and roll. Gravity flips by changing one sign, so the same code walks a floor and a ceiling.

import { TUNE, clamp } from './config.js';

const THREE = window.THREE;

export class Player {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.rollTarget = 0;
    this.gravityDown = true;
    this.onGround = false;
    this.camera.rotation.order = 'YXZ';
    this.eyeOffset = TUNE.eye;
    this.respawn(world.spawn);
  }

  respawn(spawn) {
    this.pos.set(spawn.x, spawn.y, spawn.z);
    this.vel.set(0, 0, 0);
    this.yaw = spawn.yaw;
    this.pitch = spawn.pitch;
    this.roll = 0;
    this.rollTarget = 0;
    this.gravityDown = true;
    this.onGround = false;
    this.syncCamera(0);
  }

  eyePosition() {
    const dir = this.gravityDown ? 1 : -1;
    return new THREE.Vector3(this.pos.x, this.pos.y + dir * this.eyeOffset, this.pos.z);
  }

  /** True when the body's box overlaps a solid cell at this centre. */
  collidesAt(x, y, z) {
    const hw = TUNE.halfWidth - 0.001;
    const hh = TUNE.halfHeight - 0.001;
    const x0 = Math.floor(x - hw);
    const x1 = Math.floor(x + hw);
    const y0 = Math.floor(y - hh);
    const y1 = Math.floor(y + hh);
    const z0 = Math.floor(z - hw);
    const z1 = Math.floor(z + hw);
    for (let bx = x0; bx <= x1; bx++) {
      for (let by = y0; by <= y1; by++) {
        for (let bz = z0; bz <= z1; bz++) {
          if (this.world.isSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Whether a block cell would trap the body if placed there. */
  blocksBody(bx, by, bz) {
    const hw = TUNE.halfWidth;
    const hh = TUNE.halfHeight;
    return (
      this.pos.x + hw > bx && this.pos.x - hw < bx + 1 &&
      this.pos.y + hh > by && this.pos.y - hh < by + 1 &&
      this.pos.z + hw > bz && this.pos.z - hw < bz + 1
    );
  }

  stepAxis(axis, delta) {
    if (delta === 0) return;
    this.pos[axis] += delta;
    if (!this.collidesAt(this.pos.x, this.pos.y, this.pos.z)) return;

    // A one-block lip is walked over instead of stopping the player dead.
    if (axis !== 'y' && this.onGround) {
      const lift = this.gravityDown ? 1.02 : -1.02;
      const savedY = this.pos.y;
      this.pos.y = savedY + lift;
      if (!this.collidesAt(this.pos.x, this.pos.y, this.pos.z)) return;
      this.pos.y = savedY;
    }

    this.pos[axis] -= delta;
    if (axis === 'y') {
      if (delta < 0 === this.gravityDown) this.onGround = true;
      this.vel.y = 0;
    } else {
      this.vel[axis] = 0;
    }
  }

  /** A flip inverts gravity and hurls the body off the face it stood on. */
  flipGravity() {
    this.gravityDown = !this.gravityDown;
    this.vel.y = this.gravityDown ? -3.2 : 3.2;
    this.rollTarget += Math.PI;
    this.onGround = false;
  }

  update(dt, intent, look) {
    const sens = 0.0022;
    this.yaw -= look.dx * sens;
    this.pitch = clamp(this.pitch - look.dy * sens, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02);

    const speed = intent.sprint ? TUNE.sprint : TUNE.walk;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let mx = -sin * intent.forward + cos * intent.right;
    let mz = -cos * intent.forward - sin * intent.right;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    const accel = this.onGround ? 16 : 5;
    const k = Math.min(1, accel * dt);
    this.vel.x += (mx * speed - this.vel.x) * k;
    this.vel.z += (mz * speed - this.vel.z) * k;

    const g = TUNE.gravity;
    this.vel.y += (this.gravityDown ? -g : g) * dt;
    this.vel.y = clamp(this.vel.y, -32, 32);

    if (intent.jump && this.onGround) {
      this.vel.y = this.gravityDown ? TUNE.jump : -TUNE.jump;
      this.onGround = false;
    }

    this.onGround = false;
    this.stepAxis('x', this.vel.x * dt);
    this.stepAxis('z', this.vel.z * dt);
    this.stepAxis('y', this.vel.y * dt);

    // A body resting on a face keeps a little downward pressure so contact stays found.
    if (this.onGround) this.vel.y = this.gravityDown ? -0.5 : 0.5;

    this.syncCamera(dt);
  }

  syncCamera(dt) {
    this.roll += (this.rollTarget - this.roll) * Math.min(1, dt * TUNE.rollSpeed);
    this.camera.position.copy(this.eyePosition());
    this.camera.rotation.set(this.pitch, this.yaw, this.roll);
  }
}
