import * as Sim from './sim.js?v=20261230090319';
import * as Loot from './loot.js?v=20261230090319';
import { graphics, LEVELS as GFX } from './graphics.js?v=20261230090319';
import { play, wake, setVolume } from './audio.js?v=20261230090319';
const $ = id => document.getElementById(id),
  PI = Math.PI;
if (!window.BABYLON) {
  $('play').textContent = 'The 3D engine did not load. Reload the page.';
  throw new Error('Babylon.js missing');
}
const M = await import('./models.js?v=20261230090319'),
  Skins = await import('./skins.js?v=20261230090319');
const B = window.BABYLON,
  V = (x, y, z) => new B.Vector3(x, y, z),
  R = Sim.RELOAD;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t;
const ease = (t, a, b) => {
    t = clamp((t - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  bump = (t, a, b) => Math.sin(clamp((t - a) / (b - a)) * PI);
const rnd = (a, b) => a + Math.random() * (b - a),
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Scene -----------------------------------------------------------------
const canvas = $('view');
let engine;
try {
  engine = new B.Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false, audioEngine: false });
} catch (e) {
  $('play').textContent = 'This browser has WebGL turned off';
  throw e;
}
const scene = new B.Scene(engine);
scene.clearColor = new B.Color4(0.1, 0.05, 0.1, 1);
scene.skipPointerMovePicking = true;
scene.detachControl();
scene.fogMode = B.Scene.FOGMODE_EXP2;
scene.fogColor = new B.Color3(0.2, 0.085, 0.14);
scene.fogDensity = 0.012;
const cam = new B.UniversalCamera('cam', V(0, 2, 0), scene);
cam.inputs.clear();
cam.minZ = 0.03;
cam.maxZ = 400;
cam.fov = 1.18;
const hemi = new B.HemisphericLight('sky', V(-0.35, 1, -0.1), scene);
hemi.intensity = 1.05;
hemi.diffuse = new B.Color3(0.68, 0.61, 0.86);
hemi.groundColor = new B.Color3(0.38, 0.21, 0.24);
hemi.specular = B.Color3.Black();
const sun = new B.DirectionalLight('moon', V(-0.72, -0.8, -0.34).normalize(), scene);
sun.position = V(34, 40, 16);
sun.intensity = 1.5;
sun.diffuse = new B.Color3(1, 0.84, 0.74);
const pop = new B.PointLight('pop', V(0, -50, 0), scene);
pop.diffuse = new B.Color3(1, 0.45, 0.14);
pop.range = 11;
pop.intensity = 0;
const mats = M.materials(scene),
  yard = M.town(scene, mats, Sim.boxes),
  map = yard.map;
const fireLights = [
  ...yard.fires.map(f => [f.position.x, 1.9, f.position.z, 13]),
  [-3.2, 3.4, 0, 12],
  [3.2, 3.4, 0, 12],
].map(([x, y, z, range]) => {
  const l = new B.PointLight('fireLight', V(x, y, z), scene);
  l.diffuse = new B.Color3(1, 0.42, 0.14);
  l.specular = l.diffuse.scale(0.4);
  l.range = range;
  l.intensity = 1.2;
  return l;
});
map.freezeWorldMatrix();
// Only things that burn feed the glow; everything else is drawn black so it hides glow behind it.
const glow = new B.GlowLayer('glow', scene, { mainTextureRatio: 0.3, blurKernelSize: 32 });
glow.intensity = 0.8;
const SHINE = {
  eyes0: [0.25, 1, 0.5],
  eyes1: [1, 0.25, 0.05],
  core0: [0.2, 0.8, 0.4],
  core1: [0.9, 0.28, 0.05],
  ember: [0.65, 0.2, 0.03],
  flame: [0.8, 0.28, 0.05],
  moon: [0.17, 0.12, 0.09],
  sigils: [0.5, 0.15, 0.04],
  sigil: [0.4, 0.1, 0.02],
  tracer: [0.9, 0.35, 0.08],
  flash: [0.9, 0.4, 0.1],
  marker: [0.1, 0.35, 0.2],
};
glow.customEmissiveColorSelector = (mesh, _s, _m, out) => {
  const c = mesh.shine || SHINE[mesh.name];
  c ? out.set(c[0], c[1], c[2], 1) : out.set(0, 0, 0, 1);
};
// Ash and cinders drifting around the camera
const ASH = 110,
  ashP = new Float32Array(ASH * 9),
  ashC = new Float32Array(ASH * 12),
  ash = Array.from({ length: ASH }, () => ({
    x: Math.random() * 24,
    y: Math.random() * 7,
    z: Math.random() * 24,
    s: 0.008 + Math.random() * 0.014,
    a: Math.random() * 6,
    v: 0.15 + Math.random() * 0.45,
  })),
  ashMesh = new B.Mesh('ash', scene);
{
  const d = new B.VertexData(),
    hot = ash.map((_, i) => (i % 3 === 0 ? [1, 0.4, 0.1] : [0.48, 0.4, 0.42]));
  for (let i = 0; i < ASH * 3; i++) ashC.set([...hot[Math.floor(i / 3)], 1], i * 4);
  d.positions = ashP;
  d.colors = ashC;
  d.indices = Array.from({ length: ASH * 3 }, (_, i) => i);
  d.applyToMesh(ashMesh, true);
  ashMesh.material = mats.flash;
  ashMesh.alwaysSelectAsActiveMesh = true;
  ashMesh.isPickable = false;
}
const gfx = graphics({
  engine,
  scene,
  cam,
  mats,
  sun,
  yard,
  glow,
  fireLights,
  ash: ashMesh,
  hemi,
  boxes: Sim.boxes,
});
function burn(dt) {
  gfx.step(dt);
  yard.flames.forEach((f, i) => {
    const k = calm
      ? 1
      : 1 + Math.sin(clock * (7 + (i % 4)) + i * 1.7) * 0.18 + Math.sin(clock * 15 + i) * 0.08;
    f.scaling.set(1.05 - (k - 1) * 0.4, k, 1.05 - (k - 1) * 0.4);
  });
  fireLights.forEach((l, i) => {
    l.intensity = 1.2 + (calm ? 0 : Math.sin(clock * 9 + i * 2) * 0.1 + Math.sin(clock * 17 + i) * 0.07);
  });
  if (calm) return;
  const c = cam.position,
    wrap = (v, o) => o - 12 + ((((v - o + 12) % 24) + 24) % 24);
  ash.forEach((q, i) => {
    q.x += dt * -0.35;
    q.z += dt * Math.sin(clock * 0.4 + i) * 0.25;
    q.y += dt * q.v * (i % 3 === 0 ? 1 : -0.5);
    if (q.y > 7) q.y = 0;
    if (q.y < 0) q.y = 7;
    q.a += dt * 2;
    const x = wrap(q.x, c.x),
      z = wrap(q.z, c.z),
      u = Math.cos(q.a) * q.s,
      w = Math.sin(q.a) * q.s;
    ashP.set([x + u, q.y + w, z, x - w, q.y + u, z + w, x - u, q.y - w, z - u], i * 9);
  });
  ashMesh.updateVerticesData('position', ashP);
}

// ---- First-person weapons --------------------------------------------------
const rig = new B.TransformNode('rig', scene);
rig.parent = cam;
const gunHold = new B.TransformNode('gunHold', scene);
gunHold.parent = rig;
const flip = new B.TransformNode('flip', scene);
flip.parent = gunHold;
let gun, knife, flash; // the skins in use, set by wear()
const gunHand = M.glove(scene, mats);
gunHand.parent = gunHold;
gunHand.position.set(0.004, -0.045, -0.045);
const knifeHold = new B.TransformNode('knifeHold', scene);
knifeHold.parent = rig;
knifeHold.scaling.setAll(1.2);
const knifeHand = M.glove(scene, mats);
knifeHand.parent = knifeHold;
knifeHand.position.set(0.002, -0.06, -0.03);
const pack = M.loader(scene, mats);
pack.parent = rig;
const offHand = M.glove(scene, mats, true);
offHand.parent = rig;
const box = Skins.reliquary(scene, mats),
  soulCache = Skins.soulFlame(scene, mats);
box.root.parent = rig;
soulCache.parent = rig;
box.root.setEnabled(false);
soulCache.setEnabled(false);
const near = root => {
  for (const m of root.getChildMeshes()) {
    m.renderingGroupId = 1;
    m.applyFog = false;
    m.alwaysSelectAsActiveMesh = true;
  }
};
near(rig);
const rack = {}; // skins are built the first time they are looked at
function wear(id) {
  const s = Loot.skin(id);
  if (!s) return;
  if (!rack[id]) {
    const w = (rack[id] = Skins.build(id, scene, mats));
    w.root.parent = s.kind === 'gun' ? flip : knifeHold;
    if (s.kind === 'gun') {
      w.flash = id === 'hell' ? M.muzzleFlash(scene, mats) : M.muzzleFlash(scene, mats, '#fff4e0', s.color);
      w.flash.parent = w.muzzle;
    }
    near(w.root);
  }
  for (const [k, w] of Object.entries(rack)) if (Loot.skin(k).kind === s.kind) w.root.setEnabled(k === id);
  if (s.kind === 'gun') {
    gun = rack[id];
    flash = gun.flash;
    gun.color = s.color;
  } else knife = rack[id];
}
wear('hell');
wear('claw');

// ---- Debris, tracers, holes ------------------------------------------------
const chipShape = new M.Geo().prism(0, 0, 0, 0.5, 0.35, 0.8, '#ffffff', 5),
  caseShape = new M.Geo().prism(0, 0, 0, 0.5, 0.5, 1, '#ffffff', 6, 'z');
const tints = {},
  tint = hex =>
    tints[hex] ||
    (tints[hex] = Object.assign(new B.StandardMaterial(hex, scene), {
      diffuseColor: B.Color3.FromHexString(hex),
      specularColor: B.Color3.Black(),
      emissiveColor: B.Color3.FromHexString(hex).scale(0.25),
    }));
const chips = [],
  cases = [];
for (let i = 0; i < 70; i++) {
  const m = chipShape.mesh('chip', scene, mats.flat);
  m.setEnabled(false);
  chips.push({ m, v: V(0, 0, 0), life: 0 });
}
for (let i = 0; i < 24; i++) {
  const m = caseShape.mesh('case', scene, tint('#b8792e'));
  m.setEnabled(false);
  m.scaling.set(0.018, 0.018, 0.045);
  cases.push({ m, v: V(0, 0, 0), life: 0 });
}
let chipN = 0,
  caseN = 0;
function chip(p, v, size, color, life = 0.7, grav = 9) {
  const c = chips[chipN++ % chips.length];
  c.m.material = tint(color);
  c.m.position.copyFrom(p);
  c.v.copyFrom(v);
  c.size = size;
  c.life = c.max = life;
  c.g = grav;
  c.m.rotation.set(rnd(0, 6), rnd(0, 6), 0);
  c.m.setEnabled(true);
}
const burst = (p, d, n, color, size = 0.06, speed = 2.5) => {
  for (let i = 0; i < n; i++)
    chip(
      p,
      V(-d.x * 1.5 + rnd(-1, 1), rnd(0.2, 1.4), -d.z * 1.5 + rnd(-1, 1)).scale(speed * rnd(0.4, 1)),
      size * rnd(0.5, 1.2),
      color,
      rnd(0.4, 0.8),
    );
};
function dropCase(p, v) {
  const c = cases[caseN++ % cases.length];
  c.m.position.copyFrom(p);
  c.v.copyFrom(v);
  c.life = 4;
  c.m.rotation.set(rnd(0, 6), rnd(0, 6), 0);
  c.m.setEnabled(true);
}
const tracers = [],
  holes = [];
let tracerN = 0,
  holeN = 0;
for (let i = 0; i < 14; i++) {
  const m = new M.Geo().box(0, 0, 0.5, 1, 1, 1, '#ffffff').mesh('tracer', scene, mats.flash);
  m.setEnabled(false);
  tracers.push({ m, t: 0 });
}
for (let i = 0; i < 40; i++) {
  const m = new M.Geo().box(0, 0, 0, 0.055, 0.055, 0.055, '#120a0f', 0.6, 0.5).mesh('hole', scene, mats.flat);
  m.setEnabled(false);
  holes.push(m);
}
const neons = {},
  neon = hex =>
    neons[hex] ||
    (neons[hex] = Object.assign(new B.StandardMaterial('neon' + hex, scene), {
      disableLighting: true,
      emissiveColor: B.Color3.FromHexString(hex),
    }));
function tracer(a, b, hex) {
  const t = tracers[tracerN++ % tracers.length];
  t.m.material = neon(hex);
  t.m.shine = neon(hex).emissiveColor.scale(0.7).asArray();
  t.a = a.clone();
  t.b = b.clone();
  t.len = B.Vector3.Distance(a, b);
  t.t = 0;
  t.on = true;
  t.m.position.copyFrom(a);
  t.m.lookAt(b);
  t.m.setEnabled(true);
}
function debris(dt) {
  for (const c of chips)
    if (c.life > 0) {
      c.life -= dt;
      c.v.y -= c.g * dt;
      c.m.position.addInPlace(c.v.scale(dt));
      if (c.m.position.y < 0.03) {
        c.m.position.y = 0.03;
        c.v.scaleInPlace(0.4);
      }
      c.m.rotation.x += dt * 6;
      c.m.scaling.setAll(c.size * clamp((c.life / c.max) * 2));
      if (c.life <= 0) c.m.setEnabled(false);
    }
  for (const c of cases)
    if (c.life > 0) {
      c.life -= dt;
      c.v.y -= 9 * dt;
      c.m.position.addInPlace(c.v.scale(dt));
      if (c.m.position.y < 0.02) {
        c.m.position.y = 0.02;
        c.v.y = Math.abs(c.v.y) > 0.6 ? Math.abs(c.v.y) * 0.4 : 0;
        c.v.x *= 0.6;
        c.v.z *= 0.6;
      }
      const s = Math.hypot(c.v.x, c.v.y, c.v.z);
      c.m.rotation.x += dt * s * 9;
      c.m.rotation.y += dt * s * 5;
      if (c.life <= 0) c.m.setEnabled(false);
    }
  for (const t of tracers)
    if (t.on) {
      t.t += dt * 150;
      const head = Math.min(t.len, t.t + 5);
      if (t.t >= t.len) {
        t.on = false;
        t.m.setEnabled(false);
        continue;
      }
      B.Vector3.LerpToRef(t.a, t.b, t.t / t.len, t.m.position);
      t.m.scaling.set(0.018, 0.018, head - t.t);
    }
}

// ---- Match state -----------------------------------------------------------
const match = new Sim.Match();
let me = match.add('You', 0, false);
const tally = { skulls: 0, claws: 0 }; // for the souls paid at the end
const views = new Map(),
  cfg = { sens: 1, vol: 0.7, level: 'normal', full: true, gfx: 'medium', fps: false };
let playing = false,
  locked = false,
  everLocked = false,
  freeLook = false,
  yaw = me.yaw,
  pitch = 0,
  clock = 0,
  acc = 0,
  killer = null;
const keys = new Set(),
  once = { fire: 0, alt: 0, reload: false, weapon: null };
let altHeld = false;
const cur = {
  rt: 0,
  kick: 0,
  flash: 0,
  swayX: 0,
  swayY: 0,
  bob: 0,
  bobAmt: 0,
  drum: 0,
  drumTo: 0,
  land: 0,
  show: 0,
  draw: 0,
  punch: 0,
  slide: 0,
  run: 0,
  stepY: 0,
  hurt: 0,
  mark: 0,
  from: 0,
  fromA: 0,
  fake: null,
  fakeWait: 0.7,
  prev: 9,
};

function bots() {
  const n = t => match.fighters.filter(f => f.bot && f.team === t).length,
    e = n(1),
    a = n(0);
  $('n1').textContent = e ? `${e} bot${e > 1 ? 's' : ''}` : 'No bots yet';
  $('n0').textContent = a ? `You and ${a} bot${a > 1 ? 's' : ''}` : 'Just you';
  $('add1').disabled = e >= Sim.MAX_PER_TEAM;
  $('add0').disabled = a >= Sim.MAX_PER_TEAM - 1;
  $('del1').disabled = !e;
  $('del0').disabled = !a;
  if (playing) $('hint').hidden = e > 0;
  if (!e) $('hint').textContent = 'The yard is empty. Press B to raise an enemy bot.';
}
function addBot(team) {
  const f = match.addBot(team);
  if (f) feed([[f.name, team], [' rises']]);
  bots();
  return f;
}
function removeBot(team) {
  const f = match.removeBot(team);
  if (f && views.has(f)) {
    views.get(f).root.dispose();
    views.delete(f);
  }
  bots();
}
function feed(parts) {
  const p = document.createElement('p');
  for (const [text, team] of parts) {
    const s = document.createElement('span');
    s.textContent = text;
    if (team !== undefined) s.className = 't' + team;
    p.append(s);
  }
  $('feed').append(p);
  while ($('feed').children.length > 5) $('feed').firstChild.remove();
  setTimeout(() => p.remove(), 5000);
}
function board() {
  $('rows').replaceChildren(
    ...[...match.fighters]
      .sort((a, b) => a.team - b.team || b.kills - a.kills)
      .map(f => {
        const tr = document.createElement('tr');
        tr.className = 't' + f.team;
        for (const v of [f.name, f.kills, f.deaths]) {
          const td = document.createElement('td');
          td.textContent = v;
          tr.append(td);
        }
        return tr;
      }),
  );
}
const chamber = [0, 1, 2, 3, 4, 5].map(i => {
  const a = (i / 6) * PI * 2 - PI / 2,
    c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('cx', Math.cos(a) * 29);
  c.setAttribute('cy', Math.sin(a) * 29);
  c.setAttribute('r', 11.5);
  c.setAttribute('stroke', '#ff6a2a');
  c.setAttribute('stroke-width', 2);
  $('drum').append(c);
  return c;
});

// ---- Sound and event reactions ---------------------------------------------
const camYaw = () => cam.rotation.y;
function heard(name, f, v = 1, reach = 34) {
  if (f === me) return play(name, v);
  const x = f.x - cam.position.x,
    z = f.z - cam.position.z,
    d = Math.hypot(x, z);
  play(name, v * Math.max(0, 1 - d / reach) ** 1.6, d < 1 ? 0 : Math.sin(Math.atan2(x, z) - camYaw()) * 0.75);
}
function shellsOut(f, n) {
  if (f === me) {
    gun.drum.computeWorldMatrix(true);
    for (let i = 0; i < n; i++)
      dropCase(
        gun.drum.getAbsolutePosition().add(V(rnd(-0.03, 0.03), 0, rnd(-0.03, 0.03))),
        cam.getDirection(V(rnd(-0.9, 0.1), rnd(0, 0.9), rnd(-0.5, 0.2))),
      );
  } else
    for (let i = 0; i < n; i++)
      dropCase(
        V(f.x + Math.sin(f.yaw) * 0.5, f.y + 1.2, f.z + Math.cos(f.yaw) * 0.5),
        V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)),
      );
}
// Sounds and casings at fixed moments of the flip, for any fighter.
const beats = [
  [0.04, f => heard('open', f, 1, 16)],
  [
    R.eject,
    f => {
      shellsOut(f, f.spent || 6);
      heard('brass', f, 1, 14);
    },
  ],
  [R.toss, f => heard('whoosh', f, 1, 14)],
  [R.toss + 0.3, f => heard('whoosh', f, 0.8, 14)],
  [R.fill, f => heard('fill', f, 1, 14)],
  [
    R.catch,
    f => {
      heard('grab', f, 1, 16);
      if (f === me) cur.punch = 1;
    },
  ],
  [
    R.ready - 0.02,
    f => {
      heard('snap', f, 1, 18);
      if (f === me) {
        cur.drumTo += PI * 6;
      }
    },
  ],
];
const beat = (f, a, b) => {
  for (const [t, go] of beats) if (a < t && b >= t) go(f);
};

