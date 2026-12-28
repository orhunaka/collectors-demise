// Every mesh in the game is generated here: flat-shaded polygons with vertex colours, no textures.
const B = window.BABYLON,
  V = (x, y, z) => new B.Vector3(x, y, z),
  PI = Math.PI;
export const TEAM = ['#5fe39a', '#ff5a24']; // soul-green and ember
const rgb = hex => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255);
};

export class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
  }
  // Convex solid from points and faces; normals are pointed away from its middle.
  solid(pts, faces, color, jitter = 0.03) {
    const mid = pts.reduce((a, p) => a.add(p), V(0, 0, 0)).scale(1 / pts.length),
      base = rgb(color);
    for (const f of faces) {
      const q = f.map(i => pts[i]);
      let n = B.Vector3.Cross(q[1].subtract(q[0]), q[2].subtract(q[0]));
      if (n.lengthSquared() < 1e-16 && q[3]) n = B.Vector3.Cross(q[2].subtract(q[0]), q[3].subtract(q[0]));
      n.normalize();
      if (B.Vector3.Dot(n, q[0].subtract(mid)) < 0) n = n.scale(-1);
      const j = 1 + (Math.random() * 2 - 1) * jitter,
        s = this.p.length / 3;
      for (const v of q) {
        this.p.push(v.x, v.y, v.z);
        this.n.push(n.x, n.y, n.z);
        this.c.push(base[0] * j, base[1] * j, base[2] * j, 1);
      }
      for (let k = 1; k + 1 < q.length; k++) this.i.push(s, s + k, s + k + 1);
    }
    return this;
  }
  // Box at centre (x,y,z), size (w,h,d), optional rotation, optional top scale for tapering.
  box(x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0, tx = 1, tz = 1) {
    const m = B.Matrix.RotationYawPitchRoll(ry, rx, rz).multiply(B.Matrix.Translation(x, y, z)),
      pts = [];
    for (const sy of [-1, 1])
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        pts.push(
          B.Vector3.TransformCoordinates(
            V(((sx * w) / 2) * (sy > 0 ? tx : 1), (sy * h) / 2, ((sz * d) / 2) * (sy > 0 ? tz : 1)),
            m,
          ),
        );
    return this.solid(
      pts,
      [
        [0, 1, 2, 3],
        [4, 5, 6, 7],
        [0, 1, 5, 4],
        [1, 2, 6, 5],
        [2, 3, 7, 6],
        [3, 0, 4, 7],
      ],
      color,
    );
  }
  // n-sided prism along an axis ('x','y','z'), radius r0 to r1.
  prism(x, y, z, r0, r1, len, color, n = 8, axis = 'y', turn = 0) {
    const pts = [],
      a = [],
      b = [];
    for (const [s, r] of [
      [-1, r0],
      [1, r1],
    ])
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * PI * 2 + turn,
          u = Math.cos(t) * r,
          v = Math.sin(t) * r,
          l = (s * len) / 2;
        pts.push(
          axis === 'y'
            ? V(x + u, y + l, z + v)
            : axis === 'z'
              ? V(x + u, y + v, z + l)
              : V(x + l, y + u, z + v),
        );
      }
    const faces = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      faces.push([i, j, n + j, n + i]);
      a.push(i);
      b.push(n + i);
    }
    if (r0 > 0.0005) faces.push(a);
    if (r1 > 0.0005) faces.push(b);
    return this.solid(pts, faces, color);
  }
  ring(x, y, z, r, t, color, axis = 'x', n = 14, from = 0, to = PI * 2) {
    const at = (a, k) => {
      const u = Math.cos(a) * k,
        v = Math.sin(a) * k;
      return axis === 'x' ? [0, v, u] : [u, v, 0];
    };
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n,
        b = from + ((to - from) * (i + 1)) / n,
        pts = [];
      for (const g of [a, b])
        for (const [k, s] of [
          [r - t, -t],
          [r + t, -t],
          [r + t, t],
          [r - t, t],
        ]) {
          const o = at(g, k);
          pts.push(V(x + o[0] + (axis === 'x' ? s : 0), y + o[1], z + o[2] + (axis === 'x' ? 0 : s)));
        }
      this.solid(
        pts,
        [
          [0, 1, 5, 4],
          [1, 2, 6, 5],
          [2, 3, 7, 6],
          [3, 0, 4, 7],
        ],
        color,
      );
    }
    return this;
  }
  tube(path, radii, n, color) {
    const rings = path.map((p, i) => {
      const a = V(...path[Math.max(0, i - 1)]),
        b = V(...path[Math.min(path.length - 1, i + 1)]),
        d = b.subtract(a).normalize();
      const u = B.Vector3.Cross(d, Math.abs(d.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0)).normalize(),
        w = B.Vector3.Cross(u, d),
        r = Array.isArray(radii) ? radii[i] : radii;
      return Array.from({ length: n }, (_, k) => {
        const t = (k / n) * PI * 2;
        return V(...p)
          .add(u.scale(Math.cos(t) * r))
          .add(w.scale(Math.sin(t) * r));
      });
    });
    return this.loft(rings, color);
  }
  spike(a, b, r, color, n = 4) {
    return this.tube([a, b], [r, 0.0015], n, color);
  }
  loft(rings, color, open) {
    // rings of Vector3, closed unless `open`; ends are capped when closed
    const n = rings[0].length;
    for (let i = 0; i + 1 < rings.length; i++) {
      const pts = [...rings[i], ...rings[i + 1]],
        faces = [];
      for (let k = 0; k < (open ? n - 1 : n); k++) {
        const j = (k + 1) % n;
        faces.push([k, j, n + j, n + k]);
      }
      if (!open && i === 0) faces.push(rings[0].map((_, k) => k));
      if (!open && i === rings.length - 2) faces.push(rings[0].map((_, k) => n + k));
      this.solid(pts, faces, color, 0.07);
    }
    return this;
  }
  mesh(name, scene, mat, parent) {
    const m = new B.Mesh(name, scene),
      d = new B.VertexData();
    d.positions = this.p;
    d.normals = this.n;
    d.colors = this.c;
    d.indices = this.i;
    d.applyToMesh(m);
    m.material = mat;
    m.parent = parent || null;
    m.isPickable = false;
    return m;
  }
}
const node = (name, scene, parent, x = 0, y = 0, z = 0) => {
  const n = new B.TransformNode(name, scene);
  n.parent = parent || null;
  n.position.set(x, y, z);
  return n;
};

export const oval = (y, rx, zf, zb, n, cz = 0, cx = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * PI * 2,
      c = Math.cos(a);
    return V(cx + Math.sin(a) * rx, y, cz + c * (c > 0 ? zf : zb));
  });
const mirror = f => {
    f(1);
    f(-1);
  },
  rand = (a, b) => a + Math.random() * (b - a),
  any = a => a[Math.floor(Math.random() * a.length)];
// The palette of The Empty Page
const BONE = '#ccbd9e',
  BONE2 = '#85745f',
  ROBE = '#3a2e40',
  ROBE_IN = '#5a1210',
  HORN = '#33241f',
  TIP = '#7a2716';
const STEEL = '#7d8296',
  DARK = '#3d3d4c',
  IRON = '#262430',
  RUST = '#5c3324',
  STONE = '#6a6072',
  STONE2 = '#4a4354',
  EMBER = '#ff6a1f',
  BLOOD = '#ff2408',
  VOID = '#070407';

