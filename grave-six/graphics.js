// The four graphics levels. Everything above Medium is made here and thrown away again when it isn't used,
// so Low and Medium pay nothing for it. The level can change at any time, even in the middle of a match.
import { Geo, MOON } from './models.js?v=20261231094953';
const B = window.BABYLON,
  V = (x, y, z) => new B.Vector3(x, y, z);

export const LEVELS = {
  low: {
    name: 'Low',
    about: 'Fastest. No shadows, firelight or glow.',
    scale: 0.75,
    shadow: 0,
    glow: 0,
    fire: false,
    ash: false,
  },
  medium: {
    name: 'Medium',
    about: 'The original look.',
    scale: 1,
    shadow: 2048,
    glow: 0.8,
    fire: true,
    ash: true,
  },
  high: {
    name: 'High',
    about: 'Rich surfaces, wet ground, mist, light shafts and film colour.',
    scale: 1.5,
    shadow: 4096,
    glow: 0.55,
    fire: true,
    ash: true,
    rich: true,
  },
  ultra: {
    name: 'Ultra',
    about: 'Adds puddle reflections, soft shadows and deep shading. For strong graphics cards.',
    scale: 2,
    shadow: 4096,
    glow: 0.55,
    fire: true,
    ash: true,
    rich: true,
    full: true,
  },
};

// Noise shared by the stone and the puddles, so the ground is wet exactly where it reflects
const NOISE = `
float gsHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gsNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(gsHash(i),gsHash(i+vec3(1,0,0)),f.x),mix(gsHash(i+vec3(0,1,0)),gsHash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(gsHash(i+vec3(0,0,1)),gsHash(i+vec3(1,0,1)),f.x),mix(gsHash(i+vec3(0,1,1)),gsHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gsFbm(vec3 p){return gsNoise(p)*.5+gsNoise(p*2.03+7.1)*.27+gsNoise(p*4.1+3.7)*.15+gsNoise(p*8.3)*.08;}
float gsWet(vec3 p){return smoothstep(.5,.58,gsFbm(vec3(p.x*.42,3.,p.z*.42)));}
`;

// A piece of shader added to one of the game's materials, switched on and off with the level
const CODE = {}; // by name: the engine asks for it before the constructor below has finished
class Finish extends B.MaterialPluginBase {
  constructor(mat, name, code) {
    CODE[name] = code;
    super(mat, name, 200, { [name.toUpperCase()]: false });
    this.lit = false;
    this._enable(true);
  }
  set(on) {
    if (on === this.lit) return;
    this.lit = on;
    this.markAllDefinesAsDirty();
  }
  prepareDefines(defines) {
    defines[this.name.toUpperCase()] = !!this.lit;
  }
  getClassName() {
    return 'Finish';
  }
  isCompatible() {
    return true;
  }
  getCustomCode(type) {
    if (type !== 'fragment') return null;
    const only = v => `#ifdef ${this.name.toUpperCase()}\n${v}\n#endif`;
    return Object.fromEntries(
      Object.entries(CODE[this.name]).map(([k, v]) =>
        k[0] === '!' ? [k, `${k.slice(1).replace('\\', '')}\n${only(v)}`] : ['CUSTOM_FRAGMENT_' + k, only(v)],
      ),
    );
  }
}
// Stains, grain, cracks and chipped relief on stone; standing water where the paving is low
const STONE = {
  DEFINITIONS: NOISE,
  UPDATE_DIFFUSE: `
vec3 gsP=vPositionW;float gsFar=length(vEyePosition.xyz-gsP),gsNear=1.-smoothstep(9.,26.,gsFar);
float gsBig=gsFbm(gsP*.9),gsFine=gsFbm(gsP*7.),gsCr=abs(gsFbm(gsP*1.7+11.)-.5);
float gsCrack=(1.-smoothstep(.0,.014,gsCr))*smoothstep(.42,.6,gsBig)*gsNear;
float gsH=(gsFine*.03+gsNoise(gsP*26.)*.006-gsCrack*.03)*gsNear;
float gsW=step(.8,normalW.y)*step(gsP.y,.12)*gsWet(gsP);
baseColor.rgb*=mix(.74,1.26,gsBig)*mix(1.,mix(.72,1.24,gsFine),gsNear*.85+.15);
baseColor.rgb*=1.-gsCrack*.55;
float gsMoss=smoothstep(.56,.72,gsFbm(gsP*1.3+31.))*(1.-smoothstep(.0,1.6,gsP.y))*step(normalW.y,.8);
baseColor.rgb=mix(baseColor.rgb,vec3(.16,.2,.15),gsMoss*.45);
baseColor.rgb*=1.-gsW*.5;gsH*=1.-gsW;
vec3 gsX=dFdx(gsP),gsY=dFdy(gsP),gsR1=cross(gsY,normalW),gsR2=cross(normalW,gsX);
float gsD=dot(gsX,gsR1);vec3 gsG=sign(gsD)*(dFdx(gsH)*gsR1+dFdy(gsH)*gsR2);
normalW=normalize(abs(gsD)*normalW-gsG*1.4);`,
  // goes in right after the engine declares these two
  '!vec3 specularColor=vSpecularColor\\.rgb;': `
specularColor=mix(vec3(.1)*(.4+gsFine),vec3(.85),gsW);glossiness=mix(18.,150.,gsW);`,
};
// A thin rim of moonlight on bone and cloth
const RIM = {
  BEFORE_FOG: `
float gsE=pow(1.-abs(dot(normalize(normalW),viewDirectionW)),3.);
color.rgb+=vec3(1.,.62,.5)*gsE*.2*(.4+.6*max(normalW.y+.4,0.));`,
};
// Metal that mirrors the sky: ember horizon, plum above and a hard glint of moon
const METAL = {
  BEFORE_FOG: `
vec3 gsN=normalize(normalW);gsN*=sign(dot(gsN,viewDirectionW)+.0001);vec3 gsR=reflect(-viewDirectionW,gsN);
vec3 gsSky=mix(vec3(.95,.34,.2),vec3(.2,.12,.32),smoothstep(-.05,.6,gsR.y));gsSky=mix(vec3(.12,.08,.12),gsSky,smoothstep(-.35,.02,gsR.y));
float gsM=max(dot(gsR,vec3(${MOON.x.toFixed(4)},${MOON.y.toFixed(4)},${MOON.z.toFixed(4)})),0.);
float gsF=.28+.72*pow(1.-max(dot(gsN,viewDirectionW),0.),4.);
color.rgb*=.42;
color.rgb+=(gsSky*.8+vec3(1.,.86,.68)*(pow(gsM,24.)*.8+pow(gsM,220.)*1.6))*gsF*(baseColor.rgb+.25);`,
};
const PUDDLE = {
  DEFINITIONS: NOISE,
  BEFORE_FRAGCOLOR: `
float gsV=1.-max(viewDirectionW.y,0.);color.a=gsWet(vPositionW)*(.16+.62*gsV*gsV*gsV);`,
};

