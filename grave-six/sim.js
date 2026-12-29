// Game rules only: no rendering, no DOM. Every fighter (you or a bot) is driven by the
// same input object, so this file can later run on a multiplayer server unchanged.

export const TICK = 1 / 60,
  WIN = 20,
  MAX_PER_TEAM = 4;
// Metres per second. The knife makes you a little faster at every pace.
export const SPEED = { walk: 3.8, run: 6, crouch: 2.2, knife: 1.2 };
export const SLIDE = { time: 0.75, from: 9, to: 3, rest: 0.45 };
export const DROP = 0.7; // how far a full crouch lowers the head
export const EYE = 1.62,
  RADIUS = 0.34,
  HEIGHT = 1.8;
export const HALF_X = 22,
  HALF_Z = 15;
export const RELOAD = { eject: 0.2, toss: 0.3, fill: 0.62, catch: 0.95, ready: 1.08, end: 1.45 };
export const GUN = { body: 55, head: 120, single: 0.4, fan: 0.13, fanSpread: 4.5 };
export const KNIFE = { light: 45, heavy: 80, back: 200, range: 2.2, lightTime: 0.42, heavyTime: 0.85 };
export const LEVELS = {
  easy: { react: 0.7, err: 4.6, turn: 3.5, gap: 0.95, duck: 0.08 },
  normal: { react: 0.42, err: 2.7, turn: 5.5, gap: 0.66, duck: 0.16 },
  hard: { react: 0.24, err: 1.3, turn: 9, gap: 0.46, duck: 0.26 },
};
const NAMES = [
  'Morvane',
  'Vexis',
  'Gaunt',
  'Rictus',
  'Wither',
  'Pyrrh',
  'Cinder',
  'Thorne',
  'Sexton',
  'Hollow',
];
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const dirOf = (yaw, pitch) => ({
  x: Math.sin(yaw) * Math.cos(pitch),
  y: -Math.sin(pitch),
  z: Math.cos(yaw) * Math.cos(pitch),
});

// ---- Map -------------------------------------------------------------------
// Box: x0,z0,x1,z1 on whole metres (bots path on a 1 m grid), top, kind, bottom.
export const boxes = [];
const put = (x0, z0, x1, z1, top, kind, y0 = 0) => boxes.push({ x0, z0, x1, z1, y0, y1: top, kind });
const both = (x0, z0, x1, z1, top, kind, y0 = 0) => {
  put(x0, z0, x1, z1, top, kind, y0);
  put(-x1, -z1, -x0, -z0, top, kind, y0);
};
put(-24, -17, 24, -15, 9, 'edge');
put(-24, 15, 24, 17, 9, 'edge');
put(-24, -15, -22, 15, 9, 'edge');
put(22, -15, 24, 15, 9, 'edge');
put(-2, -2, 2, 2, 1, 'stone');
put(-1, -1, 1, 1, 4, 'tower');
both(-12, -9, -6, -4, 4, 'house');
both(-14, 5, -7, 9, 2, 'deck');
both(-7, 6, -6, 8, 1.5, 'stair');
both(-6, 6, -5, 8, 1, 'stair');
both(-5, 6, -4, 8, 0.5, 'stair');
both(-10, 5, -9, 6, 3, 'crate', 2);
both(-13, 5, -12, 6, 3, 'crate', 2);
both(-17, -2, -16, 2, 2, 'wall');
both(-5, 1, -4, 4, 1, 'wall');
both(1, 9, 4, 11, 2, 'wagon');
both(-4, -7, -3, -6, 1, 'barrel');
both(-3, -7, -2, -6, 1, 'barrel');
both(-19, 9, -17, 11, 1, 'crate');
both(-19, 10, -18, 11, 2, 'crate', 1);
both(-18, -11, -16, -9, 2, 'crate');
both(-16, -10, -15, -9, 1, 'crate');
both(-10, -13, -8, -12, 1, 'trough');
both(-12, 1, -11, 2, 1, 'barrel');
const spawns = [];
for (const z of [-6, -3.5, 3.5, 6, 0]) {
  spawns.push({ x: -20, z, team: 0 });
  spawns.push({ x: 20, z, team: 1 });
}