export function materials(scene) {
  const make = (name, spec, power, glow) => {
    const m = new B.StandardMaterial(name, scene);
    m.diffuseColor = B.Color3.White();
    m.specularColor = new B.Color3(spec, spec * 0.92, spec * 0.95);
    m.specularPower = power;
    m.emissiveColor = new B.Color3(glow, glow * 0.9, glow);
    m.backFaceCulling = false;
    m.maxSimultaneousLights = 7;
    return m;
  };
  const flash = new B.StandardMaterial('flash', scene);
  flash.emissiveColor = B.Color3.White();
  flash.disableLighting = true;
  flash.backFaceCulling = false;
  return {
    flat: make('flat', 0.03, 8, 0.06),
    foe: make('foe', 0.05, 8, 0.22),
    hand: make('hand', 0.05, 8, 0.12),
    steel: make('steel', 0.8, 26, 0.14),
    flash,
  };
}

// ---- Revolver --------------------------------------------------------------
// Barrel along +z. The origin is the trigger guard, which the gun flips around.
export function revolver(scene, mats) {
  const root = node('revolver', scene),
    g = new Geo(),
    e = new Geo(),
    b = new Geo();
  g.box(0, 0.052, 0.225, 0.022, 0.028, 0.2, STEEL)
    .box(0, 0.031, 0.19, 0.015, 0.02, 0.13, DARK)
    .box(0, 0.07, 0.215, 0.008, 0.01, 0.2, IRON);
  g.prism(0, 0.052, 0.327, 0.0075, 0.0075, 0.004, VOID, 8, 'z');
  for (const z of [0.16, 0.2, 0.24]) g.box(0, 0.052, z, 0.027, 0.034, 0.007, DARK);
  g.box(0, 0.073, 0.055, 0.024, 0.011, 0.135, STEEL).box(0, 0.003, 0.055, 0.02, 0.012, 0.13, STEEL);
  g.box(0, 0.036, 0.122, 0.026, 0.066, 0.014, STEEL).box(0, 0.036, -0.012, 0.028, 0.072, 0.024, STEEL);
  g.ring(0, -0.02, 0.035, 0.022, 0.003, STEEL, 'x', 10, PI, PI * 2)
    .box(0, -0.014, 0.034, 0.005, 0.022, 0.006, DARK, -0.3)
    .box(0, -0.018, -0.037, 0.024, 0.06, 0.034, STEEL, 0.5);
  mirror(s => {
    // ember-lit engraving, then horns sweeping off the muzzle
    e.box(s * 0.0114, 0.052, 0.18, 0.0012, 0.004, 0.03, EMBER)
      .box(s * 0.0114, 0.052, 0.22, 0.0012, 0.004, 0.03, EMBER)
      .box(s * 0.0114, 0.052, 0.27, 0.0012, 0.004, 0.04, EMBER);
    e.box(s * 0.0142, 0.04, -0.012, 0.0012, 0.034, 0.004, EMBER, 0.4).box(
      s * 0.0142,
      0.04,
      -0.012,
      0.0012,
      0.034,
      0.004,
      EMBER,
      -0.4,
    );
    b.tube(
      [
        [s * 0.008, 0.044, 0.3],
        [s * 0.024, 0.034, 0.312],
        [s * 0.03, 0.03, 0.334],
        [s * 0.024, 0.036, 0.356],
      ],
      [0.007, 0.0065, 0.0045, 0.0008],
      5,
      BONE,
    );
  });
  b.spike([0, 0.072, 0.312], [0, 0.094, 0.3], 0.006, BONE); // front sight is a tooth
  g.mesh('frame', scene, mats.steel, root);
  e.mesh('ember', scene, mats.flash, root);
  // Bone grip that ends in a small horned skull
  b.tube(
    [
      [0, -0.03, -0.044],
      [0, -0.06, -0.055],
      [0, -0.092, -0.068],
    ],
    [0.021, 0.019, 0.02],
    6,
    BONE2,
  );
  for (const y of [-0.04, -0.056, -0.072])
    b.box(0, y, -0.052 + (y + 0.04) * 0.36, 0.041, 0.005, 0.043, BONE, 0.38);
  b.box(0, -0.108, -0.074, 0.034, 0.032, 0.046, BONE, 0.35, 0, 0, 1.15, 1.1);
  mirror(s =>
    b
      .box(s * 0.017, -0.106, -0.07, 0.004, 0.011, 0.012, VOID, 0.35)
      .spike([s * 0.014, -0.1, -0.09], [s * 0.03, -0.118, -0.115], 0.007, HORN),
  );
  b.mesh('grip', scene, mats.hand, root);
  const hammer = node('hammer', scene, root, 0, 0.052, -0.022);
  new Geo()
    .box(0, 0.018, -0.006, 0.009, 0.036, 0.012, DARK, -0.25)
    .spike([0, 0.034, -0.008], [0, 0.046, -0.036], 0.008, STEEL)
    .mesh('hammerMesh', scene, mats.steel, hammer);
  // The crane swings the cylinder out to the left.
  const crane = node('crane', scene, root, -0.004, 0.006, 0.058),
    drum = node('drum', scene, crane, 0.004, 0.032, 0);
  const c = new Geo().prism(0, 0, 0, 0.027, 0.027, 0.074, STEEL, 12, 'z'),
    at = i => [Math.cos((i / 6) * PI * 2) * 0.0165, Math.sin((i / 6) * PI * 2) * 0.0165];
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * PI * 2;
    c.box(Math.cos(a) * 0.0262, Math.sin(a) * 0.0262, 0.012, 0.003, 0.008, 0.05, IRON, 0, 0, a);
  }
  for (let i = 0; i < 6; i++) c.prism(...at(i), 0, 0.0062, 0.0062, 0.0755, VOID, 7, 'z');
  c.mesh('drumMesh', scene, mats.steel, drum);
  const rounds = [];
  for (let i = 0; i < 6; i++) {
    const r = node('round', scene, drum);
    rounds.push(r);
    new Geo()
      .prism(...at(i), -0.038, 0.0078, 0.0078, 0.004, '#c98a35', 7, 'z')
      .mesh('case', scene, mats.steel, r);
    new Geo()
      .prism(...at(i), -0.0405, 0.003, 0.003, 0.002, EMBER, 6, 'z')
      .mesh('ember', scene, mats.flash, r);
  }
  return { root, crane, drum, hammer, rounds, muzzle: node('muzzle', scene, root, 0, 0.052, 0.335) };
}
export function loader(scene, mats) {
  // six fresh rounds, thrown up to meet the spinning gun
  const root = node('loader', scene),
    g = new Geo().prism(0, 0, -0.02, 0.02, 0.02, 0.012, BONE2, 8, 'z'),
    e = new Geo();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2,
      x = Math.cos(a) * 0.0165,
      y = Math.sin(a) * 0.0165;
    g.prism(x, y, 0.004, 0.0068, 0.0068, 0.036, '#c98a35', 7, 'z');
    e.prism(x, y, 0.029, 0.006, 0.0015, 0.016, EMBER, 7, 'z');
  }
  g.mesh('loaderMesh', scene, mats.steel, root);
  e.mesh('ember', scene, mats.flash, root);
  return root;
}

