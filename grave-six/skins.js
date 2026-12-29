// The unlockable weapons. Every revolver keeps the same grip, cylinder pivot and muzzle line,
// so the flip reload works on all of them, but the body around it is its own thing.
import { Geo, revolver, karambit, oval } from './models.js?v=20261229181138';
const B = window.BABYLON,
  V = (x, y, z) => new B.Vector3(x, y, z),
  PI = Math.PI,
  VOID = '#070407';
const node = (name, scene, parent, x = 0, y = 0, z = 0) => {
  const n = new B.TransformNode(name, scene);
  n.parent = parent || null;
  n.position.set(x, y, z);
  return n;
};
const mirror = f => {
    f(1);
    f(-1);
  },
  at = i => [Math.cos((i / 6) * PI * 2) * 0.0165, Math.sin((i / 6) * PI * 2) * 0.0165];
const shine = (mesh, hex, k = 0.7) => {
  const c = B.Color3.FromHexString(hex);
  mesh.shine = [c.r * k, c.g * k, c.b * k];
  return mesh;
};
// Ring of points around z, for lofting barrels
const hoop = (z, r, n = 10, y = 0.052, x = 0) =>
  Array.from({ length: n }, (_, i) =>
    V(x + Math.cos(((i + 0.5) / n) * PI * 2) * r, y + Math.sin(((i + 0.5) / n) * PI * 2) * r, z),
  );

function chassis(scene, mats, color, muzzleZ) {
  const root = node('revolver', scene),
    hammer = node('hammer', scene, root, 0, 0.052, -0.022),
    crane = node('crane', scene, root, -0.004, 0.006, 0.058),
    drum = node('drum', scene, crane, 0.004, 0.032, 0),
    rounds = [];
  for (let i = 0; i < 6; i++) {
    const r = node('round', scene, drum);
    rounds.push(r);
    shine(
      new Geo()
        .prism(...at(i), -0.039, 0.0072, 0.0072, 0.005, color, 6, 'z')
        .mesh('charge', scene, mats.flash, r),
      color,
      0.5,
    );
  }
  return { root, hammer, crane, drum, rounds, muzzle: node('muzzle', scene, root, 0, 0.052, muzzleZ) };
}