const on = {
  shot({ f, fan, to, dir, hit, wall }) {
    const end = V(to.x, to.y, to.z);
    let from;
    if (f === me) {
      gun.muzzle.computeWorldMatrix(true);
      from = gun.muzzle.getAbsolutePosition().clone();
      cur.kick = fan ? 0.75 : 1;
      cur.flash = 0.05;
      cur.show = 0;
      cur.drumTo += PI / 3;
      flash.rotation.z = rnd(0, 6);
    } else {
      const v = views.get(f);
      from = v
        ? v.gun.getAbsolutePosition().add(v.gun.getDirection(V(0, 0.07, 0.42)))
        : V(f.x, f.y + 1.4, f.z);
      if (v) v.kick = 1;
    }
    pop.position.copyFrom(from);
    pop.intensity = 1.6;
    const hue = f === me ? gun.color : f.look ? Loot.skin(f.look.gun).color : '#ffb35c';
    pop.diffuse = B.Color3.FromHexString(hue);
    tracer(from, end, hue);
    heard('shot', f, f === me ? 0.9 : 0.8, 60);
    for (let i = 0; i < 3; i++)
      chip(
        from,
        V(dir.x + rnd(-0.4, 0.4), rnd(0.2, 0.7), dir.z + rnd(-0.4, 0.4)),
        rnd(0.03, 0.07),
        '#6b5a66',
        0.45,
        -0.6,
      );
    if (wall) {
      burst(end, dir, 6, Math.random() < 0.5 ? '#8a7d92' : '#6a6072');
      const h = holes[holeN++ % holes.length];
      h.position.copyFrom(end);
      h.setEnabled(true);
      heard('puff', { x: to.x, z: to.z }, 0.7, 22);
    }
    if (hit) burst(end, dir, 8, M.TEAM[hit.team], 0.07, 3);
  },
  dry: ({ f }) => heard('dry', f, 1, 10),
  reload({ f, spent }) {
    f.spent = spent;
    if (f === me) cur.show = 0;
  },
  swap({ f }) {
    const fly = f.weapon === 'knife' && Loot.skin(f === me ? purse.knife : f.look?.knife)?.type === 'moth';
    heard(fly ? 'flutter' : f.weapon === 'knife' ? 'ring' : 'open', f, 1, 12);
    if (f === me) {
      cur.draw = 0;
      cur.show = 0;
    }
  },
  swing({ f }) {
    heard('swing', f, f.swing.heavy ? 1.2 : 1, 12);
    if (f === me) cur.show = 0;
  },
  scrape({ to, dir, f }) {
    burst(V(to.x, to.y, to.z), dir, 5, '#ff8a2a', 0.03, 2);
    heard('ring', f, 0.7, 12);
  },
  hurt({ v, by, how, dead }) {
    const blade = how === 'karambit' || how === 'backstab';
    if (blade) {
      heard('cut', v, 1, 16);
      burst(V(v.x, v.y + 1.2, v.z), Sim.dirOf(by.yaw, 0), 8, M.TEAM[v.team], 0.07, 3);
    }
    if (by === me) {
      cur.mark = 0.28;
      $('mark').firstElementChild.style.stroke = dead
        ? '#ff4a1c'
        : how === 'headshot'
          ? '#ffb27a'
          : '#e9dcc3';
      play(dead ? 'kill' : how === 'headshot' ? 'head' : 'hit');
      if (dead && how === 'headshot') play('head');
    }
    if (v === me) {
      cur.hurt = 1;
      cur.from = 1;
      cur.fromA = Math.atan2(by.x - me.x, by.z - me.z);
      play('hurt');
    }
    const w = views.get(v);
    if (w) w.flinch = 1;
  },
  kill({ v, by, how }) {
    if (by === me) {
      if (how === 'headshot') tally.skulls++;
      if (how === 'karambit' || how === 'backstab') tally.claws++;
    }
    feed([
      [by.name, by.team],
      [
        ` ${{ revolver: 'shot', headshot: 'cracked the skull of', karambit: 'carved', backstab: 'gutted' }[how]} `,
      ],
      [v.name, v.team],
    ]);
    heard('soul', v, 1, 26);
    for (let i = 0; i < 16; i++)
      chip(
        V(v.x + rnd(-0.3, 0.3), v.y + rnd(0.3, 1.5), v.z + rnd(-0.3, 0.3)),
        V(rnd(-0.4, 0.4), rnd(0.8, 2.2), rnd(-0.4, 0.4)),
        rnd(0.04, 0.1),
        M.TEAM[v.team],
        rnd(0.9, 1.6),
        -0.5,
      );
    if (v === me) {
      killer = by;
      keys.clear();
      altHeld = false;
    }
  },
  spawn({ f }) {
    if (f === me) {
      yaw = f.yaw;
      pitch = 0;
      killer = null;
      cur.draw = 0;
      cur.show = 0;
      cur.drumTo = 0;
      cur.drum = 0;
    }
  },
  // running is loud, walking is quiet and a crouch makes hardly a sound
  step: ({ f }) => {
    const v = clamp(Math.hypot(f.vx, f.vz) / 6, 0.2) ** 1.5;
    heard('step', f, (f === me ? 0.7 : 1.6) * v, 5 + 9 * v);
  },
  slide({ f }) {
    heard('slide', f, 1, 16);
    for (let i = 0; i < 8; i++)
      chip(
        V(f.x, f.y + 0.05, f.z),
        V(f.vx * 0.3 + rnd(-0.8, 0.8), rnd(0.3, 1.2), f.vz * 0.3 + rnd(-0.8, 0.8)),
        rnd(0.03, 0.08),
        '#6a6072',
        0.5,
        3,
      );
  },
  jump: ({ f }) => heard('step', f, 1, 12),
  land({ f }) {
    heard('thud', f, 1, 14);
    if (f === me) cur.land = 1;
  },
  win({ team }) {
    play('win');
    const pay = Loot.spoils({ kills: me.kills, ...tally, won: team === me.team, level: cfg.level });
    purse.souls += pay.total;
    bank();
    setTimeout(() => {
      if (match.over)
        pause(
          `The ${team ? 'Embers' : 'Graves'} win`,
          `${match.score[0]} to ${match.score[1]}. You got ${me.kills} kill${me.kills === 1 ? '' : 's'} and died ${me.deaths} time${me.deaths === 1 ? '' : 's'}.`,
          pay,
        );
    }, 1600);
  },
};
function drain() {
  for (const e of match.events.splice(0)) on[e.type]?.(e);
}

