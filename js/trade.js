// Trading with friends: pick up to 5 of your cards and some coins, ask for up to 5 of theirs and some coins.
// The friend gets an offer to accept or decline. The server checks everything and swaps it all at once.
'use strict';

const TRADE = { max: 5, maxCoins: 1000000 };
const tcard = x => CARDS[x.id - 1];

// My copies as {u, id, g}, best copy of each card first
const myCopies = () =>
  CARDS.flatMap(c =>
    sorted(c.id).map((x, i) => ({
      u: x.u,
      id: c.id,
      g: x.g,
      best: i === 0,
      only: copies(c.id).length === 1,
    })),
  );

function startTrade(code) {
  const f = FR.data && FR.data.friends.find(x => x.code === code);
  FR.tr = {
    code,
    name: f ? f.name : code,
    cards: null,
    give: [],
    want: [],
    cg: 0,
    cw: 0,
    side: 'want',
    set: 0,
    only: true,
  };
  render(true);
  scrollTo(0, 0);
  loadTradeCards();
}
async function loadTradeCards() {
  const t = FR.tr;
  if (!t) return;
  try {
    const res = await srv('cd_trade_cards', { p_code: t.code });
    if (FR.tr !== t) return;
    t.cards = res.cards;
    t.name = res.name;
  } catch (e) {
    toast(authErrText(e));
    FR.tr = null;
  }
  if (view === 'friends') render();
}
function tradeSide(v) {
  FR.tr.side = v;
  render();
}
function tradeFilter() {
  FR.tr.only = !FR.tr.only;
  render();
}
function tradeSet(v) {
  FR.tr.set = +v;
  render();
}
function tradePick(u) {
  const t = FR.tr,
    list = t.side === 'give' ? t.give : t.want;
  const i = list.indexOf(String(u));
  if (i >= 0) list.splice(i, 1);
  else if (list.length >= TRADE.max) return toast(`Up to ${TRADE.max} cards on each side`);
  else list.push(String(u));
  render();
}
function tradeUnpick(v) {
  const [side, u] = v.split(':');
  const list = FR.tr[side];
  list.splice(list.indexOf(u), 1);
  render();
}
function tradeCoins(k, v) {
  const n = Math.max(0, Math.min(TRADE.maxCoins, Math.floor(+v || 0)));
  FR.tr[k] = n;
}
async function sendTrade() {
  const t = FR.tr;
  if (!t.give.length && !t.want.length) return toast('Add at least one card to the trade');
  if (t.cg > S.coins) return toast(`You only have ${fmt(S.coins)} coins`);
  const res = await act('cd_trade_offer', {
    p_code: t.code,
    p_give: t.give.map(Number),
    p_want: t.want.map(Number),
    p_coins_give: t.cg,
    p_coins_want: t.cw,
  });
  if (!res) return;
  FR.data = res.friends;
  FR.tr = null;
  render(true);
  scrollTo(0, 0);
  toast(tf('Trade offer sent to {@}', res.name));
}
function acceptTrade(id) {
  friendAct('cd_trade_accept', { p_id: +id }, r =>
    r.closed ? r.closed : tf('Trade with {@} done. The cards are in your binder.', r.name),
  );
}

const miniCard = (x, tag, act) => {
  const c = tcard(x);
  return `<${act ? `button class="trmini" data-a="${act[0]}" data-v="${act[1]}"` : 'div class="trmini"'} title="${esc(c.name)}, grade ${x.g}">${cardHTML(c, x.g, x.v)}${tag ? `<span class="trtag">${tag}</span>` : ''}</${act ? 'button' : 'div'}>`;
};
const coinChip = n => (n ? `<div class="trcoin"><span class="coin"></span>${fmt(n)}</div>` : '');
const sideValue = xs => xs.reduce((s, x) => s + value(tcard(x), x.g), 0);

// One open offer, as shown on the Friends page
function offerHTML(o, i) {
  const theirs = o.mine ? o.want : o.give,
    mine = o.mine ? o.give : o.want,
    theyPay = o.mine ? o.coinsWant : o.coinsGive,
    iPay = o.mine ? o.coinsGive : o.coinsWant;
  const row = (label, xs, coins) =>
    `<div class="trrow"><div class="mute">${label}</div><div class="trminis">${xs.map(x => miniCard(x, !o.mine && label.startsWith('You get') && !copies(x.id).length ? 'New' : '')).join('')}${coinChip(coins)}${!xs.length && !coins ? '<span class="mute">Nothing</span>' : ''}</div></div>`;
  return `<article class="panel troffer" style="--i:${i}">
    <div class="trohead"><b>${o.mine ? `Offer to ${esc(o.name)}` : `${esc(o.name)} offers you a trade`}</b><span class="mute">${new Date(o.at).toLocaleDateString(LOCALE())}</span></div>
    ${row('You get', theirs, theyPay)}${row('You give', mine, iPay)}
    <div class="prow">${o.mine ? `<button data-a="trno" data-v="${o.id}">Cancel offer</button>` : `<button class="pri" data-a="trok" data-v="${o.id}">Accept trade</button><button data-a="trno" data-v="${o.id}">Decline</button>`}</div>
  </article>`;
}

