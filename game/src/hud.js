// The HUD and the screens: all DOM, all driven from game state. No game logic lives here.

import { BLOCKS, HOTBAR } from './blocks.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(crystalGoal, maxLives, flipEvery) {
    this.goal = crystalGoal;
    this.maxLives = maxLives;
    this.flipEvery = flipEvery;
    this.el = {
      hud: $('hud'),
      crystals: $('crystal-count'),
      pips: $('crystal-pips'),
      bridge: $('bridge-count'),
      lives: $('lives'),
      flipState: $('flip-state'),
      flipBar: $('flip-bar'),
      flipTime: $('flip-time'),
      warn: $('warn'),
      hotbar: $('hotbar'),
      toast: $('toast'),
      flash: $('flash'),
      screens: {
        title: $('screen-title'),
        pause: $('screen-pause'),
        dead: $('screen-dead'),
        won: $('screen-won'),
      },
      deadWhy: $('dead-why'),
      wonWhy: $('won-why'),
    };
    this.flash = 0;
    this.toastTimer = 0;
    this.buildPips();
    this.buildLives();
    this.buildHotbar();
  }

  buildPips() {
    this.el.pips.innerHTML = '';
    for (let i = 0; i < this.goal; i++) this.el.pips.appendChild(document.createElement('i'));
  }

  buildLives() {
    this.el.lives.innerHTML = '';
    for (let i = 0; i < this.maxLives; i++) this.el.lives.appendChild(document.createElement('i'));
  }

  buildHotbar() {
    this.slots = HOTBAR.map((id, i) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const chip = document.createElement('div');
      chip.className = 'chip';
      chip.style.background = BLOCKS[id].ui;
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(i + 1);
      slot.appendChild(chip);
      slot.appendChild(num);
      this.el.hotbar.appendChild(slot);
      return slot;
    });
  }

  setCrystals(n) {
    this.el.crystals.textContent = `${n} / ${this.goal}`;
    this.el.bridge.textContent = `SKY-BRIDGE ${n} / ${this.goal}`;
    const pips = this.el.pips.children;
    for (let i = 0; i < pips.length; i++) pips[i].className = i < n ? 'on' : '';
  }

  setLives(n) {
    const hearts = this.el.lives.children;
    for (let i = 0; i < hearts.length; i++) hearts[i].className = i < n ? '' : 'lost';
  }

  setFlip(seconds, gravityDown, warning) {
    const secs = Math.max(0, seconds);
    this.el.flipState.textContent = gravityDown ? 'DOWN' : 'UP';
    this.el.flipState.style.color = gravityDown ? '#ffd479' : '#8ef7ff';
    this.el.flipTime.textContent = warning ? `FLIP IN ${Math.ceil(secs)}` : `${secs.toFixed(0)}s`;
    const pct = Math.max(0, Math.min(1, secs / this.flipEvery)) * 100;
    this.el.flipBar.style.width = `${pct}%`;
    this.el.flipBar.className = warning ? 'hot' : '';
    this.el.warn.className = warning ? '' : 'hidden';
    if (warning) this.el.warn.innerHTML = `GRAVITY FLIP IN <b>${Math.max(1, Math.ceil(secs))}</b>`;
  }

  setHotbar(index) {
    this.slots.forEach((slot, i) => {
      slot.className = i === index ? 'slot on' : 'slot';
    });
  }

  show(name) {
    for (const [key, el] of Object.entries(this.el.screens)) el.classList.toggle('hidden', key !== name);
    this.el.hud.classList.toggle('hidden', name !== null);
  }

  toast(text) {
    this.el.toast.textContent = text;
    this.el.toast.className = 'show';
    this.toastTimer = 1.7;
  }

  pulse() {
    this.flash = 0.9;
  }

  tick(dt) {
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 2.6);
      this.el.flash.style.opacity = String(this.flash * 0.55);
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.className = '';
    }
  }

  setDeadReason(text) {
    this.el.deadWhy.textContent = text;
  }

  setWinText(text) {
    this.el.wonWhy.textContent = text;
  }
}