const overlaps = (x, y, z, b, r = RADIUS, h = HEIGHT) =>
  x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y + h > b.y0 && y < b.y1 - 1e-4;
const blocked = (x, y, z) => boxes.find(b => overlaps(x, y, z, b));

function rayBox(o, d, x0, y0, z0, x1, y1, z1) {
  let near = 0,
    far = 1e9;
  for (const [p, v, a, b] of [
    [o.x, d.x, x0, x1],
    [o.y, d.y, y0, y1],
    [o.z, d.z, z0, z1],
  ]) {
    if (Math.abs(v) < 1e-9) {
      if (p < a || p > b) return Infinity;
      continue;
    }
    const t0 = (a - p) / v,
      t1 = (b - p) / v;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
  }
  return near <= far ? near : Infinity;
}
export function rayWorld(o, d, max = 90) {
  let t = max;
  if (d.y < 0) t = Math.min(t, -o.y / d.y);
  for (const b of boxes) t = Math.min(t, rayBox(o, d, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1));
  return t;
}
export const eyeY = f => f.y + EYE - DROP * f.crouch;
export function sees(a, b) {
  const o = { x: a.x, y: eyeY(a), z: a.z },
    low = DROP * b.crouch;
  for (const h of [1.6 - low, 1 - low * 0.7]) {
    const v = { x: b.x - o.x, y: b.y + h - o.y, z: b.z - o.z },
      l = Math.hypot(v.x, v.y, v.z) || 1;
    if (rayWorld(o, { x: v.x / l, y: v.y / l, z: v.z / l }, l) >= l - 0.01) return true;
  }
  return false;
}

// ---- Bot pathing -----------------------------------------------------------
const W = HALF_X * 2,
  D = HALF_Z * 2,
  ground = new Float32Array(W * D);
const cell = (x, z) => clamp(Math.floor(z + HALF_Z), 0, D - 1) * W + clamp(Math.floor(x + HALF_X), 0, W - 1);
const centre = c => ({ x: (c % W) - HALF_X + 0.5, z: Math.floor(c / W) - HALF_Z + 0.5 });
for (let c = 0; c < W * D; c++) {
  const p = centre(c);
  for (const b of boxes)
    if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) ground[c] = Math.max(ground[c], b.y1);
}
const walk = (a, b) => ground[b] - ground[a] <= 0.5 && ground[a] - ground[b] <= 2;
export function findPath(from, to) {
  const start = cell(from.x, from.z),
    goal = cell(to.x, to.z),
    g = centre(goal);
  const parent = new Int32Array(W * D).fill(-1),
    queue = [start];
  parent[start] = start;
  let best = start,
    bestD = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i],
      p = centre(c),
      dist = Math.hypot(p.x - g.x, p.z - g.z);
    if (dist < bestD) {
      bestD = dist;
      best = c;
    }
    if (c === goal) break;
    const x = c % W,
      z = Math.floor(c / W);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const nx = x + dx,
        nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
      const n = nz * W + nx;
      if (parent[n] >= 0 || !walk(c, n)) continue;
      if (
        dx &&
        dz &&
        (ground[z * W + nx] !== ground[c] || ground[nz * W + x] !== ground[c] || ground[n] !== ground[c])
      )
        continue;
      parent[n] = c;
      queue.push(n);
    }
  }
  const path = [];
  for (let c = best; c !== start; c = parent[c]) path.push(centre(c));
  return path.reverse();
}
function straight(a, b) {
  const l = Math.hypot(b.x - a.x, b.z - a.z),
    h = ground[cell(a.x, a.z)];
  if (l < 0.01) return true;
  const sx = (-(b.z - a.z) / l) * 0.42,
    sz = ((b.x - a.x) / l) * 0.42;
  for (let t = 0; t <= l; t += 0.3)
    for (const s of [-1, 1]) {
      const x = a.x + ((b.x - a.x) * t) / l + sx * s,
        z = a.z + ((b.z - a.z) * t) / l + sz * s;
      if (ground[cell(x, z)] !== h) return false;
    }
  return true;
}