function spine(scene, mats) {
  // a spine for a barrel, a beast's jaws for a muzzle
  const G = '#5fe39a',
    BONE = '#d6c9a8',
    OLD = '#94836a',
    SINEW = '#6b1f22',
    c = chassis(scene, mats, G, 0.385),
    g = new Geo(),
    e = new Geo();
  for (let i = 0; i < 8; i++) {
    const z = 0.132 + i * 0.0215,
      k = 1 - i * 0.03;
    g.prism(0, 0.052, z, 0.0165 * k, 0.0145 * k, 0.0135, i % 2 ? BONE : '#c7b994', 8, 'z').spike(
      [0, 0.064, z],
      [0, 0.096 * k + 0.002, z - 0.017],
      0.0062,
      BONE,
    );
    mirror(s => g.spike([s * 0.012, 0.05, z], [s * 0.034 * k, 0.038, z - 0.012], 0.0055, OLD));
  }
  e.prism(0, 0.052, 0.215, 0.0095, 0.0095, 0.19, G, 6, 'z');
  // Skull at the muzzle: long snout above, dropped jaw below, fire in the throat
  g.loft(
    [
      hoop(0.298, 0.016, 8, 0.066),
      hoop(0.318, 0.028, 8, 0.076),
      hoop(0.345, 0.022, 8, 0.074),
      hoop(0.382, 0.0125, 8, 0.069),
    ],
    BONE,
  );
  g.tube(
    [
      [0, 0.034, 0.302],
      [0, 0.016, 0.332],
      [0, 0.012, 0.372],
    ],
    [0.014, 0.012, 0.007],
    6,
    OLD,
  );
  e.prism(0, 0.048, 0.33, 0.01, 0.014, 0.05, G, 6, 'z');
  mirror(s => {
    g.box(s * 0.0225, 0.084, 0.327, 0.009, 0.012, 0.015, VOID);
    e.box(s * 0.0268, 0.084, 0.328, 0.002, 0.006, 0.008, '#d4ffe4');
    g.tube(
      [
        [s * 0.018, 0.094, 0.31],
        [s * 0.042, 0.112, 0.29],
        [s * 0.052, 0.114, 0.25],
        [s * 0.042, 0.106, 0.215],
      ],
      [0.0095, 0.008, 0.0055, 0.0006],
      6,
      '#40302a',
    );
    for (let i = 0; i < 4; i++) {
      const z = 0.338 + i * 0.012,
        w = 0.0165 - i * 0.0025;
      g.spike([s * w, 0.062, z], [s * w, i === 3 ? 0.034 : 0.046, z + 0.002], 0.0038, '#f1e8cf').spike(
        [s * w * 0.6, 0.02, z - 0.004],
        [s * w * 0.75, 0.036, z],
        0.003,
        '#f1e8cf',
      );
    }
  });
  // Frame: one arched bone over the cylinder, ribs down the right side only (the cylinder swings out left)
  g.tube(
    [
      [0, 0.05, 0.135],
      [0, 0.082, 0.112],
      [0, 0.092, 0.055],
      [0, 0.082, 0.0],
      [0, 0.05, -0.018],
      [0, 0.01, -0.03],
    ],
    [0.013, 0.011, 0.009, 0.012, 0.017, 0.016],
    6,
    BONE,
  ).tube(
    [
      [0, 0.034, 0.128],
      [0, 0.0, 0.1],
      [0, 0, 0.0],
    ],
    [0.009, 0.008, 0.01],
    5,
    OLD,
  );
  for (const z of [0.026, 0.056, 0.086])
    g.tube(
      [
        [0.002, 0.09, z],
        [0.029, 0.074, z],
        [0.036, 0.04, z + 0.003],
        [0.026, 0.01, z + 0.004],
      ],
      [0.0058, 0.0062, 0.005, 0.0015],
      5,
      '#c7b994',
    );
  g.tube(
    [
      [0, -0.002, 0.066],
      [0, -0.034, 0.056],
      [0, -0.042, 0.03],
      [0, -0.026, 0.004],
    ],
    [0.005, 0.0045, 0.004, 0.005],
    5,
    OLD,
  ).spike([0, -0.002, 0.036], [0, -0.03, 0.04], 0.005, '#40302a');
  g.tube(
    [
      [0, 0.0, -0.03],
      [0, -0.035, -0.046],
      [0, -0.075, -0.06],
      [0, -0.096, -0.068],
    ],
    [0.017, 0.0135, 0.014, 0.019],
    7,
    BONE,
  );
  mirror(s => g.prism(s * 0.011, -0.106, -0.072, 0.014, 0.011, 0.02, '#c7b994', 7));
  for (const t of [0.03, 0.045, 0.06])
    g.box(0, -t, -0.044 - (t - 0.03) * 0.4, 0.031, 0.006, 0.032, SINEW, 0.4);
  g.mesh('body', scene, mats.hand, c.root);
  shine(e.mesh('soulfire', scene, mats.flash, c.root), G);
  const d = new Geo().prism(0, 0, 0, 0.0095, 0.0095, 0.07, SINEW, 6, 'z');
  for (let i = 0; i < 6; i++) {
    const [x, y] = at(i);
    d.tube(
      [
        [x, y, -0.036],
        [x * 1.1, y * 1.1, -0.026],
        [x * 0.98, y * 0.98, 0],
        [x * 1.1, y * 1.1, 0.026],
        [x, y, 0.036],
      ],
      [0.0085, 0.0105, 0.0078, 0.0105, 0.008],
      6,
      i % 2 ? BONE : '#c7b994',
    ).prism(x, y, -0.0362, 0.0055, 0.0055, 0.0015, VOID, 6, 'z');
  }
  d.mesh('drumMesh', scene, mats.hand, c.drum);
  new Geo()
    .tube(
      [
        [0, 0, 0],
        [0, 0.026, -0.006],
        [0, 0.044, -0.028],
      ],
      [0.007, 0.0055, 0.0006],
      5,
      '#40302a',
    )
    .mesh('hammerMesh', scene, mats.hand, c.hammer);
  return c;
}