// ---- Poses -----------------------------------------------------------------
// The flip: swing the cylinder out, dump brass, toss the gun into two backflips while
// a pack of six rounds meets it in the air, catch it, and flick the cylinder shut.
function flipPose(t) {
  const air = clamp((t - R.toss) / (R.catch - R.toss)),
    flying = t > R.toss && t < R.catch,
    done = ease(t, R.catch, R.end - 0.1);
  const tip = ease(t, 0, 0.17) * (1 - ease(t, R.toss - 0.04, R.toss)),
    dip = bump(t, 0.17, R.toss) * 0.03;
  const catchHit = bump(t, R.catch, R.catch + 0.16),
    snap = bump(t, R.ready - 0.1, R.ready + 0.12);
  return {
    flying,
    air,
    y: flying || t <= R.toss ? 4 * air * (1 - air) * 0.175 : 0,
    spin: -(
      tip * 0.95 +
      (t > R.toss - 0.04 ? mix(0.95 * (1 - ease(t, R.toss, R.toss + 0.1)), PI * 4, air) : 0)
    ),
    hand:
      -dip -
      catchHit * 0.055 +
      0.02 * bump(t, R.toss - 0.1, R.toss + 0.1) -
      0.05 * bump(t, R.toss + 0.05, R.catch),
    open: ease(t, 0.03, 0.15) * (1 - ease(t, R.ready - 0.07, R.ready)),
    roll: snap * 0.55 - catchHit * 0.12,
    lift: snap * 0.03,
    done,
  };
}
function poseHands(dt, f, menu) {
  gunHand.setEnabled(true);
  knifeHand.setEnabled(true);
  flip.position.z = 0;
  knife.root.position.set(0, 0, 0);
  knife.root.rotation.y = 0;
  box.root.setEnabled(false);
  soulCache.setEnabled(false);
  gun.idle?.(clock);
  knife.idle?.(clock);
  const isGun = menu || f.weapon === 'gun',
    t = menu ? (cur.fake ?? 9) : f.reloading ? f.rt : 9,
    P = t < R.end ? flipPose(t) : { y: 0, spin: 0, hand: 0, open: 0, roll: 0, lift: 0 };
  cur.draw += dt;
  const draw = menu ? 1 : ease(cur.draw, 0, 0.3),
    aspect = engine.getAspectRatio(cam),
    side = clamp(aspect / 1.6, 0.45, 1);
  const k = cur.kick * cur.kick,
    bx = Math.sin(cur.bob) * 0.008 * cur.bobAmt,
    by = -Math.abs(Math.cos(cur.bob)) * 0.01 * cur.bobAmt,
    breathe = calm ? 0 : Math.sin(clock * 1.7) * 0.0022;
  rig.position.set(bx + cur.swayX * 0.02, by + breathe - cur.land * 0.03 + cur.swayY * 0.02, 0);
  rig.rotation.set(cur.swayY * 0.05 + cur.run * 0.03, cur.swayX * 0.06, -cur.swayX * 0.05 + cur.slide * 0.16);
  gunHold.setEnabled(isGun);
  knifeHold.setEnabled(!isGun);
  if (isGun) {
    let show = 0,
      twirl = 0;
    if (cur.show > 0) {
      const s = 1.5 - cur.show;
      show = bump(s, 0, 1.5);
      twirl = -ease(s, 0.15, 1.2) * PI * 6;
    }
    gunHold.position.set(
      (menu ? 0.2 : 0.155) * side - show * 0.03,
      -0.135 + P.hand + P.lift + k * 0.012 - (1 - draw) * 0.2 + show * 0.05,
      (menu ? 0.42 : 0.4) - k * 0.06 + (P.flying ? 0.07 * Math.sin(P.air * PI) : 0),
    );
    gunHold.rotation.set(
      -k * 0.42 + (1 - draw) * 0.9,
      menu ? -0.62 : -0.045 - show * 0.5,
      P.roll - k * 0.06 + show * 0.25,
    );
    const dr = (1 - draw) * -PI * 2;
    flip.position.y = P.y;
    flip.rotation.x = P.spin + twirl + (menu ? 0 : dr);
    gun.crane.rotation.z = P.open * 1.75;
    gun.hammer.rotation.x = -(menu ? 0 : clamp(f.cool / 0.35)) * 0.7;
    cur.drum += (cur.drumTo - cur.drum) * (1 - Math.exp(-(t < 9 ? 7 : 22) * dt));
    gun.drum.rotation.z = -cur.drum;
    const full = menu || !f.reloading ? 6 : t < R.eject ? 6 : t < R.fill ? 0 : 6;
    gun.rounds.forEach((r, i) => r.setEnabled(t < 9 && t >= R.eject && t < R.fill ? false : i < full));
    gunHand.position.y = -0.045;
    flash.setEnabled(cur.flash > 0);
    // The other hand lobs the fresh rounds up from below.
    const go = t > 0.24 && t < R.fill + 0.32;
    offHand.setEnabled(go);
    pack.setEnabled(t > 0.24 && t < R.fill);
    if (go) {
      const u = clamp((t - 0.24) / (R.fill - 0.24)),
        up = ease(t, 0.24, 0.46) * (1 - ease(t, 0.5, R.fill + 0.3)),
        gx = gunHold.position.x,
        gy = gunHold.position.y;
      offHand.position.set(gx - 0.17, gy - 0.3 + up * 0.22, 0.4);
      offHand.rotation.set(-0.5, 0.5, 0.7);
      const w = ease(u, 0.3, 1),
        hx = gx - 0.15,
        hy = gy - 0.24 + up * 0.22;
      pack.position.set(mix(hx, gx, w), mix(hy, gy + P.y + 0.03, w) + Math.sin(w * PI) * 0.05, 0.42);
      pack.rotation.set(-1.2 + w * 5, 0.4, w * 5);
    }
  } else {
    offHand.setEnabled(false);
    pack.setEnabled(false);
    flash.setEnabled(false);
    let px = 0.15 * side,
      py = -0.08,
      pz = 0.36,
      rx = knife.fly ? 0.34 : -0.55,
      ry = knife.fly ? -0.5 : -0.85,
      rz = knife.fly ? 0.3 : 0.35,
      spin = (1 - draw) * PI * 4;
    if (cur.show > 0) {
      const s = 1.8 - cur.show,
        a = bump(s, 0, 1.8);
      spin = ease(s, 0.1, 1.5) * PI * 8;
      px -= a * 0.05;
      py += a * 0.04;
      ry -= a * 0.5;
    }
    if (knife.fly)
      spin =
        cur.show > 0
          ? knife.fly('show', (1.8 - cur.show) / 1.6)
          : knife.fly(cur.draw < 0.42 ? 'draw' : 'rest', cur.draw / 0.42);
    if (f.swing) {
      const s = f.swing.t,
        h = f.swing.heavy;
      if (h) {
        const w = ease(s, 0, 0.2) * (1 - ease(s, 0.24, 0.34)),
          hit = ease(s, 0.22, 0.34) * (1 - ease(s, 0.42, 0.82));
        px += w * 0.06 - hit * 0.12;
        py += w * 0.13 - hit * 0.04;
        pz += -w * 0.1 + hit * 0.2;
        rx += knife.fly ? -w * 0.45 + hit * 0.55 : -w * 0.8 + hit * 1.2;
        ry += hit * 0.5;
      } else {
        const d = f.swing.side ? 1 : -1,
          w = ease(s, 0, 0.07) * (1 - ease(s, 0.07, 0.17)),
          hit = ease(s, 0.07, 0.18) * (1 - ease(s, 0.2, 0.42));
        px += d * w * 0.12 - hit * (d > 0 ? 0.24 : 0.05);
        py += w * 0.05 + hit * 0.02 * d;
        pz += hit * 0.13;
        ry += w * d * 0.6 - hit * d * 0.9;
        rz += hit * d * 1.0;
        rx += hit * 0.35;
      }
    }
    knifeHold.position.set(px, py - (1 - draw) * 0.14, pz);
    knifeHold.rotation.set(rx, ry, rz);
    knife.root.rotation.x = spin;
  }
}
// Bots pick the weapon look that the fewest others are carrying, so a full yard shows them all.
function spare(kind) {
  const n = id => match.fighters.filter(f => f.look && f.look[kind] === id).length + Math.random() * 0.9;
  return Loot.SKINS.filter(s => s.kind === kind)
    .map(s => [n(s.id), s.id])
    .sort((a, b) => a[0] - b[0])[0][1];
}
function poseFighter(f, dt, a) {
  let v = views.get(f);
  if (!v) {
    v = M.fighter(scene, mats, f.team);
    f.look ||= { gun: spare('gun'), knife: spare('knife') };
    v.gun = Skins.carry(f.look.gun, scene, mats, v.spin, Loot.skin(f.look.gun).color);
    v.gun.scaling.setAll(1.3);
    v.knife = Skins.carry(f.look.knife, scene, mats, v.hand, Loot.skin(f.look.knife).color);
    v.knife.scaling.setAll(1.7);
    v.knife.rotation.x = Loot.skin(f.look.knife).type === 'moth' ? 1.0 : 0.3; // a butterfly knife points ahead
    v.kick = v.flinch = 0;
    views.set(f, v);
    for (const m of v.root.getChildMeshes()) if (m.name !== 'marker') gfx.cast(m);
  }
  const x = mix(f.px, f.x, a),
    z = mix(f.pz, f.z, a);
  v.root.position.set(x, mix(f.py, f.y, a), z);
  v.root.rotation.y = f.yaw;
  v.fall = f.alive ? 0 : Math.min(1, v.fall + dt * 2.6);
  const fall = v.fall * v.fall;
  v.body.rotation.x = (-fall * PI) / 2;
  const low = mix(f.pcrouch, f.crouch, a) * (1 - fall);
  v.lean = mix(v.lean || 0, f.slide > 0 ? 1 : 0, 1 - Math.exp(-14 * dt));
  v.body.position.y = fall * 0.14 - low * Sim.DROP;
  v.body.rotation.x -= v.lean * 0.3 * (1 - fall);
  v.root.setEnabled(f.alive || f.respawn > 0.4);
  v.marker.setEnabled(f.alive && f.team === 0);
  const s = Math.sin(f.yaw),
    c = Math.cos(f.yaw),
    fwd = f.vx * s + f.vz * c,
    spd = Math.hypot(f.vx, f.vz);
  v.phase += dt * spd * 1.9 * (fwd < -0.5 ? -1 : 1);
  const sw = Math.sin(v.phase) * clamp(spd / 5) * 0.75 * (1 - fall);
  v.legs[0].rotation.x = f.grounded ? sw : 0.5;
  v.legs[1].rotation.x = f.grounded ? -sw : -0.3;
  // down on one knee, or both feet out in front for a slide
  v.legs[0].rotation.x = mix(v.legs[0].rotation.x, mix(-1.35 + sw * 0.4, -1.2, v.lean), low);
  v.legs[1].rotation.x = mix(v.legs[1].rotation.x, mix(1.35 - sw * 0.4, -1.45, v.lean), low);
  v.kick *= Math.exp(-9 * dt);
  v.flinch *= Math.exp(-8 * dt);
  v.head.rotation.x = f.pitch * 0.7 - v.flinch * 0.4;
  const isGun = f.weapon === 'gun',
    P = f.reloading ? flipPose(f.rt) : null;
  v.gun.setEnabled(isGun);
  v.knife.setEnabled(!isGun);
  let arm = f.pitch - v.kick * 0.5 + (P ? 0.35 : 0) + fall * 1.2,
    turn = -0.22;
  if (f.swing) {
    const h = bump(f.swing.t, 0, 0.4);
    arm -= h * 0.5;
    turn -= h * 1.1;
  }
  v.arms[1].rotation.set(arm, turn, 0);
  v.arms[0].rotation.set(isGun && !P ? arm + 0.12 : 0.9 + sw * 0.4, isGun && !P ? 0.55 : 0.1, 0);
  v.spin.rotation.x = P ? P.spin : 0;
  v.spin.position.y = P ? P.y * 2.4 : 0;
}

