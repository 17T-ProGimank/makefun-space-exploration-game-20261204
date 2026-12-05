'use strict';
/* GLOAMREACH — sound.js
   WebAudio bleeps, generated in code. Everything is guarded: if audio is
   unavailable (headless, no gesture yet) every call is a silent no-op. */

const Sfx = {
  ctx: null,
  muted: false,
  _thrustAt: 0,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (e) { this.ctx = null; }
  },

  tone(freq, dur, type, vol, slideTo) {
    if (this.muted) return;
    try {
      this.ensure();
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol || 0.08, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch (e) { /* audio unavailable: stay silent */ }
  },

  /* Called every frame while thrusting; throttled internally. */
  thrustTick(now) {
    if (this.muted) return;
    if (now - this._thrustAt < 130) return;
    this._thrustAt = now;
    this.tone(88, 0.12, 'sawtooth', 0.035, 60);
  },

  scan() { this.tone(660, 0.16, 'sine', 0.09, 990); setTimeout(() => this.tone(990, 0.2, 'sine', 0.07, 1320), 90); },
  pickup() { this.tone(520, 0.1, 'triangle', 0.1, 780); },
  relic() {
    this.tone(392, 0.22, 'sine', 0.1);
    setTimeout(() => this.tone(523, 0.22, 'sine', 0.1), 140);
    setTimeout(() => this.tone(784, 0.34, 'sine', 0.1), 280);
  },
  dock() { this.tone(330, 0.18, 'triangle', 0.09, 440); setTimeout(() => this.tone(440, 0.26, 'triangle', 0.08), 150); },
  alarm() { this.tone(220, 0.16, 'square', 0.05, 180); },
  assist() { this.tone(300, 0.3, 'sine', 0.09, 900); },
  click() { this.tone(700, 0.05, 'square', 0.05); },
  error() { this.tone(160, 0.2, 'square', 0.06, 110); },
  land() { this.tone(240, 0.25, 'triangle', 0.09, 120); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'sine', 0.09), i * 160));
  },
};
