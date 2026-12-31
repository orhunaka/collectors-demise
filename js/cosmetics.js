// Cosmetics shop (v8.0), in the Market's Cosmetics tab: card sleeves, Binder backgrounds and titles, bought with
// coins at fixed prices (no random boxes). One of each kind can be on at a time. The server keeps the same list.
'use strict';

// [key, name, price]
const COS = {
  sl: {
    n: 'Card sleeves',
    d: 'A frame around every card in your binder, also when friends look at your best pull.',
    items: [
      ['sl_vine', 'Verdant Vine', 50000],
      ['sl_storm', 'Stormline', 50000],
      ['sl_obsidian', 'Obsidian', 50000],
      ['sl_ember', 'Ember Filigree', 250000],
      ['sl_frost', 'Frost', 250000],
      ['sl_tide', 'Abyss Tide', 250000],
      ['sl_void', 'Void Rift', 1000000],
      ['sl_gild', 'Gilded', 2500000],
    ],
  },
  bg: {
    n: 'Binder backgrounds',
    d: 'The page behind your Binder. A mastered set keeps its gold page.',
    items: [
      ['bg_stars', 'Starfield', 50000],
      ['bg_forest', 'Old Forest', 50000],
      ['bg_deep', 'Deep Sea', 250000],
      ['bg_forge', 'Ember Forge', 250000],
      ['bg_aurora', 'Aurora', 250000],
      ['bg_cathedral', 'Cathedral', 1500000],
    ],
  },
  ti: {
    n: 'Titles',
    d: 'A short line under your name on leaderboards, in chat, on your profile and on your friend card.',
    items: [
      ['ti_collector', 'the Collector', 50000],
      ['ti_ripper', 'Pack Ripper', 50000],
      ['ti_owl', 'Night Owl', 50000],
      ['ti_shark', 'Card Shark', 50000],
      ['ti_hunter', 'Grade Hunter', 250000],
      ['ti_diver', 'Deep Diver', 250000],
      ['ti_forge', 'Forge Master', 250000],
      ['ti_keeper', 'Keeper of Sets', 250000],
      ['ti_worlds', 'Binder of Worlds', 1000000],
      ['ti_lastlight', 'Last Light', 3000000],
      ['ti_pristine', 'the Pristine', 5000000],
    ],
  },
};
const COS_ALL = Object.values(COS).flatMap(g => g.items);
const cosItem = k => COS_ALL.find(x => x[0] === k);
// the tier shows in the colour: Basic (up to 50,000), Rare (up to 250,000), Prestige (from 1 million)
const cosTier = p => (p >= 1000000 ? 2 : p >= 250000 ? 1 : 0);
const COS_TIER = ['Basic', 'Rare', 'Prestige'];
const cosOwned = k => ((S && S.cosOwn) || []).includes(k);
const cosOn = kind => (S ? S[{ sl: 'sleeve', bg: 'bindBg', ti: 'title' }[kind]] : null) || null;
// what other screens use
const slvCls = (k = cosOn('sl')) => (k && cosItem(k) ? `slv slv-${k.slice(3)}` : '');
const titleHTML = k => {
  const it = k && cosItem(k);
  return it ? `<span class="ttl t${cosTier(it[2])}">${t(it[1])}</span>` : '';
};
const bindBgHTML = () => {
  const k = cosOn('bg');
  return k && cosItem(k) ? `<div class="cosbg bg-${k.slice(3)}" aria-hidden="true"></div>` : '';
};

const CSH = { tab: 'sl' };
function vCosm() {
  const g = COS[CSH.tab],
    on = cosOn(CSH.tab),
    sample = CARDS.find(c => c.name === 'Leviathan, the Endless Deep') || CARDS[0];
  const prev = k =>
    CSH.tab === 'sl'
      ? `<div class="${slvCls(k)}">${cardHTML(sample, 96)}</div>`
      : CSH.tab === 'bg'
        ? `<div class="cosprevbg bg-${k.slice(3)}"></div>`
        : `<div class="cosprevti"><b>${esc(S.name)}</b>${titleHTML(k)}</div>`;
  return `<div class="vh"><h2>Cosmetics</h2></div>
  <div class="tabs costabs" role="tablist">${Object.entries(COS)
    .map(
      ([k, x]) =>
        `<button role="tab" aria-selected="${CSH.tab === k}" class="${CSH.tab === k ? 'on' : ''}" data-a="costab" data-v="${k}">${x.n}</button>`,
    )
    .join('')}</div>
  <p class="mute cosd">${g.d} Coins only: you see exactly what you get.</p>
  <div class="cosgrid cos-${CSH.tab}">${g.items
    .map(([k, n, p]) => {
      const own = cosOwned(k),
        use = on === k;
      return `<div class="panel cositem ${use ? 'on' : ''}">${prev(k)}<div class="cosinfo"><b>${t(n)}</b><span class="ttl t${cosTier(p)}">${t(COS_TIER[cosTier(p)])}</span></div>${
        use
          ? `<button data-a="cosoff" data-v="${CSH.tab}">${t('Take off')}</button>`
          : own
            ? `<button class="pri" data-a="coson" data-v="${k}">${t('Use')}</button>`
            : `<button class="gold" data-a="cosbuy" data-v="${k}" ${S.coins >= p ? '' : 'disabled'}><span class="coin"></span>${fmt(p)}</button>`
      }</div>`;
    })
    .join('')}</div>`;
}
async function cosBuy(k) {
  const it = cosItem(k);
  if (!it || cosOwned(k)) return;
  if (ONLINE()) {
    if (!(await act('cd_cos_buy', { p_key: k }))) return;
  } else {
    if (S.coins < it[2]) return;
    S.coins -= it[2];
    S.cosOwn = [...(S.cosOwn || []), k];
    S[{ sl: 'sleeve', bg: 'bindBg', ti: 'title' }[k.slice(0, 2)]] = k;
    save();
  }
  sfx.chime && sfx.chime(3);
  toast(tf('{@} is yours, and it is on now.', t(it[1])));
  render();
}
async function cosEquip(kind, k) {
  if (k && !cosOwned(k)) return;
  if (ONLINE()) {
    if (!(await act('cd_cos_equip', { p_kind: kind, p_key: k }))) return;
  } else {
    S[{ sl: 'sleeve', bg: 'bindBg', ti: 'title' }[kind]] = k;
    save();
  }
  render();
}
