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
];
const artCache = {};
function art(c) {
  const key = c.id + '-' + c.ri;
  if (artCache[key]) return artCache[key];
  const E = EL[c.el],
    s = mul(c.id * 7919),
    rot = (s() * 24 - 12).toFixed(1),
    sc = (0.8 + s() * 0.22).toFixed(2),
    sym = SYM[c.set || 0][c.el];
  let p = '';
  for (let i = 0; i < 7 + c.ri * 4; i++)
    p += `<circle cx="${(s() * 100).toFixed(1)}" cy="${(s() * 100).toFixed(1)}" r="${(0.5 + s() * 1.6).toFixed(1)}" fill="#fff" opacity="${(0.15 + s() * 0.55).toFixed(2)}"/>`;
  if (c.set === 1)
    p += `<circle cx="50" cy="52" r="38" fill="none" stroke="${E.c1}" stroke-opacity=".45" stroke-width="7"/><circle cx="50" cy="52" r="36" fill="#05030a" opacity=".6"/><circle cx="50" cy="52" r="41" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".6"/>`;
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
    `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${p}${d}<g transform="translate(50 52) rotate(${rot}) scale(${sc}) translate(-50 -52)"><path d="${sym}" fill="${E.c1}" fill-opacity=".92" fill-rule="evenodd" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><path d="${sym}" fill="#fff" fill-rule="evenodd" opacity=".28" transform="translate(50 52) scale(.5) translate(-50 -48)"/></g></svg>`);
}
function cardHTML(c, g) {
  const E = EL[c.el];
  return `<div class="card r${c.r} s${c.set}" style="--c1:${E.c1};--c2:${E.c2}"><div class="ctop"><span class="cn">${c.name}</span><span class="cno">${cno(c)}</span></div><div class="cart">${art(c)}</div><div class="cbot"><span class="crr">${RAR[c.ri].n}</span>${g != null ? `<span class="cg ${gcls(g)}">${g}</span>` : ''}</div></div>`;
}
const thumb = c =>
  `<div class="thumb r${c.r}" style="--c1:${EL[c.el].c1};--c2:${EL[c.el].c2}">${art(c)}</div>`;
