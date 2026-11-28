// All sound is synthesised on the fly with WebAudio, so the game ships no audio files.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Browsers only allow audio after a gesture; call this from the first click. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  /** One shaped oscillator note. */
  tone({ freq = 440, to = null, dur = 0.14, type = 'sine', gain = 0.5, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  /** A filtered noise burst, for crunches and whooshes. */
  noise({ dur = 0.16, gain = 0.4, freq = 900, q = 1.2, delay = 0, slideTo = null }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    if (slideTo !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(60, slideTo), t0 + dur);
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  mine() {
    this.noise({ dur: 0.13, gain: 0.5, freq: 620, q: 0.9, slideTo: 240 });
    this.tone({ freq: 180, to: 90, dur: 0.1, type: 'triangle', gain: 0.22 });
  }

  place() {
    this.tone({ freq: 320, to: 520, dur: 0.09, type: 'square', gain: 0.16 });
    this.noise({ dur: 0.06, gain: 0.2, freq: 1400, q: 2 });
  }

  collect() {
    this.tone({ freq: 880, dur: 0.16, type: 'sine', gain: 0.4 });
    this.tone({ freq: 1320, dur: 0.22, type: 'sine', gain: 0.3, delay: 0.07 });
    this.tone({ freq: 1760, dur: 0.3, type: 'sine', gain: 0.22, delay: 0.15 });
  }

  flip() {
    this.noise({ dur: 0.9, gain: 0.34, freq: 180, q: 0.7, slideTo: 2200 });
    this.tone({ freq: 70, to: 240, dur: 0.85, type: 'sawtooth', gain: 0.14 });
    this.tone({ freq: 1200, to: 300, dur: 0.6, type: 'sine', gain: 0.1, delay: 0.2 });
  }

  hurt() {
    this.tone({ freq: 220, to: 60, dur: 0.45, type: 'square', gain: 0.28 });
    this.noise({ dur: 0.3, gain: 0.3, freq: 300, q: 0.6, slideTo: 90 });
  }

  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'sine', gain: 0.32, delay: i * 0.11 }));
  }
}
