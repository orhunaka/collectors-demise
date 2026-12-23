// Grim Fifty minigame: like 21, but to 50. Your hand is dealt from the cards you own (the best copy of each);
// the dealer deals itself pack-style cards and draws until it has 40 or more.
// A card is worth its grade / 5 (rounded up, 1-20) plus 3 per rarity step (Common +0 ... Mythic +15).
// Win pays 2x the bet, exactly 50 pays 2.5x, a tie returns the bet.
// When signed in, the server deals and keeps the dealer's hidden card; offline play uses the same rules locally.
'use strict';

const FIFTY = {
  min: 10,
  max: 25000,
  target: 50,
  dealer: 40,
  minCards: 10,
  odds: [62, 25, 9.5, 2.8, 0.6, 0.1],
};
// seenH / seenD: how many cards of each hand are already on the table (only new ones are dealt in).
// back: whether the dealer's face-down card is on the table. anim: true while cards are still being dealt.
// act: the player just dealt, hit or stood (only then are cards dealt in). live: a hand was played this visit.
let GF = {
  bet: 500,
  busy: false,
  seenH: 0,
  seenD: 0,
  back: false,
  anim: false,
  timers: [],
  act: false,
  live: false,
};
const DEAL_GAP = 0.42; // seconds between cards

const gfValue = x => Math.ceil(x.g / 5) + 3 * CARDS[x.id - 1].ri;
const gfSum = h => h.reduce((s, x) => s + gfValue(x), 0);
// "(Grade 90: 18) + (Rare: 6)": how a card's points add up
const gfParts = x => {
  const c = CARDS[x.id - 1];
  return { g: Math.ceil(x.g / 5), r: 3 * c.ri, rn: RAR[c.ri].n, rk: RAR[c.ri].k };
};
const gfBreak = x => {
  const p = gfParts(x);
  return `<span class="gfbg">(Grade ${x.g}: ${p.g})</span> + <span class="gfbr r${p.rk}">(<b>${p.rn}</b>: ${p.r})</span>`;
};
const gfOwned = () => CARDS.filter(c => copies(c.id).length).length;

// ---- offline rules (the server runs the same ones when signed in)
function gfPlayerCard(hand) {
  const pool = CARDS.filter(c => copies(c.id).length && !hand.some(h => h.id === c.id));
  if (!pool.length) return null;
  const c = pool[Math.floor(Math.random() * pool.length)];
  return { id: c.id, g: best(c.id) };
}
function gfDealerCard() {
  let r = 0,
    x = Math.random() * FIFTY.odds.reduce((a, b) => a + b, 0);
  for (let i = 0; i < FIFTY.odds.length; i++)
    if ((x -= FIFTY.odds[i]) < 0) {
      r = i;
      break;
    }
  let pool = CARDS.filter(c => c.ri === r && unlocked(c.set));
  if (!pool.length) pool = CARDS.filter(c => c.ri === r && c.set === 0);
  return { id: pool[Math.floor(Math.random() * pool.length)].id, g: 40 + Math.floor(Math.random() * 60) };
}
function gfFinishLocal() {
  const f = S.fifty,
    ps = gfSum(f.hand);
  if (ps <= FIFTY.target) while (gfSum(f.dealer) < FIFTY.dealer) f.dealer.push(gfDealerCard());
  const ds = gfSum(f.dealer);
  f.out =
    ps > 50
      ? 'bust'
      : ps === 50 && ds !== 50
        ? 'fifty'
        : ds > 50 || ps > ds
          ? 'win'
          : ps === ds
            ? 'push'
            : 'loss';
  f.payout = { fifty: Math.floor(f.bet * 2.5), win: 2 * f.bet, push: f.bet }[f.out] || 0;
  f.done = true;
  S.coins += f.payout;
  S.stats.gf = (S.stats.gf || 0) + 1;
  if (f.out === 'win' || f.out === 'fifty') S.stats.gfWon = (S.stats.gfWon || 0) + 1;
  S.stats.gfNet = (S.stats.gfNet || 0) + f.payout - f.bet;
}
// what the table shows: the dealer's second card stays face down until the hand ends
function gfView() {
  const f = S.fifty;
  if (!f) return null;
  if (ONLINE()) return f;
  const dealer = f.done ? f.dealer : f.dealer.slice(0, 1);
  return { ...f, sum: gfSum(f.hand), dealer, dealerN: f.dealer.length, dsum: gfSum(dealer) };
}

