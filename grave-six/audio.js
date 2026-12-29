// All sounds are synthesised, so there is nothing to download.
let ctx, out, noise;
export const sound = { volume: 0.7 };
export function wake() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    out = ctx.createGain();
    const lim = ctx.createDynamicsCompressor();
    out.connect(lim);
    lim.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    drone();
  }
  out.gain.value = sound.volume;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
function drone() {
  // low choir and wind under everything
  const bed = ctx.createGain();
  bed.gain.value = 0.05;
  bed.connect(out);
  for (const f of [55, 55.4, 82.4, 110.3, 130.8]) {
    const o = ctx.createOscillator(),
      l = ctx.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.value = f;
    l.type = 'lowpass';
    l.frequency.value = 260;
    o.connect(l);
    l.connect(bed);
    o.start();
  }
  const w = ctx.createBufferSource(),
    b = ctx.createBiquadFilter(),
    g = ctx.createGain(),
    lfo = ctx.createOscillator(),
    depth = ctx.createGain();
  w.buffer = noise;
  w.loop = true;
  b.type = 'bandpass';
  b.frequency.value = 420;
  b.Q.value = 1.2;
  g.gain.value = 0.9;
  lfo.frequency.value = 0.11;
  depth.gain.value = 190;
  lfo.connect(depth);
  depth.connect(b.frequency);
  w.connect(b);
  b.connect(g);
  g.connect(bed);
  w.start();
  lfo.start();
}
export const setVolume = v => {
  sound.volume = v;
  if (out) out.gain.value = v;
};
function env(v, t, len, pan) {
  const g = ctx.createGain(),
    p = ctx.createStereoPanner();
  p.pan.value = pan;
  g.connect(p);
  p.connect(out);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  return g;
}
function hiss(v, len, type, f0, f1, q, pan = 0, at = 0) {
  const t = ctx.currentTime + at,
    s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter();
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + len);
  s.connect(f);
  f.connect(env(v, t, len, pan));
  s.start(t, Math.random());
  s.stop(t + len);
}
function tone(v, len, type, f0, f1, pan = 0, at = 0) {
  const t = ctx.currentTime + at,
    o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len);
  o.connect(env(v, t, len, pan));
  o.start(t);
  o.stop(t + len);
}
// two steel handles meeting
function clack(v, p, at, f) {
  hiss(0.34 * v, 0.03, 'bandpass', f, f * 0.7, 4, p, at);
  tone(0.05 * v, 0.07, 'triangle', f * 1.3, f * 1.2, p, at);
}
const S = {
  shot(v, p) {
    hiss(0.9 * v, 0.09, 'highpass', 900, 500, 0.5, p);
    hiss(0.8 * v, 0.45, 'lowpass', 2600, 160, 0.7, p);
    tone(0.9 * v, 0.2, 'sine', 150, 34, p);
    tone(0.16 * v, 0.34, 'sawtooth', 92, 38, p, 0.02);
    hiss(0.14 * v, 0.9, 'bandpass', 700, 260, 0.8, p, 0.07);
  },
  dry(v, p) {
    hiss(0.3 * v, 0.03, 'bandpass', 3200, 2400, 4, p);
  },
  open(v, p) {
    hiss(0.35 * v, 0.04, 'bandpass', 2400, 1500, 3, p);
    tone(0.12 * v, 0.05, 'square', 900, 500, p);
  },
  brass(v, p) {
    for (let i = 0; i < 6; i++) {
      const f = 3400 + Math.random() * 2600;
      tone(0.055 * v, 0.14, 'sine', f, f * 0.96, p, 0.24 + Math.random() * 0.3);
      tone(0.03 * v, 0.1, 'sine', f * 1.5, f * 1.4, p, 0.45 + Math.random() * 0.3);
    }
  },
  whoosh(v, p) {
    hiss(0.32 * v, 0.17, 'bandpass', 380, 1500, 1.6, p);
  },
  fill(v, p) {
    hiss(0.4 * v, 0.05, 'bandpass', 1800, 900, 3, p);
    tone(0.12 * v, 0.07, 'triangle', 1400, 700, p);
  },
  grab(v, p) {
    hiss(0.5 * v, 0.07, 'lowpass', 1400, 300, 0.8, p);
    tone(0.4 * v, 0.08, 'sine', 150, 70, p);
  },
  snap(v, p) {
    hiss(0.6 * v, 0.035, 'bandpass', 3000, 1700, 2.5, p);
    tone(0.22 * v, 0.05, 'square', 1300, 420, p);
    for (let i = 0; i < 7; i++)
      hiss(0.13 * v, 0.014, 'bandpass', 4200, 3800, 6, p, 0.06 + i * 0.022 + i * i * 0.0032);
  },
  swing(v, p) {
    hiss(0.36 * v, 0.15, 'bandpass', 900, 3400, 1.4, p);
  },
  flutter(v, p) {
    for (const [t, f] of [
      [0.02, 3100],
      [0.13, 2500],
      [0.24, 3500],
      [0.36, 2100],
    ])
      clack(v, p, t, f);
  },
  flourish(v, p) {
    for (const [i, t] of [0.05, 0.2, 0.42, 0.62, 0.84, 1.02, 1.25, 1.52].entries())
      clack(v * (i === 7 ? 1.4 : 0.8), p, t, i === 7 ? 1900 : 2500 + (i % 3) * 500);
  },
  ring(v, p) {
    tone(0.09 * v, 0.4, 'sine', 3900, 3820, p);
    hiss(0.22 * v, 0.1, 'bandpass', 2500, 5200, 3, p);
  },
  cut(v, p) {
    hiss(0.6 * v, 0.1, 'lowpass', 2400, 380, 0.8, p);
  },
  hit(v) {
    tone(0.26 * v, 0.05, 'square', 1150, 900);
  },
  head(v) {
    tone(0.3 * v, 0.22, 'sine', 2100, 2060);
    tone(0.15 * v, 0.16, 'sine', 3170, 3100);
  },
  kill(v) {
    tone(0.26 * v, 0.1, 'triangle', 620, 620);
    tone(0.28 * v, 0.2, 'triangle', 930, 930, 0, 0.08);
  },
  hurt(v) {
    tone(0.5 * v, 0.14, 'sine', 210, 70);
    hiss(0.3 * v, 0.1, 'lowpass', 900, 200, 0.7);
  },
  step(v, p) {
    hiss(0.1 * v, 0.07, 'lowpass', 700, 240, 0.8, p);
  },
  slide(v, p) {
    hiss(0.42 * v, 0.6, 'bandpass', 1300, 320, 0.9, p);
    hiss(0.22 * v, 0.5, 'lowpass', 500, 160, 0.8, p);
  },
  thud(v, p) {
    hiss(0.25 * v, 0.1, 'lowpass', 500, 140, 0.8, p);
  },
  soul(v, p) {
    tone(0.16 * v, 0.9, 'sine', 880, 180, p);
    tone(0.1 * v, 1.1, 'triangle', 587, 130, p, 0.05);
    hiss(0.2 * v, 0.9, 'bandpass', 2600, 420, 3, p);
  },
  bell(v) {
    [110, 220.5, 277, 331, 442, 663].forEach((f, i) =>
      tone((0.24 - i * 0.032) * v, 3.4 - i * 0.4, 'sine', f, f * 0.995),
    );
    hiss(0.1 * v, 0.05, 'bandpass', 1800, 900, 2);
  },
  drop(v) {
    tone(0.5 * v, 0.25, 'sine', 120, 45, 0, 0.24);
    hiss(0.4 * v, 0.14, 'lowpass', 900, 180, 0.8, 0, 0.24);
  },
  rattle(v) {
    for (let i = 0; i < 3; i++)
      hiss(0.24 * v, 0.04, 'bandpass', 1500 + Math.random() * 1500, 800, 3, 0, i * 0.045);
    tone(0.2 * v, 0.07, 'square', 160, 80);
  },
  burst(v) {
    hiss(0.8 * v, 0.6, 'lowpass', 5200, 220, 0.7);
    tone(0.7 * v, 0.4, 'sine', 95, 32);
    hiss(0.25 * v, 1.2, 'bandpass', 900, 4800, 2, 0, 0.03);
  },
  puff(v, p) {
    hiss(0.3 * v, 0.07, 'bandpass', 1500, 500, 1, p);
  },
  win(v) {
    [523, 659, 784, 1046].forEach((f, i) => tone(0.24 * v, 0.4, 'triangle', f, f, 0, i * 0.13));
  },
};
export function play(name, v = 1, pan = 0) {
  if (ctx && ctx.state === 'running' && v > 0.02 && sound.volume > 0) S[name](v, pan);
}
