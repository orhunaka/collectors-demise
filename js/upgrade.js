// Grade Forge: upgrade the best copy of a card for coins plus one duplicate of the same card.
// A success raises the grade; a miss can also lower it. When signed in, the server rolls (cd_upgrade);
// offline play uses the same odds here.
'use strict';

const UPG = { dropOnMiss: 0.4, minCost: 25, costPct: 0.4 };
const upChance = g => (g >= 99 ? 0.1 : g >= 95 ? 0.2 : g >= 90 ? 0.3 : g >= 80 ? 0.45 : g >= 70 ? 0.6 : 0.75);
// with Forge Mastery: +4% per level
const upOdds = g => Math.min(1, upChance(g) + 0.04 * perkLv('forge'));
const upGain = g => (g < 80 ? '+1 to +3' : g < 90 ? '+1 or +2' : '+1');
const upLoss = g => (g < 90 ? '1 or 2' : '1');
const upCost = (c, g) => Math.max(UPG.minCost, Math.round(value(c, g) * UPG.costPct));
// sel: the card on the anvil. last: the result of the last try, shown until the next one.
let UP = { sel: null, busy: false, last: null, pg: 0, per: 30 };

// Cards that can be upgraded: owned, best copy under 100, at least one duplicate
const upCards = () =>
  CARDS.filter(c => fodder(c.id).length && best(c.id) < 100).sort(
    (a, b) => value(b, best(b.id)) - value(a, best(a.id)),
  );

function upLocal(c) {
  const cs = sorted(c.id),
    b = cs[0],
    d = fodder(c.id).pop(),
    from = b.g,
    cost = upCost(c, from);
  S.cards[c.id] = copies(c.id).filter(x => x.u !== d.u);
  S.coins -= cost;
  let to = from,
    out = 'same';
  if (Math.random() < upOdds(from)) {
    const n =
      from < 80 ? 1 + Math.floor(Math.random() * 3) : from < 90 ? 1 + Math.floor(Math.random() * 2) : 1;
    to = Math.min(100, from + n);
    out = 'up';
  } else if (Math.random() < UPG.dropOnMiss) {
    to = Math.max(1, from - (from < 90 ? 1 + Math.floor(Math.random() * 2) : 1));
    out = 'drop';
  }
  b.g = to;
  S.stats.up = (S.stats.up || 0) + 1;
  if (out === 'up') S.stats.upOk = (S.stats.upOk || 0) + 1;
  awardLocal();
  save();
  return { out, from, to, cost };
}

async function upGo() {
  const c = CARDS[UP.sel - 1];
  if (!c || UP.busy) return;
  const g = best(c.id);
  if (!fodder(c.id).length)
    return toast(
      'You need a duplicate of this card to upgrade it (Holo and Alt Art copies are never used up).',
    );
  if (g >= 100) return toast('This card is already Pristine 100.');
  if (S.coins < upCost(c, g)) return toast(`You need ${fmt(upCost(c, g))} coins for this upgrade.`);
  UP.busy = true;
  render();
  // a short beat on the anvil before the result
  const wait = new Promise(r => setTimeout(r, 900));
  let res;
  if (ONLINE()) {
    res = await act('cd_upgrade', { p_card: c.id }, true);
    await wait;
    if (res && res.state) setState(res.state);
  } else {
    await wait;
    res = upLocal(c);
  }
  UP.busy = false;
  if (!res || !res.out) return render();
  UP.last = { id: c.id, ...res, at: Date.now() };
  if (res.out === 'up' && res.to >= 100) toast(`${c.name} reached Pristine 100!`);
  render();
}