function drowned(scene, mats) {
  // short bronze blunderbuss, throttled by tentacles
  const G = '#38d6d0',
    BR = '#4f8a7c',
    GOLD = '#b08a48',
    DEEP = '#2b4a4c',
    FLESH = '#7a3f5c',
    c = chassis(scene, mats, G, 0.3),
    g = new Geo(),
    e = new Geo(),
    f = new Geo();
  g.loft(
    [
      hoop(0.118, 0.025, 12),
      hoop(0.17, 0.021, 12),
      hoop(0.215, 0.024, 12),
      hoop(0.255, 0.036, 12),
      hoop(0.285, 0.055, 12),
    ],
    BR,
  );
  g.loft([hoop(0.281, 0.0565, 12), hoop(0.293, 0.0585, 12)], GOLD);
  for (const [z, r] of [
    [0.128, 0.0265],
    [0.19, 0.0245],
    [0.243, 0.034],
  ])
    g.prism(0, 0.052, z, r, r, 0.009, GOLD, 12, 'z');
  e.prism(0, 0.052, 0.2942, 0.04, 0.04, 0.001, '#0e4f58', 12, 'z')
    .prism(0, 0.052, 0.2952, 0.026, 0.026, 0.001, G, 12, 'z')
    .prism(0, 0.052, 0.2962, 0.012, 0.012, 0.001, '#d9fffb', 10, 'z');
  for (let k = 0; k < 3; k++) {
    // tentacles wind up the barrel and curl over the lip
    const p = [],
      r = [],
      a0 = (k * PI * 2) / 3,
      N = 20;
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        z = 0.1 + t * 0.2,
        bore = z < 0.215 ? 0.026 : 0.026 + ((z - 0.215) / 0.075) ** 1.4 * 0.036,
        a = a0 + t * 5.4,
        q = t > 0.92 ? (t - 0.92) * 0.12 : 0;
      p.push([Math.cos(a) * (bore + 0.004 + q), 0.052 + Math.sin(a) * (bore + 0.004 + q), z]);
      r.push(0.0098 * (1 - t) ** 0.6 + 0.0008);
    }
    f.tube(p, r, 6, FLESH);
    for (let i = 2; i < N - 4; i += 2) {
      const [x, y, z] = p[i],
        l = Math.hypot(x, y - 0.052);
      f.prism(
        x + (x / l) * r[i] * 0.85,
        y + ((y - 0.052) / l) * r[i] * 0.85,
        z,
        0.0034,
        0.0034,
        0.005,
        '#d59ab0',
        6,
        'z',
      );
    }
  }
  for (const [x, y, z] of [
    [0.02, 0.078, 0.1],
    [0.012, 0.085, 0.112],
    [-0.016, 0.084, 0.02],
    [0.02, 0.02, -0.014],
    [0.018, 0.03, -0.02],
    [-0.012, 0.084, 0.008],
  ])
    g.prism(x, y, z, 0.007, 0.0035, 0.01, '#cfc7ac', 6).prism(
      x,
      y + 0.005,
      z,
      0.0022,
      0.0022,
      0.0015,
      VOID,
      6,
    );
  g.box(0, 0.076, 0.052, 0.03, 0.014, 0.14, DEEP)
    .box(0, 0.0, 0.052, 0.026, 0.014, 0.136, DEEP)
    .box(0, 0.036, 0.118, 0.034, 0.078, 0.012, BR);
  g.loft([hoop(-0.028, 0.026, 10, 0.036), hoop(-0.012, 0.036, 10, 0.036), hoop(0.004, 0.034, 10, 0.036)], BR);
  g.ring(0, 0.036, -0.02, 0.021, 0.003, GOLD, 'z', 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    g.prism(Math.cos(a) * 0.027, 0.036 + Math.sin(a) * 0.027, -0.022, 0.0035, 0.0035, 0.006, GOLD, 6, 'z');
  }
  g.ring(0, -0.021, 0.035, 0.024, 0.0042, GOLD, 'x', 12, PI, PI * 2).box(
    0,
    -0.014,
    0.034,
    0.006,
    0.022,
    0.006,
    DEEP,
    -0.3,
  );
  f.tube(
    [
      [0, -0.002, -0.024],
      [0, -0.035, -0.046],
      [0, -0.07, -0.058],
      [0, -0.102, -0.062],
      [0, -0.128, -0.05],
      [0, -0.134, -0.026],
      [0, -0.118, -0.014],
      [0, -0.108, -0.026],
    ],
    [0.02, 0.0185, 0.017, 0.015, 0.012, 0.0085, 0.0055, 0.001],
    7,
    FLESH,
  ); // the grip is a tentacle too
  for (const t of [0.03, 0.044, 0.058, 0.072])
    f.box(0, -t, -0.042 - (t - 0.03) * 0.36, 0.042, 0.007, 0.041, '#a58a5c', 0.42);
  g.mesh('body', scene, mats.steel, c.root);
  f.mesh('flesh', scene, mats.hand, c.root);
  shine(e.mesh('tide', scene, mats.flash, c.root), G, 0.6);
  const d = new Geo().loft(
      [
        hoop(-0.037, 0.0265, 12, 0),
        hoop(-0.012, 0.031, 12, 0),
        hoop(0.012, 0.031, 12, 0),
        hoop(0.037, 0.0265, 12, 0),
      ],
      BR,
    ),
    w = new Geo();
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * PI * 2,
      x = Math.cos(a),
      y = Math.sin(a);
    d.box(x * 0.0302, y * 0.0302, 0, 0.005, 0.017, 0.022, GOLD, 0, 0, a);
    w.box(x * 0.0325, y * 0.0325, 0, 0.002, 0.011, 0.015, G, 0, 0, a);
    d.prism(...at(i), -0.0002, 0.006, 0.006, 0.0752, VOID, 7, 'z');
  }
  d.mesh('drumMesh', scene, mats.steel, c.drum);
  shine(w.mesh('tide', scene, mats.flash, c.drum), G, 0.5);
  new Geo()
    .box(0, 0.018, -0.004, 0.008, 0.036, 0.009, GOLD, -0.2)
    .tube(
      [
        [0, 0.04, 0.008],
        [0, 0.03, -0.012],
        [0, 0.044, -0.026],
      ],
      [0.002, 0.005, 0.0008],
      5,
      GOLD,
    )
    .box(0, 0.036, -0.007, 0.026, 0.005, 0.005, GOLD)
    .mesh('hammerMesh', scene, mats.steel, c.hammer);
  return c;
}

