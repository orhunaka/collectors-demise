// The unlockable weapons. Every revolver keeps the same grip, cylinder pivot and muzzle line,
// so the flip reload works on all of them, but the body around it is its own thing.
import { Geo, revolver, karambit, oval } from './models.js?v=20261231094953';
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

// ---- Butterfly knives ------------------------------------------------------
// The blade turns on the first handle, and the second handle turns on the blade, like the real thing.
// Origin at the pivots: blade up (+y), edge forward (+z), both handles down. One skin per element.
const MOTH = {
  moth: { glow: '#ff6a1f' },
  'moth-ember': { glow: '#ff8a4c' },
  'moth-tide': { glow: '#4cc3ff' },
  'moth-grove': { glow: '#7be07b' },
  'moth-storm': { glow: '#ffe45c' },
  'moth-stone': { glow: '#ffc27a' },
  'moth-void': { glow: '#c18bff' },
};
function moth(scene, mats, id) {
  const G = MOTH[id].glow,
    el = id.split('-')[1] || 'none',
    P = 0.0085,
    root = node('moth', scene),
    safe = node('safe', scene, root, 0, 0, -P),
    blade = node('bladeTurn', scene, root, 0, 0, -P),
    bite = node('bite', scene, blade, 0, 0, P * 2),
    bits = [];
  const crystal = (g, w, h, d, col, y = 0, z = 0) =>
    g.solid(
      [
        V(0, y + h / 2, z),
        V(0, y - h / 2, z),
        V(w, y, z),
        V(-w, y, z),
        V(0, y + h * 0.08, z + d),
        V(0, y - h * 0.06, z - d),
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
      0.3,
    );

  // -- blade: stations of [height, back, edge, half thickness]
  const m = new Geo(),
    e = new Geo(),
    cut = (st, back, face, rim, both) => {
      const at = ([y, zb, ze, t]) => [
        V(0, y, zb + P),
        V(t, y, zb * 0.62 + ze * 0.38 + P),
        V(0, y, ze + P),
        V(-t, y, zb * 0.62 + ze * 0.38 + P),
      ];
      for (let i = 0; i + 1 < st.length; i++) {
        const pts = [...at(st[i]), ...at(st[i + 1])];
        m.solid(
          pts,
          [
            [0, 1, 5, 4],
            [3, 0, 4, 7],
          ],
          back,
          0.1,
        ).solid(
          pts,
          [
            [1, 2, 6, 5],
            [2, 3, 7, 6],
            [0, 1, 2, 3],
            [4, 5, 6, 7],
          ],
          face,
          0.1,
        );
        for (const k of both ? [1, 2] : [2]) {
          const a = st[i],
            b = st[i + 1],
            q = k === 2 ? 1 : -1;
          e.tube(
            [
              [0, a[0], a[k] + P + q * 0.0004],
              [0, b[0], b[k] + P + q * 0.0004],
            ],
            [0.0011, 0.0011],
            4,
            rim,
          );
        }
      }
    };
  m.box(0, 0, P, 0.0085, 0.02, 0.026, '#565b6e');
  if (el === 'none') {
    cut(
      [
        [0.008, -0.011, 0.011, 0.0032],
        [0.05, -0.0115, 0.0125, 0.0032],
        [0.088, -0.0105, 0.0115, 0.0028],
        [0.108, -0.004, 0.0085, 0.002],
        [0.134, 0.0035, 0.004, 0.0004],
      ],
      '#3d3d4c',
      '#9a9fb4',
      G,
    );
    for (const y of [0.03, 0.046, 0.062]) e.box(0, y, P - 0.002, 0.0072, 0.008, 0.0022, G);
  } else if (el === 'ember') {
    // a flame, frozen mid-lick
    const st = Array.from({ length: 14 }, (_, i) => {
      const t = i / 13,
        o = Math.sin(i * 1.15) * 0.0068 * (0.5 + t * 0.7),
        w = 0.0125 * (1 - t ** 2.4) + 0.0003;
      return [0.008 + t * 0.138, o - w, o + w, 0.0036 * (1 - t * 0.8)];
    });
    cut(st, '#3a0f0a', '#8c2413', '#ffb45e', true);
    for (let i = 1; i < 11; i++) {
      const a = st[i],
        b = st[i + 1];
      e.tube(
        [
          [0, a[0], (a[1] + a[2]) / 2 + P],
          [0, b[0], (b[1] + b[2]) / 2 + P],
        ],
        [0.0044 * (1 - i / 14), 0.0044 * (1 - (i + 1) / 14)],
        4,
        i % 2 ? G : '#ff5a1c',
      );
    }
  } else if (el === 'tide') {
    // a breaking wave
    const st = Array.from({ length: 12 }, (_, i) => {
      const t = i / 11,
        o = 0.012 * Math.sin(t * 2.6) - 0.04 * t ** 3,
        w = 0.0135 * (1 - t ** 3) + 0.0003;
      return [0.008 + t * 0.128, o - w, o + w, 0.0034 * (1 - t * 0.7)];
    });
    cut(st, '#0b3a6e', '#2f86c4', '#d9f6ff');
    for (const i of [3, 5, 7, 9]) {
      const [y, zb] = st[i],
        k = 1 - i * 0.05;
      m.tube(
        [
          [0, y - 0.004, zb + P + 0.003],
          [0, y + 0.006, zb + P - 0.009 * k],
          [0, y + 0.016, zb + P - 0.011 * k],
          [0, y + 0.017, zb + P - 0.004 * k],
        ],
        [0.0036, 0.0032, 0.0022, 0.0004],
        5,
        '#8fdcff',
      );
    }
    for (const [y, z] of [
      [0.026, 0.002],
      [0.044, 0.006],
      [0.06, 0.008],
    ])
      e.prism(0, y, z + P, 0.0042, 0.0042, 0.0082, G, 8, 'x');
  } else if (el === 'grove') {
    // a leaf with a cutting rim
    const st = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12,
        w = 0.0205 * Math.sin(PI * (0.14 + t * 0.86)) * (i % 2 ? 1.1 : 0.94) + 0.0003;
      return [0.008 + t * 0.128, -w, w, 0.0026 * (1 - t * 0.7)];
    });
    cut(st, '#2c6b34', '#43964a', '#d8ffcf', true);
    e.tube(
      [
        [0, 0.012, P],
        [0, 0.126, P],
      ],
      [0.0034, 0.0006],
      4,
      G,
    );
    for (let i = 1; i < 6; i++)
      mirror(s =>
        e.tube(
          [
            [0, 0.012 + i * 0.016, P],
            [0, 0.026 + i * 0.016, P + s * (0.0135 - Math.abs(i - 2.5) * 0.0022)],
          ],
          [0.0028, 0.0006],
          4,
          G,
        ),
      );
  } else if (el === 'storm') {
    // a bolt
    const st = [
      [0.008, -0.01, 0.01, 0.0034],
      [0.05, 0.002, 0.021, 0.0034],
      [0.0505, -0.018, 0.011, 0.0034],
      [0.092, -0.003, 0.0145, 0.003],
      [0.0925, -0.0165, 0.005, 0.003],
      [0.15, 0.0035, 0.004, 0.0004],
    ];
    cut(st, '#3a2f8c', '#6a5bd0', '#fff6c2', true);
    e.tube(
      [
        [0, 0.01, P],
        [0, 0.05, 0.011 + P],
        [0, 0.0505, -0.004 + P],
        [0, 0.092, 0.006 + P],
        [0, 0.0925, -0.006 + P],
        [0, 0.138, 0.0025 + P],
      ],
      [0.0046, 0.0044, 0.0044, 0.0038, 0.0038, 0.0008],
      4,
      G,
    );
  } else if (el === 'stone') {
    // a knapped slab
    cut(
      [
        [0.008, -0.014, 0.013, 0.0066],
        [0.034, -0.0165, 0.0175, 0.0068],
        [0.06, -0.0145, 0.0155, 0.0064],
        [0.086, -0.0165, 0.019, 0.006],
        [0.108, -0.0115, 0.0175, 0.0052],
        [0.126, 0.004, 0.0135, 0.003],
      ],
      '#6e5642',
      '#a98a68',
      '#e9cfa6',
    );
    for (const [y, r] of [
      [0.03, 0],
      [0.054, 0.5],
      [0.078, -0.4],
    ]) {
      e.box(0, y, P, 0.0142, 0.0115, 0.0024, G, r).box(
        0,
        y + 0.0035,
        P + 0.0032,
        0.0142,
        0.0024,
        0.0072,
        G,
        r,
      );
    }
  } else {
    // void: the blade is only its pieces
    [
      [0.026, 0.0085, 0.046, 0.0145, 0],
      [0.06, 0.0075, 0.042, 0.0135, 0.004],
      [0.092, 0.006, 0.038, 0.0115, -0.003],
      [0.126, 0.0042, 0.046, 0.0085, 0.002],
    ].forEach(([y, w, h, d, z], i) => {
      const n = node('shard', scene, blade, 0, y, z + P);
      crystal(new Geo(), w, h, d, ['#3a2460', '#4a2f78', '#2b1a49'][i % 3]).mesh(
        'shardMesh',
        scene,
        mats.steel,
        n,
      );
      shine(
        new Geo()
          .tube(
            [
              [0, -h * 0.42, d * 0.12],
              [0, h * 0.02, d * 1.02],
              [0, h * 0.45, d * 0.08],
            ],
            [0.0007, 0.0015, 0.0007],
            4,
            '#eedcff',
          )
          .mesh('glowEdge', scene, mats.flash, n),
        G,
        0.6,
      );
      bits.push({ n, y, z: z + P, s: i * 2.1 });
    });
    let p = [0, 0.004, P];
    for (let i = 1; i <= 9; i++) {
      const q = [Math.sin(i * 2.2) * 0.005, 0.004 + i * 0.0145, P + Math.cos(i * 1.7) * 0.006];
      e.tube([p, q], 0.0015, 4, G);
      p = q;
    }
    for (const [y, z] of [
      [0.045, 0.026],
      [0.082, -0.02],
      [0.112, 0.021],
    ]) {
      const n = node('shard', scene, blade, 0.004, y, z + P);
      crystal(new Geo(), 0.0025, 0.013, 0.0035, '#5a3a90').mesh('shardMesh', scene, mats.steel, n);
      bits.push({ n, y, z: z + P, s: y * 90 });
    }
  }
  m.mesh('moth', scene, mats.steel, blade);
  shine(e.mesh('glowEdge', scene, mats.flash, blade), G, 0.55);

  // -- handles: the same piece twice, mirrored, so `s` is the outer side
  for (const [turn, s] of [
    [safe, -1],
    [bite, 1],
  ]) {
    const g = new Geo(),
      k = new Geo(),
      x = new Geo();
    k.prism(0, 0, 0, 0.0052, 0.0052, 0.024, '#b9bfd2', 8, 'x');
    if (el === 'none') {
      g.box(0, -0.058, 0, 0.019, 0.108, 0.0125, '#ccbd9e', 0, 0, 0, 0.9, 0.9);
      mirror(q => k.box(0, -0.058, q * 0.0066, 0.0185, 0.11, 0.0018, '#3d3d4c'));
      for (const y of [-0.026, -0.056, -0.086]) x.prism(0, y, 0, 0.0028, 0.0028, 0.0228, G, 6, 'x');
      g.spike([0, -0.108, s * 0.002], [0, -0.127, s * 0.009], 0.0055, '#33241f', 5);
    } else if (el === 'ember') {
      for (let i = 0; i < 5; i++)
        g.box(
          (i % 2 ? 1 : -1) * 0.0008,
          -0.018 - i * 0.0215,
          0,
          0.0195 - i * 0.0006,
          0.0185,
          0.0138,
          i % 2 ? '#2a1614' : '#1c0f10',
          0,
          0,
          (i % 2 ? 1 : -1) * 0.07,
        );
      x.box(0, -0.06, 0, 0.0135, 0.104, 0.0085, '#ff5a1c');
      g.spike([0, -0.108, 0], [0, -0.134, s * 0.01], 0.0075, '#1c0f10', 5);
      x.spike([0, -0.108, s * 0.006], [0, -0.124, s * 0.013], 0.003, G);
    } else if (el === 'tide') {
      g.tube(
        [
          [0, -0.004, 0],
          [0, -0.03, s * 0.0015],
          [0, -0.07, s * 0.001],
          [0, -0.108, s * 0.004],
          [0, -0.122, s * 0.011],
          [0, -0.115, s * 0.017],
        ],
        [0.0085, 0.0095, 0.0085, 0.0075, 0.0045, 0.0008],
        7,
        '#135a94',
      );
      for (const y of [-0.022, -0.044, -0.066, -0.088])
        k.prism(0, y, 0.0005 * s, 0.0102, 0.0102, 0.004, '#8fdcff', 7);
      for (const y of [-0.033, -0.055, -0.077])
        mirror(q => x.prism(q * 0.0088, y, 0, 0.0034, 0.0026, 0.0035, '#e8fbff', 7, 'x'));
      for (let i = 0; i < 3; i++)
        g.spike([0, -0.028 - i * 0.026, s * 0.006], [0, -0.014 - i * 0.026, s * 0.0175], 0.0042, '#3aa0dc');
    } else if (el === 'grove') {
      for (const ph of [0, PI])
        g.tube(
          Array.from({ length: 13 }, (_, i) => [
            Math.sin(ph + i * 0.95) * 0.0058,
            -0.002 - i * 0.0092,
            Math.cos(ph + i * 0.95) * 0.0042,
          ]),
          Array.from({ length: 13 }, (_, i) => 0.0062 - i * 0.00015),
          5,
          ph ? '#5c3f26' : '#745233',
        );
      for (let i = 0; i < 4; i++)
        g.spike([0, -0.02 - i * 0.026, s * 0.007], [0, -0.012 - i * 0.026, s * 0.017], 0.0032, '#caa66a');
      mirror(q =>
        g.solid(
          [
            V(0, -0.106, 0),
            V(q * 0.011, -0.122, s * 0.004),
            V(q * 0.003, -0.14, s * 0.002),
            V(q * 0.002, -0.12, s * 0.007),
          ],
          [
            [0, 1, 3],
            [1, 2, 3],
            [0, 1, 2],
            [0, 2, 3],
          ],
          '#43964a',
        ),
      );
      x.prism(0, -0.066, s * 0.0085, 0.0034, 0.001, 0.005, G, 6, 'z');
    } else if (el === 'storm') {
      g.box(0, -0.057, 0, 0.0145, 0.106, 0.0105, '#241d57', 0, 0, 0, 1.15, 1.1);
      for (let i = 0; i < 6; i++)
        k.box(0, -0.018 - i * 0.0155, 0, 0.0195, 0.0052, 0.0142, '#8a86b8', 0, 0, 0.16);
      for (let i = 0; i < 5; i++) x.box(0, -0.0258 - i * 0.0155, 0, 0.0168, 0.0032, 0.0122, G, 0, 0, 0.16);
      g.spike([0, -0.106, 0.003], [0, -0.13, 0.007], 0.0042, '#8a86b8').spike(
        [0, -0.106, -0.003],
        [0, -0.124, -0.007],
        0.0042,
        '#8a86b8',
      );
      x.prism(0, -0.116, 0, 0.0026, 0.0026, 0.006, '#fff6c2', 6);
    } else if (el === 'stone') {
      [
        [0.022, 0.0215, 0.0148],
        [0.049, 0.0195, 0.0138],
        [0.075, 0.0218, 0.0152],
        [0.101, 0.0205, 0.0146],
      ].forEach(([y, w, d], i) => {
        g.box(
          0,
          -y,
          0,
          w,
          0.0235,
          d,
          ['#8b6f55', '#725a45', '#99805f', '#6a5340'][i],
          0,
          (i % 2 ? 1 : -1) * 0.05,
          (i % 2 ? 1 : -1) * 0.03,
          0.94,
          0.92,
        );
        mirror(q =>
          x
            .box(q * w * 0.5, -y, 0, 0.0016, 0.0105, 0.0018, G)
            .box(q * w * 0.5, -y + (i % 2 ? 0.003 : -0.003), 0.0016, 0.0016, 0.0018, 0.005, G),
        );
      });
      k.box(0, -0.06, 0, 0.011, 0.105, 0.008, '#3a2c20');
    } else {
      [0.02, 0.048, 0.076, 0.103].forEach((y, i) => {
        const n = node('shard', scene, turn, 0, -y, 0);
        crystal(new Geo(), 0.0098, 0.031, 0.0072, ['#241640', '#33205a', '#1b1030'][i % 3]).mesh(
          'shardMesh',
          scene,
          mats.steel,
          n,
        );
        bits.push({ n, y: -y, z: 0, s: i * 1.3 + s });
      });
      x.tube(
        [
          [0, -0.004, 0],
          [0.002, -0.04, 0.001],
          [-0.002, -0.08, -0.001],
          [0, -0.118, 0],
        ],
        [0.0024, 0.003, 0.003, 0.0006],
        5,
        G,
      );
      mirror(q => x.prism(q * 0.0085, -0.048, 0, 0.0026, 0.0008, 0.003, '#eedcff', 6, 'x'));
    }
    if (s > 0 && el !== 'void') k.box(0, -0.111, -0.004, 0.0075, 0.0045, 0.016, '#b9bfd2'); // latch
    g.mesh('mothGrip', scene, el === 'storm' ? mats.steel : mats.hand, turn);
    k.mesh('mothMetal', scene, mats.steel, turn);
    shine(x.mesh('glowEdge', scene, mats.flash, turn), G, 0.55);
  }
  const go = (t, a, b) => {
    t = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return {
    root,
    idle: bits.length
      ? t => {
          for (const b of bits)
            b.n.position.set(
              Math.sin(t * 1.4 + b.s) * 0.0012,
              b.y + Math.sin(t * 1.9 + b.s) * 0.0016,
              b.z + Math.cos(t * 1.2 + b.s) * 0.0012,
            );
        }
      : null,
    // Opens on the draw, plays a full flourish on show, and rests open. Returns the turn of the whole knife.
    fly(kind, t) {
      let b = 0,
        c = 0,
        all = 0;
      if (kind === 'draw') {
        b = (1 - go(t, 0, 0.72)) * PI * 3;
        c = (1 - go(t, 0.14, 1)) * PI * 3;
      }
      if (kind === 'show') {
        b = PI * 2 * (go(t, 0, 0.36) - go(t, 0.5, 0.9));
        c = PI * 2 * (go(t, 0.54, 1) - go(t, 0.06, 0.44));
        all = PI * 2 * go(t, 0.38, 0.66);
      }
      blade.rotation.x = b;
      bite.rotation.x = c;
      return all;
    },
  };
}

const BUILD = {
  ...Object.fromEntries(Object.keys(MOTH).map(id => [id, (s, m) => moth(s, m, id)])),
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
      // an empty mesh has endless bounds, which would stretch the shadow map until the whole yard is dark
      if (!m.getTotalVertices()) continue;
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