function upPick(id) {
  UP.sel = +id;
  UP.last = null;
  render();
  $('.forge')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function upPanel(c) {
  const g = best(c.id),
    dup = fodder(c.id).length,
    cost = upCost(c, g),
    pc = Math.round(upOdds(g) * 100),
    last = UP.last && UP.last.id === c.id ? UP.last : null,
    maxed = g >= 100;
  const res = last
    ? `<div class="upres ${last.out}">${
        last.out === 'up'
          ? `Success! Grade ${last.from} → <b>${last.to}</b>`
          : last.out === 'drop'
            ? `Missed, and the grade slipped: ${last.from} → <b>${last.to}</b>`
            : `Missed. Grade stays at <b>${last.to}</b>`
      }</div>`
    : '';
  return `<div class="panel forge ${UP.busy ? 'busy' : ''}">
    <div class="upcard ${last && Date.now() - last.at < 1500 ? 'up' + last.out : ''}">${cardHTML(c, g)}</div>
    <div class="upinfo"><h3>${c.name}</h3><span class="mute">${SETS[c.set].n} · ${RAR[c.ri].n} · ${dup} duplicate${dup === 1 ? '' : 's'}</span>
      <div class="upg"><span class="mute">Grade</span><b>${g}</b><span class="mute">${tier(g)}</span></div>
    </div><div class="updet">
      ${res}
      ${
        maxed
          ? '<p class="mute" style="margin:10px 0 0">Pristine 100. This card cannot go any higher.</p>'
          : `<div class="kv upkv"><span>Chance of success</span><span>${pc}%</span><span>On success</span><span>${upGain(g)} grade</span><span>On a miss</span><span>${Math.round(UPG.dropOnMiss * 100)}% chance to lose ${upLoss(g)}</span><span>Cost</span><span><span class="coin"></span>${fmt(cost)} + 1 duplicate</span></div>
      <button class="gold upgo" data-a="upgo" ${UP.busy || !dup || S.coins < cost ? 'disabled' : ''}>${UP.busy ? 'Forging…' : !dup ? 'No duplicates left' : S.coins < cost ? 'Not enough coins' : `Upgrade · ${fmt(cost)}`}</button>`
      }
    </div></div>`;
}

function vForge() {
  const list = upCards();
  if (UP.sel && !copies(UP.sel).length) UP.sel = null;
  if (!UP.sel && list.length) UP.sel = list[0].id;
  const c = UP.sel && CARDS[UP.sel - 1],
    pg = upPage(list.length);
  return `<div class="vh"><h2>Grade Forge</h2><span class="mute">Raise the grade of your best copies.</span></div>
  <p class="mute" style="font-size:14px;margin:0 0 12px">Each try costs coins and one duplicate of the same card (your lowest-grade copy is used; Holo and Alt Art copies never are). The higher the grade, the lower the chance, and a miss can lower the grade.</p>
  ${c ? upPanel(c) : ''}
  <h3 style="margin:18px 0 10px;font-size:18px">Cards you can upgrade <span class="mute">${list.length}</span></h3>
  ${pg.html}<div class="rows">${
    list
      .slice(pg.from, pg.to)
      .map((x, i) => {
        const g = best(x.id);
        return `<div class="row ${x.id === UP.sel ? 'on' : ''}" style="--i:${Math.min(i, 20)}">${thumb(x)}<div><b>${x.name}</b><small>${RAR[x.ri].n} · Grade ${g} · ${fodder(x.id).length} dup · ${Math.round(upOdds(g) * 100)}%</small></div><span class="v"><span class="coin"></span>${fmt(upCost(x, g))}</span><button data-a="upsel" data-v="${x.id}">${x.id === UP.sel ? 'Selected' : 'Select'}</button></div>`;
      })
      .join('') ||
    '<div class="panel mute">No cards to upgrade yet. You need a duplicate of a card whose best copy is under 100.</div>'
  }</div>${pg.html}`;
}

function upPage(n) {
  const pages = Math.max(1, Math.ceil(n / UP.per));
  UP.pg = Math.min(Math.max(0, UP.pg), pages - 1);
  const from = UP.pg * UP.per,
    to = Math.min(n, from + UP.per);
  const html =
    pages > 1
      ? `<div class="pager uppager"><button data-a="uppg" data-v="${UP.pg - 1}" ${UP.pg ? '' : 'disabled'}>‹ Prev</button><span class="mute">Page ${UP.pg + 1} of ${pages} · ${fmt(from + 1)}–${fmt(to)} of ${fmt(n)}</span><button data-a="uppg" data-v="${UP.pg + 1}" ${UP.pg < pages - 1 ? '' : 'disabled'}>Next ›</button></div>`
      : '';
  return { from, to, html };
}