// ---- Input -----------------------------------------------------------------
function pause(title, text, pay) {
  $('spoils').hidden = !pay;
  if (pay) {
    $('spoilRows').replaceChildren(
      ...pay.rows.flatMap(([a, b]) => {
        const t = document.createElement('dt'),
          d = document.createElement('dd');
        t.textContent = a;
        d.textContent = (b < 0 ? '−' : '+') + Math.abs(b);
        return [t, d];
      }),
    );
    $('spoilSum').textContent = pay.total;
  }
  playing = false;
  keys.clear();
  altHeld = false;
  once.fire = once.alt = 0;
  $('menu').hidden = false;
  $('hud').hidden = true;
  $('hint').hidden = true;
  if (document.pointerLockElement) document.exitPointerLock();
  freeLook = false;
  canvas.style.cursor = '';
  $('title').textContent = title || 'Paused';
  $('lead').textContent = text || 'The dead can wait.';
  $('play').textContent = match.over ? 'Play again' : 'Resume';
  $('play').focus({ preventScroll: true });
}
function begin() {
  play('bell');
  if (match.over) {
    match.reset();
    tally.skulls = tally.claws = 0;
  }
  view = 'menu';
  $('armory').hidden = true;
  $('prize').hidden = true;
  dress();
  drain();
  playing = true;
  $('menu').hidden = true;
  $('hud').hidden = false;
  $('note').hidden = true;
  canvas.focus();
  yaw = me.yaw;
  pitch = me.pitch;
  acc = 0;
  cur.fake = null;
  bots();
}
const refused = () => {
  // no mouse lock here: steer with the plain cursor instead, hidden
  if (locked || playing) return;
  if (everLocked) {
    $('note').textContent = 'The browser needs a second before it takes the mouse again. Click once more.';
    $('note').hidden = false;
    return;
  }
  begin();
  freeLook = true;
  canvas.style.cursor = 'none';
  edge = 0;
  feed([['Mouse lock is off here. Push the mouse all the way to one side to keep turning.']]);
};
// On Windows and Linux, Ctrl+W closes the tab. Chrome and Edge hand such keys to a page only in full screen,
// so the game plays in full screen there unless it is switched off in the menu. C always crouches too.
const isMac = /Mac|iPhone|iPad/.test(navigator.platform),
  canFill =
    !isMac &&
    !!navigator.keyboard?.lock &&
    document.fullscreenEnabled &&
    !/CollectorsDemiseDesktop/.test(navigator.userAgent);
