// Shared fight pieces: monster names and art, the element skills, and the d20 dice window.
// Used by the Delve (and the Lore page's chapter numbers).
'use strict';

// Roman numerals (Lore chapters)
const ROMAN = n =>
  [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ].reduce((s, [v, l]) => {
    while (n >= v) {
      s += l;
      n -= v;
    }
    return s;
  }, '');

const DG_ELS = ['ember', 'tide', 'grove', 'storm', 'stone', 'void'];
const FOE_N = {
  ember: ['Cinder Imp', 'Ash Hound', 'Pyre Wraith'],
  tide: ['Brine Lurker', 'Drowned Knight', 'Riptide Eel'],
  grove: ['Thorn Crawler', 'Rotbark Brute', 'Spore Mother'],
  storm: ['Spark Fiend', 'Gale Harpy', 'Tempest Hound'],
  stone: ['Gravel Mite', 'Rubble Golem', 'Cave Troll'],
  void: ['Hollow Shade', 'Rift Leech', 'Null Watcher'],
};

const BOSS_N = {
  ember: 'Pyrelord Vashk',
  tide: 'The Drowned Queen',
  grove: 'The Rotting Crown',
  storm: 'Stormcaller Ixa',
  stone: 'Mountain King Orr',
  void: 'The Hollow King',
};

const dgCard = x => CARDS[x.id - 1];
const dgPow = x => RP[dgCard(x).ri] + Math.round(x.g / 10);
const foeName = f => (f.boss ? BOSS_N[f.el] : FOE_N[f.el][f.ni || 0]);

const DG_SK = {
  ember: 'Inferno',
  tide: 'Mending Wave',
  grove: 'Thornbind',
  storm: 'Chain Lightning',
  stone: 'Bulwark',
  void: 'Rift',
};

const pickPool = () =>
  CARDS.filter(c => copies(c.id).length)
    .map(c => {
      const x = sorted(c.id)[0];
      return { u: x.u, id: c.id, g: x.g };
    })
    .sort((a, b) => dgPow(b) - dgPow(a) || b.g - a.g);

const foeArt = (el, big) =>
  `<svg class="foeart ${big ? 'big' : ''}" viewBox="0 0 100 104" aria-hidden="true"><defs><radialGradient id="fg${el}" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="${EL[el].c1}" stop-opacity=".55"/><stop offset="1" stop-color="#0b0712" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="52" r="48" fill="url(#fg${el})"/><path d="${SYM[2][el]}" fill="${EL[el].c2}" stroke="${EL[el].c1}" stroke-width="2.5" stroke-linejoin="round" opacity=".92"/></svg>`;
const hpPips = (hp, mx) =>
  `<span class="hpp">${Array.from({ length: mx }, (_, i) => `<i class="${i < hp ? 'on' : ''}"></i>`).join('')}</span>`;

