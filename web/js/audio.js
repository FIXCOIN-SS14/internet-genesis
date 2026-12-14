/* Синтезированные звуки без внешних файлов. */
const Sound = {
  ctx: null,
  enabled: true,
  _last: 0,

  init() {
    if (this.ctx) return this.ctx;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (C) this.ctx = new C();
    } catch (_) {}
    return this.ctx;
  },

  resume() {
    const c = this.init();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  },

  setEnabled(v) {
    this.enabled = !!v;
  },

  tone(freq, dur = 0.06, type = 'sine', gain = 0.035, slide = 0) {
    if (!this.enabled) return;
    const c = this.init();
    if (!c) return;
    try {
      const t = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (_) {}
  },

  play(name) {
    if (!this.enabled) return;
    const now = performance.now();
    if (name === 'click' && now - this._last < 35) return;
    this._last = now;
    this.resume();
    switch (name) {
      case 'click': this.tone(620, 0.035, 'triangle', 0.018, -80); break;
      case 'open': this.tone(420, 0.07, 'sine', 0.025, 180); break;
      case 'close': this.tone(380, 0.06, 'sine', 0.02, -120); break;
      case 'ok': this.tone(660, 0.08, 'sine', 0.03, 220); setTimeout(() => this.tone(990, 0.09, 'sine', 0.025), 70); break;
      case 'err': this.tone(190, 0.16, 'square', 0.025, -60); break;
      case 'buy':
        this.tone(523, 0.1, 'triangle', 0.03);
        setTimeout(() => this.tone(659, 0.1, 'triangle', 0.03), 90);
        setTimeout(() => this.tone(784, 0.16, 'triangle', 0.03), 180);
        break;
      case 'event':
        this.tone(440, 0.08, 'sine', 0.026, 120);
        setTimeout(() => this.tone(740, 0.12, 'sine', 0.024), 90);
        break;
      case 'ach':
        this.tone(880, 0.07, 'sine', 0.028);
        setTimeout(() => this.tone(1320, 0.12, 'sine', 0.024), 80);
        break;
      default: this.tone(520, 0.05, 'sine', 0.02);
    }
  }
};

addEventListener('pointerdown', () => Sound.resume(), { once: true, passive: true });