// ---- Match -----------------------------------------------------------------
export const emptyInput = () => ({
  mx: 0,
  mz: 0,
  jump: false,
  run: false,
  crouch: false,
  fire: false,
  alt: false,
  reload: false,
  weapon: null,
  yaw: 0,
  pitch: 0,
});

export class Match {
  constructor() {
    this.fighters = [];
    this.score = [0, 0];
    this.events = [];
    this.level = 'normal';
    this.nextId = 1;
    this.over = false;
    this.time = 0;
  }
  emit(type, data) {
    this.events.push({ type, ...data });
  }

  add(name, team, bot) {
    const f = {
      id: this.nextId++,
      name,
      team,
      bot,
      x: 0,
      y: 0,
      z: 0,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      kick: 0,
      hp: 100,
      alive: false,
      respawn: 0,
      safe: 0,
      ammo: 6,
      weapon: 'gun',
      cool: 0,
      swap: 0,
      reloading: false,
      rt: 0,
      loaded: true,
      swing: null,
      grounded: true,
      hurtAt: -9,
      kills: 0,
      deaths: 0,
      step: 0,
      crouch: 0, // 0 standing, 1 down
      pcrouch: 0,
      slide: 0, // seconds of slide left
      slideRest: 0,
      slideX: 0,
      slideZ: 0,
      ducked: false,
      wantSlide: false,
    };
    if (bot)
      f.ai = {
        seen: null,
        seenFor: 0,
        last: null,
        path: [],
        repath: 0,
        strafe: 1,
        strafeT: 0,
        look: 0,
        ex: 0,
        ey: 0,
        errT: 0,
        gap: 0,
        stuck: 0,
        duck: 0,
      };
    this.fighters.push(f);
    this.spawn(f);
    return f;
  }
  addBot(team) {
    if (this.fighters.filter(f => f.team === team).length >= MAX_PER_TEAM) return null;
    const free = NAMES.filter(n => !this.fighters.some(f => f.name === n));
    return this.add(free[Math.floor(rnd(free.length))], team, true);
  }
  removeBot(team) {
    const bots = this.fighters.filter(f => f.bot && f.team === team),
      f = bots[bots.length - 1];
    if (f) this.fighters.splice(this.fighters.indexOf(f), 1);
    return f;
  }
  reset() {
    this.score = [0, 0];
    this.over = false;
    this.events = [];
    for (const f of this.fighters) {
      f.kills = f.deaths = 0;
      this.spawn(f);
    }
  }
  spawn(f) {
    const others = this.fighters.filter(o => o !== f && o.alive);
    const value = s =>
      Math.min(24, ...others.filter(o => o.team !== f.team).map(o => Math.hypot(o.x - s.x, o.z - s.z))) +
      (s.team === f.team ? 8 : 0) -
      (others.some(o => Math.hypot(o.x - s.x, o.z - s.z) < 1.2) ? 40 : 0) +
      rnd(3);
    const s = spawns.map(s => ({ s, v: value(s) })).sort((a, b) => b.v - a.v)[0].s;
    Object.assign(f, {
      x: s.x,
      y: 0,
      z: s.z,
      px: s.x,
      py: 0,
      pz: s.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: s.x < 0 ? Math.PI / 2 : -Math.PI / 2,
      pitch: 0,
      kick: 0,
      hp: 100,
      alive: true,
      safe: 1.5,
      ammo: 6,
      weapon: 'gun',
      cool: 0,
      swap: 0.35,
      reloading: false,
      loaded: true,
      swing: null,
      grounded: true,
      crouch: 0,
      pcrouch: 0,
      slide: 0,
      slideRest: 0,
      ducked: false,
      wantSlide: false,
    });
    if (f.ai) Object.assign(f.ai, { seen: null, seenFor: 0, last: null, path: [], repath: 0, duck: 0 });
    this.emit('spawn', { f });
  }