function clashHTML(r, c, small) {
  const x = r.party[c.slot],
    card = dgCard(x);
  if (c.skill)
    return `<div class="dgclash skill ${small ? 'small' : ''}"><p class="dgcres good" style="--c1:${EL[c.el].c1}">✦ <b>${c.skill}</b> · ${t(skillRes(c))}</p>${
      c.counter
        ? `<p class="dgcres ${c.dc ? 'bad' : 'good'}">${tf('The monster strikes back: 🎲 {#} against 🎲 {#}', c.fsg, c.sg)} · ${
            c.blk
              ? t('Bulwark blocked the hit')
              : c.dc
                ? tf('{@} takes {#} damage', dgCard(r.party[c.hit || 0]).name, c.dc) + soakTxt(c)
                : t('it misses')
          }</p>`
        : ''
    }</div>`;
  const res = clashRes(c, card.name);
  // the d20s: gold on a natural 20, red on a natural 1 (older clashes may still carry a 0-6 surge)
  const die = n =>
    `<span class="d20 ${n === 20 ? 'nat20' : n === 1 ? 'nat1' : ''}" title="d20 roll">🎲 ${n}</span>`;
  const crit = {
    crit: '✨ CRITICAL! Natural 20',
    fcrit: '💀 The monster rolls a natural 20!',
    fumble: '💥 FUMBLE! Natural 1',
    ffumble: '🍀 The monster fumbles: natural 1',
  }[c.crit];
  return `<div class="dgclash ${small ? 'small' : ''}"><div class="side"><b>${c.me || (c.squad ? t('Your party') : card.name)}</b><div class="pw" data-to="${c.pp}">${c.pp}</div>${die(c.sg)}<small>base ${c.base}${c.adv ? ` · element +${c.adv}` : ''}${c.bf - (c.wk || 0) ? ` · blessings +${c.bf - (c.wk || 0)}` : ''}${c.wk ? ` · ${EL[weekEl()].n} Week +${c.wk}` : ''}</small></div><span class="vs">VS</span><div class="side foeside"><b>${c.foe || 'Monster'}</b><div class="pw" data-to="${c.fp}">${c.fp}</div>${die(c.fsg)}<small>base ${c.fbase}${c.fadv ? ` · element +${c.fadv}` : ''}</small></div>${crit ? `<p class="dgcrit ${c.crit === 'crit' || c.crit === 'ffumble' ? 'good' : 'bad'}">${crit}</p>` : ''}<p class="dgcres ${c.df > 0 ? 'good' : 'bad'}">${res}${c.thorn ? ' · thorns cost 1 HP' : ''}${c.dc && c.df ? (c.squad ? ` · ${card.name} −${c.dc} HP` : ` · your card −${c.dc} HP`) : ''}${c.blk && c.df ? ' · Bulwark blocked the hit' : ''}</p></div>`;
}

