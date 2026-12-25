// Grade Forge: upgrade the best copy of a card for coins plus one duplicate of the same card.
// A success raises the grade; a miss can also lower it. When signed in, the server rolls (cd_upgrade);
// offline play uses the same odds here.
'use strict';

const UPG = { dropOnMiss: 0.4, safeFrom: 95, minCost: 25, costPct: 0.4 };
// a miss can lower the grade only below 95: from 95 up a miss just keeps it (v6.6.1)
const upCanDrop = g => g < UPG.safeFrom;
const upChance = g => (g >= 99 ? 0.1 : g >= 95 ? 0.2 : g >= 90 ? 0.3 : g >= 80 ? 0.45 : g >= 70 ? 0.6 : 0.75);
// with Forge Mastery: +4% per level
const upOdds = g => Math.min(1, upChance(g) + 0.04 * perkLv('forge'));
const upGain = g => (g < 80 ? '+1 to +3' : g < 90 ? '+1 or +2' : '+1');
const upLoss = g => (g < 90 ? '1 or 2' : '1');
const upCost = (c, g) => Math.max(UPG.minCost, Math.round(value(c, g) * UPG.costPct));
// sel: the card on the anvil. last: the result of the last try, shown until the next one.
// q: batch tries per card id
let UP = { sel: null, busy: false, last: null, pg: 0, per: 30, q: {} };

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
  } else if (upCanDrop(from) && Math.random() < UPG.dropOnMiss) {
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
          : `<div class="kv upkv"><span>Chance of success</span><span>${pc}%</span><span>On success</span><span>${upGain(g)} grade</span><span>On a miss</span><span>${upCanDrop(g) ? `${Math.round(UPG.dropOnMiss * 100)}% chance to lose ${upLoss(g)}` : 'No grade loss (95+)'}</span><span>Cost</span><span><span class="coin"></span>${fmt(cost)} + 1 duplicate</span></div>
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
  return `<div class="vh"><h2>Grade Forge</h2></div>
  <p class="mute" style="font-size:14px;margin:0 0 12px">Each try costs coins and one duplicate of the same card (your lowest-grade copy is used; Holo and Alt Art copies never are). The higher the grade, the lower the chance. Below 95 a miss can lower the grade; from 95 up a miss never does.</p>
  ${c ? upPanel(c) : ''}
  <h3 style="margin:18px 0 10px;font-size:18px">Cards you can upgrade <span class="mute">${list.length}</span></h3>
  ${list.length ? batchBar() : ''}
  ${pg.html}<div class="rows">${
    list
      .slice(pg.from, pg.to)
      .map((x, i) => {
        const g = best(x.id);
        return `<div class="row ${x.id === UP.sel ? 'on' : ''}" style="--i:${Math.min(i, 20)}">${thumb(x)}<div><b>${x.name}</b><small>${RAR[x.ri].n} · Grade ${g} · ${fodder(x.id).length} dup · ${Math.round(upOdds(g) * 100)}%</small></div><span class="v"><span class="coin"></span>${fmt(upCost(x, g))}</span><div class="upq" aria-label="Tries in the batch"><button data-a="upqm" data-v="${x.id}" ${UP.q[x.id] ? '' : 'disabled'} aria-label="One try less">−</button><b>${UP.q[x.id] || 0}</b><button data-a="upqp" data-v="${x.id}" ${(UP.q[x.id] || 0) < fodder(x.id).length ? '' : 'disabled'} aria-label="One try more">+</button></div><button data-a="upsel" data-v="${x.id}">${x.id === UP.sel ? 'Selected' : 'Select'}</button></div>`;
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

// ---------- Batch forging: several cards, a number of tries each, one click ----------
const BATCH_MAX = 200;
// drop picks that no longer make sense (card maxed or fewer duplicates now)
function batchClean() {
  for (const id in UP.q) {
    const n = Math.min(UP.q[id], fodder(+id).length);
    if (n > 0 && best(+id) < 100) UP.q[id] = n;
    else delete UP.q[id];
  }
}
const batchTotal = () => Object.values(UP.q).reduce((a, n) => a + n, 0);
function batchBar() {
  batchClean();
  const ids = Object.keys(UP.q),
    tries = batchTotal(),
    est = ids.reduce((a, id) => a + upCost(CARDS[id - 1], best(+id)) * UP.q[id], 0);
  return `<div class="panel upbatch"><div><b>Batch forge</b><small class="mute">${
    tries
      ? `${tries} tr${tries === 1 ? 'y' : 'ies'} on ${ids.length} card${ids.length === 1 ? '' : 's'} · about ${fmt(est)} coins`
      : 'Use − and + on the cards below to choose how many tries each gets, then forge them all at once.'
  }</small></div><div class="upbbtns"><button data-a="upqmax">Max all</button><button data-a="upqclr" ${tries ? '' : 'disabled'}>Clear</button><button class="gold" data-a="upbatch" ${tries && !UP.busy ? '' : 'disabled'}>${UP.busy ? 'Forging…' : 'Forge all'}</button></div></div>`;
}
function upQ(id, d) {
  id = +id;
  const n = Math.max(0, Math.min(fodder(id).length, (UP.q[id] || 0) + d));
  if (d > 0 && batchTotal() >= BATCH_MAX) return toast(`At most ${BATCH_MAX} tries at once`);
  if (n) UP.q[id] = n;
  else delete UP.q[id];
  render();
}
function upQMax() {
  UP.q = {};
  let left = BATCH_MAX;
  for (const c of upCards()) {
    const n = Math.min(fodder(c.id).length, left);
    if (n) UP.q[c.id] = n;
    left -= n;
    if (!left) break;
  }
  render();
}
// offline: the same rules as the server, one try at a time
function batchLocal(ids, ns) {
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    const c = CARDS[ids[i] - 1],
      r = { id: c.id, from: best(c.id), to: best(c.id), tries: 0, ups: 0, drops: 0, cost: 0, stop: null };
    for (let k = 0; k < ns[i]; k++) {
      const g = best(c.id);
      if (g >= 100) {
        r.stop = 'max';
        break;
      }
      if (!fodder(c.id).length) {
        r.stop = 'dups';
        break;
      }
      if (S.coins < upCost(c, g)) {
        r.stop = 'coins';
        break;
      }
      const t = upLocal(c);
      r.tries++;
      r.cost += t.cost;
      r.to = t.to;
      if (t.out === 'up') r.ups++;
      else if (t.out === 'drop') r.drops++;
    }
    out.push(r);
    if (r.stop === 'coins') break;
  }
  return out;
}
async function upBatch() {
  batchClean();
  const ids = Object.keys(UP.q).map(Number),
    ns = ids.map(id => UP.q[id]);
  if (!ids.length || UP.busy) return;
  UP.busy = true;
  render();
  const wait = new Promise(r => setTimeout(r, 900));
  let results;
  if (ONLINE()) {
    const res = await act('cd_upgrade_batch', { p_cards: ids, p_n: ns }, true);
    await wait;
    if (res && res.state) setState(res.state);
    results = res && res.results;
  } else {
    await wait;
    results = batchLocal(ids, ns);
  }
  UP.busy = false;
  if (!results) return render();
  UP.q = {};
  UP.last = null;
  render();
  const ups = results.filter(r => r.to > r.from).length,
    hit100 = results.filter(r => r.to >= 100 && r.from < 100);
  if (hit100.length) hit100.forEach(r => toast(`${CARDS[r.id - 1].name} reached Pristine 100!`));
  const why = {
    max: 'reached 100',
    dups: 'out of duplicates',
    coins: 'out of coins',
    none: 'card not owned',
  };
  modal(`<div class="upbres"><h2>Batch forged</h2><p class="mute" style="margin:0 0 14px">${results.reduce((a, r) => a + r.tries, 0)} tries · ${fmt(results.reduce((a, r) => a + r.cost, 0))} coins · ${ups} card${ups === 1 ? '' : 's'} improved</p>
  <div class="rows">${results
    .map(r => {
      const c = CARDS[r.id - 1],
        d = r.to - r.from;
      return `<div class="row">${thumb(c)}<div><b>${c.name}</b><small>${r.tries} tr${r.tries === 1 ? 'y' : 'ies'} · ${r.ups} up · ${r.drops} down${r.stop ? ` · stopped: ${why[r.stop]}` : ''}</small></div><span class="upbd ${d > 0 ? 'good' : d < 0 ? 'bad' : ''}">${r.from} → <b>${r.to}</b></span></div>`;
    })
    .join('')}</div><div class="ract"><button class="pri" data-a="close">Done</button></div></div>`);
}
