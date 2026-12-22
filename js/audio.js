// Synthesized music and sound effects (Web Audio API), plus volume settings.
'use strict';

// ---- audio (synthesized, Web Audio API) ----
const SND = { ctx: null, on: true, noise: null };
SND.mv = 0.6;
SND.fv = 0.8;
try {
  const v = JSON.parse(localStorage.getItem('aeth:vol') || 'null');
  if (v) {
    SND.mv = v.m;
    SND.fv = v.f;
  } else if (localStorage.getItem('aeth:snd') === '0') SND.mv = SND.fv = 0;
} catch (e) {}
function ac() {
  try {
    if (!SND.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      const c = (SND.ctx = new C());
      SND.comp = c.createDynamicsCompressor();
      SND.comp.connect(c.destination);
      SND.master = c.createGain();
      SND.master.connect(SND.comp);
      SND.mus = c.createGain();
      SND.mus.gain.value = SND.mv;
      SND.mus.connect(SND.master);
      SND.fx = c.createGain();
      SND.fx.gain.value = SND.fv;
      SND.fx.connect(SND.master);
      const len = c.sampleRate * 2,
        b = c.createBuffer(1, len, c.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      SND.noise = b;
      SND.dly = c.createDelay(1);
      SND.dly.delayTime.value = 0.42;
      const fb = c.createGain();
      fb.gain.value = 0.32;
      const lp = c.createBiquadFilter();
      lp.frequency.value = 1800;
      SND.dly.connect(lp);
      lp.connect(fb);
      fb.connect(SND.dly);
      SND.wet = c.createGain();
      SND.wet.gain.value = 0.3;
      lp.connect(SND.wet);
      SND.wet.connect(SND.fx);
      SND.mdly = c.createDelay(1);
      SND.mdly.delayTime.value = 0.536;
      const fb2 = c.createGain();
      fb2.gain.value = 0.32;
      const lp2 = c.createBiquadFilter();
      lp2.frequency.value = 1800;
      SND.mdly.connect(lp2);
      lp2.connect(fb2);
      fb2.connect(SND.mdly);
      const w2 = c.createGain();
      w2.gain.value = 0.3;
      lp2.connect(w2);
      w2.connect(SND.mus);
    }
    if (SND.ctx.state === 'suspended') SND.ctx.resume();
    return SND.ctx;
  } catch (e) {
    return null;
  }
}
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
function noiseHit({ t, dur, type = 'bandpass', f0, f1, q = 1, vol = 0.3, out }) {
  const c = SND.ctx,
    src = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain();
  src.buffer = SND.noise;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, Math.min(0.04, dur / 3), vol, dur);
  src.connect(f);
  f.connect(g);
  g.connect(out || SND.fx);
  src.start(t, Math.random());
  src.stop(t + dur + 0.1);
}
function tone({ t, m, dur, type = 'sine', vol = 0.2, a = 0.005, out, wet = 0, glide }) {
  const c = SND.ctx,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(mf(m), t);
  if (glide) o.frequency.exponentialRampToValueAtTime(mf(glide), t + dur);
  env(g, t, a, vol, dur);
  o.connect(g);
  g.connect(out || SND.fx);
  if (wet) g.connect(wet === 1 ? SND.dly : wet);
  o.start(t);
  o.stop(t + a + dur + 0.1);
}
const sfx = {
  tear() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    noiseHit({ t, dur: 0.7, type: 'bandpass', f0: 300, f1: 3000, q: 0.7, vol: 0.12 });
    noiseHit({ t: t + 0.82, dur: 0.35, type: 'lowpass', f0: 5000, f1: 400, vol: 0.35 });
    tone({ t: t + 0.82, m: 40, glide: 28, dur: 0.3, vol: 0.35 });
  },
  deal(n) {
    const c = ac();
    if (!c) return;
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + i * 0.11 + 0.05;
      noiseHit({ t, dur: 0.07, type: 'highpass', f0: 2500, vol: 0.14 });
    }
  },
  flip() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    noiseHit({ t, dur: 0.09, type: 'bandpass', f0: 1800, f1: 3500, q: 1.5, vol: 0.22 });
    tone({ t, m: 50, glide: 43, dur: 0.09, vol: 0.18 });
  },
  swipe() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    noiseHit({ t, dur: 0.34, type: 'bandpass', f0: 500, f1: 4200, q: 0.9, vol: 0.32 });
  },
  riser() {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    tone({ t, m: 55, glide: 79, dur: 1.05, type: 'triangle', vol: 0.07, a: 0.9 });
    noiseHit({ t, dur: 1.05, type: 'bandpass', f0: 400, f1: 5000, q: 2, vol: 0.06 });
  },
  chime(r) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime,
      sc = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93],
      n = r + 1;
    for (let i = 0; i < n; i++)
      tone({
        t: t + i * 0.075,
        m: sc[Math.min(i + (r >= 4 ? 2 : 0), sc.length - 1)],
        dur: 0.9 + r * 0.15,
        type: i % 2 ? 'sine' : 'triangle',
        vol: 0.1,
        wet: 1,
      });
    if (r >= 4) tone({ t, m: 48, dur: 1.6, type: 'sine', vol: 0.18 });
  },
};
const music = {
  on: false,
  timer: null,
  stopT: null,
  start() {
    if (!(SND.mv > 0)) return;
    const c = ac();
    if (!c) return;
    clearTimeout(this.stopT);
    if (this.on) {
      this.g.gain.cancelScheduledValues(c.currentTime);
      this.g.gain.setTargetAtTime(0.8, c.currentTime, 0.4);
      return;
    }
    this.on = true;
    this.g = c.createGain();
    this.g.gain.setValueAtTime(0, c.currentTime);
    this.g.gain.linearRampToValueAtTime(0.8, c.currentTime + 2.5);
    this.g.connect(SND.mus);
    this.step = 0;
    this.next = c.currentTime + 0.15;
    this.timer = setInterval(() => this.tick(), 90);
  },
  stop() {
    if (!this.on || !SND.ctx) return;
    const c = SND.ctx;
    this.g.gain.cancelScheduledValues(c.currentTime);
    this.g.gain.setTargetAtTime(0, c.currentTime, 0.35);
    clearTimeout(this.stopT);
    this.stopT = setTimeout(() => {
      clearInterval(this.timer);
      this.on = false;
      try {
        this.g.disconnect();
      } catch (e) {}
    }, 1800);
  },
  tick() {
    const c = SND.ctx,
      e8 = 60 / 84 / 2;
    while (this.next < c.currentTime + 0.35) {
      this.play(this.step, this.next);
      this.next += e8;
      this.step = (this.step + 1) % 128;
    }
  },
  // Gentle fantasy theme in A minor: Am-F-C-G, harp arpeggios, warm pads, a bell melody on the first 8 bars, then 8 bars of harp alone. ~46s loop.
  play(st, t) {
    const o = this.g,
      c = SND.ctx,
      bar = st >> 3,
      b = st % 8,
      CH = [
        [57, 60, 64, 45],
        [57, 60, 65, 41],
        [55, 60, 64, 48],
        [55, 59, 62, 43],
      ][bar % 4];
    if (b === 0) {
      CH.slice(0, 3).forEach((m, i) =>
        [
          ['sine', 0],
          ['triangle', 7],
        ].forEach(([ty, dt]) => {
          const os = c.createOscillator(),
            f = c.createBiquadFilter(),
            g = c.createGain();
          os.type = ty;
          os.frequency.value = mf(m);
          os.detune.value = dt;
          f.type = 'lowpass';
          f.frequency.value = 1300;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.022, t + 0.9);
          g.gain.setValueAtTime(0.022, t + 2.4);
          g.gain.linearRampToValueAtTime(0, t + 3.3);
          os.connect(f);
          f.connect(g);
          g.connect(o);
          os.start(t + i * 0.04);
          os.stop(t + 3.4);
        }),
      );
      tone({ t, m: CH[3], dur: 2.8, vol: 0.12, a: 0.06, out: o });
    }
    const arp = [CH[3] + 12, CH[0], CH[1], CH[2], CH[0] + 12, CH[2], CH[1], CH[0]][b];
    tone({ t, m: arp, dur: 1.1, vol: bar >= 8 ? 0.065 : 0.05, a: 0.004, out: o });
    tone({ t, m: arp + 12, dur: 0.35, type: 'triangle', vol: 0.01, a: 0.003, out: o });
    const MEL = [
      [76, 0, 0, 0, 72, 0, 74, 0],
      [72, 0, 0, 0, 69, 0, 0, 0],
      [67, 0, 72, 0, 76, 0, 0, 0],
      [74, 0, 0, 0, 0, 0, 71, 0],
      [76, 0, 0, 0, 79, 0, 76, 0],
      [77, 0, 0, 0, 76, 0, 72, 0],
      [76, 0, 0, 0, 74, 0, 72, 0],
      [71, 0, 0, 0, 74, 0, 0, 0],
    ];
    const m = bar < 8 ? MEL[bar][b] : 0;
    if (m) {
      tone({ t, m, dur: 1.7, vol: 0.07, a: 0.003, out: o, wet: SND.mdly });
      tone({ t, m: m + 19, dur: 0.5, vol: 0.012, a: 0.002, out: o });
    }
  },
};
function saveVol() {
  try {
    localStorage.setItem('aeth:vol', JSON.stringify({ m: SND.mv, f: SND.fv }));
  } catch (e) {}
}
function setVol(kind, v) {
  v = Math.max(0, Math.min(1, v));
  if (kind === 'm') {
    SND.mv = v;
    const c = ac();
    if (c) SND.mus.gain.setTargetAtTime(v, c.currentTime, 0.05);
    v > 0 ? music.start() : music.stop();
  } else {
    SND.fv = v;
    const c = ac();
    if (c) SND.fx.gain.setTargetAtTime(v, c.currentTime, 0.05);
  }
  saveVol();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.stop();
  else if (SND.ctx) music.start();
});
['pointerdown', 'keydown'].forEach(ev =>
  document.addEventListener(ev, () => music.start(), { capture: true }),
);