function fillScreen() {
  if (document.fullscreenElement) return;
  document.documentElement
    .requestFullscreen()
    .then(() => navigator.keyboard.lock(['KeyW', 'KeyN', 'KeyT', 'KeyR']))
    .catch(() => {});
}
$('play').onclick = () => {
  wake();
  $('note').hidden = true;
  if (!canvas.requestPointerLock) return refused();
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(refused);
    if (canFill && cfg.full) fillScreen();
  } catch {
    refused();
  }
};
document.addEventListener('pointerlockerror', refused);
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === canvas;
  if (now) {
    locked = everLocked = true;
    begin();
  } else {
    locked = false;
    if (playing && !freeLook) pause();
  }
});
let edge = 0;
document.addEventListener('mousemove', e => {
  if (!playing || !me.alive) return;
  if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
  const s = 0.0022 * cfg.sens;
  yaw += e.movementX * s;
  pitch = clamp(pitch + e.movementY * s, -1.5, 1.5);
  cur.swayX = clamp(cur.swayX - e.movementX * 0.004, -1, 1);
  cur.swayY = clamp(cur.swayY - e.movementY * 0.004, -1, 1);
  if (freeLook) {
    // at the side of the window the view keeps turning, until the mouse moves back the other way
    const side = e.clientX < innerWidth * 0.03 ? -1 : e.clientX > innerWidth * 0.97 ? 1 : 0;
    edge = e.movementX * side < 0 ? 0 : side;
  }
});
canvas.addEventListener('mousedown', e => {
  if (!playing) return;
  e.preventDefault();
  if (e.button === 0) once.fire = clock + 0.16;
  if (e.button === 2) {
    altHeld = true;
    once.alt = clock + 0.16;
  }
});
addEventListener('mouseup', e => {
  if (e.button === 2) altHeld = false;
});
addEventListener('contextmenu', e => {
  if (playing) e.preventDefault();
});
let wheelAt = 0;
const swap = () => {
  once.weapon = me.weapon === 'gun' ? 'knife' : 'gun';
};
addEventListener(
  'wheel',
  e => {
    if (playing && clock - wheelAt > 0.25 && Math.abs(e.deltaY) > 3) {
      wheelAt = clock;
      swap();
    }
  },
  { passive: true },
);
addEventListener('keydown', e => {
  if (!playing) return;
  const c = e.code;
  if (e.ctrlKey && !e.metaKey) e.preventDefault(); // Ctrl is crouch here, not a shortcut
  if (c === 'Tab' || c === 'Space' || c.startsWith('Arrow') || c === 'Quote' || c === 'Slash')
    e.preventDefault();
  if (e.repeat) return;
  keys.add(c);
  if (c === 'KeyR') once.reload = true;
  if (c === 'Digit1') once.weapon = 'gun';
  if (c === 'Digit2' || c === 'Digit3') once.weapon = 'knife';
  if (c === 'KeyQ') swap();
  if (c === 'KeyF' && !me.reloading && !me.swing && cur.show <= 0) {
    cur.show = me.weapon === 'gun' ? 1.5 : 1.8;
    play('whoosh', 0.8);
    if (me.weapon === 'knife') play(knife.fly ? 'flourish' : 'ring', 0.7);
  }
  if (c === 'KeyB') addBot(1);
  if (c === 'KeyN' && match.fighters.filter(f => f.team === 0).length < Sim.MAX_PER_TEAM) addBot(0);
  if (c === 'Tab') {
    board();
    $('board').hidden = false;
  }
  if (c === 'Escape' && freeLook) pause();
});
addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'Tab') $('board').hidden = true;
});
addEventListener('blur', () => {
  keys.clear();
  altHeld = false;
  if (playing && freeLook) pause();
});
// Ctrl+W can't be blocked by a page. If it does get through while you crouch, the browser asks first.
addEventListener('beforeunload', e => {
  if (playing && (keys.has('ControlLeft') || keys.has('ControlRight'))) e.preventDefault();
});
const input = new Map();
function myInput() {
  const k = (...c) => (c.some(x => keys.has(x)) ? 1 : 0),
    i = {
      mx: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
      mz: k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'),
      jump: keys.has('Space'),
      run: !!k('ShiftLeft', 'ShiftRight'),
      crouch: !!k('ControlLeft', 'ControlRight', 'KeyC'),
      fire: once.fire > clock,
      alt: altHeld || once.alt > clock,
      reload: once.reload,
      weapon: once.weapon,
      yaw,
      pitch,
    };
  once.reload = false;
  once.weapon = null;
  return i;
}