export function graphics({ engine, scene, cam, mats, sun, yard, glow, fireLights, ash, hemi, boxes }) {
  const finishes = [
    new Finish(mats.flat, 'gsStone', STONE),
    new Finish(mats.foe, 'gsRim', RIM),
    new Finish(mats.hand, 'gsRimHand', RIM),
    new Finish(mats.steel, 'gsMetal', METAL),
  ];
  const casters = new Set([yard.map]);
  let shadow = null,
    fx = null,
    ao = null,
    air = null,
    mirror = null,
    level = null,
    lowered = 0;

  function shadows(size, soft) {
    shadow?.dispose();
    shadow = null;
    if (!size) return;
    shadow = new B.ShadowGenerator(size, sun);
    if (soft) {
      shadow.useContactHardeningShadow = true;
      shadow.contactHardeningLightSizeUVRatio = 0.012;
      shadow.filteringQuality = B.ShadowGenerator.QUALITY_HIGH;
    } else {
      shadow.usePercentageCloserFiltering = true;
    }
    shadow.bias = 0.002;
    shadow.normalBias = 0.02;
    shadow.setDarkness(0.25);
    for (const m of casters) m.isDisposed() ? casters.delete(m) : shadow.addShadowCaster(m, false);
  }

  // Mist, light shafts, candles, rubble and dead grass
  function atmosphere() {
    let seed = 7;
    const rnd = (a, b) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a),
      made = [];
    const inside = (x, z, r = 0) =>
      boxes.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r);
    const g = new Geo(),
      e = new Geo();
    // things that gather at the foot of walls
    for (const b of boxes) {
      if (b.y0 > 0) continue;
      const edge = b.kind === 'edge',
        w = b.x1 - b.x0,
        d = b.z1 - b.z0,
        n = edge ? 46 : Math.round((w + d) * 1.6);
      for (let i = 0; i < n; i++) {
        const onX = rnd(0, w + d) < w,
          s = rnd(0, 1) < 0.5 ? -1 : 1,
          off = rnd(0.08, 0.36);
        const x = onX ? rnd(b.x0, b.x1) : s < 0 ? b.x0 - off : b.x1 + off,
          z = onX ? (s < 0 ? b.z0 - off : b.z1 + off) : rnd(b.z0, b.z1);
        if (Math.abs(x) > 21.9 || Math.abs(z) > 14.9 || inside(x, z, 0.03)) continue;
        const kind = rnd(0, 1);
        if (kind < 0.5) {
          const k = rnd(0.04, 0.15);
          g.box(
            x,
            k * 0.35,
            z,
            k * 2,
            k * 1.1,
            k * 1.6,
            ['#5b5264', '#4a4354', '#73687b'][i % 3],
            rnd(-0.4, 0.4),
            rnd(0, 3),
            rnd(-0.4, 0.4),
            0.7,
            0.7,
          );
        } else if (kind < 0.93) {
          for (let j = 0; j < 6; j++) {
            const a = rnd(0, 6.28),
              h = rnd(0.12, 0.42),
              r = rnd(0.03, 0.14);
            g.tube(
              [
                [x, 0, z],
                [x + Math.cos(a) * r * 0.5, h * 0.6, z + Math.sin(a) * r * 0.5],
                [x + Math.cos(a) * r * 1.5, h, z + Math.sin(a) * r * 1.5],
              ],
              [0.009, 0.007, 0.001],
              3,
              ['#5d4a44', '#6d5748', '#443540'][j % 3],
            );
          }
        } else {
          g.box(x, 0.07, z, 0.15, 0.14, 0.17, '#ccbd9e', 0, rnd(0, 6), 0.2, 0.85, 0.85); // somebody's skull
          for (let j = 0; j < 2; j++)
            g.box(x + rnd(-0.2, 0.2), 0.03, z + rnd(-0.2, 0.2), 0.26, 0.035, 0.035, '#a89a7c', 0, rnd(0, 3));
        }
      }
    }
    const candle = (x, y, z) => {
      const h = rnd(0.08, 0.26);
      g.prism(x, y + h / 2, z, 0.042, 0.034, h, '#d8c9a4', 7);
      e.prism(x, y + h + 0.025, z, 0.004, 0.017, 0.03, '#ffd27a', 5).prism(
        x,
        y + h + 0.07,
        z,
        0.017,
        0.001,
        0.06,
        '#ff9a3a',
        5,
      );
    };
    for (const b of boxes) {
      if (b.kind === 'stone')
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            for (let i = 0; i < 4; i++) candle(sx * rnd(1.4, 1.85), b.y1, sz * rnd(1.4, 1.85));
      if (b.kind === 'wagon')
        for (let i = 0; i < 6; i++)
          candle(rnd(b.x0 + 0.1, b.x1 - 0.1), 1.62, (i % 2 ? b.z0 : b.z1) + (i % 2 ? 0.13 : -0.13));
      if (b.kind === 'house')
        for (const s of [-1, 1])
          for (let i = 0; i < 5; i++)
            candle(
              (b.x0 + b.x1) / 2 - s * 1.4 + (i < 3 ? -1 : 1) * rnd(1.12, 1.6),
              0,
              (s > 0 ? b.z1 : b.z0) + s * rnd(0.12, 0.34),
            );
    }
    const dress = g.mesh('dressing', scene, mats.flat),
      lit = e.mesh('candle', scene, mats.flash);
    dress.receiveShadows = true;
    lit.shine = [0.75, 0.36, 0.1];
    made.push(dress, lit);

    // shafts of light: from the windows, and a few broad ones from the moon
    const P = [],
      C = [],
      I = [],
      beam = (a, b, col, alpha) => {
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4,
            s = P.length / 3;
          for (const [p, k] of [
            [a[i], 1],
            [a[j], 1],
            [b[j], 0],
            [b[i], 0],
          ]) {
            P.push(p.x, p.y, p.z);
            C.push(...col, k * alpha);
          }
          I.push(s, s + 1, s + 2, s, s + 2, s + 3);
        }
      };
    for (const w of yard.windows) {
      const c = B.Color3.FromHexString(w.lit),
        k = 1 / Math.max(c.r, c.g, c.b),
        at = (u, v, out) =>
          w.axis === 'z' ? V(w.x + u, w.y + v, w.z + w.s * out) : V(w.x + w.s * out, w.y + v, w.z + u),
        q = (hw, y0, y1, out) => [at(-hw, y0, out), at(hw, y0, out), at(hw, y1, out), at(-hw, y1, out)];
      // several shells inside each other, so the edge fades instead of showing a hard side
      for (const n of [1, 0.78, 0.56, 0.34])
        beam(
          q(w.w * 0.42 * n, -w.h * 0.45 * n, w.h * 0.3 * n, 0.1),
          q(w.w * 0.95 * n, -w.h * 0.6 - 0.55 - 0.7 * n, -w.h * 0.6 - 0.55 + 0.8 * n, 2.3),
          [c.r * k, c.g * k * 1.15, c.b * k],
          0.016,
        );
    }
    const down = MOON.scale(-1);
    for (const [x, z, r] of [
      [-13.5, 1.2, 1.1],
      [-3.5, 6.5, 1.3],
      [4, -6.5, 1.2],
      [14.5, -3.4, 1.1],
      [-7, -11.5, 0.9],
      [8.5, 11.8, 0.9],
    ]) {
      for (const n of [1, 0.8, 0.6, 0.4, 0.2]) {
        const q = r * n,
          ring = t =>
            [
              [-q, -q * 0.5],
              [q, -q * 0.5],
              [q, q * 0.5],
              [-q, q * 0.5],
            ].map(([u, v]) => V(x + u * 0.4 - down.x * t, -down.y * t, z + u + v - down.z * t));
        beam(ring(7), ring(17), [1, 0.76, 0.6], 0.0045);
        beam(ring(7), ring(0), [1, 0.76, 0.6], 0.0045);
      }
    }
    const beams = new B.Mesh('beams', scene),
      vd = new B.VertexData();
    vd.positions = P;
    vd.colors = C;
    vd.indices = I;
    vd.applyToMesh(beams);
    beams.hasVertexAlpha = true;
    beams.isPickable = false;
    beams.applyFog = false;
    const bm = new B.StandardMaterial('beams', scene);
    bm.disableLighting = true;
    bm.emissiveColor = B.Color3.White();
    bm.backFaceCulling = false;
    bm.disableDepthWrite = true;
    bm.alphaMode = B.Constants.ALPHA_ADD;
    beams.material = bm;
    made.push(beams);

    // three thin sheets of mist sliding over each other
    const S = 256,
      tex = new B.DynamicTexture('mist', S, scene, true),
      ctx = tex.getContext(),
      img = ctx.createImageData(S, S),
      grid = {};
    const val = (x, y, n) => (grid[n + ':' + (((x % n) + n) % n) + ':' + (((y % n) + n) % n)] ??= rnd(0, 1)),
      soft = (x, y, n) => {
        x = (x / S) * n;
        y = (y / S) * n;
        const i = Math.floor(x),
          j = Math.floor(y),
          s = t => t * t * (3 - 2 * t),
          u = s(x - i),
          v = s(y - j);
        return (
          (val(i, j, n) * (1 - u) + val(i + 1, j, n) * u) * (1 - v) +
          (val(i, j + 1, n) * (1 - u) + val(i + 1, j + 1, n) * u) * v
        );
      };
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const n = soft(x, y, 4) * 0.5 + soft(x, y, 9) * 0.3 + soft(x, y, 21) * 0.2,
          k = (y * S + x) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
        img.data[k + 3] = Math.max(0, Math.min(1, (n - 0.36) * 2.6)) * 255;
      }
    ctx.putImageData(img, 0, 0);
    tex.update(false);
    tex.hasAlpha = true;
    const sheets = [0.16, 0.36, 0.6].map((y, i) => {
      const m = B.MeshBuilder.CreateGround('mist', { width: 44, height: 30 }, scene),
        mm = new B.StandardMaterial('mist' + i, scene),
        t = i ? tex.clone() : tex;
      if (i) {
        t.getContext().putImageData(img, 0, 0);
        t.update(false);
        t.hasAlpha = true;
      }
      t.uScale = 3.2 - i * 0.6;
      t.vScale = 2.3 - i * 0.4;
      mm.opacityTexture = t;
      mm.disableLighting = true;
      mm.emissiveColor = new B.Color3(0.5, 0.33, 0.45);
      mm.alpha = 0.2 - i * 0.045;
      mm.backFaceCulling = false;
      mm.disableDepthWrite = true;
      m.material = mm;
      m.position.y = y;
      m.isPickable = false;
      made.push(m);
      return t;
    });
    return {
      step(dt) {
        sheets.forEach((t, i) => {
          t.uOffset += dt * (0.008 + i * 0.005);
          t.vOffset += dt * (i % 2 ? -0.006 : 0.004);
        });
      },
      dispose() {
        for (const m of made) {
          const own = m.material !== mats.flat && m.material !== mats.flash;
          m.dispose(false, own);
        }
      },
    };
  }

  // Standing water that mirrors the yard. The rock under it is wet in the same places.
  function puddles() {
    const m = B.MeshBuilder.CreateGround('puddles', { width: 44, height: 30 }, scene),
      mat = new B.StandardMaterial('puddles', scene),
      t = new B.MirrorTexture('mirror', { ratio: 0.5 }, scene, false);
    t.mirrorPlane = new B.Plane(0, -1, 0, 0.008);
    t.level = 0.9;
    t.adaptiveBlurKernel = 6;
    const skip = new Set([
      'floor',
      'puddles',
      'mist',
      'beams',
      'ash',
      'dressing',
      'chip',
      'case',
      'hole',
      'marker',
    ]);
    t.renderListPredicate = x => x.renderingGroupId === 0 && !skip.has(x.name);
    mat.reflectionTexture = t;
    mat.diffuseColor = mat.specularColor = B.Color3.Black();
    mat.disableLighting = true;
    mat.alpha = 0.99;
    mat.disableDepthWrite = true;
    new Finish(mat, 'gsPuddle', PUDDLE).set(true);
    m.material = mat;
    m.position.y = 0.008;
    m.isPickable = false;
    return {
      dispose() {
        m.dispose();
        t.dispose();
        mat.dispose();
      },
    };
  }

  function film(full) {
    if (full && B.SSAO2RenderingPipeline.IsSupported) {
      ao = new B.SSAO2RenderingPipeline(
        'ao',
        scene,
        { ssaoRatio: 0.5, blurRatio: 1 },
        [cam],
        true,
        B.Constants.TEXTURETYPE_HALF_FLOAT,
      ); // 8 bits would tint faint light
      ao.radius = 1.1;
      ao.totalStrength = 1.15;
      ao.base = 0.05;
      ao.samples = 16;
      ao.maxZ = 70;
      ao.minZAspect = 0.4;
      ao.expensiveBlur = true;
    }
    fx = new B.DefaultRenderingPipeline('film', true, scene, [cam]);
    fx.samples = ao ? 1 : 4;
    fx.fxaaEnabled = true;
    fx.bloomEnabled = true;
    fx.bloomThreshold = 0.8;
    fx.bloomWeight = 0.3;
    fx.bloomKernel = 72;
    fx.bloomScale = 0.5;
    const p = fx.imageProcessing;
    p.toneMappingEnabled = true;
    p.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
    p.exposure = 2.15;
    p.contrast = 1.04;
    const curves = new B.ColorCurves();
    curves.globalSaturation = 8;
    curves.shadowsHue = 268;
    curves.shadowsDensity = 16;
    curves.highlightsHue = 28;
    curves.highlightsDensity = 22;
    p.colorCurvesEnabled = true;
    p.colorCurves = curves;
  }
  function clear() {
    air?.dispose();
    mirror?.dispose();
    fx?.dispose();
    ao?.dispose(true);
    air = mirror = fx = ao = null;
    // the film settings live on the scene, so they outlast the pipeline unless they are put back
    const p = scene.imageProcessingConfiguration;
    p.toneMappingEnabled = p.colorCurvesEnabled = p.applyByPostProcess = false;
    p.exposure = p.contrast = 1;
  }
  const scale = () =>
    engine.setHardwareScalingLevel(
      1 /
        Math.max(
          0.5,
          Math.min(
            LEVELS[level].scale,
            level === 'low' ? 1 : level === 'medium' ? 1 : window.devicePixelRatio || 1,
          ) *
            0.8 ** lowered,
        ),
    );

  function set(name) {
    if (!LEVELS[name]) name = 'medium';
    const L = LEVELS[name];
    clear();
    level = name;
    lowered = 0;
    try {
      shadows(L.shadow, L.full);
      glow.isEnabled = L.glow > 0;
      glow.intensity = L.glow || 0.8;
      for (const l of fireLights) l.setEnabled(L.fire);
      hemi.intensity = L.fire ? (L.rich ? 1.25 : 1.05) : 1.25;
      ash.setEnabled(L.ash);
      for (const f of finishes) f.set(!!L.rich);
      if (L.rich) {
        air = atmosphere();
        film(L.full);
      }
      if (L.full) mirror = puddles();
    } catch (err) {
      console.error(err);
      if (name === 'medium') throw err;
      return set('medium');
    }
    scale();
    return level;
  }
  return {
    set,
    get level() {
      return level;
    },
    cast(m) {
      if (!m.getTotalVertices()) return;
      casters.add(m);
      shadow?.addShadowCaster(m, false);
    },
    step: dt => air?.step(dt),
    // Too slow for a while: draw at a lower resolution. Returns true once that has run out.
    ease() {
      if (lowered >= 2) return true;
      lowered++;
      scale();
      return false;
    },
  };
}
