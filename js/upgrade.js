// Grade Forge: upgrade the best copy of a card for coins plus one duplicate of the same card.
// A success raises the grade; below 95 a miss can also lower it. When signed in, the server rolls (cd_upgrade);
// offline play uses the same odds here. v6.6.2: Holo and Alt Art copies forge too, each with spares of its own
// version, chosen with the Normal / Holo & Alt Art switch. A forge target is a card and a version: key "id:v".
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
// picked: the player chose the top card themselves (with Select); otherwise it is only the first card on the list
let UP = { sel: null, picked: false, busy: false, last: null, pg: 0, per: 30, q: {}, mode: 'n' };

const VNAME = ['Normal', 'Holo', 'Alt Art'];
const upKey = (id, v) => `${id}:${v}`;
const upParse = k => {
  const [id, v] = String(k).split(':').map(Number);
  return { c: CARDS[id - 1], id, v: v || 0 };
};
// one version of a card: its copies, its best grade, and the spares the Forge may use (never the best of a version)
const copiesV = (id, v) => sorted(id).filter(x => (x.v || 0) === v);
const bestV = (id, v) => (copiesV(id, v)[0] || {}).g ?? null;
const fodderV = (id, v) => copiesV(id, v).slice(1);
// What can be forged in the current mode: owned, best copy of that version under 100, at least one spare of it
function upCards() {
  const out = [];
  for (const c of CARDS)
    for (const v of UP.mode === 'v' ? [1, 2] : [0])
      if (fodderV(c.id, v).length && bestV(c.id, v) < 100)
        out.push({ c, v, key: upKey(c.id, v), g: bestV(c.id, v) });
  // highest grade first; equal grades by value, then card number
  return out.sort((a, b) => b.g - a.g || value(b.c, b.g) - value(a.c, a.g) || a.c.id - b.c.id || a.v - b.v);
}
const upName = (c, v) => (v ? `${c.name} (${VNAME[v]})` : c.name);

function upLocal(c, v = 0) {
  const b = copiesV(c.id, v)[0],
    d = fodderV(c.id, v).pop(),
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
  if (!UP.sel || UP.busy) return;
  const { c, v } = upParse(UP.sel);
  if (!c) return;
  const g = bestV(c.id, v);
  if (!fodderV(c.id, v).length)
    return toast(
      v
        ? `You need a second ${VNAME[v]} copy of this card to upgrade it.`
        : 'You need a duplicate of this card to upgrade it.',
    );
  if (g >= 100) return toast('This card is already Pristine 100.');
  if (S.coins < upCost(c, g)) return toast(`You need ${fmt(upCost(c, g))} coins for this upgrade.`);
  UP.busy = true;
  render();
  // a short beat on the anvil before the result
  const wait = new Promise(r => setTimeout(r, 900));
  let res;
  if (ONLINE()) {
    res = await act('cd_upgrade', { p_card: c.id, p_v: v }, true);
    await wait;
    if (res && res.state) setState(res.state);
  } else {
    await wait;
    res = upLocal(c, v);
  }
  UP.busy = false;
  if (!res || !res.out) return render();
  UP.last = { key: UP.sel, ...res, at: Date.now() };
  if (res.out === 'up' && res.to >= 100) toast(`${upName(c, v)} reached Pristine 100!`);
  render();
}