  // inputs: Map of fighter -> input, for humans. Bots make their own.
  tick(inputs) {
    const dt = TICK;
    this.time += dt;
    for (const f of this.fighters) {
      f.px = f.x;
      f.py = f.y;
      f.pz = f.z;
      f.pcrouch = f.crouch;
      if (!f.alive) {
        f.respawn -= dt;
        if (f.respawn <= 0 && !this.over) this.spawn(f);
        continue;
      }
      const inp = f.bot ? this.think(f, dt) : inputs.get(f) || emptyInput();
      f.yaw = inp.yaw;
      f.pitch = clamp(inp.pitch, -1.5, 1.5);
      f.safe -= dt;
      f.kick *= Math.exp(-9 * dt);
      if (this.time - f.hurtAt > 5) f.hp = Math.min(100, f.hp + 18 * dt);
      this.move(f, inp, dt);
      if (!this.over) this.weapons(f, inp, dt);
    }
  }

  move(f, inp, dt) {
    const l = Math.max(1, Math.hypot(inp.mx, inp.mz)),
      quick = f.weapon === 'knife' ? SPEED.knife : 1,
      now = Math.hypot(f.vx, f.vz);
    // Pressing crouch at a run starts a slide (in the air, it starts on landing). Otherwise it is a crouch.
    if (inp.crouch && !f.ducked) f.wantSlide = true;
    if (!inp.crouch) f.wantSlide = false;
    f.ducked = inp.crouch;
    f.slideRest -= dt;
    if (f.wantSlide && f.grounded && f.slide <= 0) {
      f.wantSlide = false;
      if (now > SPEED.run * 0.8 && f.slideRest <= 0) {
        f.slide = SLIDE.time;
        f.slideX = f.vx / now;
        f.slideZ = f.vz / now;
        this.emit('slide', { f });
      }
    } else if (f.slide > 0) {
      f.slide -= dt;
      if (now < 1.5 || inp.jump) f.slide = 0; // ran into something, or jumped out of it
      if (f.slide <= 0) f.slideRest = SLIDE.rest;
    }
    const down = inp.crouch || f.slide > 0;
    f.crouch = clamp(f.crouch + (down ? 9 : -7) * dt, 0, 1);
    const top = (f.crouch > 0.5 ? SPEED.crouch : inp.run && !down ? SPEED.run : SPEED.walk) * quick;
    const s = Math.sin(f.yaw),
      c = Math.cos(f.yaw);
    const wx = ((inp.mx * c + inp.mz * s) / l) * top,
      wz = ((inp.mz * c - inp.mx * s) / l) * top;
    const k = 1 - Math.exp(-(f.grounded ? 13 : 2.5) * dt);
    if (f.slide > 0 && f.grounded) {
      const t = 1 - f.slide / SLIDE.time,
        v = (SLIDE.from + (SLIDE.to - SLIDE.from) * t * t) * quick;
      f.vx = f.slideX * v;
      f.vz = f.slideZ * v;
    } else {
      f.vx += (wx - f.vx) * k;
      f.vz += (wz - f.vz) * k;
    }
    f.vy -= 19 * dt;
    if (inp.jump && f.grounded) {
      f.vy = 6.7;
      f.grounded = false;
      this.emit('jump', { f });
    }
    const was = f.grounded;
    for (const [axis, v, lo, hi] of [
      ['x', 'vx', 'x0', 'x1'],
      ['z', 'vz', 'z0', 'z1'],
    ]) {
      const old = f[axis];
      f[axis] += f[v] * dt;
      const hit = blocked(f.x, f.y, f.z);
      if (!hit) continue;
      if (was && hit.y1 - f.y <= 0.52 && !blocked(f.x, hit.y1, f.z)) {
        f.y = hit.y1;
        continue;
      }
      f[axis] = f[v] > 0 ? hit[lo] - RADIUS - 1e-4 : hit[hi] + RADIUS + 1e-4;
      if (blocked(f.x, f.y, f.z)) f[axis] = old;
      f[v] = 0;
    }
    const floorAt = (y, drop) =>
      boxes.reduce(
        (m, b) =>
          f.x + RADIUS > b.x0 &&
          f.x - RADIUS < b.x1 &&
          f.z + RADIUS > b.z0 &&
          f.z - RADIUS < b.z1 &&
          b.y1 <= y + 0.01 &&
          b.y1 >= y - drop
            ? Math.max(m, b.y1)
            : m,
        0,
      );
    if (f.vy <= 0) {
      const floor = floorAt(f.y, 20),
        next = f.y + f.vy * dt;
      if (next <= floor || (was && f.y - floor <= 0.52)) {
        if (!was && f.vy < -4) this.emit('land', { f });
        f.y = floor;
        f.vy = 0;
        f.grounded = true;
      } else {
        f.y = next;
        f.grounded = false;
      }
    } else {
      f.y += f.vy * dt;
      f.grounded = false;
      const hit = blocked(f.x, f.y, f.z);
      if (hit) {
        f.y = hit.y0 - HEIGHT - 0.001;
        f.vy = 0;
      }
    }
    const speed = Math.hypot(f.vx, f.vz);
    if (f.grounded && speed > 1.5 && f.slide <= 0) {
      f.step += speed * dt;
      if (f.step > 2.3) {
        f.step = 0;
        this.emit('step', { f });
      }
    }
  }

