// Binder Maker minigame: file shuffled cards into a binder in order (set, then card number) to earn coins.
// Every binder made raises the Bindermaker level, which also boosts hourly income and time away.
// When signed in, the server deals the cards, checks the order and pays; offline play uses the same rules.
'use strict';

const BINDER = { maxLevel: 20, waitMs: 2 * 60 * 1000, msPerCard: 1000 };
let BM = { key: null, placed: [], wrong: [], busy: false };

const bmLevel = () => Math.min(BINDER.maxLevel, 1 + ((S && S.stats && S.stats.bm) || 0));
const bmSize = l => (l >= 10 ? 20 : 10);
const bmReward = l => 2 * bmSize(l) + 5 * l;
const bmActive = () => S.binder && Array.isArray(S.binder.cards) && S.binder.cards.length;

function binderHTML() {
  const l = bmLevel(),
    n = bmSize(l),
    inc = incomeInfo(),
    max = l >= BINDER.maxLevel;
  const perks = `<div class="panel bmhead"><div><h3>Binder Maker <span class="bmlvl">Level ${l}</span></h3>
    <p style="margin:6px 0 0">File the shuffled cards into the binder in order: by set (Genesis, Eclipse, Requiem, then Zenith), then by card number. Every binder you finish pays coins and raises your Bindermaker level.</p></div>
    <div class="kv bmperks"><span>Cards per binder</span><span>${n}</span><span>Coins per binder</span><span style="color:var(--gold)">${bmReward(l)}</span><span>Hourly income bonus</span><span>+${5 * (l - 1)}%</span><span>Income builds while away</span><span>${hrs(+inc.capH)} hours</span><span>Next level</span><span>${max ? 'Max level' : `Level ${l + 1}${l + 1 === 10 ? ': 20 cards' : ''}`}</span></div></div>`;
  if (!bmActive()) {
    const wait = (S.binder && S.binder.readyAt ? S.binder.readyAt : 0) - Date.now();
    return (
      perks +
      `<div class="panel bmstart">${
        wait > 0
          ? `<h3>Next binder in <span id="bmT">${tm(wait)}</span></h3><p class="mute" style="margin:6px 0 0">A fresh binder is ready every 2 minutes.</p>`
          : `<h3>A new binder is waiting</h3><p class="mute" style="margin:6px 0 14px">${n} shuffled cards from the sets you've unlocked.</p><button class="gold" data-a="bmstart">Start binder</button>`
      }</div>`
    );
  }
  const cards = S.binder.cards,
    key = S.binder.startedAt + ':' + cards.join(',');
  if (BM.key !== key) BM = { key, placed: [], wrong: [], busy: false };
  const left = cards.filter(id => !BM.placed.includes(id)),
    full = BM.placed.length === cards.length;
  const slot = i => {
    const id = BM.placed[i];
    return id
      ? `<button class="bmcell filled ${BM.wrong.includes(i) ? 'wrong' : ''}" data-a="bmout" data-v="${id}" aria-label="Take out ${esc(CARDS[id - 1].name)}, ${cno(CARDS[id - 1])}"><span class="bmbox">${cardHTML(CARDS[id - 1])}</span><span class="bmno">${cno(CARDS[id - 1])}</span></button>`
      : `<div class="bmcell ${i === BM.placed.length ? 'next' : ''}"><span class="bmbox"></span><span class="bmno">${i + 1}</span></div>`;
  };
  return (
    perks +
    `<div class="panel bmplay"><div class="bmbar"><b>Your binder</b><span class="mute">${BM.placed.length} / ${cards.length} filed · tap a filed card to take it out</span></div>
    <div class="bmbook b${cards.length}">${cards.map((_, i) => slot(i)).join('')}</div>
    <p class="bmmsg ${BM.wrong.length ? 'bad' : ''}">${BM.wrong.length ? `${BM.wrong.length} card${BM.wrong.length > 1 ? 's are' : ' is'} out of order. Tap them to take them out.` : full ? 'All filed. Check your order, then finish.' : 'Tap the cards below in order.'}</p>
    <div class="bmact"><button class="gold" data-a="bmfinish" ${full && !BM.busy ? '' : 'disabled'}>Finish binder · ${bmReward(l)} coins</button></div>
    <div class="bmbar" style="margin-top:18px"><b>Cards to file</b><span class="mute">${left.length} left</span></div>
    <div class="bmtray">${left.map(id => `<button class="bmcell bmcard" data-a="bmin" data-v="${id}" aria-label="File ${esc(CARDS[id - 1].name)}, ${cno(CARDS[id - 1])}"><span class="bmbox">${cardHTML(CARDS[id - 1])}</span><span class="bmno">${cno(CARDS[id - 1])}</span></button>`).join('')}</div></div>`
  );
}

function bmIn(id) {
  id = +id;
  if (!bmActive() || BM.placed.includes(id)) return;
  BM.placed.push(id);
  BM.wrong = [];
  sfx.flip && sfx.flip();
  render();
}
function bmOut(id) {
  id = +id;
  BM.placed = BM.placed.filter(x => x !== id);
  BM.wrong = [];
  render();
}

function bmStartLocal() {
  const n = bmSize(bmLevel()),
    pool = CARDS.filter(c => unlocked(c.set)).map(c => c.id);
  S.binder = { cards: shuffle(pool).slice(0, n), startedAt: Date.now(), readyAt: Date.now() };
  save();
}
async function bmStart() {
  if (ONLINE()) {
    if (!(await act('cd_binder_start'))) return;
  } else {
    if (S.binder && S.binder.readyAt > Date.now()) return toast('Your next binder is not ready yet');
    bmStartLocal();
  }
  sfx.deal && sfx.deal(bmSize(bmLevel()));
  render(true);
}

async function bmFinish() {
  if (BM.busy || !bmActive()) return;
  const order = BM.placed.slice(),
    want = S.binder.cards.slice().sort((a, b) => a - b);
  BM.wrong = order.map((id, i) => (id === want[i] ? -1 : i)).filter(i => i >= 0);
  if (BM.wrong.length) {
    sfx.tear && sfx.tear();
    return render();
  }
  const prev = bmLevel();
  let reward;
  if (ONLINE()) {
    BM.busy = true;
    const res = await act('cd_binder_finish', { p_order: order });
    BM.busy = false;
    if (!res) return render();
    reward = res.reward;
  } else {
    if (Date.now() - S.binder.startedAt < S.binder.cards.length * BINDER.msPerCard)
      return toast('That was too fast. Take your time.');
    collectLocal();
    reward = bmReward(prev);
    S.coins += reward;
    S.stats.bm = (S.stats.bm || 0) + 1;
    S.stats.bmCoins = (S.stats.bmCoins || 0) + reward;
    S.binder = { cards: null, startedAt: null, readyAt: Date.now() + BINDER.waitMs };
    save();
  }
  const l = bmLevel();
  sfx.chime(3);
  modal(`<div class="reveal" style="text-align:center"><h2>Binder complete!</h2>
    <p class="bmwin">+${fmt(reward)} coins</p>
    <p style="margin:0">${l > prev ? `Bindermaker level <b>${l}</b>. Hourly income +${5 * (l - 1)}%, and it builds for ${hrs(8 + 0.25 * (l - 1))} hours while you're away.${l === 10 ? ' Binders now hold 20 cards.' : ''}` : `Bindermaker level ${l} (max).`}</p>
    <p class="mute" style="margin:10px 0 16px">Your next binder is ready in 2 minutes.</p><div class="ract"><button class="pri" data-a="close">Done</button></div></div>`);
  burst($('.bmwin'), '#ffcf4a', 18);
  header();
}

// live countdown to the next binder
setInterval(() => {
  const t = $('#bmT');
  if (!t || !S || !S.binder) return;
  const left = S.binder.readyAt - Date.now();
  if (left <= 0) render();
  else t.textContent = tm(left);
}, 1000);
