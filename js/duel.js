// Duels & Minigames page. Duels: bot duels where card power comes from rarity, grade and element.
'use strict';

// duel
const avatar = (b, i) =>
  `<svg class="av" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="38" fill="${b.col}" opacity=".16"/><path d="M16 68C16 40 27 20 40 20S64 40 64 68Z" fill="#241a35" stroke="${b.col}" stroke-width="2.5"/><path d="M28 50Q40 30 52 50Q40 58 28 50Z" fill="#0b0712"/><circle cx="35" cy="47" r="3" fill="${b.col}"/><circle cx="45" cy="47" r="3" fill="${b.col}"/>${i === 2 ? `<path d="M27 22L31 8L40 16L49 8L53 22Z" fill="${b.col}"/>` : ''}${i === 1 ? `<path d="M20 36L60 28" stroke="${b.col}" stroke-width="3" stroke-linecap="round"/>` : ''}</svg>`;
const youAv = `<svg class="av" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="38" fill="#3fe0c0" opacity=".16"/><circle cx="40" cy="32" r="13" fill="#241a35" stroke="#3fe0c0" stroke-width="2.5"/><path d="M16 70C18 54 28 48 40 48S62 54 64 70Z" fill="#241a35" stroke="#3fe0c0" stroke-width="2.5"/></svg>`;
const allCopies = () => CARDS.flatMap(c => copies(c.id).map(x => ({ c, g: x.g })));
const handBase = x => RP[x.c.ri] + Math.round(x.g / 10);
function power(a, b) {
  const base = RP[a.c.ri],
    gr = Math.round(a.g / 10),
    adv = BEATS[a.c.el] === b.c.el ? 8 : 0,
    sg = ri(0, 6);
  return { base, gr, adv, sg, t: base + gr + adv + sg };
}
async function startDuel(bi) {
  const b = BOTS[bi],
    pool = allCopies();
  if (pool.length < 5 || S.coins < b.fee) return;
  if (ONLINE()) {
    const res = await act('cd_duel_start', { p_bot: bi });
    if (!res) return;
    D = duelFromServer(S.duel);
    view = 'duel';
    render(true);
    return;
  }
  S.coins -= b.fee;
  const bh = [];
  for (let i = 0; i < 5; i++) {
    const r = pickR(b.odds),
      c = pick(CARDS.filter(x => x.ri === r && unlocked(x.set))),
      g = roll(b.gem);
    bh.push({ c, g });
  }
  D = {
    b: bi,
    hand: shuffle(pool).slice(0, 5),
    bh,
    me: 0,
    bot: 0,
    rs: [],
    cur: null,
    busy: false,
    done: false,
    dealt: false,
  };
  save();
  view = 'duel';
  render(true);
}
function botPick() {
  const h = D.bh,
    ai = BOTS[D.b].ai,
    pw = h.map(handBase),
    mx = pw.indexOf(Math.max(...pw)),
    mn = pw.indexOf(Math.min(...pw));
  if (ai === 0) return Math.floor(R() * h.length);
  if (ai === 1) return R() < 0.6 ? mx : Math.floor(R() * h.length);
  return D.bot - D.me >= 2 ? mn : mx;
}
async function playCard(i) {
  if (!D || D.busy || D.done) return;
  if (ONLINE()) {
    D.busy = true;
    render();
    const res = await act('cd_duel_play', { p_index: i }, true);
    if (!res) {
      if (D) D.busy = false;
      render();
      return;
    }
    const rd = res.round,
      sd = res.state.duel;
    D.hand.splice(i, 1);
    D.bh.pop();
    D.cur = {
      pc: { c: CARDS[rd.pc.id - 1], g: rd.pc.g },
      bc: { c: CARDS[rd.bc.id - 1], g: rd.bc.g },
      pp: rd.pp,
      bp: rd.bp,
      res: rd.res,
      shown: false,
    };
    render();
    $$('.clash .pw').forEach(el => countUp(el, +el.dataset.to, 500, 600));
    setTimeout(() => {
      setState(res.state);
      if (!D) return;
      D.me = sd.me;
      D.bot = sd.bot;
      D.rs = sd.rs;
      D.cur.shown = true;
      D.busy = false;
      if (sd.done) {
        D.done = true;
        D.out = sd.out;
        if (sd.out === 'win')
          setTimeout(() => {
            const e = $('.endb');
            e && burst(e, '#ffcf4a', 30);
          }, 300);
      }
      render();
      if (rd.res === 'w' && !D.done) {
        const f = $('.fight.pc');
        f && burst(f, '#3fe0c0', 14);
      }
    }, 1900);
    return;
  }
  const pc = D.hand.splice(i, 1)[0],
    bc = D.bh.splice(botPick(), 1)[0],
    pp = power(pc, bc),
    bp = power(bc, pc);
  D.cur = { pc, bc, pp, bp, res: pp.t > bp.t ? 'w' : pp.t < bp.t ? 'l' : 'd', shown: false };
  D.busy = true;
  render();
  $$('.clash .pw').forEach((el, k) => countUp(el, +el.dataset.to, 500, 600));
  setTimeout(() => {
    if (!D) return;
    const r = D.cur.res;
    if (r === 'w') D.me++;
    if (r === 'l') D.bot++;
    D.rs.push(r);
    D.cur.shown = true;
    D.busy = false;
    if (D.me >= 3 || D.bot >= 3 || D.rs.length >= 5) finishDuel();
    render();
    if (r === 'w' && !D.done) {
      const f = $('.fight.pc');
      f && burst(f, '#3fe0c0', 14);
    }
  }, 1900);
}
function finishDuel() {
  const b = BOTS[D.b],
    out = D.me > D.bot ? 'win' : D.me < D.bot ? 'loss' : 'draw';
  D.done = true;
  D.out = out;
  if (out === 'win') {
    give(b.rw);
    S.stats.w++;
  } else if (out === 'loss') S.stats.l++;
  else {
    S.coins += b.fee;
    S.stats.d++;
  }
  qev('duel', { win: out === 'win' });
  save();
  if (out === 'win')
    setTimeout(() => {
      const e = $('.endb');
      e && burst(e, '#ffcf4a', 30);
    }, 300);
}
function vDuel() {
  if (!D) {
    const pool = allCopies().length;
    const tabs = `<div class="vh"><h2>Duels &amp; Minigames</h2><span class="mute">Duel record ${S.stats.w}–${S.stats.l}–${S.stats.d}</span></div>
  <div class="tabs" role="tablist">${[
    ['duels', 'Duels'],
    ['switch', 'Card Switcher'],
    ['flip', 'Coinflip'],
    ['bm', 'Binder Maker'],
    ['gf', 'Grim Fifty'],
  ]
    .map(
      ([k, l]) =>
        `<button role="tab" aria-selected="${SW.tab === k}" class="${SW.tab === k ? 'on' : ''}" data-a="mgtab" data-v="${k}">${l}</button>`,
    )
    .join('')}</div>`;
    if (SW.tab === 'switch') return tabs + switcherHTML();
    if (SW.tab === 'flip') return tabs + flipHTML();
    if (SW.tab === 'bm') return tabs + binderHTML();
    if (SW.tab === 'gf') return tabs + fiftyHTML();
    return `${tabs}
  <div class="panel how"><div><h3>How a duel works</h3><p style="margin:0 0 10px">You're dealt 5 random cards from your binder, and the bot gets 5 of its own. Each round you both play one card, and the higher power wins the round. First to 3 round wins takes the duel. Rarer, better-graded cards hit harder, so a stronger binder wins more.</p>
   <div class="cyc">Element advantage (+8):${ELK.map(k => `<span style="--c1:${EL[k].c1};--c2:${EL[k].c2}">${EL[k].n}</span>`).join(' → ')} → <span style="--c1:${EL.ember.c1};--c2:${EL.ember.c2}">Ember</span></div></div>
  <div><h3>Card power</h3><div class="pwr">${RAR.map((r, i) => `<div class="r${r.k}"><span>${r.n}</span><span><i style="width:${(RP[i] / 62) * 100}%"></i></span><b>${RP[i]}</b></div>`).join('')}</div><p class="mute" style="font-size:14px;margin:10px 0 0">Plus grade ÷ 10, plus 8 if your element beats theirs, plus a random surge of 0 to 6.</p></div></div>
  ${pool < 5 ? `<div class="panel" style="margin-bottom:14px">You need at least 5 cards in your binder to duel. You have ${pool}. Open some packs first.</div>` : ''}
  <div class="bots">${BOTS.map(
    (
      b,
      i,
    ) => `<div class="panel bot" style="--bc:${b.col};--i:${i}"><div class="top">${avatar(b, i)}<div><span class="lvl">${b.lvl}</span><h3>${b.n}</h3></div></div><p class="mute" style="margin:0;font-size:14px">${b.tip}</p>
   <div class="kv"><span>Entry fee</span><span>${b.fee ? fmt(b.fee) + ' coins' : 'Free'}</span><span>Win reward</span><span style="color:var(--gold)">${rwTxt(b.rw)}</span></div>
   <button class="${i === 2 ? 'gold' : 'pri'}" data-a="duel" data-v="${i}" ${pool >= 5 && S.coins >= b.fee ? '' : 'disabled'}>Challenge</button></div>`,
  ).join('')}</div>
  <p class="mute" style="font-size:14px">A draw refunds the entry fee. Your cards are never lost in a duel.</p>`;
  }
  const b = BOTS[D.b],
    cur = D.cur,
    live = cur && !cur.shown;
  const fight = (x, p, cls, lbl, res) =>
    `<div class="fight ${cls} ${res}"><span class="who2">${lbl}</span>${cardHTML(x.c, x.g)}<div class="pw" data-to="${p.t}">${live ? 0 : p.t}</div><div class="brk">${RAR[x.c.ri].n} ${p.base} · grade ${p.gr}${p.adv ? ` · element +${p.adv}` : ''} · surge ${p.sg}</div></div>`;
  const pips = `<div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${D.rs[i] || ''}"></i>`).join('')}</div>`;
  return `<div class="vh"><h2>Duel vs ${b.n}</h2><button data-a="forfeit">${D.done ? 'Back to arena' : 'Forfeit'}</button></div>
  <div class="arena"><div class="panel side">${avatar(b, D.b)}<div><b>${b.n}</b><div class="backs">${D.bh.map(() => '<i></i>').join('')}</div></div><span class="sc">${D.bot}</span></div>
  <div class="panel clash ${live ? 'live' : 'still'}">${cur ? `${fight(cur.pc, cur.pp, 'pc', 'You', cur.res === 'w' ? 'win' : cur.res === 'l' ? 'lose' : '')}<span class="vs">VS</span>${fight(cur.bc, cur.bp, 'bc', b.n, cur.res === 'l' ? 'win' : cur.res === 'w' ? 'lose' : '')}<div class="verdict">${cur.res === 'w' ? 'You take the round' : cur.res === 'l' ? 'The bot takes the round' : 'Even. No one scores'}</div>` : `<div class="prompt"><b>Round ${D.rs.length + 1}</b>Pick a card from your hand to play.</div>`}
   ${D.done ? `<div class="endb ${D.out}"><h2>${D.out === 'win' ? 'Victory' : D.out === 'loss' ? 'Defeat' : 'Draw'}</h2><p style="margin:0">${D.me}–${D.bot}. ${D.out === 'win' ? 'Reward: ' + rwTxt(b.rw) : D.out === 'draw' ? 'Entry fee refunded.' : 'Build a stronger binder and try again.'}</p><div class="ract">${D.out === 'win' && !D.adDone && canAd() ? '<button class="adbtn" data-a="adduel"><span class="adplay">▶</span> Watch an ad · Double it</button>' : ''}<button data-a="forfeit">Back to arena</button><button class="pri" data-a="duel" data-v="${D.b}" ${S.coins >= b.fee && allCopies().length >= 5 ? '' : 'disabled'}>Rematch${b.fee ? ' · ' + b.fee : ''}</button></div></div>` : ''}</div>
  <div class="panel side">${youAv}<div><b>${esc(S.name)}</b>${pips}</div><span class="sc">${D.me}</span></div>
  <div class="hand ${D.dealt ? '' : 'deal-h'}">${D.hand.map((x, i) => `<button class="hc" style="--i:${i}" data-a="play" data-v="${i}" ${D.busy || D.done ? 'disabled' : ''} aria-label="Play ${x.c.name}">${cardHTML(x.c, x.g)}<small>Power ${handBase(x)}+</small></button>`).join('')}</div></div>`;
}