// ---- Frame -----------------------------------------------------------------
function frame(dt) {
  clock += dt;
  if (playing) {
    if (edge && freeLook) yaw += edge * 2.4 * dt;
    acc = Math.min(acc + dt, 0.1);
    while (acc >= Sim.TICK) {
      acc -= Sim.TICK;
      const before = new Map(match.fighters.map(f => [f, f.reloading ? f.rt : null])),
        y0 = me.y,
        ammo = me.ammo,
        sw = me.swing;
      input.set(me, myInput());
      match.tick(input);
      if (me.ammo < ammo || me.swing !== sw || me.reloading) once.fire = once.alt = 0;
      if (me.grounded && Math.abs(me.y - y0) > 0.2 && Math.abs(me.y - y0) < 0.6) {
        cur.stepY += y0 - me.y;
        me.py = me.y;
      }
      for (const [f, a] of before) if (a !== null && f.rt > a) beat(f, a, f.rt);
      drain();
    }
  } else {
    // the menu shows the reload on a loop
    if (view !== 'menu') cur.fake = null;
    else if (cur.fake === null) {
      cur.fakeWait -= dt;
      if (cur.fakeWait <= 0 && !calm) {
        cur.fake = 0;
      }
    } else {
      const a = cur.fake;
      cur.fake += dt;
      if (a < R.eject && cur.fake >= R.eject) shellsOut(me, 6);
      if (a < R.ready && cur.fake >= R.ready) cur.drumTo += PI * 6;
      if (cur.fake > R.end) {
        cur.fake = null;
        cur.fakeWait = 2.2;
      }
    }
  }
  const a = playing ? acc / Sim.TICK : 1,
    fade = (k, r) => {
      cur[k] *= Math.exp(-r * dt);
    };
  fade('kick', 11);
  fade('swayX', 9);
  fade('swayY', 9);
  fade('land', 8);
  fade('punch', 13);
  fade('stepY', 14);
  fade('hurt', 2.2);
  fade('from', 1.6);
  cur.flash -= dt;
  cur.mark -= dt;
  cur.show = Math.max(0, cur.show - dt);
  pop.intensity = Math.max(0, pop.intensity - dt * 26);
  const ends = (k, on, r) =>
    (cur[k] += ((on && playing && me.alive ? 1 : 0) - cur[k]) * (1 - Math.exp(-r * dt)));
  ends('slide', me.slide > 0, 11);
  ends('run', me.grounded && me.crouch < 0.5 && Math.hypot(me.vx, me.vz) > 5, 8);
  cam.fov = 1.18 + (calm ? 0 : cur.slide * 0.1 + cur.run * 0.04);
  const spd = Math.hypot(me.vx, me.vz),
    run = playing && me.grounded ? clamp(spd / 6) : 0;
  cur.bobAmt += (run - cur.bobAmt) * (1 - Math.exp(-9 * dt));
  cur.bob += dt * spd * 1.55;
  if (playing || (match.over && view === 'menu')) {
    if (me.alive) {
      cam.position.set(
        mix(me.px, me.x, a),
        mix(me.py, me.y, a) +
          Sim.EYE -
          Sim.DROP * mix(me.pcrouch, me.crouch, a) +
          cur.stepY -
          cur.land * 0.07 -
          (calm ? 0 : Math.abs(Math.cos(cur.bob)) * 0.022 * cur.bobAmt),
        mix(me.pz, me.z, a),
      );
      cam.rotation.set(
        pitch - me.kick + cur.punch * 0.012,
        yaw,
        cur.hurt * 0.02 + (calm ? 0 : cur.slide * 0.045),
      );
    } else {
      const u = clamp((2.5 - me.respawn) * 3);
      cam.position.y += (me.y + 0.45 - cam.position.y) * (1 - Math.exp(-9 * dt));
      if (killer) {
        const want = Math.atan2(killer.x - me.x, killer.z - me.z);
        yaw += Sim.angle(want - yaw) * (1 - Math.exp(-5 * dt));
      }
      cam.rotation.set(-0.12 * u, yaw, 0.32 * u);
    }
  } else {
    cam.position.set(-15.2, 1.6, -1.6);
    cam.rotation.set(-0.13, 1.25 + (calm ? 0 : Math.sin(clock * 0.25) * 0.03), 0);
  }
  rig.setEnabled(!playing || me.alive);
  if (rig.isEnabled()) {
    if (!playing && view !== 'menu') stage(dt);
    else poseHands(dt, me, !playing);
  }
  for (const f of match.fighters) if (f !== me) poseFighter(f, dt, a);
  debris(dt);
  burn(dt);
  if (playing) hud();
  scene.render();
}
let shown = '';
function hud() {
  const spread = 5 + Math.hypot(me.vx, me.vz) * 0.9 + (me.grounded ? 0 : 10) + me.kick * 160;
  $('cross').style.setProperty('--g', spread.toFixed(1) + 'px');
  $('cross').style.visibility = me.alive && !me.reloading ? '' : 'hidden';
  $('mark').style.opacity = clamp(cur.mark / 0.15);
  $('mark').style.transform = `scale(${1 + Math.max(0, cur.mark - 0.15) * 3})`;
  $('red').style.opacity = me.alive ? Math.max(cur.hurt * 0.8, (1 - me.hp / 100) * 0.45) : 0.8;
  $('from').style.opacity = clamp(cur.from * 1.4);
  $('from').style.transform = `rotate(${cur.fromA - yaw}rad)`;
  $('drum').setAttribute('transform', `rotate(${((-cur.drum * 180) / PI).toFixed(1)})`);
  const empty = me.reloading && me.rt >= R.eject && me.rt < R.fill,
    n = me.reloading && me.rt >= R.fill ? 6 : empty ? 0 : me.ammo,
    line = [Math.ceil(me.hp), n, me.weapon, ...match.score, me.alive ? '' : Math.ceil(me.respawn)].join();
  if (line === shown) return;
  shown = line;
  $('bar').firstElementChild.style.width = me.hp + '%';
  $('s0').textContent = match.score[0];
  $('s1').textContent = match.score[1];
  chamber.forEach((c, i) => c.setAttribute('fill', i >= 6 - n ? '#ff6a2a' : '#1a0b12'));
  $('ammo').style.display = me.weapon === 'gun' ? '' : 'none';
  $('blade').hidden = me.weapon === 'gun';
  $('blade').textContent = Loot.TYPES[Loot.skin(purse.knife).type];
  if (!me.alive) {
    $('hint').hidden = false;
    $('hint').textContent =
      `${killer ? killer.name + ' reaped you. ' : ''}You rise in ${Math.max(1, Math.ceil(me.respawn))}`;
  } else {
    $('hint').hidden = true;
    bots();
  }
  if (!$('board').hidden) board();
}