function vesper(scene, mats) {
  // a long white nave with stained glass and gold wings
  const G = '#ffcf5a',
    W = '#e6ddd0',
    S = '#bdb2ab',
    GOLD = '#d0a040',
    GLASS = ['#ff4f6d', '#4f8dff', '#ffc94f', '#8a5cff', '#3fd6a0', '#ff8a3a'],
    c = chassis(scene, mats, G, 0.415),
    g = new Geo(),
    y = new Geo(),
    e = new Geo();
  g.box(0, 0.05, 0.255, 0.02, 0.036, 0.27, W).box(0, 0.029, 0.25, 0.026, 0.006, 0.26, S);
  g.solid(
    [
      V(-0.014, 0.068, 0.122),
      V(0.014, 0.068, 0.122),
      V(0.014, 0.068, 0.39),
      V(-0.014, 0.068, 0.39),
      V(0, 0.084, 0.122),
      V(0, 0.084, 0.39),
    ],
    [
      [0, 1, 2, 3],
      [0, 3, 5, 4],
      [1, 2, 5, 4],
      [0, 1, 4],
      [2, 3, 5],
    ],
    '#5a5470',
  );
  for (let i = 0; i < 6; i++) {
    const z = 0.146 + i * 0.04;
    mirror(s => {
      const p = (dz, yy, o = 0.0116) => V(s * o, yy, z + dz);
      e.solid(
        [
          p(-0.0095, 0.037),
          p(0.0095, 0.037),
          p(0.0095, 0.053),
          p(0, 0.064),
          p(-0.0095, 0.053),
          V(0, 0.05, z),
        ],
        [[0, 1, 2, 3, 4]],
        GLASS[i],
        0,
      );
      y.box(s * 0.0125, 0.05, z, 0.002, 0.026, 0.0016, GOLD).box(
        s * 0.0125,
        0.046,
        z,
        0.002,
        0.0016,
        0.019,
        GOLD,
      );
      g.box(s * 0.013, 0.05, z + 0.02, 0.006, 0.04, 0.006, W);
      g.tube(
        [
          [s * 0.013, 0.04, z + 0.02],
          [s * 0.026, 0.026, z + 0.02],
          [s * 0.029, 0.006, z + 0.02],
        ],
        [0.003, 0.0032, 0.0034],
        4,
        S,
      ).spike([s * 0.029, 0.016, z + 0.02], [s * 0.029, 0.044, z + 0.02], 0.0042, W); // flying buttress and pinnacle
    });
    y.spike([0, 0.082, z + 0.02], [0, 0.096, z + 0.02], 0.0028, GOLD);
  }
  g.box(0, 0.006, 0.25, 0.064, 0.005, 0.24, S);
  y.ring(0, 0.052, 0.395, 0.031, 0.0036, GOLD, 'z', 18).ring(0, 0.052, 0.395, 0.0115, 0.0025, GOLD, 'z', 10); // rose window around the bore
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2,
      b = a + (PI * 2) / 12,
      p = (t, r) => V(Math.cos(t) * r, 0.052 + Math.sin(t) * r, 0.394);
    e.solid(
      [p(a, 0.013), p(a, 0.029), p(b, 0.029), p(b, 0.013), V(0, 0.052, 0.3)],
      [[0, 1, 2, 3]],
      GLASS[i % 6],
      0,
    );
    y.box(Math.cos(a) * 0.021, 0.052 + Math.sin(a) * 0.021, 0.396, 0.018, 0.0018, 0.003, GOLD, 0, 0, a);
  }
  g.prism(0, 0.052, 0.398, 0.0085, 0.0085, 0.03, W, 8, 'z').prism(
    0,
    0.052,
    0.4132,
    0.006,
    0.006,
    0.001,
    VOID,
    8,
    'z',
  );
  g.box(0, 0.077, 0.055, 0.022, 0.011, 0.14, W)
    .box(0, 0.002, 0.055, 0.022, 0.011, 0.136, W)
    .box(0, 0.036, 0.121, 0.03, 0.076, 0.013, W)
    .box(0, 0.034, -0.012, 0.03, 0.074, 0.022, W);
  y.box(0, 0.084, 0.055, 0.012, 0.004, 0.13, GOLD);
  mirror(s => {
    for (let i = 0; i < 5; i++)
      y.solid(
        [
          V(s * 0.016, 0.05 - i * 0.009, -0.01),
          V(s * 0.0155, 0.042 - i * 0.009, -0.008),
          V(s * (0.036 - i * 0.003), 0.078 - i * 0.021, -0.082 + i * 0.012),
          V(s * (0.0345 - i * 0.003), 0.07 - i * 0.021, -0.07 + i * 0.012),
          V(s * 0.02, 0.05 - i * 0.012, -0.03),
        ],
        [[0, 1, 3, 2]],
        i % 2 ? '#b98a30' : GOLD,
      );
  });
  y.ring(0, -0.02, 0.035, 0.022, 0.003, GOLD, 'x', 12, PI, PI * 2).box(
    0,
    -0.014,
    0.034,
    0.005,
    0.022,
    0.005,
    GOLD,
    -0.3,
  );
  g.tube(
    [
      [0, -0.004, -0.024],
      [0, -0.03, -0.04],
      [0, -0.088, -0.064],
    ],
    [0.017, 0.0155, 0.0165],
    8,
    W,
  );
  for (const [a, b] of [
    [-0.014, -0.031],
    [-0.086, -0.063],
  ])
    y.box(0, a, b, 0.038, 0.007, 0.038, GOLD, 0.38);
  y.loft(
    [
      oval(-0.094, 0.013, 0.013, 0.013, 9, -0.066),
      oval(-0.108, 0.018, 0.018, 0.018, 9, -0.07),
      oval(-0.122, 0.026, 0.026, 0.026, 9, -0.074),
    ],
    GOLD,
  ).prism(0, -0.126, -0.075, 0.006, 0.006, 0.01, '#8a6424', 6); // bell
  g.mesh('body', scene, mats.hand, c.root);
  y.mesh('gold', scene, mats.steel, c.root);
  shine(e.mesh('glass', scene, mats.flash, c.root), '#c08a90', 0.32);
  const d = new Geo()
      .prism(0, 0, -0.034, 0.0275, 0.0275, 0.006, GOLD, 12, 'z')
      .prism(0, 0, 0.034, 0.0275, 0.0275, 0.006, GOLD, 12, 'z'),
    w = new Geo();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2,
      b = a + PI / 3,
      m = (a + b) / 2;
    d.box(Math.cos(a) * 0.0262, Math.sin(a) * 0.0262, 0, 0.004, 0.004, 0.068, GOLD, 0, 0, a).prism(
      ...at(i),
      -0.0002,
      0.006,
      0.006,
      0.0752,
      VOID,
      7,
      'z',
    );
    for (const z of [-0.016, 0.016])
      w.box(
        Math.cos(m) * 0.0226,
        Math.sin(m) * 0.0226,
        z,
        0.0024,
        0.0255,
        0.029,
        GLASS[(i + (z > 0 ? 2 : 0)) % 6],
        0,
        0,
        m,
      );
    d.box(Math.cos(m) * 0.0232, Math.sin(m) * 0.0232, 0, 0.003, 0.026, 0.003, GOLD, 0, 0, m);
  }
  d.mesh('drumMesh', scene, mats.steel, c.drum);
  shine(w.mesh('glass', scene, mats.flash, c.drum), '#c08a90', 0.32);
  new Geo()
    .box(0, 0.02, -0.004, 0.006, 0.04, 0.006, GOLD, -0.2)
    .box(0, 0.032, -0.007, 0.022, 0.005, 0.005, GOLD, -0.2)
    .spike([0, 0.036, -0.008], [0, 0.056, -0.014], 0.005, GOLD)
    .mesh('hammerMesh', scene, mats.steel, c.hammer);
  return c;
}

