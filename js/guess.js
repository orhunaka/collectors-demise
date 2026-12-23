// Guess the Demise minigame: one card is shown without its name or number. Pick its name from three
// options within 10 seconds. Bet first: a right answer pays the bet back doubled. 20 rounds a day.
// Online, the server picks the card and checks the answer (and the clock); offline play uses the same rules.
'use strict';

const GDC = { min: 10, max: 2000, secs: 10, per: 20 };
let GD = { bet: 100, res: null, busy: false, tick: null, seed: 0 };

const utcToday = () => new Date().toISOString().slice(0, 10);
// The round in play and the rounds left today, the same shape online and offline
function gdInfo() {
  if (ONLINE()) return S.gd || { left: GDC.per, round: null };
  const o = (S.gdo = S.gdo || { day: null, n: 0, round: null });
  const r = o.round && !o.round.done && Date.now() - o.round.at < (GDC.secs + 1) * 1000 ? o.round : null;
  return { left: o.day === utcToday() ? Math.max(0, GDC.per - o.n) : GDC.per, round: r };
}

// Offline rules (the server's, mirrored)
const GD_LOCAL = {
  start(bet) {
    const o = S.gdo,
      pool = CARDS.filter(c => unlocked(c.set)),
      card = pick(pool),
      others = shuffle(
        CARDS.filter(c => c.set === card.set && c.id !== card.id && (c.el !== card.el || c.ri !== card.ri)),
      ).slice(0, 2);
    S.coins -= bet;
    if (o.day !== utcToday()) Object.assign(o, { day: utcToday(), n: 0 });
    o.n++;
    o.round = {
      card: card.id,
      opts: shuffle([card.id, ...others.map(c => c.id)]),
      bet,
      at: Date.now(),
      set: card.set,
      el: card.el,
      r: card.ri,
    };
    S.stats.gd = (S.stats.gd || 0) + 1;
  },
  guess(id) {
    const g = S.gdo.round,
      late = Date.now() > g.at + (GDC.secs + 1) * 1000,
      win = !late && id === g.card;
    g.done = true;
    if (win) {
      S.coins += 2 * g.bet;
      S.stats.gdWon = (S.stats.gdWon || 0) + 1;
    }
    S.stats.gdNet = (S.stats.gdNet || 0) + (win ? g.bet : -g.bet);
    return { card: g.card, win, late, bet: g.bet };
  },
};

async function gdStart() {
  if (GD.busy) return;
  const bet = Math.floor(GD.bet),
    info = gdInfo();
  if (!(bet >= GDC.min && bet <= GDC.max)) return toast(`Bet between ${GDC.min} and ${fmt(GDC.max)} coins`);
  if (bet > S.coins) return toast('Not enough coins');
  if (info.left <= 0) return toast("That's all 20 rounds for today. Come back tomorrow!");
  GD.busy = true;
  if (ONLINE()) {
    const res = await act('cd_gd_start', { p_bet: bet });
    GD.busy = false;
    if (!res) return render();
  } else {
    GD_LOCAL.start(bet);
    save();
    GD.busy = false;
  }
  GD.res = null;
  GD.seed = 9000 + Math.floor(Math.random() * 90000);
  sfx.deal && sfx.deal(1);
  render();
  gdTimer();
}

async function gdGuess(id) {
  const info = gdInfo();
  if (GD.busy || !info.round) return;
  GD.busy = true;
  clearInterval(GD.tick);
  GD.tick = null;
  let res;
  if (ONLINE()) {
    res = await act('cd_gd_guess', { p_card: id == null ? 0 : +id }, true);
    if (!res) {
      GD.busy = false;
      return render();
    }
  } else {
    res = GD_LOCAL.guess(id == null ? 0 : +id);
    save();
  }
  const round = info.round;
  GD.res = { ...res, pick: id == null ? null : +id, opts: round.opts };
  if (ONLINE()) setState(res.state);
  GD.busy = false;
  render();
  if (res.win) {
    const e = $('.gdreveal');
    e && burst(e, '#ffcf4a', 26);
    sfx.chime && sfx.chime(2);
  }
}

// the 10-second clock: the bar shrinks, and at zero the round is lost
function gdTimer() {
  clearInterval(GD.tick);
  GD.seed = GD.seed || 9000 + Math.floor(Math.random() * 90000);
  GD.tick = setInterval(() => {
    const r = gdInfo().round;
    const bar = $('#gdbar'),
      left = r ? Math.max(0, GDC.secs * 1000 - (Date.now() - r.at)) : 0;
    if (bar) bar.style.width = (left / (GDC.secs * 1000)) * 100 + '%';
    const t = $('#gdsec');
    if (t) t.textContent = Math.ceil(left / 1000);
    if (left <= 0 || view !== 'duel' || SW.tab !== 'gd') {
      clearInterval(GD.tick);
      GD.tick = null;
      if (left <= 0 && !GD.busy) gdGuess(null);
    }
  }, 100);
}

