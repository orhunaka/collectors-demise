// Ascension: with every card of every set owned (new sets count automatically), a player can start over. Cards and packs are cleared and
// coins reset; in return they choose one permanent perk out of three offered. Perks stack up to a maximum level.
// When signed in the server decides everything (cd_ascend); offline play uses the same rules here.
'use strict';

// [key, name, what one level does, max level, icon]
const PERKS = [
  [
    'gold',
    'Golden Touch',
    l => `+${25 * l}% hourly coins`,
    4,
    '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M9 9.5c0-1 1.3-1.5 3-1.5s3 .7 3 2-1.3 1.7-3 2-3 .8-3 2 1.3 2 3 2 3-.5 3-1.5"/>',
  ],
  [
    'luck',
    "Fortune's Favor",
    l => `Rare and better cards turn up ${20 * l}% more often`,
    5,
    '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z"/>',
  ],
  [
    'grain',
    'Fine Grain',
    l => `+${2 * l} grade on every card you pull (up to 99)`,
    5,
    '<path d="M4 20l6-6M14 4l6 6-8 8-6-6z"/><path d="M13 9l2 2"/>',
  ],
  [
    'gem',
    'Gem Hunter',
    l => `+${25 * l}% gem grade chance in packs`,
    4,
    '<path d="M6 3h12l3 5-9 13L3 8z"/><path d="M3 8h18M12 8v13"/>',
  ],
  [
    'forge',
    'Forge Mastery',
    l => `+${4 * l}% success chance in the Grade Forge`,
    5,
    '<path d="M4 10h11l5-3v4l-4 2v2H8v-2c-2 0-4-1-4-3z"/><path d="M9 15l-1 5M15 15l1 5M6 20h12"/>',
  ],
  [
    'sense',
    'Market Sense',
    l => `Duplicates sell for ${20 * l}% more`,
    5,
    '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  ],
  [
    'head',
    'Head Start',
    l => `Each Ascension starts with ${fmt(20000 * l)} coins and ${l} Elite pack${l === 1 ? '' : 's'} more`,
    5,
    '<path d="M5 19L19 5M19 5h-7M19 5v7"/>',
  ],
];
const PERK = Object.fromEntries(PERKS.map(p => [p[0], p]));
const perkLv = k => (S && S.perks && S.perks[k]) || 0;
const perkIcon = k =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PERK[k][4]}</svg>`;

// Perk effects the rest of the game uses
const luckOdds = odds => {
  const l = perkLv('luck'),
    o = odds.map((x, i) => (i >= 2 ? x * (1 + 0.2 * l) : x)),
    t = o.reduce((a, b) => a + b, 0);
  return o.map(x => (x / t) * 100);
};
// Holo copies sell for 2x, Alt Art for 3x
const sellValue = (c, g, v) =>
  Math.round(value(c, g) * (v === 1 ? 2 : v === 2 ? 3 : 1) * (1 + 0.2 * perkLv('sense')));

const ascLevel = () => (S && S.asc) || 0;
// The sets the next Ascension asks for must be complete, plus the Holo and Alt Art of every set already unlocked
const varDone = si => [1, 2].every(v => varIn(si, v)[0] >= varIn(si, v)[1]);
const ascReady = () =>
  SETS.slice(0, ascSets(ascLevel())).every((_, si) => uniqIn(si) >= setCards(si).length) &&
  SETS.every((_, si) => si >= ascLevel() || varDone(si));
// The three perks offered for the next Ascension: fixed for each level unless the player buys a Perk Reroll
// (the server decides online; offline the same idea runs here)
function ascOffer() {
  if (ONLINE()) return S.ascOffer || [];
  const h = str => {
    let x = 2166136261;
    for (const ch of str) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0;
    return x;
  };
  return PERKS.filter(p => perkLv(p[0]) < p[3])
    .map(p => [p[0], h(`${S.name}:${ascLevel()}:${S.ascSeed ? S.ascSeed + ':' : ''}${p[0]}`)])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(x => x[0]);
}

let ASC = { pick: null, armed: false, busy: false, done: null, rrArm: false };

// Perk Reroll: 50,000 coins, 15% more each time this Ascension (back to 50,000 after ascending)
const ascRr = () => S.ascRr || 0;
const ascRrPrice = (n = ascRr()) => Math.round(50000 * Math.pow(1.15, n));
const ascRrOk = () => PERKS.filter(p => perkLv(p[0]) < p[3]).length > 3;
async function ascReroll() {
  const price = ascRrPrice();
  if (ASC.busy || !ascRrOk()) return;
  if (S.coins < price) return toast(`A Perk Reroll costs ${fmt(price)} coins`);
  if (!ASC.rrArm) {
    ASC.rrArm = true;
    return render();
  }
  ASC.rrArm = false;
  ASC.busy = true;
  if (ONLINE()) {
    const res = await act('cd_asc_reroll');
    ASC.busy = false;
    if (!res) return render();
  } else {
    const old = ascOffer().join();
    let i = 0;
    do S.ascSeed = (S.ascSeed || 0) + 1;
    while (ascOffer().join() === old && ++i < 20);
    S.coins -= price;
    S.ascRr = ascRr() + 1;
    save();
    ASC.busy = false;
  }
  ASC.pick = null;
  ASC.armed = false;
  sfx.flip();
  toast('Three new perks are on offer');
  render();
}

function ascLocal(k) {
  S.legacy = legacy() + Math.round(0.2 * (score() - legacy()));
  S.perks = S.perks || {};
  S.perks[k] = (S.perks[k] || 0) + 1;
  S.asc = ascLevel() + 1;
  S.ascRr = S.ascSeed = 0;
  const head = perkLv('head');
  S.cards = {};
  S.packs = {};
  for (const p in PACKS) S.packs[p] = 0;
  Object.assign(S.packs, { basic: 2, premium: 1, elite: head });
  S.coins = 500 + 20000 * head;
  S.claimed = [];
  S.freeAt = S.free2At = S.free3At = Date.now();
  S.incomeAt = Date.now();
  S.fifty = null;
  S.binder = null;
  if (S.dgo) S.dgo.run = null;
  S.stats.asc = (S.stats.asc || 0) + 1;
  S.badges = S.badges || {};
  if (!S.badges.asc) S.badges.asc = Date.now();
  save();
}

async function ascGo() {
  const k = ASC.pick;
  if (!k || ASC.busy || !ascReady() || !ascOffer().includes(k)) return;
  if (!ASC.armed) {
    ASC.armed = true;
    return render();
  }
  ASC.busy = true;
  render();
  if (ONLINE()) {
    const res = await act('cd_ascend', { p_perk: k });
    ASC.busy = false;
    if (!res) return render();
  } else {
    ascLocal(k);
    ASC.busy = false;
  }
  ASC.done = { k, at: Date.now() };
  ASC.pick = null;
  ASC.armed = false;
  render(true);
  window.scrollTo(0, 0);
}

function perkCard(k, opts = {}) {
  const [, n, d, max] = PERK[k],
    l = perkLv(k),
    next = l + (opts.offer ? 1 : 0);
  return `<button class="perk ${opts.on ? 'on' : ''} ${opts.offer ? '' : 'owned'}" ${opts.offer ? `data-a="ascpick" data-v="${k}"` : 'disabled'}>
    <span class="pkic">${perkIcon(k)}</span><b>${n}</b>
    <span class="pklv">${opts.offer ? (l ? `Level ${l} → ${next}` : 'New') : `Level ${l} of ${max}`}</span>
    <span class="mute">${d(next || 1)}</span></button>`;
}

function vAscend() {
  const lv = ascLevel(),
    ready = ascReady(),
    offer = ascOffer(),
    owned = PERKS.filter(p => perkLv(p[0])),
    head = perkLv('head') + (ASC.pick === 'head' ? 1 : 0);
  const done = ASC.done && Date.now() - ASC.done.at < 60000 ? ASC.done : null;
  const prog = SETS.slice(0, ascSets(lv))
    .map((s, si) => {
      // once a set's variants are unlocked, its Holo and Alt Art count too
      const vv = lv >= varAsc(si),
        n = uniqIn(si) + (vv ? varIn(si, 1)[0] + varIn(si, 2)[0] : 0),
        t = setCards(si).length + (vv ? varIn(si, 1)[1] + varIn(si, 2)[1] : 0);
      return `<div class="ascset ${n >= t ? 'ok' : ''}"><span>${s.n}${vv ? ' <small class="mute">+ Holo &amp; Alt Art</small>' : ''}</span><div class="bar"><i style="width:${(n / t) * 100}%"></i></div><b>${n}/${t}</b></div>`;
    })
    .join('');
  return `<div class="vh"><h2>Ascension</h2>${lv ? `<span class="mute">Ascended ${lv} time${lv === 1 ? '' : 's'}</span>` : ''}</div>
  <div class="ascpg">
  ${done ? `<div class="panel ascdone"><div class="ascsigil">${perkIcon(done.k)}</div><div><h3>Ascension ${lv} complete</h3><p class="mute">${PERK[done.k][1]} is now level ${perkLv(done.k)}. Your binder is empty again; the hunt starts over.</p></div></div>` : ''}
  <div class="panel aschead"><div class="ascbig">✦ ${lv}</div><div><b>Ascension level</b><p class="mute">Each Ascension asks for one more complete set: Genesis for the first, then Genesis and Eclipse, then Requiem and Zenith too. Sets whose Holo and Alt Art you have unlocked count those as well. Collecting the other sets first still pays, since every card adds to your score. You start again with an empty binder, and pick a perk that stays with you forever. Each Ascension level adds 10% to your collection score, and every time you ascend, 20% of your score is banked forever as Legacy.${ready ? ` Ascending now banks <b>★ ${fmt(Math.round(0.2 * (score() - legacy())))}</b>.` : ''}</p></div></div>
  <div class="panel"><h3 style="margin:0 0 12px;font-size:18px">${ready ? 'Ready to ascend' : 'Condition'}</h3>${prog}<p class="mute ascvar">Every Ascension also unlocks Holo and Alt Art for one more set: Genesis at Ascension 1, then Eclipse, Requiem and Zenith.${
    lv
      ? ` Unlocked so far: ${SETS.filter((_, i) => lv >= varAsc(i))
          .map(x => x.n)
          .join(', ')}.`
      : ''
  }</p></div>
  ${
    ready && offer.length
      ? `<div class="panel ascoffer"><h3 style="margin:0 0 4px;font-size:18px">Choose your perk</h3><p class="mute" style="margin:0 0 14px;font-size:14px">Three perks are on offer for this Ascension. Don't like them? A Perk Reroll gives you three new ones. It costs 15% more each time, and the price resets when you ascend.</p>
    <div class="perks">${offer.map(k => perkCard(k, { offer: true, on: ASC.pick === k })).join('')}</div>
    ${ascRrOk() ? `<div class="ascrr"><button class="${ASC.rrArm ? 'armed' : ''}" data-a="ascrr" ${ASC.busy || S.coins < ascRrPrice() ? 'disabled' : ''}>🎲 ${ASC.rrArm ? 'Tap again to reroll' : 'Perk Reroll'} · ${fmt(ascRrPrice())} coins</button>${ascRr() ? `<small class="mute">Rerolled ${ascRr()}× this Ascension</small>` : ''}</div>` : ''}
    ${
      ASC.pick
        ? `<div class="ascwarn"><b>What happens when you ascend</b><ul><li>All your cards are removed, and the sets start over.</li><li>Your packs are cleared and your coins reset to ${fmt(500 + 20000 * head)}, with 3 starter packs${head ? ` and ${head} Elite pack${head === 1 ? '' : 's'}` : ''}.</li><li>Open trades, a Dungeon run and a binder in progress end.</li><li>You keep your badges, friends, stats, creator cards and every perk.</li></ul></div>
    <button class="ascgo ${ASC.armed ? 'armed' : ''}" data-a="ascgo" ${ASC.busy ? 'disabled' : ''}>${ASC.busy ? 'Ascending…' : ASC.armed ? `Tap again to ascend with ${PERK[ASC.pick][1]}` : `Ascend with ${PERK[ASC.pick][1]}`}</button>`
        : ''
    }</div>`
      : ready
        ? '<div class="panel mute">Every perk is at its maximum level. There is nothing left to gain from ascending.</div>'
        : ''
  }
  <div class="panel"><h3 style="margin:0 0 12px;font-size:18px">Your perks</h3>${owned.length ? `<div class="perks">${owned.map(p => perkCard(p[0])).join('')}</div>` : '<p class="mute" style="margin:0">No perks yet. Your first Ascension gives you one.</p>'}
  <details class="allperks"><summary>All perks</summary><div class="aplist">${PERKS.map(([k, n, d, max]) => `<div class="ap"><span class="pkic">${perkIcon(k)}</span><div><b>${n}</b> <span class="aplv">max level ${max}</span><span class="mute">${d(1)} per level</span></div></div>`).join('')}</div></details></div></div>`;
}