// ---- actions
async function gfDeal() {
  const bet = Math.floor(GF.bet);
  if (!(bet >= FIFTY.min && bet <= FIFTY.max))
    return toast(`Bet between ${FIFTY.min} and ${fmt(FIFTY.max)} coins`);
  if (bet > S.coins) return toast('Not enough coins');
  if (gfOwned() < FIFTY.minCards) return toast(`You need at least ${FIFTY.minCards} different cards`);
  GF.seenH = GF.seenD = 0;
  GF.back = false;
  if (ONLINE()) {
    if (!(await act('cd_fifty_start', { p_bet: bet }))) return;
  } else {
    S.coins -= bet;
    const hand = [];
    hand.push(gfPlayerCard(hand));
    hand.push(gfPlayerCard(hand));
    S.fifty = { bet, hand, dealer: [gfDealerCard(), gfDealerCard()], done: false, out: null, payout: 0 };
    if (gfSum(hand) >= FIFTY.target) gfFinishLocal();
    save();
  }
  gfAfter();
}
async function gfHit() {
  if (GF.busy) return;
  if (ONLINE()) {
    GF.busy = true;
    const res = await act('cd_fifty_hit');
    GF.busy = false;
    if (!res) return;
  } else {
    const f = S.fifty,
      c = gfPlayerCard(f.hand);
    if (!c) return toast('You have no more cards to draw. Stand instead.');
    f.hand.push(c);
    if (gfSum(f.hand) >= FIFTY.target) gfFinishLocal();
    save();
  }
  gfAfter();
}
async function gfStand() {
  if (GF.busy) return;
  if (ONLINE()) {
    GF.busy = true;
    const res = await act('cd_fifty_stand');
    GF.busy = false;
    if (!res) return;
  } else {
    gfFinishLocal();
    save();
  }
  gfAfter();
}
function gfAfter() {
  GF.act = true;
  GF.live = true;
  render();
  GF.act = false;
}
function gfBetInput(v) {
  GF.bet = Math.floor(+v || 0);
  const b = $('#gfdeal');
  if (b) {
    b.textContent = `Deal for ${fmt(Math.max(0, GF.bet))} coins`;
    b.disabled = !(GF.bet >= FIFTY.min && GF.bet <= Math.min(FIFTY.max, S.coins));
  }
}
function gfQuick(k) {
  const mx = Math.min(FIFTY.max, S.coins);
  GF.bet = Math.max(FIFTY.min, Math.min(mx, k === 'max' ? mx : k === 'half' ? Math.floor(S.coins / 2) : 500));
  render();
}

// ---- screen
const RBONUS = ['+0', '+3', '+6', '+9', '+12', '+15'];
// d: seconds until this card is dealt (null = already on the table)
function gfCardHTML(x, d) {
  return `<div class="gfc ${d != null ? 'gfnew' : ''}" style="--d:${d || 0}s">${cardHTML(CARDS[x.id - 1], x.g)}<span class="gfv" title="Grade ${x.g}: ${gfParts(x).g} + ${gfParts(x).rn}: ${gfParts(x).r}">${gfValue(x)}</span></div>`;
}
const gfBack = d =>
  `<div class="gfc gfback ${d != null ? 'gfnew' : ''}" style="--d:${d || 0}s"><div>CD</div></div>`;
// the dealer's face-down card turning over: dealt at d (if new), flipped at f
function gfFlipHTML(x, d, f) {
  return `<div class="gfc gfflip ${d != null ? 'gfnew' : ''}" style="--d:${d || 0}s;--f:${f}s"><div class="gfin"><div class="gfback gffront"><div>CD</div></div><div class="gfface">${cardHTML(CARDS[x.id - 1], x.g)}<span class="gfv">${gfValue(x)}</span></div></div></div>`;
}
const gfDeck = () =>
  `<div class="gfdeck" aria-hidden="true"><div class="gfback"><div>CD</div></div><div class="gfback"><div>CD</div></div><div class="gfback"><div>CD</div></div></div>`;