function unmade(scene, mats) {
  // black shards held near each other by a violet current
  const G = '#c25cff',
    HOT = '#f0d6ff',
    K = ['#3a2c55', '#4a3a6b', '#2c2144'],
    c = chassis(scene, mats, G, 0.375),
    bits = [];
  const crystal = (g, w, h, l, col, skew = 0) =>
    g.solid(
      [
        V(0, 0, l / 2),
        V(0, 0, -l / 2),
        V(w, skew, l * 0.08),
        V(-w, -skew, -l * 0.05),
        V(skew, h, -l * 0.1),
        V(-skew, -h, l * 0.06),
      ],
      [
        [0, 2, 4],
        [0, 4, 3],
        [0, 3, 5],
        [0, 5, 2],
        [1, 2, 4],
        [1, 4, 3],
        [1, 3, 5],
        [1, 5, 2],
      ],
      col,
      0.35,
    );
  const shard = (parent, x, y, z, w, h, l, rx = 0, ry = 0, rz = 0, drift = 0.003) => {
    const n = node('shard', scene, parent, x, y, z);
    n.rotation.set(rx, ry, rz);
    const i = bits.length;
    crystal(new Geo(), w, h, l, K[i % 3], w * 0.25).mesh('shardMesh', scene, mats.steel, n);
    const e = new Geo().solid(
      [
        V(w * 0.99, w * 0.25, l * 0.08),
        V(0, 0, l * 0.5),
        V(w * 0.25, h * 0.99, -l * 0.1),
        V(w * 0.62, h * 0.6, 0),
        V(0, 0, 0),
      ],
      [
        [0, 1, 3],
        [1, 2, 3],
      ],
      G,
      0,
    );
    e.solid(
      [
        V(w * 0.9, w * 0.2, l * 0.1),
        V(w * 0.3, h * 0.85, -l * 0.08),
        V(w * 0.63, h * 0.58, 0.001),
        V(0, 0, 0),
      ],
      [[0, 1, 2]],
      HOT,
      0,
    );
    if (i % 5 !== 1) shine(e.mesh('void', scene, mats.flash, n), G, 0.4);
    bits.push({ n, x, y, z, rx, ry, rz, drift, s: i * 1.7 });
    return n;
  };
  const e = new Geo().prism(0, 0.052, 0.235, 0.0055, 0.003, 0.25, HOT, 5, 'z'); // the current itself, running crooked
  let p = [0, 0.052, 0.11];
  for (let i = 1; i <= 11; i++) {
    const q = [Math.sin(i * 2.4) * 0.011, 0.052 + Math.cos(i * 1.9) * 0.011, 0.11 + i * 0.023];
    e.tube([p, q], 0.0016, 4, G);
    p = q;
  }
  p = [0, 0.04, -0.012];
  for (const q of [
    [0.004, 0.01, -0.02],
    [-0.003, -0.02, -0.036],
    [0.003, -0.06, -0.052],
    [0, -0.1, -0.07],
  ]) {
    e.tube([p, q], 0.003, 4, G);
    p = q;
  }
  shine(e.mesh('void', scene, mats.flash, c.root), G, 0.85);
  for (const [z, r, l, k] of [
    [0.158, 0.019, 0.075, 4],
    [0.225, 0.0165, 0.07, 3],
    [0.285, 0.0145, 0.06, 3],
  ])
    for (let i = 0; i < k; i++) {
      const a = (i / k) * PI * 2 + z * 21;
      shard(
        c.root,
        Math.cos(a) * r,
        0.052 + Math.sin(a) * r,
        z + (i % 2) * 0.012,
        0.0135,
        0.0115,
        l * 1.12,
        0,
        0,
        a,
      );
    }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4,
      x = Math.cos(a),
      y = Math.sin(a);
    shard(c.root, x * 0.022, 0.052 + y * 0.022, 0.345, 0.0075, 0.0125, 0.095, -y * 0.3, x * 0.3, a, 0.005);
  } // a claw of blades at the muzzle
  shard(c.root, 0, 0.083, 0.055, 0.0105, 0.0085, 0.15);
  shard(c.root, 0.004, 0.0, 0.055, 0.0105, 0.0075, 0.13);
  shard(c.root, 0, 0.034, -0.02, 0.0165, 0.034, 0.036);
  shard(c.root, 0, 0.04, 0.119, 0.017, 0.028, 0.022);
  for (let i = 0; i < 5; i++) {
    const a = PI + ((i + 0.5) / 5) * PI;
    shard(
      c.root,
      0,
      -0.016 + Math.sin(a) * 0.025,
      0.035 + Math.cos(a) * 0.027,
      0.0035,
      0.0035,
      0.015,
      a,
      0,
      0,
      0.0015,
    );
  }
  shard(c.root, 0, -0.018, 0.034, 0.003, 0.003, 0.022, 1.3, 0, 0, 0.001);
  shard(c.root, 0.003, -0.026, -0.04, 0.018, 0.016, 0.055, 1.15, 0, 0, 0.0008);
  shard(c.root, -0.002, -0.064, -0.056, 0.018, 0.017, 0.058, 1.2, 0, 0.3, 0.0008);
  shard(c.root, 0, -0.106, -0.076, 0.016, 0.02, 0.05, 1.0, 0, 0, 0.003);
  shard(c.root, 0.034, 0.075, 0.0, 0.004, 0.006, 0.03, 0.3, 0.5, 0, 0.007);
  shard(c.root, -0.032, 0.09, 0.1, 0.0035, 0.005, 0.024, -0.2, 0.4, 1, 0.008);
  shard(c.root, 0.03, 0.02, 0.15, 0.0035, 0.005, 0.026, 0.2, -0.3, 0.6, 0.008);
  shine(
    new Geo()
      .prism(0, 0, -0.008, 0.003, 0.009, 0.016, HOT, 6, 'z')
      .prism(0, 0, 0.012, 0.009, 0.002, 0.024, G, 6, 'z')
      .mesh('void', scene, mats.flash, c.drum),
    G,
    0.8,
  );
  for (let i = 0; i < 6; i++) {
    const [x, y] = at(i);
    shard(c.drum, x * 1.35, y * 1.35, 0, 0.0088, 0.0088, 0.078, 0, 0, (i / 6) * PI * 2, 0.0018);
  }
  const h = node('hs', scene, c.hammer);
  shard(h, 0, 0.026, -0.012, 0.005, 0.0055, 0.045, 0.9, 0, 0, 0.001);
  c.idle = t => {
    for (const b of bits) {
      b.n.position.set(
        b.x + Math.sin(t * 1.3 + b.s) * b.drift,
        b.y + Math.sin(t * 1.7 + b.s * 2) * b.drift,
        b.z + Math.cos(t * 1.1 + b.s) * b.drift,
      );
      b.n.rotation.z = b.rz + Math.sin(t * 0.9 + b.s) * b.drift * 22;
    }
  };
  return c;
}