function upPick(key) {
  UP.sel = String(key);
  UP.picked = true;
  UP.last = null;
  render();
  $('.forge')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function upPanel(c, v) {
  const g = bestV(c.id, v),
    dup = fodderV(c.id, v).length,
    cost = upCost(c, g),
    pc = Math.round(upOdds(g) * 100),
    last = UP.last && UP.last.key === upKey(c.id, v) ? UP.last : null,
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
    <div class="upcard ${last && Date.now() - last.at < 1500 ? 'up' + last.out : ''}">${cardHTML(c, g, v)}</div>
    <div class="upinfo"><h3>${c.name}${v ? ` <span class="vtag ${v === 2 ? 'alt' : ''}">${VNAME[v]}</span>` : ''}</h3><span class="mute">${SETS[c.set].n} · ${RAR[c.ri].n} · ${dup} ${v ? `spare ${VNAME[v]}` : 'duplicate'}${dup === 1 ? '' : 's'}</span>
      <div class="upg"><span class="mute">Grade</span><b>${g}</b><span class="mute">${tier(g)}</span></div>
    </div><div class="updet">
      ${res}
      ${
        maxed
          ? '<p class="mute" style="margin:10px 0 0">Pristine 100. This card cannot go any higher.</p>'
          : `<div class="kv upkv"><span>Chance of success</span><span>${pc}%</span><span>On success</span><span>${upGain(g)} grade</span><span>On a miss</span><span>${upCanDrop(g) ? `${Math.round(UPG.dropOnMiss * 100)}% chance to lose ${upLoss(g)}` : 'No grade loss (95+)'}</span><span>Cost</span><span><span class="coin"></span>${fmt(cost)} + 1 ${v ? `${VNAME[v]} copy` : 'duplicate'}</span></div>
      <button class="gold upgo" data-a="upgo" ${UP.busy || !dup || S.coins < cost ? 'disabled' : ''}>${UP.busy ? 'Forging…' : !dup ? 'No duplicates left' : S.coins < cost ? 'Not enough coins' : `Upgrade · ${fmt(cost)}`}</button>`
      }
    </div></div>`;
}

const UP_MODES = [
  ['n', 'Normal cards'],
  ['v', 'Holo & Alt Art'],
];
function upMode(m) {
  if (UP.mode === m || UP.busy) return;
  UP.mode = m;
  UP.sel = null;
  UP.picked = false;
  UP.last = null;
  UP.pg = 0;
  UP.q = {};
  render();
}
function vForge() {
  const list = upCards();
  if (UP.sel && !list.some(x => x.key === UP.sel)) {
    // keep a target that just reached 100 or used its last spare on screen; drop one from the other mode
    const t = upParse(UP.sel);
    if (!t.c || (UP.mode === 'v') !== t.v > 0 || !copiesV(t.id, t.v).length) UP.sel = null;
  }
  if (!UP.sel && list.length) {
    UP.sel = list[0].key;
    UP.picked = false;
  }
  // while a batch is set up (Max all, or − / +), the top shows no auto-picked card: only one the player selected
  const showOne = UP.sel && (UP.picked || !batchTotal());
  const t = showOne ? upParse(UP.sel) : null,
    pg = upPage(list.length),
    vm = UP.mode === 'v';
  return `<div class="vh"><h2>Grade Forge</h2></div>
  <div class="tabs mhide" role="tablist">${UP_MODES.map(([k, l]) => `<button role="tab" aria-selected="${UP.mode === k}" class="${UP.mode === k ? 'on' : ''}" data-a="upmode" data-v="${k}">${l}</button>`).join('')}</div>${mobileSelect(UP_MODES, UP.mode, 'upmode', 'Choose which cards to forge')}
  <p class="mute" style="font-size:14px;margin:0 0 12px">${
    vm
      ? 'Forge your Holo and Alt Art copies. Each try costs coins and a spare copy of the same version (a second Holo for a Holo, a second Alt Art for an Alt Art); plain copies are never used here.'
      : 'Each try costs coins and one normal duplicate of the same card (your lowest-grade one). To forge Holo and Alt Art copies, switch to Holo &amp; Alt Art above.'
  } The higher the grade, the lower the chance. Below 95 a miss can lower the grade; from 95 up a miss never does.</p>
  ${t && t.c ? upPanel(t.c, t.v) : ''}
  <h3 style="margin:18px 0 10px;font-size:18px">${vm ? 'Holo &amp; Alt Art you can upgrade' : 'Cards you can upgrade'} <span class="mute">${list.length}</span></h3>
  ${list.length ? batchBar() : ''}
  ${pg.html}<div class="rows">${
    list
      .slice(pg.from, pg.to)
      .map(({ c: x, v, key, g }, i) => {
        const sp = fodderV(x.id, v).length;
        const on = showOne && key === UP.sel;
        return `<div class="row ${on ? 'on' : ''}" style="--i:${Math.min(i, 20)}">${thumb(x, v)}<div><b>${x.name}${v ? ` <span class="vtag ${v === 2 ? 'alt' : ''}">${VNAME[v]}</span>` : ''}</b><small>${RAR[x.ri].n} · Grade ${g} · ${sp} ${v ? 'spare' : 'dup'} · ${Math.round(upOdds(g) * 100)}%</small></div><span class="v"><span class="coin"></span>${fmt(upCost(x, g))}</span><div class="upq" aria-label="Tries in the batch"><button data-a="upqm" data-v="${key}" ${UP.q[key] ? '' : 'disabled'} aria-label="One try less">−</button><b>${UP.q[key] || 0}</b><button data-a="upqp" data-v="${key}" ${(UP.q[key] || 0) < sp ? '' : 'disabled'} aria-label="One try more">+</button></div><button data-a="upsel" data-v="${key}">${on ? 'Selected' : 'Select'}</button></div>`;
      })
      .join('') ||
    `<div class="panel mute">${
      vm
        ? 'No Holo or Alt Art to upgrade yet. You need two copies of the same version of a card (for example two Holos), with the best one under 100.'
        : 'No cards to upgrade yet. You need a duplicate of a card whose best copy is under 100.'
    }</div>`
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
  for (const k in UP.q) {
    const { id, v } = upParse(k),
      n = Math.min(UP.q[k], fodderV(id, v).length);
    if (n > 0 && bestV(id, v) < 100) UP.q[k] = n;
    else delete UP.q[k];
  }
}
const batchTotal = () => Object.values(UP.q).reduce((a, n) => a + n, 0);
function batchBar() {
  batchClean();
  const ids = Object.keys(UP.q),
    tries = batchTotal(),
    est = ids.reduce((a, k) => {
      const { c, id, v } = upParse(k);
      return a + upCost(c, bestV(id, v)) * UP.q[k];
    }, 0);
  return `<div class="panel upbatch"><div><b>Batch forge</b><small class="mute">${
    tries
      ? `${tries} tr${tries === 1 ? 'y' : 'ies'} on ${ids.length} card${ids.length === 1 ? '' : 's'} · about ${fmt(est)} coins`
      : 'Use − and + on the cards below to choose how many tries each gets, then forge them all at once.'
  }</small></div><div class="upbbtns"><button data-a="upqmax">Max all</button><button data-a="upqclr" ${tries ? '' : 'disabled'}>Clear</button><button class="gold" data-a="upbatch" ${tries && !UP.busy ? '' : 'disabled'}>${UP.busy ? 'Forging…' : 'Forge all'}</button></div></div>`;
}
function upQ(key, d) {
  key = String(key);
  const { id, v } = upParse(key),
    n = Math.max(0, Math.min(fodderV(id, v).length, (UP.q[key] || 0) + d));
  if (d > 0 && batchTotal() >= BATCH_MAX) return toast(`At most ${BATCH_MAX} tries at once`);
  if (n) UP.q[key] = n;
  else delete UP.q[key];
  render();
}
function upQMax() {
  UP.q = {};
  let left = BATCH_MAX;
  for (const t of upCards()) {
    const n = Math.min(fodderV(t.c.id, t.v).length, left);
    if (n) UP.q[t.key] = n;
    left -= n;
    if (!left) break;
  }
  render();
}
// offline: the same rules as the server, one try at a time
function batchLocal(ids, ns, vs) {
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    const c = CARDS[ids[i] - 1],
      v = vs[i],
      r = {
        id: c.id,
        v,
        from: bestV(c.id, v),
        to: bestV(c.id, v),
        tries: 0,
        ups: 0,
        drops: 0,
        cost: 0,
        stop: null,
      };
    for (let k = 0; k < ns[i]; k++) {
      const g = bestV(c.id, v);
      if (g >= 100) {
        r.stop = 'max';
        break;
      }
      if (!fodderV(c.id, v).length) {
        r.stop = 'dups';
        break;
      }
      if (S.coins < upCost(c, g)) {
        r.stop = 'coins';
        break;
      }
      const t = upLocal(c, v);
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
  const keys = Object.keys(UP.q),
    ids = keys.map(k => upParse(k).id),
    vs = keys.map(k => upParse(k).v),
    ns = keys.map(k => UP.q[k]);
  if (!ids.length || UP.busy) return;
  UP.busy = true;
  render();
  const wait = new Promise(r => setTimeout(r, 900));
  let results;
  if (ONLINE()) {
    const res = await act('cd_upgrade_batch', { p_cards: ids, p_n: ns, p_vs: vs }, true);
    await wait;
    if (res && res.state) setState(res.state);
    results = res && res.results;
  } else {
    await wait;
    results = batchLocal(ids, ns, vs);
  }
  UP.busy = false;
  if (!results) return render();
  UP.q = {};
  UP.last = null;
  render();
  const ups = results.filter(r => r.to > r.from).length,
    hit100 = results.filter(r => r.to >= 100 && r.from < 100);
  if (hit100.length) hit100.forEach(r => toast(`${upName(CARDS[r.id - 1], r.v || 0)} reached Pristine 100!`));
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
      return `<div class="row">${thumb(c, r.v || 0)}<div><b>${upName(c, r.v || 0)}</b><small>${r.tries} tr${r.tries === 1 ? 'y' : 'ies'} · ${r.ups} up · ${r.drops} down${r.stop ? ` · stopped: ${why[r.stop]}` : ''}</small></div><span class="upbd ${d > 0 ? 'good' : d < 0 ? 'bad' : ''}">${r.from} → <b>${r.to}</b></span></div>`;
    })
    .join('')}</div><div class="ract"><button class="pri" data-a="close">Done</button></div></div>`);
}