// ---- Souls, armory and loot boxes ------------------------------------------
const purse = { souls: 0, owned: [...Loot.STARTERS], gun: 'hell', knife: 'claw', gift: 1 }; // gift: one free box to start
try {
  const s = JSON.parse(localStorage.getItem('gravesix'));
  if (s) {
    purse.souls = Math.max(0, s.souls | 0);
    purse.gift = s.gift ? 1 : 0;
    purse.owned = [...new Set([...Loot.STARTERS, ...(Array.isArray(s.owned) ? s.owned : [])])].filter(
      Loot.skin,
    );
    for (const k of ['gun', 'knife'])
      if (purse.owned.includes(s[k]) && Loot.skin(s[k]).kind === k) purse[k] = s[k];
  }
} catch {}
const bank = () => {
  try {
    localStorage.setItem('gravesix', JSON.stringify(purse));
  } catch {}
  wealth();
};
const dress = () => {
  wear(purse.gun);
  wear(purse.knife);
};
const TIER = {
  starter: ['Starter', '#b3a090'],
  rare: ['Rare', '#6fb4ff'],
  epic: ['Epic', '#d08bff'],
  legendary: ['Legendary', '#ffb52e'],
  souls: ['Souls', '#9be8b6'],
};
let view = 'menu',
  look = purse.gun,
  turn = 0,
  spun = 9,
  prize = null,
  dragging = false;
function wealth() {
  for (const el of document.querySelectorAll('.souls')) el.textContent = purse.souls;
  const none = !Loot.missing(purse.owned).length,
    can = !none && (purse.gift || purse.souls >= Loot.PRICE),
    label = none
      ? 'You own every skin'
      : purse.gift
        ? 'Open a loot box (first one free)'
        : `Open a loot box (${Loot.PRICE} souls)`;
  for (const id of ['openBox', 'again']) {
    $(id).disabled = !can;
    $(id).textContent = id === 'again' && can ? label.replace('a loot box', 'another') : label;
  }
  $('short').textContent = none
    ? ''
    : can
      ? ''
      : `${Loot.PRICE - purse.souls} more souls to go. Finish a match to earn them.`;
}
function racks() {
  for (const type of Object.keys(Loot.TYPES))
    $(type + 'Rack').replaceChildren(
      ...Loot.SKINS.filter(s => s.type === type).map(s => {
        const kind = s.kind,
          b = document.createElement('button'),
          n = document.createElement('b'),
          t = document.createElement('small'),
          have = purse.owned.includes(s.id);
        n.textContent = s.name;
        t.textContent =
          purse[kind] === s.id
            ? `${TIER[s.tier][0]}, in hand`
            : have
              ? `${TIER[s.tier][0]}, click to use`
              : `${TIER[s.tier][0]}, not found yet`;
        t.style.color = TIER[s.tier][1];
        b.id = 'skin-' + s.id;
        b.append(n, t);
        b.setAttribute('aria-pressed', purse[kind] === s.id);
        b.className = (have ? '' : 'locked ') + (look === s.id ? 'seen' : '');
        b.onclick = () => {
          choose(s.id);
          $('skin-' + s.id).focus({ preventScroll: true });
        };
        return b;
      }),
    );
  $('about').textContent = Loot.skin(look).about;
}
function choose(id) {
  const s = Loot.skin(id);
  look = id;
  spun = 0;
  wake();
  play(s.kind === 'gun' ? 'whoosh' : s.type === 'moth' ? 'flourish' : 'ring', 0.7);
  if (purse.owned.includes(id) && purse[s.kind] !== id) {
    purse[s.kind] = id;
    bank();
  }
  dress();
  wear(id);
  racks();
}
function armory(id) {
  view = 'armory';
  prize = null;
  $('menu').hidden = true;
  $('prize').hidden = true;
  $('armory').hidden = false;
  look = id || look;
  turn = 0;
  spun = 9;
  dress();
  wear(look);
  racks();
  wealth();
  $('armory').scrollTop = 0;
}
function leave() {
  view = 'menu';
  prize = null;
  $('armory').hidden = true;
  $('prize').hidden = true;
  $('menu').hidden = false;
  dress();
  cur.fakeWait = 0.6;
  $('toArmory').focus({ preventScroll: true });
}
function openBox() {
  if (!Loot.missing(purse.owned).length || !(purse.gift || purse.souls >= Loot.PRICE)) return;
  if (purse.gift) purse.gift = 0;
  else purse.souls -= Loot.PRICE;
  const got = Loot.roll(purse.owned);
  if (got.skin) purse.owned.push(got.skin.id);
  else purse.souls += got.souls;
  bank();
  wake();
  prize = { ...got, t: calm ? 1.5 : 0, burst: false, told: false, tier: got.skin ? got.skin.tier : 'souls' };
  view = 'opening';
  $('armory').hidden = true;
  turn = -1.45;
  $('prize').hidden = true;
  if (got.skin) {
    look = got.skin.id;
    wear(look);
  }
  prize.color = got.skin?.tier === 'legendary' ? '#ffb52e' : got.skin ? got.skin.color : '#5fe39a';
  box.heart.material = neon(prize.color);
  box.heart.shine = neon(prize.color).emissiveColor.asArray();
  play('drop');
}
function reveal() {
  prize.told = true;
  const s = prize.skin,
    [name, color] = TIER[prize.tier];
  $('prizeTier').textContent = s ? `${name} ${Loot.TYPES[s.type].toLowerCase()}` : 'Soul cache';
  $('prizeTier').style.color = color;
  $('prizeName').textContent = s ? s.name : `${prize.souls} souls`;
  $('prizeAbout').textContent = s ? s.about : 'No skin this time. The souls are yours to spend.';
  $('use').hidden = !s;
  $('use').textContent = 'Use it';
  $('use').disabled = false;
  $('prize').hidden = false;
  wealth();
  (s ? $('use') : $('back2')).focus({ preventScroll: true });
}
// Shows one weapon turning in the free part of the screen, or plays the box opening.
function stage(dt) {
  const W = innerWidth,
    H = innerHeight,
    open = view === 'opening',
    tall = W < 640,
    panel = open || tall ? 0 : Math.min(430, W),
    f = Math.tan(cam.fov / 2),
    asp = W / H,
    s = Loot.skin(look),
    isGun = s.kind === 'gun';
  const free = ((W - panel) / W) * 2 * f * asp,
    z = clamp((isGun ? 0.56 : 0.34) / free, isGun ? 0.5 : open ? 0.56 : 0.34, 1.4),
    cx = (panel / W) * f * asp * z,
    cy = (tall && !open ? 0.5 : open ? (isGun ? 0.22 : 0.34) : 0.02) * f * z;
  turn += dragging ? 0 : dt * 0.55;
  spun += dt;
  rig.position.set(0, 0, 0);
  rig.rotation.set(0, 0, 0);
  offHand.setEnabled(false);
  pack.setEnabled(false);
  gunHand.setEnabled(false);
  knifeHand.setEnabled(false);
  flash.setEnabled(false);
  gun.idle?.(clock);
  knife.idle?.(clock);
  let show = !open || !!prize.skin,
    rise = 1,
    whirl = 0;
  if (open) {
    const p = prize,
      was = p.t;
    p.t += dt;
    const t = p.t,
      shake = calm ? 0 : ease(t, 0.45, 1.4) * (t < 1.5 ? 1 : 0);
    for (const k of [0.55, 0.8, 1.0, 1.15, 1.27, 1.37]) if (was < k && t >= k) play('rattle', 0.5 + k * 0.4);
    if (!p.burst && t >= 1.5) {
      p.burst = true;
      play('burst');
      play(p.tier === 'souls' ? 'soul' : 'bell', p.tier === 'legendary' ? 1.3 : 0.8);
      if (p.tier === 'legendary') play('win', 0.8);
      box.root.computeWorldMatrix(true);
      const o = box.root.getAbsolutePosition();
      pop.diffuse = B.Color3.FromHexString(p.color);
      pop.position.copyFrom(o);
      pop.intensity = 3;
      if (!calm)
        for (let i = 0; i < (p.tier === 'legendary' ? 64 : 36); i++)
          chip(
            o,
            V(rnd(-0.7, 0.7), rnd(0.4, 1.7), rnd(-0.7, 0.7)),
            rnd(0.008, 0.026),
            i % 3 ? p.color : '#fff4e0',
            rnd(0.7, 1.7),
            0.9,
          );
    }
    box.root.setEnabled(t < 2.9);
    box.root.position.set(
      Math.sin(t * 61) * 0.007 * shake,
      (1 - ease(t, 0, 0.3)) * 0.5 - 0.1 - ease(t, 2, 2.9) * 0.6 + Math.abs(Math.sin(t * 43)) * 0.01 * shake,
      0.62,
    );
    box.root.rotation.set(-0.3, 0.28 + Math.sin(t * 47) * 0.05 * shake, Math.sin(t * 53) * 0.07 * shake);
    box.lid.rotation.x = ease(t, 1.47, 1.66) * 2;
    box.heart.setEnabled(t > 1.47);
    rise = ease(t, 1.52, 2.3);
    whirl = (1 - ease(t, 1.52, 2.7)) * PI * 6;
    show = show && t > 1.52;
    if (!p.told && t > 2.35) reveal();
    soulCache.setEnabled(!p.skin && t > 1.52);
    soulCache.position.set(0, mix(-0.12, 0.04, rise), 0.5);
    soulCache.rotation.y = turn * 2 + whirl;
    soulCache.scaling.setAll(0.3 + rise * 0.7 + (calm ? 0 : Math.sin(clock * 5) * 0.03));
  } else {
    box.root.setEnabled(false);
    soulCache.setEnabled(false);
  }
  gunHold.setEnabled(show && isGun);
  knifeHold.setEnabled(show && !isGun);
  const hold = isGun ? gunHold : knifeHold,
    y = mix(-0.2, cy, rise),
    spin = calm ? 0 : ease(spun, 0, 0.8) * PI * 4;
  hold.position.set(cx, y, z);
  hold.rotation.set(-0.12, (isGun ? -1.25 : -1.0) + turn + whirl, 0);
  if (isGun) {
    flip.position.set(0, 0, -0.14);
    flip.rotation.x = -spin;
    gun.crane.rotation.z = 0;
    gun.hammer.rotation.x = 0;
    gun.drum.rotation.z = -clock * 0.5;
    gun.rounds.forEach(r => r.setEnabled(true));
  } else {
    knife.root.position.set(0, knife.fly ? 0 : 0.075, knife.fly ? 0 : -0.04);
    knife.root.rotation.x = knife.fly ? knife.fly(calm || spun > 1.6 ? 'rest' : 'show', spun / 1.6) : spin;
  }
}
$('toArmory').onclick = () => {
  wake();
  armory(purse.gun);
};
$('back').onclick = leave;
$('back2').onclick = () => armory(look);
$('openBox').onclick = $('again').onclick = openBox;
$('use').onclick = () => {
  const s = prize?.skin;
  if (!s) return;
  purse[s.kind] = s.id;
  bank();
  play('snap');
  spun = 0;
  $('use').textContent = 'In your hand';
  $('use').disabled = true;
  $('back2').focus({ preventScroll: true });
};
addEventListener('keydown', e => {
  if (playing || view === 'menu') return;
  if (view === 'opening' && !prize.told) {
    if (['Escape', 'Enter', 'Space'].includes(e.code)) {
      e.preventDefault();
      if (prize.t < 1.45) prize.t = 1.45;
    }
  } else if (e.code === 'Escape') view === 'opening' ? armory(look) : leave();
});
canvas.addEventListener('pointerdown', e => {
  if (playing || view === 'menu') return;
  if (view === 'opening' && !prize.told) {
    if (prize.t < 1.45) prize.t = 1.45;
    return;
  }
  dragging = true;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (dragging) turn -= e.movementX * 0.01;
});
for (const n of ['pointerup', 'pointercancel'])
  canvas.addEventListener(n, () => {
    dragging = false;
  });