const BUILD = {
  hell: revolver,
  spine,
  drowned,
  vesper,
  void: unmade,
  claw: karambit,
  rib: (s, m) =>
    karambit(s, m, {
      back: '#a8987a',
      side: '#dccfae',
      edge: '#5fe39a',
      edgeName: '#5fe39a',
      grip: '#8f3030',
      wrap: '#5a1a1c',
      metal: '#c7b994',
      barb: '#dccfae',
      barbs: 0.024,
      jag: 0.12,
      soft: true,
    }),
  glass: (s, m) =>
    karambit(s, m, {
      back: '#4a2a72',
      side: '#a06ae0',
      edge: '#f0d6ff',
      edgeName: '#c25cff',
      grip: '#1c1626',
      wrap: '#7d3fc0',
      metal: '#2c2340',
      barb: '#6a3aa8',
      barbs: 0.014,
      jag: 0.34,
      sides: 6,
      cuts: 5,
    }),
};
export function build(id, scene, mats) {
  return BUILD[id](scene, mats);
}

// The same weapons in other fighters' hands: each skin is baked down to two or three meshes once,
// and every fighter carrying it shares them.
const baked = {};
export function carry(id, scene, mats, parent, color) {
  if (!baked[id]) {
    const w = build(id, scene, mats),
      groups = new Map();
    w.root.computeWorldMatrix(true);
    for (const m of w.root.getChildMeshes()) {
      m.computeWorldMatrix(true);
      if (!groups.has(m.material)) groups.set(m.material, []);
      groups.get(m.material).push(m);
    }
    baked[id] = [...groups].map(([mat, list]) => {
      const glow = list.find(m => m.shine)?.shine,
        one = B.Mesh.MergeMeshes(list, true, true);
      one.name = 'carried';
      one.material = mat;
      one.isPickable = false;
      one.setEnabled(false);
      return { one, glow, lit: mat === mats.flash };
    });
    w.root.dispose();
  }
  const hold = node('held', scene, parent);
  for (const { one, glow, lit } of baked[id]) {
    const m = one.clone('carried', hold);
    m.setEnabled(true);
    m.isPickable = false;
    if (lit) glow ? (m.shine = glow) : shine(m, color, 0.6);
  }
  return hold;
}