// ---- Karambit --------------------------------------------------------------
// The origin is the finger ring; the bone handle runs down and the claw curls forward.
export function karambit(scene, mats, k = {}) {
  const L = {
    back: IRON,
    side: '#8d92a6',
    edge: EMBER,
    grip: BONE,
    wrap: ROBE_IN,
    metal: STEEL,
    barb: DARK,
    barbs: 0.011,
    jag: 0,
    sides: 14,
    cuts: 11,
    ...k,
  };
  const root = node('karambit', scene),
    g = new Geo(),
    h = new Geo(),
    e = new Geo();
  g.ring(0, 0, 0, 0.018, 0.0042, L.metal, 'x', L.sides);
  mirror(s => h.spike([0, 0.018, s * 0.008], [0, 0.036, s * 0.02], 0.005, HORN));
  h.tube(
    [
      [0, -0.02, 0.001],
      [0, -0.045, -0.005],
      [0, -0.075, -0.007],
      [0, -0.105, -0.003],
      [0, -0.122, 0.003],
    ],
    [0.011, 0.0145, 0.0115, 0.0145, 0.012],
    6,
    L.grip,
  );
  for (const y of [-0.035, -0.06, -0.088]) h.box(0, y, -0.005, 0.026, 0.006, 0.028, L.wrap);
  h.mesh('knifeGrip', scene, mats.hand, root);
  const N = L.cuts,
    cy = -0.12,
    cz = 0.098,
    R = 0.095,
    w = i => 0.023 * Math.pow(Math.max(0, 1 - i / N), 0.62) * (1 + (Math.round(i) % 2 ? L.jag : 0)),
    p = (i, r, x) => {
      const a = PI + (i / N) * 2.05;
      return V(x, cy + Math.sin(a) * r, cz + Math.cos(a) * r);
    };
  const at = i => {
    const c = R + 0.004,
      t = 0.0044 * (1 - (i / N) * 0.6);
    return [p(i, c + w(i) * 0.75, 0), p(i, c + w(i) * 0.1, t), p(i, c - w(i), 0), p(i, c + w(i) * 0.1, -t)];
  };
  for (let i = 0; i < N; i++) {
    const pts = [...at(i), ...at(i + 1)],
      c = R + 0.004,
      a = c - w(i),
      b = c - w(i + 1);
    g.solid(
      pts,
      [
        [0, 1, 5, 4],
        [3, 0, 4, 7],
      ],
      L.back,
      0.12,
    ).solid(
      pts,
      [
        [1, 2, 6, 5],
        [2, 3, 7, 6],
      ],
      L.side,
      0.12,
    );
    e.solid(
      [
        p(i, a + 0.003, 0.0016),
        p(i + 1, b + 0.003 * (1 - i / N), 0.0014),
        p(i + 1, b - 0.0012, 0),
        p(i, a - 0.0012, 0),
        p(i, a + 0.003, -0.0016),
        p(i + 1, b + 0.003 * (1 - i / N), -0.0014),
      ],
      [
        [0, 1, 2, 3],
        [4, 5, 2, 3],
      ],
      L.edge,
      0,
    );
  }
  for (let j = 1; j < 6; j++) {
    const i = (j * N) / 11,
      q = p(i, R + 0.004 + w(i) * 0.7, 0),
      o = p(i - (0.35 * N) / 11, R + 0.004 + w(i) * 0.7 + L.barbs, 0);
    g.spike([q.x, q.y, q.z], [o.x, o.y, o.z], 0.005, L.barb);
  }
  g.box(0, -0.122, 0.003, 0.027, 0.008, 0.032, L.metal).mesh(
    'blade',
    scene,
    L.soft ? mats.hand : mats.steel,
    root,
  );
  const em = e.mesh('ember', scene, mats.flash, root);
  if (L.edgeName) em.shine = rgb(L.edgeName).map(v => v * 0.65);
  return { root };
}
export function glove(scene, mats, left) {
  // a clawed skeletal hand in a torn sleeve
  const root = node('hand', scene),
    s = left ? -1 : 1,
    g = new Geo();
  g.box(s * 0.012, 0, -0.034, 0.042, 0.066, 0.028, BONE2, 0.25);
  for (let i = 0; i < 4; i++) {
    const y = 0.024 - i * 0.019,
      z = -i * 0.006;
    g.tube(
      [
        [s * 0.03, y, z - 0.034],
        [s * 0.034, y, z + 0.006],
        [s * 0.012, y - 0.001, z + 0.034],
        [-s * 0.016, y - 0.002, z + 0.03],
      ],
      [0.0088, 0.0098, 0.0088, 0.0072],
      5,
      BONE,
    );
    g.spike([-s * 0.016, y - 0.002, z + 0.03], [-s * 0.034, y - 0.006, z + 0.008], 0.0068, HORN);
  }
  g.tube(
    [
      [s * 0.004, 0.03, -0.045],
      [-s * 0.024, 0.038, -0.024],
      [-s * 0.031, 0.034, 0.01],
    ],
    [0.0105, 0.0095, 0.0075],
    5,
    BONE,
  ).spike([-s * 0.031, 0.034, 0.01], [-s * 0.026, 0.026, 0.036], 0.007, HORN);
  g.mesh('handMesh', scene, mats.hand, root);
  const arm = node('arm', scene, root, s * 0.012, -0.03, -0.05);
  arm.rotation.set(-0.36, -s * 0.28, 0);
  const a = new Geo()
    .tube(
      [
        [0.013, 0, 0],
        [0.018, 0.004, -0.1],
        [0.012, 0, -0.3],
      ],
      [0.012, 0.0095, 0.013],
      5,
      BONE,
    )
    .tube(
      [
        [-0.013, -0.004, 0],
        [-0.017, -0.006, -0.1],
        [-0.012, 0, -0.3],
      ],
      [0.011, 0.008, 0.012],
      5,
      BONE2,
    )
    .prism(0, 0, -0.005, 0.021, 0.019, 0.022, BONE2, 6, 'z');
  const ringAt = (z, r, rag) =>
    Array.from({ length: 10 }, (_, i) =>
      V(Math.cos((i / 10) * PI * 2) * r, Math.sin((i / 10) * PI * 2) * r, z + (rag && i % 2 ? 0.045 : 0)),
    );
  a.loft(
    [[...ringAt(-0.13, 0.05, true)], ringAt(-0.22, 0.056), ringAt(-0.5, 0.075)].map(r => [...r, r[0]]),
    ROBE,
    true,
  ).loft(
    [ringAt(-0.17, 0.0555), ringAt(-0.182, 0.0565)].map(r => [...r, r[0]]),
    '#2f8f5b',
    true,
  );
  a.mesh('sleeve', scene, mats.hand, arm);
  return root;
}
export function muzzleFlash(scene, mats, outer = BLOOD, inner = EMBER) {
  const g = new Geo();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2,
      l = i % 3 === 0 ? 0.15 : i % 3 === 1 ? 0.07 : 0.1,
      p = (t, r) => V(Math.cos(t) * r, Math.sin(t) * r, 0);
    g.solid(
      [p(a - 0.28, 0.025), p(a, l), p(a + 0.28, 0.025), V(0, 0, 0.06)],
      [
        [0, 1, 3],
        [1, 2, 3],
        [0, 1, 2],
      ],
      i % 3 === 0 ? outer : inner,
      0,
    );
  }
  g.prism(0, 0, 0.06, 0.032, 0.003, 0.19, '#ffe2a8', 6, 'z');
  const m = g.mesh('flash', scene, mats.flash);
  m.shine = rgb(inner).map(v => v * 0.9);
  m.setEnabled(false);
  return m;
}

