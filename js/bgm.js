/* ============================================================
 * 宇宙狗 · 背景音乐（Web Audio 实时合成，零素材）
 * ------------------------------------------------------------
 * 四种节拍：lofi（讲解垫乐，人声时自动压低），
 * 以及歌曲版的 rap / trap / house —— 每首歌按自己的曲风和 BPM 起拍。
 * ============================================================ */
const BGM = {
  ctx: null, master: null, duck: null, noiseBuf: null,
  timer: null, step: 0, nextTime: 0, bpm: 78, style: 'lofi', playing: false, muted: false, level: 0.34,
  LEVEL: { lofi: 0.34, rap: 0.4, trap: 0.4, house: 0.36 },
  PROG: [
    { root: 53, notes: [53, 57, 60, 64] }, // Fmaj7
    { root: 52, notes: [52, 55, 59, 62] }, // Em7
    { root: 50, notes: [50, 53, 57, 60] }, // Dm7
    { root: 48, notes: [48, 52, 55, 59] }, // Cmaj7
  ],
  RAP: [
    { root: 45, notes: [57, 60, 64] },    // Am
    { root: 45, notes: [57, 60, 64] },
    { root: 41, notes: [53, 57, 60] },    // F
    { root: 43, notes: [55, 59, 62] },    // G
  ],
  TRAP: [
    { root: 45, notes: [57, 60, 64, 67] },  // Am7
    { root: 43, notes: [55, 59, 62, 67] },  // G
    { root: 41, notes: [53, 57, 60, 65] },  // F
    { root: 43, notes: [55, 59, 62, 67] },
  ],
  HOUSE: [
    { root: 45, notes: [57, 60, 64] },      // Am
    { root: 41, notes: [53, 57, 60, 64] },  // Fmaj7
    { root: 48, notes: [60, 64, 67] },      // C
    { root: 43, notes: [55, 59, 62, 66] },  // G7
  ],
  ARP: [0, null, 2, null, 1, null, 3, 2, null, 1, null, 2, 3, null, 1, null],

  freq(m) { return 440 * Math.pow(2, (m - 69) / 12); },

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain(); this.master.gain.value = 0;
      this.duck = ctx.createGain(); this.duck.gain.value = 1;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5600;
      this.duck.connect(lp); lp.connect(this.master); this.master.connect(ctx.destination);
      // 白噪声 buffer
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      // 黑胶底噪
      const crackle = ctx.createBufferSource(); crackle.buffer = buf; crackle.loop = true;
      const cf = ctx.createBiquadFilter(); cf.type = 'lowpass'; cf.frequency.value = 3200;
      const cg = ctx.createGain(); cg.gain.value = 0.012;
      crackle.connect(cf); cf.connect(cg); cg.connect(this.duck); crackle.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  },

  start(style = 'lofi', bpm) {
    if (!this.ensure()) return;
    const b = bpm || (style === 'lofi' ? 78 : 88);
    if (this.playing) { // 已经在响：就地换曲风 / 换速度
      if (this.style === style && this.bpm === b) return;
      this.style = style; this.bpm = b; this.step = 0;
      this.level = this.LEVEL[style] || 0.34;
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.level, this.ctx.currentTime, 0.2);
      return;
    }
    this.style = style;
    this.bpm = b;
    this.level = this.LEVEL[style] || 0.34;
    this.playing = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.level, this.ctx.currentTime, 0.4);
    this.timer = setInterval(() => this.tick(), 30);
  },

  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  },

  setMuted(m) {
    this.muted = m;
    if (this.ctx && this.playing) this.master.gain.setTargetAtTime(m ? 0 : this.level, this.ctx.currentTime, 0.15);
  },

  /** 人声开始时压低伴奏 */
  setDuck(on) {
    if (!this.duck) return;
    this.duck.gain.setTargetAtTime(on ? (this.style === 'lofi' ? 0.3 : 0.62) : 1, this.ctx.currentTime, 0.12);
  },

  tick() {
    const stepDur = 60 / this.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.18) {
      this.schedule(this.step, this.nextTime);
      this.step = (this.step + 1) % 64;
      this.nextTime += stepDur;
    }
  },

  schedule(step, t) {
    const s = step % 16, bar = Math.floor(step / 16);
    const swing = s % 2 ? 0.018 : 0; t += swing;
    const rap = this.style === 'rap';
    const ch = (this.style === 'house' ? this.HOUSE : this.style === 'lofi' ? this.PROG : this.style === 'trap' ? this.TRAP : this.RAP)[bar];
    const barLen = (60 / this.bpm) * 4;

    if (this.style === 'house') {
      // 四拍落地 + 反拍开镲，贝贝斯让位给人声
      if (s % 4 === 0) this.kick(t, 0.82);
      if (s === 4 || s === 12) this.clap(t, 0.26);
      if (s % 4 === 2) this.hat(t, 0.2, 0.14); else if (s % 2 === 0) this.hat(t, 0.05);
      if (s % 4 === 2) this.bass(t, ch.root - 12, 0.34);
      if (s === 0 || s === 7 || s === 11) this.stab(t, ch.notes, 0.15);
    } else if (this.style === 'trap') {
      // 半速军鼓 + 密集踩镲 + 长 808
      if (s === 0 || s === 7 || s === 10) { this.kick(t, 0.9); this.bass808(t, ch.root - 12, s === 10 ? 0.9 : 0.5); }
      if (s === 8) this.snare(t, 0.5);
      if (s >= 12) this.hat(t, s >= 14 ? 0.15 : 0.09); else if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.16 : 0.09);
      if (s === 0) this.stab(t, ch.notes, 0.13);
    } else if (rap) {
      if (s === 0 || s === 7 || s === 10) this.kick(t, 0.9);
      if (s === 4 || s === 12) this.snare(t, 0.42);
      if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.16 : 0.09);
      if (s === 0 || s === 3 || s === 10) this.bass808(t, ch.root - 12, s === 10 ? 0.9 : 0.55);
      if (s === 0 || s === 6 || s === 11) this.stab(t, ch.notes, 0.18);
    } else {
      if (s === 0 || s === 8 || (s === 11 && bar % 2 === 1)) this.kick(t, 0.55);
      if (s === 4 || s === 12) this.rim(t, 0.2);
      if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.11 : 0.055);
      if (s === 0 || s === 8 || (s === 14 && bar === 3)) this.bass(t, ch.root - 12, 0.3);
      if (s === 0) this.pad(t, ch.notes, barLen);
      const a = this.ARP[s];
      if (a !== null && Math.random() > 0.12) this.pluck(t, ch.notes[a] + 12, rnd(0.1, 0.16));
    }
  },

  env(t, a, d, peak) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(this.duck);
    return g;
  },
  noise(t) { const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.start(t); n.stop(t + 1.2); return n; },

  kick(t, v) {
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.13);
    o.connect(this.env(t, 0.004, 0.3, v)); o.start(t); o.stop(t + 0.35);
  },
  rim(t, v) {
    const n = this.noise(t); const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
    n.connect(f); f.connect(this.env(t, 0.002, 0.08, v));
  },
  snare(t, v) {
    const n = this.noise(t); const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1400;
    n.connect(f); f.connect(this.env(t, 0.002, 0.14, v));
    const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t);
    o.connect(this.env(t, 0.002, 0.09, v * 0.5)); o.start(t); o.stop(t + 0.12);
  },
  hat(t, v, dec = 0.035) {
    const n = this.noise(t); const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7200;
    n.connect(f); f.connect(this.env(t, 0.001, dec, v));
  },
  clap(t, v) {
    [0, 0.012, 0.026].forEach((off, i) => {
      const n = this.noise(t + off); const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 0.9;
      n.connect(f); f.connect(this.env(t + off, 0.001, i === 2 ? 0.11 : 0.02, v));
    });
  },
  bass(t, midi, v) {
    const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = this.freq(midi);
    const o2 = this.ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = this.freq(midi);
    const g = this.env(t, 0.012, 0.5, v); const g2 = this.ctx.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g); o.start(t); o.stop(t + 0.55); o2.start(t); o2.stop(t + 0.55);
  },
  bass808(t, midi, len) {
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(this.freq(midi) * 1.6, t); o.frequency.exponentialRampToValueAtTime(this.freq(midi), t + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.01);
    g.gain.setValueAtTime(0.55, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
    o.connect(lp); lp.connect(g); g.connect(this.duck); o.start(t); o.stop(t + len + 0.05);
  },
  pad(t, notes, dur) {
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.7);
    g.gain.setValueAtTime(0.09, t + dur - 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
    lp.connect(g); g.connect(this.duck);
    notes.forEach((m, i) => {
      [-5, 5].forEach((cents, j) => {
        const o = this.ctx.createOscillator(); o.type = j ? 'sine' : 'triangle';
        o.frequency.value = this.freq(m) * Math.pow(2, cents / 1200);
        o.detune.value = rnd(-3, 3);
        const og = this.ctx.createGain(); og.gain.value = j ? 0.5 : 0.4;
        o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.6);
      });
    });
  },
  stab(t, notes, v) {
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    lp.connect(this.env(t, 0.005, 0.22, v));
    notes.forEach((m) => { const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = this.freq(m); const og = this.ctx.createGain(); og.gain.value = 0.2; o.connect(og); og.connect(lp); o.start(t); o.stop(t + 0.25); });
  },
  pluck(t, midi, v) {
    const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = this.freq(midi); o.detune.value = rnd(-6, 6);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3600, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.4);
    o.connect(lp); lp.connect(this.env(t, 0.004, 0.55, v)); o.start(t); o.stop(t + 0.6);
  },
};
