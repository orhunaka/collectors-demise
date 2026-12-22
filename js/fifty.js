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
// seenH / seenD: how many cards of each hand are already on the table (only new ones slide in)
let GF = { bet: 500, busy: false, seenH: 0, seenD: 0 };

const gfValue = x => Math.ceil(x.g / 5) + 3 * CARDS[x.id - 1].ri;
const gfSum = h => h.reduce((s, x) => s + gfValue(x), 0);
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
  sfx.deal();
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
  sfx.flip();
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
  sfx.flip();
  gfAfter();
}
function gfAfter() {
  render();
  const f = gfView();
  if (f && f.done) {
    if (f.out === 'win' || f.out === 'fifty') setTimeout(() => sfx.chime(f.out === 'fifty' ? 5 : 3), 350);
  }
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
function gfCardHTML(x, i, fresh) {
  return `<div class="gfc ${fresh ? 'gfnew' : ''}" style="--i:${i}">${cardHTML(CARDS[x.id - 1], x.g)}<span class="gfv">${gfValue(x)}</span></div>`;
}
const gfBack = i => `<div class="gfc gfback" style="--i:${i}"><div>CD</div></div>`;

function fiftyHTML() {
  const how = `<div class="panel swhow"><h3>Grim Fifty</h3><p style="margin:0">Get closer to <b>50</b> than the dealer without going over. Your hand is dealt from <b>your own binder</b>, so better cards count for more. Each card is worth its grade ÷ 5 (rounded up) plus a rarity bonus. The dealer draws until it has 40 or more. A win pays 2×, hitting exactly 50 pays 2.5×, and a tie gives your bet back.</p>
  <div class="gfrar">${RAR.map((r, i) => `<span class="r${r.k}"><b>${r.n}</b> ${RBONUS[i]}</span>`).join('')}</div></div>`;
  const owned = gfOwned();
  if (owned < FIFTY.minCards)
    return (
      how +
      `<div class="panel" style="text-align:center"><p class="mute" style="margin:0">You need at least ${FIFTY.minCards} different cards to play. You have ${owned}. Open some packs first.</p></div>`
    );
  const f = gfView(),
    playing = f && !f.done;
  const table = f
    ? `<div class="gfrow"><div class="gflab"><span>Dealer</span><b class="gfsum">${f.dsum}${playing ? ' + ?' : ''}</b></div>
        <div class="gfhand">${f.dealer.map((x, i) => gfCardHTML(x, i - GF.seenD, i >= GF.seenD)).join('')}${playing ? gfBack(1) : ''}</div></div>
       <div class="gfrow"><div class="gflab"><span>You</span><b class="gfsum ${f.sum > 50 ? 'bad' : f.sum === 50 ? 'gold' : ''}">${f.sum}</b></div>
        <div class="gfhand">${f.hand.map((x, i) => gfCardHTML(x, i - GF.seenH, i >= GF.seenH)).join('')}</div></div>`
    : `<div class="gfempty"><div class="gfc gfback"><div>CD</div></div><div class="gfc gfback"><div>CD</div></div><p class="mute">Place a bet and deal to start a hand.</p></div>`;
  if (f) {
    GF.seenH = f.hand.length;
    GF.seenD = f.dealer.length;
  }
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
       <div class="prow gfplay"><button class="pri" data-a="gfhit" ${GF.busy ? 'disabled' : ''}>Hit</button><button class="gold" data-a="gfstand" ${GF.busy ? 'disabled' : ''}>Stand</button></div>
       <p class="mute gftip">Hit to draw another card from your binder, or stand and let the dealer play.</p>`
    : `${r ? `<div class="gfres ${r[2]}"><b>${r[0]}</b><span>${r[1]}</span></div>` : ''}
       <label class="swlab" for="gfbet"><span>Your bet</span><span class="mute" style="font-size:13px">${FIFTY.min} to ${fmt(FIFTY.max)}</span></label>
       <input type="number" id="gfbet" data-gf="bet" inputmode="numeric" min="${FIFTY.min}" max="${Math.max(FIFTY.min, maxBet)}" step="1" value="${GF.bet}" ${can ? '' : 'disabled'}>
       <div class="cfquick">${[
         ['500', '500'],
         ['half', '½'],
         ['max', 'Max'],
       ]
         .map(([k, l]) => `<button data-a="gfquick" data-v="${k}" ${can ? '' : 'disabled'}>${l}</button>`)
         .join('')}</div>
       <button class="gold cfgo" id="gfdeal" data-a="gfdeal" ${can ? '' : 'disabled'}>Deal for ${fmt(GF.bet)} coins</button>
       ${can ? '' : '<p class="mute" style="text-align:center">You need at least 10 coins to play.</p>'}`;
  return `${how}<div class="panel gfwrap"><div class="gftable">${table}</div>
    <div class="cfctl">${ctl}
      <div class="kv" style="font-size:14px;margin-top:14px"><span>Hands</span><span>${fmt(st.gf || 0)}</span><span>Won</span><span>${fmt(st.gfWon || 0)}</span><span>Net coins</span><span style="color:${net >= 0 ? 'var(--acc)' : 'var(--bad)'}">${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))}</span></div>
    </div></div>`;
}