// ---- Fighters: horned skeletal reapers -------------------------------------
export function fighter(scene, mats, team) {
  const root = node('fighter', scene),
    body = node('body', scene, root),
    T = TEAM[team],
    light = team ? '#ffd27a' : '#e4ffee',
    cloth = team ? '#4a2430' : '#2c4038',
    M = mats.foe;
  let g = new Geo(),
    e = new Geo();
  for (let i = 0; i < 6; i++) g.box(0, 0.9 + i * 0.075, -0.05, 0.07, 0.055, 0.07, BONE2);
  for (let i = 0; i < 4; i++)
    mirror(s => {
      const y = 1.04 + i * 0.085,
        w = [0.15, 0.175, 0.18, 0.16][i];
      g.tube(
        [
          [s * 0.03, y + 0.04, -0.08],
          [s * w, y + 0.01, -0.03],
          [s * w * 0.85, y - 0.02, 0.09],
          [s * 0.03, y - 0.03, 0.13],
        ],
        [0.016, 0.021, 0.019, 0.013],
        4,
        BONE,
      );
    });
  g.box(0, 1.17, 0.13, 0.045, 0.3, 0.025, BONE);
  const arc = (y, rx, rz, open, rag = 0) =>
    Array.from({ length: 11 }, (_, i) => {
      const a = open + ((PI * 2 - open * 2) * i) / 10;
      return V(Math.sin(a) * rx, y - (i % 2 ? rag : 0), Math.cos(a) * rz - 0.02);
    });
  g.loft(
    [
      arc(1.47, 0.11, 0.11, 0.5),
      arc(1.4, 0.27, 0.17, 0.62),
      arc(1.26, 0.34, 0.2, 0.8),
      arc(1.08, 0.33, 0.21, 0.95, 0.12),
    ],
    cloth,
    true,
  );
  g.loft(
    [arc(0.95, 0.17, 0.13, 0.3), arc(0.7, 0.23, 0.19, 0.34), arc(0.42, 0.29, 0.25, 0.38, 0.16)],
    cloth,
    true,
  ).loft([arc(0.93, 0.176, 0.136, 0), arc(0.86, 0.186, 0.146, 0)], T, true);
  for (let i = -1; i <= 1; i++)
    g.solid(
      [
        V(i * 0.15 - 0.09, 1.36, -0.2),
        V(i * 0.15 + 0.09, 1.36, -0.2),
        V(i * 0.18 + 0.1, 0.62, -0.32),
        V(i * 0.18 - 0.1, 0.55 + Math.abs(i) * 0.1, -0.32),
        V(i * 0.15, 1, -0.1),
      ],
      [[0, 1, 2, 3]],
      ROBE_IN,
    );
  mirror(s =>
    g
      .spike([s * 0.25, 1.39, -0.02], [s * 0.43, 1.64, -0.1], 0.045, HORN, 5)
      .spike([s * 0.3, 1.33, -0.02], [s * 0.52, 1.44, -0.08], 0.036, HORN, 5),
  );
  g.mesh('torso', scene, M, body);
  e.prism(0, 1.25, 0.03, 0.075, 0.002, 0.16, light, 5)
    .prism(0, 1.11, 0.03, 0.002, 0.075, 0.12, T, 5)
    .mesh('core' + team, scene, mats.flash, body);
  const head = node('head', scene, body, 0, 1.45, 0);
  g = new Geo();
  e = new Geo();
  g.loft(
    [
      oval(0.03, 0.06, 0.11, 0.03, 9),
      oval(0.09, 0.08, 0.13, 0.07, 9),
      oval(0.16, 0.115, 0.125, 0.11, 9),
      oval(0.24, 0.12, 0.13, 0.14, 9),
      oval(0.32, 0.1, 0.09, 0.13, 9),
      oval(0.37, 0.045, 0.03, 0.07, 9),
    ],
    BONE,
  );
  g.box(0, -0.02, 0.07, 0.1, 0.045, 0.11, BONE2, 0.15, 0, 0, 1.15, 1);
  for (let i = -2; i <= 2; i++)
    g.spike([i * 0.022, 0.035, 0.115], [i * 0.022, Math.abs(i) === 1 ? -0.025 : 0.004, 0.122], 0.011, BONE);
  g.box(0, 0.095, 0.132, 0.02, 0.035, 0.012, VOID);
  mirror(s => {
    g.box(s * 0.049, 0.176, 0.12, 0.058, 0.052, 0.03, VOID, 0, 0, s * 0.25).tube(
      [
        [s * 0.005, 0.195, 0.14],
        [s * 0.055, 0.225, 0.137],
        [s * 0.115, 0.25, 0.07],
      ],
      [0.012, 0.018, 0.01],
      4,
      BONE,
    );
    e.box(s * 0.05, 0.175, 0.137, 0.036, 0.022, 0.01, T, 0, 0, s * 0.35).box(
      s * 0.05,
      0.175,
      0.143,
      0.014,
      0.012,
      0.006,
      light,
    );
    if (team)
      g.tube(
        [
          [s * 0.08, 0.3, 0.03],
          [s * 0.18, 0.37, 0],
          [s * 0.26, 0.49, -0.04],
          [s * 0.25, 0.64, 0],
        ],
        [0.044, 0.038, 0.026, 0.002],
        6,
        HORN,
      ); // swept up, like your reaper
    else
      g.tube(
        [
          [s * 0.09, 0.29, 0],
          [s * 0.2, 0.33, -0.07],
          [s * 0.27, 0.22, -0.08],
          [s * 0.25, 0.1, 0.01],
          [s * 0.19, 0.1, 0.1],
        ],
        [0.046, 0.042, 0.034, 0.024, 0.002],
        6,
        HORN,
      ); // ram curl
  });
  const arch = (z, w, h, y) =>
    [
      [-w * 0.9, 0],
      [-w, 0.4],
      [-w * 0.72, 0.8],
      [0, 1],
      [w * 0.72, 0.8],
      [w, 0.4],
      [w * 0.9, 0],
    ].map(([x, t]) => V(x, y + h * t, z));
  g.loft(
    [
      arch(0.09, 0.145, 0.42, -0.03),
      arch(-0.03, 0.17, 0.46, -0.06),
      arch(-0.17, 0.14, 0.4, -0.05),
      arch(-0.28, 0.05, 0.18, 0.02),
    ],
    cloth,
    true,
  ).mesh('headMesh', scene, M, head);
  e.mesh('eyes' + team, scene, mats.flash, head);
  const legs = [-1, 1].map(s => {
    const l = node('leg', scene, body, s * 0.1, 0.84, 0);
    const f = new Geo()
      .tube(
        [
          [0, 0, 0],
          [0, -0.2, 0.01],
          [0, -0.4, 0.02],
        ],
        [0.045, 0.03, 0.042],
        5,
        BONE2,
      )
      .tube(
        [
          [0, -0.4, 0.02],
          [0, -0.6, 0],
          [0, -0.78, 0],
        ],
        [0.044, 0.026, 0.034],
        5,
        BONE,
      )
      .box(0, -0.8, 0.04, 0.1, 0.06, 0.17, BONE2);
    for (const x of [-0.04, 0, 0.04]) f.spike([x, -0.805, 0.11], [x * 1.5, -0.83, 0.22], 0.02, HORN);
    f.mesh('legMesh', scene, M, l);
    return l;
  });
  const arms = [-1, 1].map(s => {
    const a = node('armPivot', scene, body, s * 0.25, 1.33, 0),
      k = (z, r, rag = 0) =>
        Array.from({ length: 9 }, (_, i) =>
          V(Math.cos((i / 8) * PI * 2) * r, Math.sin((i / 8) * PI * 2) * r, z + (i % 2 ? rag : 0)),
        );
    const f = new Geo()
      .tube(
        [
          [0, 0, 0],
          [0, 0, 0.2],
          [0, 0, 0.42],
        ],
        [0.034, 0.024, 0.03],
        5,
        BONE,
      )
      .loft([k(-0.04, 0.075), k(0.14, 0.08), k(0.24, 0.1, 0.07)], cloth, true)
      .box(0, 0, 0.45, 0.075, 0.08, 0.08, BONE2);
    for (let i = 0; i < 3; i++)
      f.spike([s * -0.03, 0.03 - i * 0.03, 0.47], [s * -0.04, 0.02 - i * 0.03, 0.57], 0.014, HORN);
    f.mesh('armMesh', scene, M, a);
    return a;
  });
  const hand = node('hand', scene, arms[1], 0, 0.07, 0.47),
    spin = node('spin', scene, hand);
  const gun = new Geo()
    .box(0, 0.05, 0.17, 0.035, 0.045, 0.24, STEEL)
    .prism(0, 0.04, 0.03, 0.04, 0.04, 0.09, '#9a9fb4', 6, 'z')
    .box(0, -0.05, -0.04, 0.035, 0.13, 0.05, BONE, 0.4)
    .mesh('tpGun', scene, mats.steel, spin);
  const knife = karambit(scene, mats).root;
  knife.parent = hand;
  knife.scaling.setAll(1.7);
  knife.rotation.x = 0.3;
  const marker = new Geo()
    .prism(0, 0, 0, 0.002, 0.075, 0.16, T, 4)
    .prism(0, 0.12, 0, 0.075, 0.002, 0.08, T, 4)
    .mesh('marker', scene, mats.flash, root);
  marker.position.y = 2.35;
  marker.setEnabled(team === 0);
  return { root, body, head, legs, arms, hand, spin, gun, knife, marker, phase: 0, fall: 0 };
}