// ---- Menu, saved settings, start -------------------------------------------
$('add1').onclick = () => {
  wake();
  addBot(1);
};
$('add0').onclick = () => {
  wake();
  addBot(0);
};
$('del1').onclick = () => removeBot(1);
$('del0').onclick = () => removeBot(0);
$('restart').onclick = () => {
  match.reset();
  tally.skulls = tally.claws = 0;
  $('spoils').hidden = true;
  drain();
  $('title').textContent = 'Grave Six';
  $('lead').textContent = 'Fresh match, scores at zero.';
  $('play').textContent = 'Play';
};
const save = () => {
  try {
    localStorage.setItem('flipsix', JSON.stringify(cfg));
  } catch {}
};
const apply = () => {
  $('sens').value = cfg.sens;
  $('vol').value = cfg.vol;
  $('level').value = cfg.level;
  $('full').checked = cfg.full;
  $('fps').checked = cfg.fps;
  $('rate').hidden = !cfg.fps;
  if (gfx.level !== cfg.gfx) cfg.gfx = gfx.set(cfg.gfx);
  levels();
  $('fullRow').hidden = !canFill;
  match.level = cfg.level;
  setVolume(cfg.vol);
};
// ---- Settings panel
function levels() {
  $('gfx').replaceChildren(
    ...Object.entries(GFX).map(([id, L]) => {
      const b = document.createElement('button'),
        n = document.createElement('b'),
        t = document.createElement('small');
      n.textContent = L.name;
      t.textContent = L.about;
      b.append(n, t);
      b.id = 'gfx-' + id;
      b.setAttribute('aria-pressed', id === cfg.gfx);
      b.onclick = () => {
        cfg.gfx = gfx.set(id);
        save();
        levels();
        $('gfx-' + cfg.gfx).focus({ preventScroll: true });
      };
      return b;
    }),
  );
}
function settings(open) {
  $('settings').hidden = !open;
  $('menu').hidden = open;
  $(open ? 'gfx-' + cfg.gfx : 'toSettings').focus({ preventScroll: true });
}
$('toSettings').onclick = () => settings(true);
$('backSet').onclick = () => settings(false);
addEventListener('keydown', e => {
  if (e.code === 'Escape' && !$('settings').hidden) settings(false);
});
$('fps').onchange = e => {
  cfg.fps = e.target.checked;
  $('rate').hidden = !cfg.fps;
  save();
};
$('full').onchange = e => {
  cfg.full = e.target.checked;
  save();
};
$('sens').oninput = e => {
  cfg.sens = +e.target.value;
  save();
};
$('vol').oninput = e => {
  cfg.vol = +e.target.value;
  setVolume(cfg.vol);
  save();
};
$('level').onchange = e => {
  cfg.level = match.level = e.target.value;
  save();
};
try {
  const s = JSON.parse(localStorage.getItem('flipsix')) || {};
  if (s.sens > 0) cfg.sens = s.sens;
  if (s.vol >= 0) cfg.vol = s.vol;
  if (Sim.LEVELS[s.level]) cfg.level = s.level;
  if (s.full === false) cfg.full = false;
  if (GFX[s.gfx]) cfg.gfx = s.gfx;
  cfg.fps = s.fps === true;
} catch {}
const count = t => match.fighters.filter(f => f.bot && f.team === t).length;
window.claude?.hot?.snapshot(() => ({
  bots: [count(0), count(1)],
  score: match.score,
  kills: me.kills,
  deaths: me.deaths,
  tally,
}));
function start(d) {
  dress();
  wealth();
  apply();
  if (Array.isArray(d?.bots)) {
    d.bots.forEach((n, t) => {
      for (let i = 0; i < n; i++) match.addBot(t);
    });
    if (Array.isArray(d.score) && Math.max(...d.score) < Sim.WIN) match.score = d.score;
    me.kills = d.kills | 0;
    me.deaths = d.deaths | 0;
    tally.skulls = d.tally?.skulls | 0;
    tally.claws = d.tally?.claws | 0;
  }
  drain();
  bots();
  $('play').disabled = false;
  $('play').textContent = 'Play';
  if (matchMedia('(hover: none) and (pointer: coarse)').matches) {
    $('note').textContent = 'Grave Six needs a mouse and keyboard. Open it on a computer to play.';
    $('note').hidden = false;
  }
  let frames = 0,
    sum = 0,
    told = false;
  if (!window.__still)
    engine.runRenderLoop(() => {
      const ms = engine.getDeltaTime();
      frame(Math.min(ms / 1000, 0.1));
      frames++;
      sum += ms;
      if (frames < 60) return;
      if (cfg.fps) $('rate').textContent = `${Math.round((frames * 1000) / sum)} fps`;
      // under about 40 frames a second: lower the resolution, and if that isn't enough, say what will help
      if (playing && sum / frames > 25 && gfx.ease() && !told && cfg.gfx !== 'low') {
        told = true;
        feed([['Running slowly. Try a lower graphics level in Settings.']]);
      }
      frames = sum = 0;
    });
}
new ResizeObserver(() => engine.resize()).observe(canvas);
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
window.flipSix = {
  gfx,
  purse,
  openBox,
  stage,
  armory,
  choose,
  prizeState: () => prize,
  match,
  me,
  frame,
  cur,
  once,
  scene,
  begin,
  pause,
  look: (y, p) => {
    yaw = y;
    pitch = p;
  },
};