// ---- Loot box: a horned reliquary with a lid that throws open --------------
export function reliquary(scene, mats) {
  const root = node('reliquary', scene),
    lid = node('lid', scene, root, 0, 0.055, 0.075),
    g = new Geo(),
    t = new Geo(),
    e = new Geo(),
    W = '#3a2230',
    I = '#3d3d4c',
    BONE = '#ccbd9e';
  g.box(0, 0, 0, 0.27, 0.11, 0.15, W, 0, 0, 0, 1.06, 1.08);
  for (const x of [-0.13, 0, 0.13]) g.box(x, 0, 0, 0.022, 0.12, 0.17, I);
  g.box(0, -0.054, 0, 0.3, 0.018, 0.18, I);
  mirror(s => mirror(q => g.spike([s * 0.135, -0.05, q * 0.08], [s * 0.165, -0.085, q * 0.1], 0.014, BONE)));
  g.mesh('box', scene, mats.hand, root);
  t.loft(
    [
      [-0.145, 0, 0.012],
      [-0.145, 0, -0.162],
      [-0.1, 0.05, -0.12],
      [-0.1, 0.05, -0.03],
    ]
      .map(p => p)
      .reduce((r, p) => (r[0].push(V(...p)), r[1].push(V(-p[0], p[1], p[2])), r), [[], []]),
    W,
  );
  for (const x of [-0.1, 0, 0.1]) t.box(x, 0.028, -0.075, 0.02, 0.054, 0.165, I, 0, 0, 0, 1, 0.62);
  t.box(0, 0.012, -0.17, 0.062, 0.056, 0.03, BONE).box(0, -0.024, -0.168, 0.038, 0.022, 0.024, '#85745f');
  mirror(s => {
    t.box(s * 0.015, 0.014, -0.186, 0.016, 0.015, 0.004, VOID);
    e.box(s * 0.015, 0.014, -0.189, 0.008, 0.007, 0.002, '#ff6a1f');
    t.tube(
      [
        [s * 0.1, 0.045, -0.08],
        [s * 0.15, 0.075, -0.09],
        [s * 0.18, 0.12, -0.1],
        [s * 0.165, 0.165, -0.12],
      ],
      [0.018, 0.015, 0.01, 0.001],
      6,
      '#33241f',
    );
  });
  t.mesh('lidMesh', scene, mats.hand, lid);
  shine(e.mesh('ember', scene, mats.flash, lid), '#ff6a1f');
  const heart = new Geo()
    .box(0, 0.052, 0, 0.25, 0.012, 0.13, '#ffffff')
    .mesh('heart', scene, mats.flash, root);
  return { root, lid, heart };
}
export function soulFlame(scene, mats) {
  const root = node('souls', scene),
    G = '#5fe39a';
  for (const [x, k, c] of [
    [0, 1, G],
    [-0.045, 0.6, '#3fbf7a'],
    [0.045, 0.68, '#3fbf7a'],
  ])
    shine(
      new Geo()
        .prism(x, -0.02 * k, 0, 0.004, 0.032 * k, 0.045 * k, c, 7)
        .prism(x, 0.042 * k, 0, 0.032 * k, 0.001, 0.08 * k, c, 7)
        .mesh('soul', scene, mats.flash, root),
      G,
      0.6,
    );
  shine(
    new Geo()
      .prism(0, -0.012, -0.03, 0.002, 0.014, 0.024, '#e4ffee', 6)
      .prism(0, 0.016, -0.03, 0.014, 0.001, 0.034, '#e4ffee', 6)
      .mesh('soul', scene, mats.flash, root),
    G,
    0.6,
  );
  return root;
}