function tradeHTML() {
  const t = FR.tr;
  const head = `<div class="vh"><h2>${tf('Trade with {@}', esc(t.name))}</h2><span class="mute"><button data-a="trback">Back to friends</button></span></div>`;
  if (!t.cards)
    return head + `<div class="panel lock"><p class="mute">Loading ${esc(t.name)}'s cards…</p></div>`;
  const mine = myCopies(),
    byU = Object.fromEntries([...mine, ...t.cards].map(x => [String(x.u), x]));
  const give = t.give.map(u => byU[u]).filter(Boolean),
    want = t.want.map(u => byU[u]).filter(Boolean);
  const sumSide = (label, side, xs, ck, coins) =>
    `<div class="trsside"><div class="trslab"><b>${label}</b><span class="mute">${xs.length}/${TRADE.max} cards · worth ${fmt(sideValue(xs))}</span></div>
     <div class="trminis">${xs.map(x => miniCard(x, '', ['trun', side + ':' + x.u])).join('') || `<span class="mute trnone">Pick cards below</span>`}</div>
     <label class="trcl"><span class="coin"></span><input type="number" inputmode="numeric" min="0" step="10" data-tr="${ck}" value="${coins || ''}" placeholder="0"><span class="mute">coins</span></label></div>`;
  const summary = `<div class="panel trsum">
    ${sumSide('You give', 'give', give, 'cg', t.cg)}
    <div class="trarrow" aria-hidden="true">⇄</div>
    ${sumSide(`${esc(t.name)} gives`, 'want', want, 'cw', t.cw)}
    <div class="trsend"><p class="mute">${tf('{@} has to accept. Nothing moves until then, and you can cancel any time.', esc(t.name))}</p><button class="pri" data-a="trsend" ${give.length + want.length ? '' : 'disabled'}>Send offer</button></div>
  </div>`;
  // picker
  const isGive = t.side === 'give';
  let pool = isGive ? mine : t.cards.map(x => ({ ...x, have: copies(x.id).length > 0 }));
  const inSet = pool.filter(x => tcard(x).set === t.set);
  const shown = t.only ? inSet.filter(x => (isGive ? !x.best : !x.have)) : inSet;
  const picked = new Set(isGive ? t.give : t.want);
  const counts = SETS.map((_, si) => pool.filter(x => tcard(x).set === si).length);
  const tabs = `<div class="tabs trtabs"><button class="${!isGive ? 'on' : ''}" data-a="trside" data-v="want">${esc(t.name)}'s cards (${t.cards.length})</button><button class="${isGive ? 'on' : ''}" data-a="trside" data-v="give">Your cards (${mine.length})</button></div>`;
  const sets = `<div class="trbar"><div class="tabs">${SETS.map((s, si) => `<button class="${si === t.set ? 'on' : ''}" data-a="trset" data-v="${si}">${s.n} · ${counts[si]}</button>`).join('')}</div>
    <label class="trchk"><input type="checkbox" data-a="trfilter" ${t.only ? 'checked' : ''}> ${isGive ? 'Duplicates only' : "Only cards I'm missing"}</label></div>`;
  const grid = shown.length
    ? `<div class="swgrid">${shown
        .map(x => {
          const c = tcard(x);
          const tag = isGive ? (x.only ? 'Only copy' : x.best ? 'Best' : '') : x.have ? '' : 'New';
          return `<button class="swc trpick ${picked.has(String(x.u)) ? 'on' : ''}" data-a="trpick" data-v="${x.u}" aria-label="${esc(c.name)}, grade ${x.g}">${cardHTML(c, x.g, x.v)}${tag ? `<span class="trtag ${tag === 'New' ? 'new' : ''}">${tag}</span>` : ''}</button>`;
        })
        .join('')}</div>`
    : `<p class="mute" style="text-align:center;padding:20px 0">${t.only ? (isGive ? `No duplicates in ${SETS[t.set].n}. Untick "Duplicates only" to trade any card.` : tf("{@} has no {@} cards you're missing.", esc(t.name), SETS[t.set].n)) : `No ${SETS[t.set].n} cards.`}</p>`;
  return head + summary + `<div class="panel trpicker">${tabs}${sets}${grid}</div>`;
}
