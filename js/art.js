// Card artwork: procedurally drawn SVG for every card, plus card and thumbnail markup.
'use strict';

const star = (n, r1, r2) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2,
      r = i % 2 ? r2 : r1;
    d += (i ? 'L' : 'M') + (50 + Math.cos(a) * r).toFixed(1) + ' ' + (52 + Math.sin(a) * r).toFixed(1);
  }
  return d + 'Z';
};
const SYM = [
  {
    ember:
      'M50 18C63 36 73 46 69 64C66 78 57 85 50 85C40 85 31 77 31 64C31 54 39 47 42 38C46 46 48 51 52 53C55 43 51 30 50 18Z',
    tide: 'M50 18C59 38 71 51 71 64C71 77 61 85 50 85C39 85 29 77 29 64C29 51 41 38 50 18Z',
    grove: 'M50 86C28 70 26 42 50 18C74 42 72 70 50 86ZM50 84L50 32M50 52L40 42M50 64L61 53',
    storm: 'M57 16L33 57L48 57L41 88L69 45L53 45L61 16Z',
    stone: 'M50 16L68 38L62 84L38 84L32 38ZM50 16L50 84M32 38L68 38',
    void: 'M26 52C38 30 62 30 74 52C62 74 38 74 26 52ZM50 41A11 11 0 1 0 50.1 41Z',
  },
  {
    ember: star(12, 33, 21),
    tide: 'M60 20A33 33 0 1 0 60 84A26 26 0 1 1 60 20Z',
    grove: 'M20 52C20 26 80 26 80 52ZM42 52L39 84L61 84L58 52Z',
    storm: star(5, 36, 15),
    stone: 'M50 18L79 35L79 69L50 86L21 69L21 35ZM50 18L50 52L79 69M50 52L21 69',
    void: 'M50 20A32 32 0 1 0 50.1 20ZM50 38A14 14 0 1 1 49.9 38Z',
  },
  // Requiem: horned flame, weeping eye, crown of thorns, shattered star, skull, empty hood
  {
    ember:
      'M50 22C60 38 69 47 66 64C63 77 57 84 50 84C43 84 37 77 34 64C31 47 40 38 50 22ZM37 40L25 16L45 33ZM63 40L75 16L55 33Z',
    tide: 'M50 16C60 37 72 50 72 64C72 77 62 86 50 86C38 86 28 77 28 64C28 50 40 37 50 16ZM38 63C43 56 57 56 62 63C57 70 43 70 38 63Z',
    grove: star(9, 35, 25) + 'M50 38A14 14 0 1 0 50.1 38Z',
    storm: 'M50 14L57 40L82 32L63 52L76 82L50 66L24 82L37 52L18 32L43 40Z',
    stone:
      'M50 18C68 18 78 30 78 46C78 57 71 62 66 64L66 80L34 80L34 64C29 62 22 57 22 46C22 30 32 18 50 18ZM39 38A8 8 0 1 0 39.1 38ZM61 38A8 8 0 1 0 61.1 38ZM50 56L45 64L55 64Z',
    void: 'M50 14C71 14 81 36 81 58C81 72 75 84 75 84L25 84C25 84 19 72 19 58C19 36 29 14 50 14ZM50 40C41 40 34 49 34 60L66 60C66 49 59 40 50 40Z',
  },
  // Zenith: a blazing sun, the moon over a wave, a lotus, a comet, a crystal cluster, a radiant star
  {
    ember: star(16, 35, 24),
    tide: 'M58 16A20 20 0 1 0 58 54A15 15 0 1 1 58 16ZM24 66C32 58 42 58 50 66C58 74 68 74 76 66L76 78C68 86 58 86 50 78C42 70 32 70 24 78Z',
    grove:
      'M50 18C60 32 60 48 50 62C40 48 40 32 50 18ZM50 62C38 58 26 48 22 34C36 36 46 46 50 62ZM50 62C62 58 74 48 78 34C64 36 54 46 50 62ZM26 72C40 64 60 64 74 72C60 80 40 80 26 72Z',
    storm: 'M68 18A12 12 0 1 1 67.9 18ZM58 38L20 82L33 60L24 62L54 32Z',
    stone: 'M50 14L60 34L56 84L44 84L40 34ZM31 40L38 53L36 84L26 84L24 53ZM69 40L76 53L74 84L64 84L62 53Z',
    void: star(8, 37, 13) + 'M50 45A7 7 0 1 0 50.1 45Z',
  },
  // Abyss: a smoking vent, an anchor, kelp, a jellyfish, a pearl in its shell, a curling tentacle with a lure
  {
    ember:
      'M40 86L44 60L56 60L60 86ZM44 58C36 52 40 42 47 41C45 32 52 24 59 27C66 23 74 32 67 39C73 46 66 56 56 58Z',
    tide: 'M50 13A8 8 0 1 0 50.1 13ZM50 18A3 3 0 1 1 49.9 18ZM47 28L53 28L53 34L64 34L64 40L53 40L53 77C62 76 69 70 72 62L66 62L76 51L82 64L77 63C73 75 62 83 50 85C38 83 27 75 23 63L18 64L24 51L34 62L28 62C31 70 38 76 47 77L47 40L36 40L36 34L47 34Z',
    grove:
      'M47 86C42 70 56 56 48 40C43 30 50 22 49 13C58 23 55 32 59 42C66 56 54 70 55 86ZM36 86C31 74 39 64 31 52C27 44 31 38 27 31C37 39 38 46 41 54C46 66 39 76 42 86ZM62 86C61 76 54 66 61 54C65 46 65 40 72 31C72 40 68 46 69 53C74 64 67 74 69 86Z',
    storm:
      'M22 52C22 26 78 26 78 52C72 48 66 54 60 50C55 54 45 54 40 50C34 54 28 48 22 52ZM30 54L35 64L28 72L33 86L36 72L41 64L36 54ZM44 56L48 66L42 76L47 88L50 76L54 66L50 56ZM58 56L62 66L57 76L61 88L64 76L68 66L64 56ZM70 54L72 62L68 70L72 80L74 70L77 62L75 54Z',
    stone:
      'M16 50C16 20 84 20 84 50L60 50A10 10 0 0 0 40 50ZM50 47A9 9 0 1 0 50.1 47ZM20 62L40 62A10 10 0 0 0 60 62L80 62C76 82 24 82 20 62Z',
    void: 'M30 86C26 60 44 44 62 46C76 48 79 66 67 70C58 73 53 63 59 58C57 64 64 66 68 61C71 54 64 50 58 52C45 56 39 70 43 86ZM66 14A8 8 0 1 0 66.1 14ZM64 29C60 34 58 40 60 46L64 46C62 40 64 35 68 30Z',
  },
];
const artCache = {};
function art(c) {
  const key = c.id + '-' + c.ri;
  if (artCache[key]) return artCache[key];
  const E = EL[c.el],
    s = mul(c.id * 7919),
    rot = (s() * 24 - 12).toFixed(1),
    sc = (0.8 + s() * 0.22).toFixed(2),
    sym = SYM[c.set || 0][c.el],
    // Fusion cards: the second element's symbol glows behind, and the main symbol blends both colours
    E2 = c.el2 && EL[c.el2],
    fill = E2 ? `url(#fz${c.id})` : E.c1;
  let p = E2
    ? `<defs><linearGradient id="fz${c.id}" x1="0" y1="0" x2="1" y2="1"><stop offset=".15" stop-color="${E.c1}"/><stop offset=".85" stop-color="${E2.c1}"/></linearGradient></defs><path d="${SYM[c.set][c.el2]}" fill="${E2.c1}" opacity=".38" fill-rule="evenodd" transform="translate(50 52) rotate(${(s() * 50 + 20).toFixed(0)}) scale(1.28) translate(-50 -52)"/>`
    : '';
  for (let i = 0; i < 7 + c.ri * 4; i++)
    p += `<circle cx="${(s() * 100).toFixed(1)}" cy="${(s() * 100).toFixed(1)}" r="${(0.5 + s() * 1.6).toFixed(1)}" fill="#fff" opacity="${(0.15 + s() * 0.55).toFixed(2)}"/>`;
  if (c.set === 1)
    p += `<circle cx="50" cy="52" r="38" fill="none" stroke="${E.c1}" stroke-opacity=".45" stroke-width="7"/><circle cx="50" cy="52" r="36" fill="#05030a" opacity=".6"/><circle cx="50" cy="52" r="41" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".6"/>`;
  if (c.set === 2) {
    // Requiem: a dark vignette, a broken blood-red ring and cracks creeping in from the edges
    p += `<circle cx="50" cy="52" r="44" fill="#000" opacity=".45"/><circle cx="50" cy="52" r="40" fill="none" stroke="#c4122f" stroke-opacity=".6" stroke-width="1.4" stroke-dasharray="18 5 3 5" transform="rotate(${(s() * 360).toFixed(0)} 50 52)"/>`;
    for (let i = 0; i < 3; i++) {
      const a = s() * Math.PI * 2,
        x = 50 + Math.cos(a) * 60,
        y = 52 + Math.sin(a) * 60,
        mx = 50 + Math.cos(a + 0.25) * 44,
        my = 52 + Math.sin(a + 0.25) * 44,
        ex = 50 + Math.cos(a - 0.1) * 34,
        ey = 52 + Math.sin(a - 0.1) * 34;
      p += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${mx.toFixed(1)} ${my.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3" opacity=".7"/>`;
    }
  }
  if (c.set === 3) {
    // Zenith: a soft dawn glow, a golden halo and thin rays of light
    p += `<circle cx="50" cy="52" r="46" fill="#fff6d6" opacity=".1"/><circle cx="50" cy="52" r="40" fill="none" stroke="#ffe08a" stroke-opacity=".7" stroke-width="1.3"/><circle cx="50" cy="52" r="43" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".5"/>`;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 + 0.2,
        l = i % 2 ? 52 : 60;
      p += `<line x1="${(50 + Math.cos(a) * 45).toFixed(1)}" y1="${(52 + Math.sin(a) * 45).toFixed(1)}" x2="${(50 + Math.cos(a) * l).toFixed(1)}" y2="${(52 + Math.sin(a) * l).toFixed(1)}" stroke="#ffe08a" stroke-width="${i % 2 ? 0.6 : 1.1}" opacity=".55"/>`;
    }
  }
  if (c.set === 4) {
    // Abyss: shafts of light from far above, a dark sea floor, and bubbles drifting up
    p += `<path d="M30 -5L42 -5L30 110L8 110Z" fill="#bff6ff" opacity=".07"/><path d="M52 -5L60 -5L62 110L44 110Z" fill="#bff6ff" opacity=".06"/><path d="M70 -5L80 -5L104 110L82 110Z" fill="#bff6ff" opacity=".05"/><ellipse cx="50" cy="104" rx="70" ry="18" fill="#01060b" opacity=".7"/><circle cx="50" cy="52" r="40" fill="none" stroke="#3fe0d0" stroke-opacity=".5" stroke-width="1" stroke-dasharray="1 4"/>`;
    for (let i = 0; i < 6 + c.ri; i++)
      p += `<circle cx="${(8 + s() * 84).toFixed(1)}" cy="${(10 + s() * 85).toFixed(1)}" r="${(0.8 + s() * 2.4).toFixed(1)}" fill="#bff6ff" fill-opacity=".08" stroke="#bff6ff" stroke-opacity=".55" stroke-width=".5"/>`;
  }
  for (let i = 0; i < c.ri; i++)
    p += `<circle cx="50" cy="52" r="${31 + i * 6}" fill="none" stroke="#fff" stroke-opacity="${(0.3 - i * 0.04).toFixed(2)}" stroke-width=".7"${i % 2 ? ' stroke-dasharray="2 3"' : ''}/>`;
  const v = Math.floor(s() * 4);
  let d = '';
  if (v === 0)
    d = `<ellipse cx="50" cy="54" rx="42" ry="9" fill="none" stroke="${E.c1}" stroke-width="1.6" opacity=".85" transform="rotate(${(s() * 40 - 20).toFixed(0)} 50 54)"/>`;
  if (v === 1) d = `<path d="M37 15L43 5L50 13L57 5L63 15Z" fill="${E.c1}" stroke="#fff" stroke-width="1"/>`;
  if (v === 2)
    for (let i = 0; i < 10; i++) {
      const a = (i * 36 * Math.PI) / 180;
      d += `<line x1="${(50 + Math.cos(a) * 36).toFixed(1)}" y1="${(52 + Math.sin(a) * 36).toFixed(1)}" x2="${(50 + Math.cos(a) * 46).toFixed(1)}" y2="${(52 + Math.sin(a) * 46).toFixed(1)}" stroke="${E.c1}" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`;
    }
  if (v === 3)
    d = `<circle cx="${(18 + s() * 10).toFixed(0)}" cy="30" r="5" fill="${E.c1}" opacity=".9"/><circle cx="${(72 + s() * 10).toFixed(0)}" cy="76" r="3.5" fill="${E.c1}" opacity=".9"/>`;
  return (artCache[key] =
    `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${p}${d}<g transform="translate(50 52) rotate(${rot}) scale(${sc}) translate(-50 -52)"><path d="${sym}" fill="${fill}" fill-opacity=".92" fill-rule="evenodd" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><path d="${sym}" fill="#fff" fill-rule="evenodd" opacity=".28" transform="translate(50 52) scale(.5) translate(-50 -48)"/></g></svg>`);
}
// Alt Art (v5.2): the same card as a pencil sketch on paper, with a watercolour wash in its element colour.
// The hatching patterns live once in the page (index.html, #skdefs): when every card carried its own copy, the
// same id was on the page many times, and a card being flipped or swiped away could take the hatching of the
// others with it (the flicker in Alt Art pack openings).
const sketchCache = {};
function artSketch(c) {
  const key = c.id;
  if (sketchCache[key]) return sketchCache[key];
  let seed = c.id * 7919 + 17;
  const s = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    E = EL[c.el],
    sym = SYM[c.set][c.el],
    j = n => ((s() - 0.5) * n).toFixed(2);
  // the paper, with cross-hatching in the corners
  let p = `<rect width="100" height="100" fill="#efe6d2"/><rect width="100" height="100" fill="url(#skh)" opacity=".55"/>`;
  for (let i = 0; i < 26; i++) {
    const x = s() * 100,
      y = s() * 100,
      l = 4 + s() * 10;
    if (Math.hypot(x - 50, y - 52) < 30) continue;
    p += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${l.toFixed(1)} ${(-l * 0.6).toFixed(1)}" stroke="#5b5348" stroke-width=".35" opacity=".45"/>`;
  }
  // loose rings, drawn twice like a quick pencil circle
  for (let i = 0; i <= c.ri; i++) {
    const r = 30 + i * 6;
    p += `<ellipse cx="${50 + +j(1.5)}" cy="${52 + +j(1.5)}" rx="${(r + +j(2)).toFixed(1)}" ry="${(r + +j(2)).toFixed(1)}" fill="none" stroke="#4a443b" stroke-width=".45" opacity=".55" ${i % 2 ? 'stroke-dasharray="3 2"' : ''}/>`;
  }
  // watercolour wash, slightly off the lines
  p += `<path d="${sym}" fill="${E.c1}" opacity=".32" transform="translate(${j(6)} ${j(6)}) translate(50 52) scale(1.06) translate(-50 -52)"/>`;
  // the drawing: three wobbly passes over the symbol, then hatching inside it
  for (let i = 0; i < 3; i++)
    p += `<path d="${sym}" fill="none" stroke="#2f2a24" stroke-width="${(0.9 - i * 0.2).toFixed(2)}" stroke-linejoin="round" opacity="${(0.9 - i * 0.22).toFixed(2)}" fill-rule="evenodd" transform="translate(${j(1.8)} ${j(1.8)}) rotate(${j(2.4)} 50 52)"/>`;
  p += `<path d="${sym}" fill="url(#skh2)" fill-rule="evenodd" opacity=".7"/>`;
  // a little signature
  p += `<path d="M72 90c2-3 4 2 6-1s3 2 5 0 2-2 4 0" fill="none" stroke="#3b342c" stroke-width=".6" opacity=".8"/>`;
  return (sketchCache[key] =
    `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${p}</svg>`);
}
// v: the copy's variant. 1 Holo (full-card rainbow foil), 2 Alt Art (sketchbook)
const VAR = { 1: 'Holo', 2: 'Alt Art' };
function cardHTML(c, g, v) {
  const E = EL[c.el],
    F = c.el2 && EL[c.el2];
  return `<div class="card r${c.r} s${c.set} ${F ? 'fus' : ''} ${v === 1 ? 'vholo' : v === 2 ? 'valt' : ''}" style="--c1:${E.c1};--c2:${E.c2}${F ? `;--f1:${F.c1};--f2:${F.c2}` : ''}">${F ? '<span class="fustag" aria-label="Fusion card">⟡</span>' : ''}<div class="ctop"><span class="cn">${c.name}</span><span class="cno">${cnoV(c, v)}</span></div><div class="cart">${v === 2 ? artSketch(c) : art(c)}</div><div class="cbot"><span class="crr">${v ? `<b class="vtag">${VAR[v]}</b> ` : ''}${RAR[c.ri].n}</span>${g != null ? `<span class="cg ${gcls(g)}">${g}</span>` : ''}</div></div>`;
}
const thumb = (c, v) =>
  `<div class="thumb r${c.r} ${v === 1 ? 'vholo' : v === 2 ? 'valt' : ''}" style="--c1:${EL[c.el].c1};--c2:${c.el2 ? EL[c.el2].c2 : EL[c.el].c2}">${v === 2 ? artSketch(c) : art(c)}</div>`;