function gdQuick(k) {
  const mx = Math.min(GDC.max, S.coins);
  GD.bet = Math.max(GDC.min, Math.min(mx, k === 'max' ? mx : k === 'half' ? Math.floor(S.coins / 2) : 100));
  render();
}
function gdBet(v) {
  GD.bet = Math.floor(+v || 0);
  const b = $('#gdgo');
  if (b) {
    b.textContent = `Play for ${fmt(Math.max(0, GD.bet))} coins`;
    b.disabled =
      !(GD.bet >= GDC.min && GD.bet <= Math.min(GDC.max, S.coins)) || GD.busy || gdInfo().left <= 0;
  }
}

// The card with its name and number hidden. The art is drawn from a random seed, so it doesn't give the card away.
function mysteryCard(r) {
  const E = EL[r.el],
    fake = { id: GD.seed || 9001, set: r.set, el: r.el, ri: r.r };
  return `<div class="card r${RAR[r.r].k} s${r.set} gdmyst" style="--c1:${E.c1};--c2:${E.c2}"><div class="ctop"><span class="cn">? ? ?</span><span class="cno">${SETS[r.set].code}??</span></div><div class="cart">${art(fake)}</div><div class="cbot"><span class="crr">${RAR[r.r].n}</span></div></div>`;
}

function guessHTML() {
  const info = gdInfo(),
    r = info.round,
    st = S.stats,
    net = st.gdNet || 0;
  const how = `<div class="panel swhow"><h3>Guess the Demise</h3><p style="margin:0">A card appears with its name hidden. You see its set, element and rarity. Pick its name from three options before the 10 seconds run out. Bet first: guess right and your bet comes back doubled. ${GDC.per} rounds a day.</p></div>`;
  if (r && !GD.res) {
    if (!GD.tick) setTimeout(gdTimer, 0);
    const left = Math.max(0, GDC.secs * 1000 - (Date.now() - r.at));
    return `<div class="panel gdplay"><div class="gdclock"><div class="bar"><i id="gdbar" style="width:${(left / (GDC.secs * 1000)) * 100}%"></i></div><b id="gdsec">${Math.ceil(left / 1000)}</b></div>
    <div class="gdcard">${mysteryCard(r)}</div>
    <p class="mute" style="text-align:center;margin:6px 0 12px;font-size:14px">${SETS[r.set].n} · ${EL[r.el].n} · ${RAR[r.r].n} · bet ${fmt(r.bet)}</p>
    <div class="gdopts">${r.opts.map(id => `<button class="gdopt" data-a="gdpick" data-v="${id}" ${GD.busy ? 'disabled' : ''}>${esc(CARDS[id - 1].name)}</button>`).join('')}</div></div>`;
  }
  const maxBet = Math.min(GDC.max, S.coins);
  GD.bet = Math.max(GDC.min, Math.min(GD.bet, Math.max(GDC.min, maxBet)));
  const can = S.coins >= GDC.min && info.left > 0;
  const res = GD.res;
  const reveal = res
    ? `<div class="panel gdreveal ${res.win ? 'win' : 'loss'}"><div class="gdcard small">${cardHTML(CARDS[res.card - 1], null)}</div><div><h3>${res.win ? `Right! +${fmt(res.bet)} coins` : res.late ? "Time's up" : 'Wrong'}</h3><p class="mute" style="margin:0 0 10px">It was <b>${esc(CARDS[res.card - 1].name)}</b>.${!res.win && res.pick ? ` You picked ${esc(CARDS[res.pick - 1].name)}.` : ''}${res.win ? '' : ` You lost ${fmt(res.bet)} coins.`}</p>
      <div class="gdopts mini">${res.opts.map(id => `<span class="gdopt ${id === res.card ? 'right' : id === res.pick ? 'wrongp' : ''}">${esc(CARDS[id - 1].name)}</span>`).join('')}</div></div></div>`
    : '';
  return `${how}${reveal}<div class="panel gdbet">
    <label class="swlab" for="gdbetin"><span>Your bet</span><span class="mute" style="font-size:13px">${GDC.min} to ${fmt(GDC.max)}</span></label>
    <input type="number" id="gdbetin" data-gd="bet" inputmode="numeric" min="${GDC.min}" max="${Math.max(GDC.min, maxBet)}" step="1" value="${GD.bet}" ${can ? '' : 'disabled'}>
    <div class="cfquick">${[
      ['100', '100'],
      ['half', '½'],
      ['max', 'Max'],
    ]
      .map(([k, l]) => `<button data-a="gdquick" data-v="${k}" ${can ? '' : 'disabled'}>${l}</button>`)
      .join('')}</div>
    <button class="gold cfgo" id="gdgo" data-a="gdgo" ${can && !GD.busy && GD.bet <= maxBet ? '' : 'disabled'}>${res ? 'Play again' : 'Play'} for ${fmt(GD.bet)} coins</button>
    <p class="mute" style="font-size:14px;margin:10px 0">${info.left > 0 ? `${info.left} round${info.left === 1 ? '' : 's'} left today.` : 'No rounds left today. Come back tomorrow!'}</p>
    <div class="kv" style="font-size:14px"><span>Played</span><span>${fmt(st.gd || 0)}</span><span>Guessed right</span><span>${fmt(st.gdWon || 0)}</span><span>Net coins</span><span style="color:${net >= 0 ? 'var(--acc)' : 'var(--bad)'}">${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))}</span></div>
  </div>`;
}