  startReload(f) {
    if (f.reloading || f.ammo === 6 || f.weapon !== 'gun') return;
    f.reloading = true;
    f.loaded = false;
    f.rt = 0;
    this.emit('reload', { f, spent: 6 - f.ammo });
  }
  weapons(f, inp, dt) {
    f.cool -= dt;
    f.swap -= dt;
    if (inp.weapon && inp.weapon !== f.weapon) {
      f.weapon = inp.weapon;
      f.swap = 0.38;
      f.cool = 0;
      f.reloading = false;
      f.loaded = true;
      f.swing = null;
      this.emit('swap', { f });
    }
    if (f.weapon === 'gun') {
      if (inp.reload) this.startReload(f);
      if (f.reloading) {
        f.rt += dt;
        if (!f.loaded && f.rt >= RELOAD.ready) {
          f.loaded = true;
          f.ammo = 6;
        }
        if (f.rt >= RELOAD.end) f.reloading = false;
      }
      if (!(inp.fire || inp.alt) || f.cool > 0 || f.swap > 0 || !f.loaded) return;
      if (f.ammo <= 0) {
        this.emit('dry', { f });
        this.startReload(f);
        return;
      }
      f.reloading = false;
      this.shoot(f, inp.alt && !inp.fire);
      return;
    }
    if (f.swing) {
      f.swing.t += dt;
      if (!f.swing.done && f.swing.t >= (f.swing.heavy ? 0.3 : 0.13)) {
        f.swing.done = true;
        this.slash(f, f.swing.heavy);
      }
      if (f.swing.t > (f.swing.heavy ? KNIFE.heavyTime : KNIFE.lightTime)) f.swing = null;
    } else if (f.swap <= 0 && (inp.fire || inp.alt)) {
      f.side = !f.side;
      f.swing = { t: 0, heavy: inp.alt && !inp.fire, done: false, side: f.side };
      this.emit('swing', { f });
    }
  }
  shoot(f, fan) {
    f.ammo--;
    f.cool = fan ? GUN.fan : GUN.single;
    f.safe = 0;
    const spread =
      ((0.12 + (Math.hypot(f.vx, f.vz) / 6) * 0.9 + (f.grounded ? 0 : 2.4) + (fan ? GUN.fanSpread : 0)) *
        (f.crouch > 0.5 && f.slide <= 0 ? 0.65 : 1) * // a crouch steadies the hand
        Math.PI) /
      180;
    const a = rnd(Math.PI * 2),
      r = Math.sqrt(Math.random()) * spread;
    const o = { x: f.x, y: eyeY(f), z: f.z },
      d = dirOf(f.yaw + Math.cos(a) * r, f.pitch - f.kick + Math.sin(a) * r);
    let t = rayWorld(o, d),
      hit = null,
      head = false;
    const wall = t;
    for (const e of this.fighters) {
      if (!e.alive || e.team === f.team) continue;
      const neck = e.y + 1.42 - DROP * e.crouch;
      const h = rayBox(o, d, e.x - 0.2, neck, e.z - 0.2, e.x + 0.2, neck + 0.42, e.z + 0.2);
      const b = rayBox(o, d, e.x - 0.3, e.y, e.z - 0.3, e.x + 0.3, neck, e.z + 0.3);
      if (Math.min(h, b) < t) {
        t = Math.min(h, b);
        hit = e;
        head = h < b + 0.25;
      }
    }
    f.kick += fan ? 0.025 : 0.04;
    this.emit('shot', {
      f,
      fan,
      to: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t },
      dir: d,
      hit,
      wall: !hit && wall < 89,
    });
    for (const e of this.fighters)
      if (e.ai && e.team !== f.team && !e.ai.seen && Math.hypot(e.x - f.x, e.z - f.z) < 26)
        e.ai.last = { x: f.x, z: f.z };
    if (hit) this.hurt(hit, head ? GUN.head : GUN.body, f, head ? 'headshot' : 'revolver');
  }
  slash(f, heavy) {
    const d = dirOf(f.yaw, 0);
    let best = null,
      bd = KNIFE.range;
    f.safe = 0;
    for (const e of this.fighters) {
      if (!e.alive || e.team === f.team || Math.abs(e.y - f.y) > 1.5) continue;
      const x = e.x - f.x,
        z = e.z - f.z,
        l = Math.hypot(x, z);
      if (l < bd && (l < 0.7 || (x * d.x + z * d.z) / l > 0.6) && sees(f, e)) {
        best = e;
        bd = l;
      }
    }
    if (best) {
      const v = dirOf(best.yaw, 0),
        back = heavy && d.x * v.x + d.z * v.z > 0.5;
      this.hurt(
        best,
        back ? KNIFE.back : heavy ? KNIFE.heavy : KNIFE.light,
        f,
        back ? 'backstab' : 'karambit',
      );
      return;
    }
    const o = { x: f.x, y: eyeY(f), z: f.z },
      a = dirOf(f.yaw, f.pitch),
      t = rayWorld(o, a, 1.9);
    if (t < 1.9)
      this.emit('scrape', { f, to: { x: o.x + a.x * t, y: o.y + a.y * t, z: o.z + a.z * t }, dir: a });
  }
  hurt(v, amount, by, how) {
    if (v.safe > 0 || !v.alive) return;
    v.hp -= amount;
    v.hurtAt = this.time;
    if (v.ai && !v.ai.seen) v.ai.last = { x: by.x, z: by.z };
    const dead = v.hp <= 0;
    this.emit('hurt', { v, by, how, dead });
    if (!dead) return;
    v.hp = 0;
    v.alive = false;
    v.respawn = 2.5;
    v.deaths++;
    v.reloading = false;
    v.swing = null;
    by.kills++;
    this.score[by.team]++;
    this.emit('kill', { v, by, how });
    if (this.score[by.team] >= WIN) {
      this.over = true;
      this.emit('win', { team: by.team });
    }
  }

  think(f, dt) {
    const ai = f.ai,
      L = LEVELS[this.level],
      inp = emptyInput();
    const foes = this.fighters.filter(e => e.alive && e.team !== f.team);
    let foe = null,
      fd = Infinity;
    for (const e of foes) {
      const x = e.x - f.x,
        z = e.z - f.z,
        d = Math.hypot(x, z);
      const facing = Math.abs(angle(Math.atan2(x, z) - f.yaw)) < 1.15 || d < 3 || ai.seen === e;
      if (d < fd && facing && sees(f, e)) {
        foe = e;
        fd = d;
      }
    }
    if (foe !== ai.seen) {
      // caught in the open at a run: sometimes they slide into the fight
      if (foe && !ai.seen && fd > 5 && Math.hypot(f.vx, f.vz) > 5 && Math.random() < L.duck * 2)
        ai.duck = SLIDE.time;
      ai.seen = foe;
      ai.seenFor = 0;
    }
    ai.gap -= dt;
    ai.errT -= dt;
    ai.strafeT -= dt;
    ai.repath -= dt;
    ai.duck -= dt;
    let wantYaw = f.yaw,
      wantPitch = 0;
    if (foe) {
      ai.seenFor += dt;
      ai.last = { x: foe.x, z: foe.z };
      if (ai.errT <= 0) {
        const e = ((L.err * Math.PI) / 180) * (1 + 0.8 * Math.exp(-ai.seenFor));
        ai.ex = rnd(e, -e);
        ai.ey = rnd(e, -e) * 0.7;
        ai.errT = rnd(0.5, 0.25);
      }
      wantYaw = Math.atan2(foe.x - f.x, foe.z - f.z) + ai.ex;
      wantPitch = -Math.atan2(foe.y + 1.15 - DROP * foe.crouch * 0.8 - eyeY(f), fd) + ai.ey + f.kick * 0.7;
      if (ai.strafeT <= 0) {
        ai.strafe = Math.random() < 0.5 ? -1 : 1;
        ai.strafeT = rnd(1.1, 0.4);
        if (Math.random() < L.duck) ai.duck = rnd(0.9, 0.5);
      }
      const rush = f.ammo === 0 || !f.loaded;
      if ((rush && fd < 5) || fd < 1.9) inp.weapon = 'knife';
      else if (f.weapon === 'knife' && fd > 6) inp.weapon = 'gun';
      const knife = (inp.weapon || f.weapon) === 'knife';
      inp.mx = knife ? 0 : ai.strafe;
      inp.mz = knife ? 1 : fd > 13 ? 0.7 : fd < 5 ? -0.6 : 0;
      const aimed = Math.abs(angle(wantYaw - f.yaw)) < 0.06;
      inp.run = knife;
      inp.crouch = !knife && ai.duck > 0;
      if (knife) inp.fire = fd < 2;
      else if (aimed && ai.seenFor > L.react && ai.gap <= 0) {
        inp.fire = true;
        ai.gap = L.gap * rnd(1.4, 0.8);
      }
      if (fd < 7 && Math.random() < 0.004) inp.jump = true;
    } else {
      if (f.weapon === 'knife') inp.weapon = 'gun';
      if (f.ammo <= 3) inp.reload = true;
      if (ai.last && Math.hypot(ai.last.x - f.x, ai.last.z - f.z) < 1.5) {
        ai.last = null;
        ai.repath = 0;
      }
      if (!ai.path.length && ai.repath < -1) ai.last = null;
      if (ai.repath <= 0) {
        const e = foes[Math.floor(rnd(foes.length))];
        ai.goal =
          ai.last ||
          (e && Math.random() < 0.6
            ? { x: e.x + rnd(5, -5), z: e.z + rnd(5, -5) }
            : ai.path.length
              ? ai.goal
              : { x: rnd(20, -20), z: rnd(13, -13) });
        ai.path = findPath(f, ai.goal);
        ai.repath = ai.last ? 0.7 : rnd(3.5, 2);
      }
      while (ai.path.length && Math.hypot(ai.path[0].x - f.x, ai.path[0].z - f.z) < 0.3) ai.path.shift();
      let n = 0;
      while (n + 1 < Math.min(ai.path.length, 9) && straight(f, ai.path[n + 1])) n++;
      if (n) ai.path.splice(0, n);
      const p = ai.path[0];
      if (p) {
        const go = Math.atan2(p.x - f.x, p.z - f.z),
          rel = angle(go - f.yaw);
        inp.mx = Math.sin(rel);
        inp.mz = Math.cos(rel);
        inp.run = true;
        wantYaw = go;
        ai.stuck = Math.hypot(f.vx, f.vz) < 0.8 ? ai.stuck + dt : 0;
        if (ai.stuck > 0.6) {
          inp.jump = true;
          ai.repath = 0;
          ai.stuck = 0;
        }
      } else {
        ai.repath = Math.min(ai.repath, 0.3);
        ai.look += dt;
        wantYaw = f.yaw + 0.9 * dt * 6;
      }
    }
    const turn = L.turn * dt;
    inp.yaw = f.yaw + clamp(angle(wantYaw - f.yaw), -turn, turn);
    inp.pitch = f.pitch + clamp(wantPitch - f.pitch, -turn, turn);
    return inp;
  }
}