// ---- the d20 throw: every roll of the dice (Attack, and the monster's roll back after a skill) ----
// a d20 seen face-on: the outline, the faces around the top one, and the number on top
function d20SVG(n, foe) {
  const H = [
      [50, 3],
      [91, 26],
      [91, 74],
      [50, 97],
      [9, 74],
      [9, 26],
    ],
    T = [
      [50, 27],
      [73, 67],
      [27, 67],
    ],
    poly = (pts, cls) => `<polygon class="${cls}" points="${pts.map(p => p.join(',')).join(' ')}"/>`,
    faces = [
      [H[0], H[1], T[0], 'f2'],
      [H[1], T[1], T[0], 'f1'],
      [H[1], H[2], T[1], 'f3'],
      [H[2], H[3], T[1], 'f2'],
      [H[3], T[2], T[1], 'f1'],
      [H[3], H[4], T[2], 'f3'],
      [H[4], H[5], T[2], 'f2'],
      [H[5], T[0], T[2], 'f1'],
      [H[5], H[0], T[0], 'f3'],
    ];
  return `<svg viewBox="0 0 100 100" class="d20svg ${foe ? 'mon' : ''}" aria-hidden="true">${faces.map(f => poly(f.slice(0, 3), f[3])).join('')}${poly(T, 'top')}<text x="50" y="57" class="dnum">${n}</text></svg>`;
}
// throw both dice, land them on the server's numbers, then show the sums and what happened
function diceRoll(c, party, next) {
  return new Promise(done => {
    const r = { party: party || [] },
      card = r && r.party[c.counter ? c.hit : c.slot] ? dgCard(r.party[c.counter ? c.hit : c.slot]) : null,
      name = card ? card.name : '',
      me = c.base + c.adv + c.bf,
      them = c.fbase + c.fadv;
    const res = c.counter
      ? c.blk
        ? 'Bulwark blocked the hit'
        : c.dc
          ? tf('{@} takes {#} damage', name, c.dc) + soakTxt(c)
          : 'The monster misses'
      : clashRes(c, name);
    const good = c.counter ? !c.dc : c.df > 0 && !c.dc;
    const crit = {
      crit: '✨ CRITICAL! Natural 20',
      fcrit: '💀 The monster rolls a natural 20!',
      fumble: '💥 FUMBLE! Natural 1',
      ffumble: '🍀 The monster fumbles: natural 1',
    }[c.crit];
    modal(
      `<div class="dice">${
        c.counter
          ? `<h2>✦ ${c.skill}</h2><p class="dgcres good dskill">${skillRes(c)}</p><p class="mute">The monster strikes back</p>`
          : `<h2>⚔ Attack</h2><p class="mute">${c.me ? tf('{@} against {@}', c.me, c.foe || 'the monster') : tf('Your party against {@}', c.foe || 'the monster')}</p>`
      }<div class="drow"><div class="dside"><b>${c.me || t('Your party')}</b><div class="dthrow">${d20SVG(1)}</div><p class="dsum">🎲 ${c.sg} + ⚔ ${me} = <b>${c.pp}</b></p></div><span class="vs">VS</span><div class="dside"><b>${c.foe || 'Monster'}</b><div class="dthrow mon">${d20SVG(1, true)}</div><p class="dsum">🎲 ${c.fsg} + ⚔ ${them} = <b>${c.fp}</b></p></div></div>${
        crit
          ? `<p class="dgcrit dlate ${c.crit === 'crit' || c.crit === 'ffumble' ? 'good' : 'bad'}">${crit}</p>`
          : ''
      }<p class="dgcres dlate ${good ? 'good' : 'bad'}">${res}</p>${next ? `<div class="dnext dlate">${next}<button class="ghost" data-a="close">Continue</button></div>` : '<button class="pri dlate" data-a="close">Continue</button>'}</div>`,
    );
    sfx.dice && sfx.dice();
    const nums = $$('#mbox .dnum'),
      final = [c.sg, c.fsg],
      t0 = performance.now();
    // the numbers flicker while the dice tumble, then settle on the real rolls
    const flick = setInterval(() => {
      const el = performance.now() - t0;
      nums.forEach((n, i) => {
        if (el < 950 + i * 160) n.textContent = 1 + Math.floor(Math.random() * 20);
      });
    }, 70);
    closeModal.hook = done;
    setTimeout(() => {
      clearInterval(flick);
      const box = $('#mbox .dice');
      if (!box) return;
      nums.forEach((n, i) => {
        n.textContent = final[i];
        const th = n.closest('.dthrow');
        th.classList.add(final[i] === 20 ? 'nat20' : final[i] === 1 ? 'nat1' : 'land');
      });
      box.classList.add('landed');
      if (c.sg === 20 || c.fsg === 20) sfx.chime && sfx.chime(c.sg === 20 ? 4 : 1);
    }, 1150);
  });
}
// part of a hit the Bulwark shield soaked up
const soakTxt = c => (c.abs && c.dc ? ' ' + tf('(Bulwark soaked {#})', c.abs) : '');
// what a skill did, in a few words
function skillRes(c) {
  return (
    (c.kill
      ? 'Defeated!'
      : c.df
        ? `Hit! −${c.df} HP`
        : c.heal
          ? tf('You heal {#} HP', c.heal)
          : c.el === 'grove'
            ? 'The monster loses power'
            : c.el === 'stone'
              ? 'A shield goes up'
              : 'Warded: no damage') + (c.kills2 ? ' · the second monster falls' : '')
  );
}
// what an Attack did, in a few words (the clash panel and the dice say the same)
function clashRes(c, name) {
  return c.kill
    ? 'Defeated!'
    : c.df && c.dc
      ? 'Both hit'
      : c.df
        ? `Hit! −${c.df} HP`
        : c.blk && !c.dc
          ? 'Bulwark blocked the hit'
          : c.ward
            ? 'Warded: no damage'
            : tf('{@} takes {#} damage', name, c.dc) + soakTxt(c);
}