// Works out the dealing order for what changed since the last draw, and when each total should tick up.
function gfPlan(f) {
  const playing = !f.done,
    plan = { p: {}, d: {}, flip: null, back: null, sums: [], end: 0 };
  let t = 0.05;
  const newDeal = GF.seenH === 0 && GF.seenD === 0 && !GF.back;
  const tickP = (i, at) => plan.sums.push(['p', at + 0.3, gfSum(f.hand.slice(0, i + 1))]);
  const tickD = (i, at, hidden) =>
    plan.sums.push(['d', at + 0.3, gfSum(f.dealer.slice(0, i + 1)) + (hidden ? '<small>+?</small>' : '')]);
  if (newDeal) {
    // you, dealer, you, dealer face down
    plan.p[0] = t;
    tickP(0, t);
    plan.d[0] = t + DEAL_GAP;
    tickD(0, t + DEAL_GAP, true);
    plan.p[1] = t + 2 * DEAL_GAP;
    tickP(1, t + 2 * DEAL_GAP);
    plan.back = t + 3 * DEAL_GAP;
    t += 4 * DEAL_GAP;
  } else {
    for (let i = GF.seenH; i < f.hand.length; i++) {
      plan.p[i] = t;
      tickP(i, t);
      t += DEAL_GAP;
    }
  }
  const hadBack = newDeal || GF.back;
  if (!playing && hadBack) {
    // turn the hidden card over, then the dealer draws the rest one by one
    plan.flip = t + 0.15;
    tickD(1, plan.flip + 0.2, false);
    t = plan.flip + 0.75;
    for (let i = 2; i < f.dealer.length; i++) {
      plan.d[i] = t;
      tickD(i, t, false);
      t += DEAL_GAP;
    }
  }
  plan.end = t + 0.1;
  return plan;
}
// Counts the totals up as the cards land, and holds the buttons and result until the deal is done.
function gfRun(plan) {
  GF.timers.forEach(clearTimeout);
  GF.timers = [];
  plan.sums.forEach(([who, at, v]) =>
    GF.timers.push(
      setTimeout(() => {
        const el = $(who === 'p' ? '#gfps' : '#gfds');
        if (!el) return;
        el.innerHTML = v;
        el.classList.remove('tick');
        void el.offsetWidth;
        el.classList.add('tick');
        if (who === 'p') (el.classList.toggle('bad', +v > 50), el.classList.toggle('gold', +v === 50));
      }, at * 1000),
    ),
  );
  plan.sums.forEach(([, at]) => GF.timers.push(setTimeout(() => sfx.deal(), (at - 0.25) * 1000)));
  if (plan.flip != null) GF.timers.push(setTimeout(() => sfx.flip(), plan.flip * 1000));
  GF.anim = plan.end > 0.2;
  GF.timers.push(
    setTimeout(() => {
      GF.anim = false;
      document.querySelectorAll('#view .gfwait').forEach(b => b.classList.remove('gfwait'));
      document.querySelectorAll('#view [data-gfhold]').forEach(b => (b.disabled = false));
      const f = gfView();
      if (f && f.done && (f.out === 'win' || f.out === 'fifty')) sfx.chime(f.out === 'fifty' ? 5 : 3);
    }, plan.end * 1000),
  );
}

