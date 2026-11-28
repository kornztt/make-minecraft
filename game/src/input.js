// Keyboard, mouse and pointer-lock plumbing. It only records intent; the game decides what it means.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.dx = 0;
    this.dy = 0;
    this.wheel = 0;
    this.locked = false;
    this.mineHeld = false;
    this.placeQueued = false;
    this.onLock = null;
    this.onAnyKey = null;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.keys.add(e.code);
      if (this.onAnyKey) this.onAnyKey(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.keys.clear();
      this.mineHeld = false;
      if (this.onLock) this.onLock(this.locked);
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.dx += e.movementX || 0;
      this.dy += e.movementY || 0;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      e.preventDefault();
      if (e.button === 0) this.mineHeld = true;
      if (e.button === 2) this.placeQueued = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mineHeld = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.locked) return;
        e.preventDefault();
        this.wheel += Math.sign(e.deltaY);
      },
      { passive: false },
    );
  }

  lock() {
    if (document.pointerLockElement !== this.canvas) {
      const p = this.canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  unlock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  down(code) {
    return this.keys.has(code);
  }

  /** Movement intent in the local frame: forward/right are -1, 0 or 1. */
  move() {
    const forward = (this.down('KeyW') ? 1 : 0) - (this.down('KeyS') ? 1 : 0);
    const right = (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0);
    return { forward, right, jump: this.down('Space'), sprint: this.down('ShiftLeft') || this.down('ShiftRight') };
  }

  /** Read and clear the frame's mouse-look delta. */
  takeLook() {
    const look = { dx: this.dx, dy: this.dy };
    this.dx = 0;
    this.dy = 0;
    return look;
  }

  takeWheel() {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }

  takePlace() {
    const p = this.placeQueued;
    this.placeQueued = false;
    return p;
  }
}
