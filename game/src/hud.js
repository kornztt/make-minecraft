// Skyflip Isles — HUD controller. Owns every readout: crystals, lives, the
// gravity clock, the hotbar, toasts and the four full-screen panels.

import { HOTBAR, BLOCKS } from './blocks.js';

const CHIP_TINT = {
  turfTop: '#5f9e4a',
  turfSide: '#6b4a30',
  soil: '#6a4a30',
  stone: '#8a8f98',
  moss: '#3f7a46',
  frost: '#cfe9f5',
  amber: '#a9713a',
  gleam: '#57d6c9',
  brick: '#6b4a86',
  skystone: '#b9e3dd',
  voidstone: '#2a1e3d',
};

export class Hud {
  constructor(crystalGoal, maxLives, flipEvery) {
    this.goal = crystalGoal;
    this.maxLives = maxLives;
    this.flipEvery = flipEvery;

    const ids = [
      'hud', 'crystal-count', 'crystal-pips', 'bridge-count', 'lives',
      'flip-state', 'flip-bar', 'flip-time', 'warn', 'hotbar', 'toast', 'flash',
      'dead-why', 'won-why',
    ];
    this.el = {};
    for (const id of ids) this.el[id] = document.getElementById(id);

    this.screens = {
      title: document.getElementById('screen-title'),
      pause: document.getElementById('screen-pause'),
      dead: document.getElementById('screen-dead'),
      won: document.getElementById('screen-won'),
    };

    this.toastTimer = 0;
    this.flashTimer = 0;

    this.buildPips();
    this.buildLives();
    this.buildHotbar();
  }

  buildPips() {
    const host = this.el['crystal-pips'];
    if (!host) return;
    host.innerHTML = '';
    this.pips = [];
    for (let i = 0; i < this.goal; i++) {
      const pip = document.createElement('i');
      pip.className = 'pip';
      host.appendChild(pip);
      this.pips.push(pip);
    }
  }

  buildLives() {
    const host = this.el.lives;
    if (!host) return;
    host.innerHTML = '';
    this.lifeDots = [];
    for (let i = 0; i < this.maxLives; i++) {
      const dot = document.createElement('i');
      dot.className = 'life';
      host.appendChild(dot);
      this.lifeDots.push(dot);
    }
  }

  buildHotbar() {
    const host = this.el.hotbar;
    if (!host) return;
    host.innerHTML = '';
    this.slots = [];
    HOTBAR.forEach((id, i) => {
      const block = BLOCKS[id];
      const slot = document.createElement('div');
      slot.className = 'slot';
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(i + 1);
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.style.background = CHIP_TINT[block.ui] || '#556';
      chip.textContent = block.name.slice(0, 1);
      slot.appendChild(num);
      slot.appendChild(chip);
      host.appendChild(slot);
      this.slots.push(slot);
    });
  }

  setCrystals(n) {
    const goal = this.goal;
    const count = this.el['crystal-count'];
    if (count) count.textContent = n + ' / ' + goal;
    const bridge = this.el['bridge-count'];
    if (bridge) bridge.textContent = 'SKY-BRIDGE ' + n + ' / ' + goal;
    this.pips.forEach((pip, i) => pip.classList.toggle('lit', i < n));
  }

  setLives(n) {
    this.lifeDots.forEach((dot, i) => dot.classList.toggle('spent', i >= n));
    const host = this.el.lives;
    if (host) host.classList.toggle('low', n <= 1);
  }

  setFlip(seconds, gravityDown, warning) {
    if (this.el['flip-state']) {
      this.el['flip-state'].textContent = gravityDown ? 'DOWN' : 'UP';
      this.el['flip-state'].classList.toggle('up', !gravityDown);
    }
    const pct = Math.max(0, Math.min(1, seconds / this.flipEvery));
    if (this.el['flip-bar']) this.el['flip-bar'].style.width = (pct * 100).toFixed(1) + '%';
    if (this.el['flip-time']) {
      this.el['flip-time'].textContent = warning
        ? 'FLIP IN ' + Math.max(1, Math.ceil(seconds))
        : Math.ceil(seconds) + 's';
    }
    if (this.el.warn) this.el.warn.classList.toggle('on', !!warning);
  }

  setHotbar(index) {
    this.slots.forEach((slot, i) => slot.classList.toggle('active', i === index));
  }

  show(name) {
    for (const key of Object.keys(this.screens)) {
      const el = this.screens[key];
      if (el) el.classList.toggle('on', key === name);
    }
    const hudOn = name === null || name === 'pause';
    if (this.el.hud) this.el.hud.classList.toggle('on', hudOn);
  }

  toast(text) {
    if (!this.el.toast) return;
    this.el.toast.textContent = text;
    this.el.toast.classList.add('on');
    this.toastTimer = 1.7;
  }

  pulse() {
    const flash = this.el.flash;
    if (!flash) return;
    flash.classList.remove('on');
    void flash.offsetWidth;
    flash.classList.add('on');
    this.flashTimer = 0.45;
  }

  setDeadReason(text) {
    if (this.el['dead-why']) this.el['dead-why'].textContent = text;
  }

  setWinText(text) {
    if (this.el['won-why']) this.el['won-why'].textContent = text;
  }

  tick(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0 && this.el.toast) this.el.toast.classList.remove('on');
    }
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0 && this.el.flash) this.el.flash.classList.remove('on');
    }
  }
}