// ---- The yard: a ruined chapel court under a huge moon ----------------------
export const MOON = V(0.9, 0.31, 0.3).normalize();
export function town(scene, mats, boxes) {
  const g = new Geo(),
    e = new Geo(),
    stone = [STONE, '#62586a', '#73687b', '#5b5264'],
    dark = [STONE2, '#433c4c', '#514a5b'],
    fires = [],
    flames = [];
  const place =
    (x, z, axis, s) =>
    (a, y, off, w, h, d, col, to = g, tilt = 0) =>
      axis === 'z'
        ? to.box(x + a, y, z + s * off, w, h, d, col, 0, 0, tilt)
        : to.box(x + s * off, y, z + a, d, h, w, col, tilt);
  const lancet = (x, y, z, axis, s, w, h, lit) => {
    // pointed window: dark recess, glowing glass, tracery
    const P = place(x, z, axis, s),
      pane = (k, off, col, to) => {
        const o = (a, b) => (axis === 'z' ? V(x + a, b, z + s * off) : V(x + s * off, b, z + a)),
          hw = (w / 2) * k,
          back = axis === 'z' ? V(x, y, z - s) : V(x - s, y, z);
        to.solid(
          [
            o(-hw, y - (h / 2) * k),
            o(hw, y - (h / 2) * k),
            o(hw, y + h * 0.2 * k),
            o(0, y + (h / 2) * k),
            o(-hw, y + h * 0.2 * k),
            back,
          ],
          [[0, 1, 2, 3, 4]],
          col,
          0,
        );
      };
    pane(1.32, 0.03, any(dark), g);
    pane(1, 0.05, VOID, g);
    if (lit) pane(0.92, 0.07, lit, e);
    P(0, y - h * 0.03, 0.09, 0.07, h * 0.9, 0.05, STONE2);
    P(0, y - h * 0.08, 0.09, w, 0.06, 0.05, STONE2);
    P(0, y - h / 2 - 0.12, 0.1, w * 1.5, 0.14, 0.26, STONE);
  };
  const gate = (x, z, axis, s, col) => {
    const P = place(x, z, axis, s);
    P(0, 1.25, 0.04, 1.7, 2.5, 0.08, any(dark));
    P(0, 1.15, 0.07, 1.25, 2.3, 0.08, '#241a20');
    for (const a of [-0.4, 0, 0.4]) P(a, 1.15, 0.12, 0.05, 2.2, 0.04, IRON);
    for (const y of [0.6, 1.7]) P(0, y, 0.13, 1.25, 0.07, 0.04, RUST);
    for (const a of [-1, 1]) P(a * 0.93, 1.35, 0.12, 0.24, 2.7, 0.24, STONE);
    P(0, 2.78, 0.12, 2.3, 0.24, 0.3, STONE);
    skull(
      ...(axis === 'z' ? [x, 3.12, z + s * 0.2] : [x + s * 0.2, 3.12, z]),
      0.42,
      axis === 'z' ? (s > 0 ? 0 : PI) : (s * PI) / 2,
      col,
    );
  };
  const skull = (x, y, z, k, turn, col) => {
    // small horned skull ornament facing `turn`
    const c = Math.cos(turn),
      n = Math.sin(turn),
      q = (a, b, d) => [x + (a * c + d * n) * k, y + b * k, z + (-a * n + d * c) * k];
    g.box(...q(0, 0.05, 0), 0.62 * k, 0.6 * k, 0.6 * k, BONE, 0, turn, 0, 0.85, 0.85).box(
      ...q(0, -0.32, 0.08),
      0.38 * k,
      0.26 * k,
      0.42 * k,
      BONE2,
      0,
      turn,
    );
    mirror(s => {
      g.box(...q(s * 0.15, 0.02, 0.3), 0.18 * k, 0.17 * k, 0.05 * k, VOID, 0, turn);
      e.box(...q(s * 0.15, 0.02, 0.33), 0.1 * k, 0.07 * k, 0.03 * k, col, 0, turn);
      g.tube(
        [q(s * 0.25, 0.25, 0), q(s * 0.6, 0.45, -0.1), q(s * 0.75, 0.85, 0)],
        [0.12 * k, 0.085 * k, 0.004],
        5,
        HORN,
      );
    });
  };
  const flame = (x, y, z, k) => {
    const f = node('fire', scene, null, x, y, z);
    f.seed = rand(0, 9);
    for (let i = 0; i < 5; i++) {
      const h = (i ? rand(0.4, 0.65) : 0.95) * k,
        t = (i / 5) * 6.28,
        r = i ? 0.2 * k : 0;
      const m = new Geo()
        .prism(0, h * 0.15, 0, 0.09 * k, 0.15 * k, h * 0.3, i % 2 ? '#ff9a2a' : '#ff4a10', 5)
        .prism(0, h * 0.65, 0, 0.15 * k, 0.002, h * 0.7, i % 2 ? '#ff8a1c' : '#ff3a0a', 5)
        .mesh('flame', scene, mats.flash, f);
      m.position.set(Math.sin(t) * r, 0, Math.cos(t) * r);
      flames.push(m);
    }
    fires.push(f);
  };
  const blocks = (b, size, colors, cap) => {
    // coursed masonry that fills the box exactly
    const w = b.x1 - b.x0,
      d = b.z1 - b.z0,
      h = b.y1 - b.y0,
      nx = Math.max(1, Math.round(w / size)),
      nz = Math.max(1, Math.round(d / size)),
      ny = Math.max(1, Math.round(h / 0.5));
    g.box(
      (b.x0 + b.x1) / 2,
      (b.y0 + b.y1) / 2 - 0.02,
      (b.z0 + b.z1) / 2,
      w - 0.1,
      h - 0.04,
      d - 0.1,
      '#2c2633',
    );
    for (let j = 0; j < ny; j++) {
      const y = b.y0 + ((j + 0.5) * h) / ny,
        hh = h / ny - 0.035;
      for (let i = 0; i < nx; i++)
        for (const s of [0, 1])
          g.box(
            b.x0 + ((i + 0.5) * w) / nx,
            y,
            s ? b.z1 - 0.15 : b.z0 + 0.15,
            w / nx - 0.035,
            hh,
            0.3,
            any(colors),
          );
      for (let i = 0; i < nz; i++)
        for (const s of [0, 1])
          g.box(
            s ? b.x1 - 0.15 : b.x0 + 0.15,
            y,
            b.z0 + ((i + 0.5) * d) / nz,
            0.3,
            hh,
            d / nz - 0.035,
            any(colors),
          );
    }
    if (cap) {
      const cx = Math.max(1, Math.round(w)),
        cz = Math.max(1, Math.round(d));
      for (let i = 0; i < cx; i++)
        for (let j = 0; j < cz; j++)
          g.box(
            b.x0 + ((i + 0.5) * w) / cx,
            b.y1 - 0.05,
            b.z0 + ((j + 0.5) * d) / cz,
            w / cx - 0.03,
            0.1,
            d / cz - 0.03,
            any(stone),
          );
    }
  };
  for (const b of boxes) {
    const w = b.x1 - b.x0,
      d = b.z1 - b.z0,
      h = b.y1 - b.y0,
      x = (b.x0 + b.x1) / 2,
      z = (b.z0 + b.z1) / 2,
      side = TEAM[x < 0 ? 0 : 1];
    if (b.kind === 'house') {
      // crypt
      blocks(b, 1, [...stone, ...dark]);
      g.box(x, h - 0.12, z, w + 0.3, 0.26, d + 0.3, STONE);
      g.solid(
        [
          V(b.x0 - 0.2, h, b.z0 - 0.2),
          V(b.x1 + 0.2, h, b.z0 - 0.2),
          V(b.x1 + 0.2, h, b.z1 + 0.2),
          V(b.x0 - 0.2, h, b.z1 + 0.2),
          V(b.x0 + 0.4, h + 2.4, z),
          V(b.x1 - 0.4, h + 2.4, z),
        ],
        [
          [0, 1, 5, 4],
          [2, 3, 4, 5],
          [0, 3, 4],
          [1, 2, 5],
        ],
        '#352d3e',
      );
      for (const s of [-1, 1]) {
        gate(x - s * 1.4, z + (s * d) / 2, 'z', s, side);
        lancet(x + s * 1.4, 2.1, z + (s * d) / 2, 'z', s, 0.9, 2.1, '#7a2a14');
        lancet(x + (s * w) / 2, 2.1, z, 'x', s, 1, 2.2, '#8f3316');
        g.spike([x + s * (w / 2 - 0.4), h + 2.3, z], [x + s * (w / 2 - 0.4), h + 3.5, z], 0.13, IRON, 5);
      }
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          g.prism(x + sx * (w / 2 + 0.02), 2.2, z + sz * (d / 2 + 0.02), 0.3, 0.24, 4.4, STONE2, 6).prism(
            x + sx * (w / 2 + 0.02),
            4.95,
            z + sz * (d / 2 + 0.02),
            0.26,
            0.01,
            1.1,
            IRON,
            6,
          );
    } else if (b.kind === 'deck' || b.kind === 'stair') {
      blocks(b, 1, dark, true);
      if (b.kind === 'deck')
        for (const s of [-1, 1])
          for (const dx of [-2, 0, 2]) {
            const zz = s > 0 ? b.z1 : b.z0;
            g.prism(x + dx, 1, zz, 0.2, 0.17, 1.9, STONE, 6);
          }
    } else if (b.kind === 'crate') {
      // stacked tombs
      for (let ix = b.x0; ix < b.x1; ix++)
        for (let iz = b.z0; iz < b.z1; iz++)
          for (let iy = b.y0; iy < b.y1; iy++) {
            const cx = ix + 0.5,
              cz = iz + 0.5;
            g.box(cx, iy + 0.44, cz, 0.88, 0.88, 0.88, any(dark))
              .box(cx, iy + 0.92, cz, 1, 0.16, 1, any(stone))
              .box(cx, iy + 0.06, cz, 1, 0.12, 1, any(dark));
            for (const s of [-1, 1])
              g.box(cx, iy + 0.5, cz + s * 0.45, 0.09, 0.5, 0.05, STONE)
                .box(cx, iy + 0.58, cz + s * 0.45, 0.32, 0.09, 0.05, STONE)
                .box(cx + s * 0.45, iy + 0.5, cz, 0.05, 0.5, 0.09, STONE)
                .box(cx + s * 0.45, iy + 0.58, cz, 0.05, 0.09, 0.32, STONE);
          }
    } else if (b.kind === 'barrel') {
      if (Math.abs(x) > 8) {
        // brazier
        for (let i = 0; i < 4; i++) {
          const t = ((i + 0.5) / 4) * PI * 2;
          g.tube(
            [
              [x + Math.sin(t) * 0.42, 0, z + Math.cos(t) * 0.42],
              [x + Math.sin(t) * 0.16, 0.45, z + Math.cos(t) * 0.16],
              [x + Math.sin(t) * 0.46, 1.05, z + Math.cos(t) * 0.46],
            ],
            0.045,
            4,
            IRON,
          );
        }
        g.prism(x, 0.72, z, 0.16, 0.47, 0.5, '#2f2830', 9).prism(x, 0.25, z, 0.3, 0.2, 0.5, STONE2, 8);
        e.prism(x, 0.97, z, 0.4, 0.4, 0.03, '#ff5a14', 9);
        flame(x, 0.95, z, 0.95);
      } else {
        // urn
        g.prism(x, 0.08, z, 0.34, 0.34, 0.16, STONE2, 9)
          .prism(x, 0.34, z, 0.24, 0.46, 0.4, '#5a3a35', 9)
          .prism(x, 0.68, z, 0.46, 0.3, 0.3, '#5a3a35', 9)
          .prism(x, 0.92, z, 0.36, 0.38, 0.16, BONE2, 9);
        e.prism(x, 0.54, z, 0.465, 0.465, 0.03, '#a83210', 9);
      }
    } else if (b.kind === 'wagon') {
      // great sarcophagus
      g.box(x, 0.15, z, w, 0.3, d, STONE2)
        .box(x, 0.85, z, w - 0.3, 1.1, d - 0.3, STONE)
        .box(x, 1.5, z, w, 0.24, d, '#73687b')
        .box(x, 1.8, z, w - 0.35, 0.4, d - 0.35, STONE2, 0, 0, 0, 0.86, 0.7);
      for (const s of [-1, 1]) {
        for (const o of [-1, 0, 1]) {
          g.box(x + o * 0.9, 0.85, z + s * (d / 2 - 0.13), 0.5, 0.8, 0.06, '#2c2633');
          e.box(x + o * 0.9, 0.85, z + s * (d / 2 - 0.09), 0.07, 0.46, 0.03, side).box(
            x + o * 0.9,
            0.95,
            z + s * (d / 2 - 0.09),
            0.26,
            0.07,
            0.03,
            side,
          );
        }
        for (const o of [-1, 1])
          g.prism(x + o * (w / 2 - 0.12), 0.85, z + s * (d / 2 - 0.12), 0.12, 0.12, 1.1, BONE2, 6);
      }
    } else if (b.kind === 'trough') {
      // open grave of embers
      g.box(x, 0.4, z, w - 0.06, 0.8, d - 0.06, STONE2);
      for (const s of [-1, 1])
        g.box(x, 0.5, z + s * (d / 2 - 0.08), w, 1, 0.16, STONE).box(
          x + s * (w / 2 - 0.08),
          0.5,
          z,
          0.16,
          1,
          d,
          STONE,
        );
      e.box(x, 0.84, z, w - 0.32, 0.04, d - 0.32, '#c43a0c');
      for (let i = 0; i < 6; i++)
        g.box(
          x + rand(-0.7, 0.7),
          0.87,
          z + rand(-0.25, 0.25),
          rand(0.12, 0.3),
          0.08,
          rand(0.1, 0.2),
          '#1d1318',
          0,
          rand(0, 3),
        );
    } else if (b.kind === 'stone') {
      blocks(b, 0.8, stone, true);
      for (const s of [-1, 1])
        for (const t of [-1.2, 0, 1.2]) {
          e.box(t, 0.52, s * 2.005, 0.08, 0.5, 0.02, BLOOD)
            .box(t, 0.6, s * 2.005, 0.3, 0.07, 0.02, BLOOD)
            .box(s * 2.005, 0.52, t, 0.02, 0.5, 0.08, BLOOD)
            .box(s * 2.005, 0.6, t, 0.02, 0.07, 0.3, BLOOD);
        }
    } else if (b.kind === 'tower') {
      // idol of the horned skull
      blocks({ ...b, y0: 1 }, 1, dark);
      g.box(0, 4.1, 0, 2.5, 0.3, 2.5, STONE).box(0, 4.4, 0, 2.1, 0.35, 2.1, STONE2);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) g.prism(sx * 0.98, 2.5, sz * 0.98, 0.16, 0.13, 3, STONE, 6);
      for (const s of [-1, 1]) {
        lancet(0, 2.6, s, 'z', s, 0.7, 2, '#ff4a12');
        lancet(s, 2.6, 0, 'x', s, 0.7, 2, '#ff4a12');
      }
      for (const s of [-1, 1]) {
        // a face toward each team
        const q = (a, y, f) => [f * s, y, a * s];
        g.box(...q(0, 5.75, 0.3), 1.1, 1.7, 1.75, BONE, 0, 0, 0, 0.75, 0.75).box(
          ...q(0, 4.85, 0.6),
          0.75,
          0.7,
          1.05,
          BONE2,
          0,
          0,
          0,
          1.1,
          1.2,
        );
        mirror(m => {
          g.box(...q(m * 0.42, 5.7, 0.83), 0.12, 0.5, 0.52, VOID, m * 0.25);
          e.box(...q(m * 0.42, 5.68, 0.9), 0.06, 0.22, 0.32, EMBER, m * 0.3).box(
            ...q(m * 0.42, 5.68, 0.94),
            0.04,
            0.12,
            0.14,
            '#ffd27a',
          );
          g.tube(
            [q(m * 0.04, 5.95, 0.92), q(m * 0.5, 6.2, 0.86), q(m * 0.92, 6.4, 0.4)],
            [0.1, 0.15, 0.06],
            5,
            BONE,
          );
        });
        g.box(...q(0, 5.2, 0.98), 0.1, 0.3, 0.16, VOID);
        for (let i = -2; i <= 2; i++)
          g.spike(q(i * 0.2, 4.95, 1.05), q(i * 0.2, Math.abs(i) === 1 ? 4.42 : 4.65, 1.08), 0.09, BONE);
      }
      mirror(m => {
        g.tube(
          [
            [0, 6.3, m * 0.7],
            [0, 6.75, m * 1.5],
            [0, 7.5, m * 2.1],
            [0, 8.6, m * 2.2],
            [0, 9.6, m * 1.7],
          ],
          [0.36, 0.33, 0.26, 0.17, 0.01],
          7,
          HORN,
        );
      });
    } else if (b.kind === 'wall') {
      blocks(b, 1, [...stone, ...dark]);
      for (let i = 0; i < Math.max(w, d) * 2; i++) {
        const o = 0.25 + i * 0.5;
        g.spike(
          [w > d ? b.x0 + o : x, b.y1 - 0.03, w > d ? z : b.z0 + o],
          [w > d ? b.x0 + o : x, b.y1 + 0.24, w > d ? z : b.z0 + o],
          0.045,
          IRON,
        );
      }
    }
  }
  // Ruined cloister on all four sides, broken so the sky shows through
  const front = (along, at, axis, s, len, i) => {
    const h = [5.2, 3.9, 6.4, 4.4, 5.8][i % 5],
      o = a => (axis === 'z' ? [along + a, at] : [at, along + a]),
      P = place(...o(0), axis, s),
      n = Math.max(3, Math.round(len / 1.1));
    P(0, 1.5, -0.5, len, 3, 1, any(stone));
    for (let k = 0; k < n; k++) {
      const hh = h - 3 + rand(-0.9, 0.5);
      P(((k + 0.5) / n) * len - len / 2, 3 + hh / 2, -0.5, len / n - 0.02, hh, 1, any([...stone, ...dark]));
    }
    P(0, 0.2, -0.38, len, 0.4, 1, STONE2);
    P(0, 3.05, -0.42, len, 0.18, 1, STONE2);
    const col = at === -22 ? TEAM[0] : at === 22 ? TEAM[1] : '#a13a18',
      lit = at === -22 ? '#2a7d50' : '#94340f';
    if (len > 5.5) {
      gate(...o(0), axis, s, col);
      for (const a of [-len / 3, len / 3]) {
        const [x, z] = o(a);
        lancet(x, 1.85, z, axis, s, 0.9, 2.2, lit);
      }
    } else {
      const [x, z] = o(0);
      lancet(x, 1.9, z, axis, s, 1.3, 2.4, lit);
    }
    const [cx, cz] = o(-len / 2);
    g.prism(cx, h * 0.55, cz, 0.5, 0.36, h * 1.1, STONE2, 7).prism(
      cx,
      h * 1.1 + 0.8,
      cz,
      0.42,
      0.01,
      1.6,
      IRON,
      6,
    );
    if (axis === 'x')
      for (const a of [(-len / 6) * 1.05, (len / 6) * 1.05]) {
        // torn team banners
        const [x, z] = o(a),
          x2 = x + s * 0.16,
          back = V(x - s, 3, z),
          q = (dz, y) => V(x2, y, z + dz);
        g.solid(
          [q(-0.32, 4.3), q(0.32, 4.3), q(0.32, 2.4), q(0.1, 2.75), q(-0.05, 2.1), q(-0.32, 2.6), back],
          [
            [0, 1, 2, 3],
            [0, 3, 4, 5],
          ],
          at < 0 ? '#1f6b44' : '#8c2412',
        );
        e.box(x2 + s * 0.02, 3.6, z, 0.02, 0.6, 0.08, col).box(x2 + s * 0.02, 3.72, z, 0.02, 0.08, 0.34, col);
      }
  };
  for (const s of [-1, 1]) {
    for (let x = -22, i = 0; x < 22; i++) {
      const l = Math.min([6, 4, 7, 5, 8][i % 5], 22 - x);
      front(x + l / 2, s * 15, 'z', -s, l, i);
      x += l;
    }
    for (let z = -15, i = 0; z < 15; i++) {
      const l = Math.min([5, 7, 6, 7, 5][i % 5], 15 - z);
      front(z + l / 2, s * 22, 'x', -s, l, i + 2);
      z += l;
    }
  }
  // Slack chains from the idol to the crypts
  for (const [x1, y1, z1] of [
    [-8, 4.1, -4],
    [8, 4.1, 4],
    [-8, 2.9, 6],
    [8, 2.9, -6],
  ])
    for (let i = 0; i < 22; i++) {
      const t = (i + 0.5) / 22,
        x0 = Math.sign(x1) * 1.2;
      g.box(
        x0 + (x1 - x0) * t,
        4.2 + (y1 - 4.2) * t - Math.sin(t * PI) * 0.5 + 0.0,
        z1 * t,
        i % 2 ? 0.05 : 0.11,
        i % 2 ? 0.11 : 0.05,
        0.3,
        IRON,
        0,
        Math.atan2(x1 - x0, z1),
      );
    }
  const map = g.mesh('yard', scene, mats.flat);
  map.receiveShadows = true;
  e.mesh('sigils', scene, mats.flash);

  const fl = new Geo();
  fl.box(0, -0.12, 0, 48, 0.1, 34, '#241d29');
  for (let z = -15, row = 0; z < 15; z += 1.25, row++)
    for (let x = -22.6 + (row % 2) * 0.8; x < 22;) {
      const l = rand(1.1, 2),
        y = rand(-0.03, 0),
        k = rand(0.68, 0.95),
        c =
          '#' +
          rgb(any(stone))
            .map(v =>
              Math.round(v * k * 255)
                .toString(16)
                .padStart(2, '0'),
            )
            .join('');
      if (Math.random() > 0.04)
        fl.box(
          x + l / 2,
          y - 0.05,
          z + 0.62,
          l - 0.05,
          0.1,
          1.2,
          c,
          rand(-0.006, 0.006),
          0,
          rand(-0.006, 0.006),
        );
      x += l;
    }
  fl.mesh('floor', scene, mats.flat).receiveShadows = true;
  const sig = new Geo();
  for (const [r0, r1, n] of [
    [3.35, 3.42, 44],
    [4.6, 4.65, 56],
  ])
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.25) continue;
      const p = (k, r) => V(Math.sin((k / n) * PI * 2) * r, 0.015, Math.cos((k / n) * PI * 2) * r);
      sig.solid(
        [p(i, r0), p(i + 1, r0), p(i + 1, r1), p(i, r1), V(0, -1, 0)],
        [[0, 1, 2, 3]],
        '#c2330c',
        0.2,
      );
    }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2,
      b = a + (PI * 2) / 3,
      p = (t, r, o) =>
        V(Math.sin(t) * r + o * Math.cos((a + b) / 2), 0.015, Math.cos(t) * r - o * Math.sin((a + b) / 2));
    sig.solid(
      [p(a, 4.6, 0), p(a, 4.55, 0.05), p(b, 4.55, 0.05), p(b, 4.6, 0), V(0, -1, 0)],
      [[0, 1, 2, 3]],
      '#8a240a',
      0,
    );
  }
  sig.mesh('sigil', scene, mats.flash);

  const far = new Geo(),
    ground = '#241c28';
  far.box(0, -0.7, 0, 400, 1, 400, ground);
  for (let i = 0; i < 70; i++) {
    const s = any([-1, 1]),
      long = Math.random() < 0.6,
      x = long ? rand(-36, 36) : s * rand(26, 40),
      z = long ? s * rand(19, 34) : rand(-24, 24),
      h = rand(0.9, 2);
    g;
    far.box(
      x,
      h / 2 - 0.2,
      z,
      0.8,
      h,
      0.2,
      STONE2,
      rand(-0.15, 0.15),
      rand(-0.3, 0.3),
      rand(-0.1, 0.1),
      0.7,
      1,
    );
  }
  const grow = (p, d, len, r, n) => {
    const q = p.add(d.scale(len));
    far.tube(
      [
        [p.x, p.y, p.z],
        [q.x, q.y, q.z],
      ],
      [r, r * 0.66],
      5,
      '#1a141c',
    );
    if (n)
      for (let i = 0; i < (n > 2 ? 3 : 2); i++)
        grow(
          q,
          V(d.x + rand(-0.8, 0.8), d.y * 0.75 + rand(-0.1, 0.3), d.z + rand(-0.8, 0.8)).normalize(),
          len * rand(0.6, 0.82),
          r * 0.62,
          n - 1,
        );
  };
  for (const [x, z, s] of [
    [-26, 12, 2],
    [27, -11, 2.1],
    [30, 17, 2.2],
    [-12, 19, 2],
    [14, 20, 1.9],
    [-15, -20, 2.1],
    [9, -19, 2],
    [-29, -8, 2.2],
    [31, 2, 1.7],
  ])
    grow(V(x, -0.2, z), V(rand(-0.15, 0.15), 1, rand(-0.15, 0.15)), 2.1 * s, 0.3 * s, 4);
  far.mesh('graves', scene, mats.flat);
  const rim = new Geo(),
    rc = '#1c1020';
  for (let i = 0; i < 46; i++) {
    const p = (a, y) => V(Math.sin(a) * 120, y, Math.cos(a) * 120),
      a = (i / 46) * PI * 2,
      b = ((i + 1.6) / 46) * PI * 2;
    rim.solid([p(a, -4), p(b, -4), p((a + b) / 2, rand(7, 19)), V(0, 0, 0)], [[0, 1, 2]], rc, 0.25);
  }
  for (const [x, z, w, h] of [
    [88, 52, 9, 42],
    [94, 42, 6, 27],
    [86, 62, 13, 25],
    [-90, -30, 9, 36],
    [-88, -20, 14, 22],
    [20, 100, 8, 30],
    [-30, -100, 9, 33],
  ])
    rim.box(x, h * 0.3, z, w, h * 0.6, w, rc).prism(x, h * 0.8, z, w * 0.8, 0.05, h * 0.4, rc, 6);
  rim.mesh('ridge', scene, mats.flash).applyFog = false;

  const sky = new B.VertexData(),
    P = [],
    C = [],
    I = [],
    lo = [0.44, 0.15, 0.14],
    mid = [0.2, 0.08, 0.19],
    hi = [0.045, 0.03, 0.09],
    N = 24,
    Q = 12;
  for (let j = 0; j <= Q; j++)
    for (let i = 0; i <= N; i++) {
      const el = ((j / Q) * PI) / 2 - 0.1,
        a = (i / N) * PI * 2,
        t = Math.max(0, Math.sin(el)),
        k = Math.min(1, t / 0.3),
        m = Math.min(1, Math.max(0, (t - 0.3) / 0.5));
      P.push(Math.cos(el) * Math.cos(a) * 230, Math.sin(el) * 230, Math.cos(el) * Math.sin(a) * 230);
      for (let c = 0; c < 3; c++) C.push((lo[c] + (mid[c] - lo[c]) * k) * (1 - m) + hi[c] * m);
      C.push(1);
      if (i < N && j < Q) {
        const s = j * (N + 1) + i;
        I.push(s, s + 1, s + N + 2, s, s + N + 2, s + N + 1);
      }
    }
  sky.positions = P;
  sky.colors = C;
  sky.indices = I;
  const dome = new B.Mesh('sky', scene);
  sky.applyToMesh(dome);
  dome.material = mats.flash;
  dome.applyFog = false;
  dome.infiniteDistance = true;
  dome.isPickable = false;
  const moon = new Geo(),
    disc = (r, col, dx = 0, dy = 0, z = 0) =>
      moon.solid(
        [
          ...Array.from({ length: 20 }, (_, i) =>
            V(dx + Math.cos((i / 20) * PI * 2) * r, dy + Math.sin((i / 20) * PI * 2) * r, z),
          ),
          V(0, 0, 9),
        ],
        [Array.from({ length: 20 }, (_, i) => i)],
        col,
        0,
      );
  disc(29, '#7a3431', 0, 0, 0.6);
  disc(25, '#edcca8');
  disc(5.5, '#c29e87', 8, 7, -0.5);
  disc(3.6, '#c7a68c', -10, -3, -0.5);
  disc(7, '#ccab8f', -4, 11, -0.5);
  disc(2.8, '#c29e87', 6, -12, -0.5);
  const mm = moon.mesh('moon', scene, mats.flash);
  mm.applyFog = false;
  mm.position = MOON.scale(200);
  mm.lookAt(V(0, 0, 0));
  mm.rotate(B.Axis.Y, PI, B.Space.LOCAL);
  mm.infiniteDistance = false;
  return { map, fires, flames };
}