function fiftyHTML() {
  const how = `<div class="panel swhow"><h3>Grim Fifty</h3><p style="margin:0">Get closer to <b>50</b> than the dealer without going over. Your hand is dealt from <b>your own binder</b>, and the dealer draws until it has 40 or more. A win pays 2×, exactly 50 pays 2.5×, and a tie gives your bet back.</p>
  <div class="gfhow"><div><b>Card points</b> = grade ÷ 5 (rounded up) + rarity bonus</div>
  <div class="gfrar">${RAR.map((r, i) => `<span class="r${r.k}"><b>${r.n}</b> ${RBONUS[i]}</span>`).join('')}</div></div></div>`;
  const owned = gfOwned();
  if (owned < FIFTY.minCards)
    return (
      how +
      `<div class="panel" style="text-align:center"><p class="mute" style="margin:0">You need at least ${FIFTY.minCards} different cards to play. You have ${owned}. Open some packs first.</p></div>`
    );
  let f = gfView();
  // a hand that finished before this visit isn't replayed: start with an empty table
  if (f && f.done && !GF.live) f = null;
  const playing = f && !f.done;
  if (f && !GF.act) {
    // shown as it is (page load, coin tick, switching tabs): nothing is dealt in again
    GF.seenH = f.hand.length;
    GF.seenD = f.dealer.length;
    GF.back = playing;
  }
  let table;
  if (f) {
    const plan = gfPlan(f),
      fresh =
        Object.keys(plan.p).length || Object.keys(plan.d).length || plan.back != null || plan.flip != null;
    // totals start from what was already showing and count up as cards land
    const startP = gfSum(f.hand.slice(0, GF.seenH)),
      startD = GF.seenD ? gfSum(f.dealer.slice(0, Math.min(GF.seenD, GF.back ? 1 : GF.seenD))) : 0;
    const dealerCards = f.dealer
      .map((x, i) => {
        if (i === 1 && plan.flip != null) return gfFlipHTML(x, plan.back, plan.flip);
        return gfCardHTML(
          x,
          plan.d[i] != null ? plan.d[i] : i >= GF.seenD && !(i === 1 && GF.back) ? 0 : null,
        );
      })
      .join('');
    const back = playing ? gfBack(plan.back) : '';
    table = `${gfDeck()}<div class="gfrow"><div class="gflab"><span>Dealer</span><b class="gfsum" id="gfds">${fresh ? (startD ? startD + (playing || plan.flip != null ? '<small>+?</small>' : '') : '') : f.dsum + (playing ? '<small>+?</small>' : '')}</b></div>
        <div class="gfhand">${dealerCards}${back}</div></div>
       <div class="gfrow"><div class="gflab"><span>You</span><b class="gfsum ${!fresh && f.sum > 50 ? 'bad' : !fresh && f.sum === 50 ? 'gold' : ''}" id="gfps">${fresh ? startP || '' : f.sum}</b></div>
        <div class="gfhand">${f.hand.map((x, i) => gfCardHTML(x, plan.p[i] != null ? plan.p[i] : null)).join('')}</div></div>`;
    table += `<div class="gfpts"><div class="gfpth">How your points add up</div>${f.hand
      .map(
        (x, i) =>
          `<div class="gfpt ${plan.p[i] != null ? 'gfnew2' : ''}" style="--d:${plan.p[i] != null ? plan.p[i] + 0.35 : 0}s"><span class="gfpn">${CARDS[x.id - 1].name}</span><span class="gfpb">${gfBreak(x)}</span><b>= ${gfValue(x)}</b></div>`,
      )
      .join('')}</div>`;
    GF.seenH = f.hand.length;
    GF.seenD = f.dealer.length;
    GF.back = playing;
    if (fresh) setTimeout(() => gfRun(plan), 0);
    else {
      // a plain redraw (like the coin tick) shows the table as it is now
      GF.timers.forEach(clearTimeout);
      GF.timers = [];
      GF.anim = false;
    }
    GF.endAt = fresh ? plan.end : 0;
  } else
    table = `${gfDeck()}<div class="gfempty"><p class="mute">Place a bet and deal to start a hand.</p></div>`;
  const RES = {
    fifty: ['Grim Fifty!', `Exactly 50. You win ${f && fmt(f.payout)} coins.`, 'win'],
    win: ['You win', `+${f && fmt(f.payout - f.bet)} coins`, 'win'],
    push: ['Tie', 'Your bet comes back.', ''],
    loss: ['Dealer wins', `−${f && fmt(f.bet)} coins`, 'loss'],
    bust: ['Bust', `Over 50. −${f && fmt(f.bet)} coins`, 'loss'],
  };
  const r = f && f.done ? RES[f.out] : null;
  const maxBet = Math.min(FIFTY.max, S.coins);
  GF.bet = Math.max(FIFTY.min, Math.min(GF.bet, Math.max(FIFTY.min, maxBet)));
  const can = S.coins >= FIFTY.min;
  const st = S.stats,
    net = st.gfNet || 0;
  const ctl = playing
    ? `<div class="gfbet">Bet <b>${fmt(f.bet)}</b> coins</div>
       <div class="prow gfplay"><button class="pri" data-a="gfhit" data-gfhold ${GF.busy || GF.endAt ? 'disabled' : ''}>Hit</button><button class="gold" data-a="gfstand" data-gfhold ${GF.busy || GF.endAt ? 'disabled' : ''}>Stand</button></div>
       <p class="mute gftip">Hit to draw another card from your binder, or stand and let the dealer play.</p>`
    : `${r ? `<div class="gfres ${r[2]} ${GF.endAt ? 'gfwait' : ''}" style="--d:${GF.endAt || 0}s"><b>${r[0]}</b><span>${r[1]}</span></div>` : ''}
       <label class="swlab" for="gfbet"><span>Your bet</span><span class="mute" style="font-size:13px">${FIFTY.min} to ${fmt(FIFTY.max)}</span></label>
       <input type="number" id="gfbet" data-gf="bet" inputmode="numeric" min="${FIFTY.min}" max="${Math.max(FIFTY.min, maxBet)}" step="1" value="${GF.bet}" ${can ? '' : 'disabled'}>
       <div class="cfquick">${[
         ['500', '500'],
         ['half', '½'],
         ['max', 'Max'],
       ]
         .map(([k, l]) => `<button data-a="gfquick" data-v="${k}" ${can ? '' : 'disabled'}>${l}</button>`)
         .join('')}</div>
       <button class="gold cfgo" id="gfdeal" data-a="gfdeal" ${can && !GF.endAt ? '' : 'disabled'} ${can ? 'data-gfhold' : ''}>Deal for ${fmt(GF.bet)} coins</button>
       ${can ? '' : '<p class="mute" style="text-align:center">You need at least 10 coins to play.</p>'}`;
  return `${how}<div class="panel gfwrap"><div class="gftable">${table}</div>
    <div class="cfctl">${ctl}
      <div class="kv" style="font-size:14px;margin-top:14px"><span>Hands</span><span>${fmt(st.gf || 0)}</span><span>Won</span><span>${fmt(st.gfWon || 0)}</span><span>Net coins</span><span style="color:${net >= 0 ? 'var(--acc)' : 'var(--bad)'}">${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))}</span></div>
    </div></div>`;
}
