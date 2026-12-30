// Demise Arena (v5.4): 3v3 team deathmatch against other players, with bots in every empty seat.
// The server decides everything; this page picks a squad, waits for a match, sends each round's choice and
// plays the round back with an animation for every attack, skill, heal, shield and knockout.
'use strict';

const AR_BUDGET = 12;
const AR_SK = {
  ember: ['Inferno', 'Hit and set them burning for 2 rounds'],
  tide: ['Mending Wave', 'Heal an ally'],
  stone: ['Bulwark', 'Shield an ally for this round'],
  storm: ['Chain Lightning', 'Strike the same enemy twice'],
  grove: ['Thornbind', 'Hit and poison them for 3 rounds'],
  void: ['Rift', 'A strike that ignores guard and shields'],
};
const arAllySkill = el => el === 'tide' || el === 'stone';
let AR = {
  v: null,
  pick: [],
  pg: 0,
  sel: null,
  anim: false,
  pending: null,
  inflight: false,
  off: 0,
  busy: false,
  log: [],
  logRound: 0,
};

const arPow = x => RP[CARDS[x.id - 1].ri] + Math.round(x.g / 10);
const arCost = x => CARDS[x.id - 1].ri + 1;
const arOn = () => view === 'duel' && SW.tab === 'ar';
const arLive = () => AR.v && AR.v.status === 'match' && AR.v.match.live;
const arAlive = s => s.cards.some(c => c.hp > 0);
const arCur = s => s.cards[s.cur];

// ---------- talking to the server ----------
async function arCall(fn, args) {
  if (AR.busy) return null;
  AR.busy = true;
  let data = null;
  try {
    const r = await CLOUD.sb.rpc(fn, args || {});
    if (r.error) throw r.error;
    data = r.data;
  } catch (e) {
    toast(authErrText(e));
  }
  AR.busy = false;
  // redraw only once the call is over, so buttons are enabled again
  if (data) arApply(data, true);
  return data;
}
async function arPoll() {
  if (AR.inflight || !ONLINE() || !S) return;
  // keep polling while queued or in a match, even on another page, so the match goes on
  if (!arOn() && !(AR.v && (AR.v.status === 'queue' || arLive()))) return;
  AR.inflight = true;
  try {
    const { data, error } = await CLOUD.sb.rpc('cd_arena_poll');
    if (!error) arApply(data);
  } finally {
    AR.inflight = false;
  }
}
setInterval(arPoll, 1500);
const arKey = v => JSON.stringify(v, (k, x) => (k === 'now' || k === 'waited' ? undefined : x));

function arApply(v, mine) {
  if (!v) return;
  if (v.match) AR.off = v.match.now - Date.now();
  const p = AR.v;
  // a round was just played: show it before the new numbers
  if (
    v.status === 'match' &&
    p &&
    p.status === 'match' &&
    p.match.id === v.match.id &&
    v.match.logRound > p.match.logRound &&
    v.match.log.length
  ) {
    AR.pending = v;
    if (!AR.anim) arPlay();
    return;
  }
  if (AR.anim) return void (AR.pending = v);
  if (v.status !== 'match' || !p || p.status !== 'match' || p.match.id !== v.match.id) {
    AR.sel = null;
    if (v.status === 'match' && (!p || !p.match || p.match.id !== v.match.id)) AR.log = [];
  }
  const changed = arKey(v) !== arKey(p);
  AR.v = v;
  if (arOn() && (changed || mine)) render();
}
const arLoad = () => ONLINE() && arCall('cd_arena_poll');

// ---------- actions ----------
function arToggle(id) {
  id = +id;
  if (AR.pick.includes(id)) AR.pick = AR.pick.filter(x => x !== id);
  else if (AR.pick.length < 3) AR.pick.push(id);
  render();
}
function arAuto() {
  const pool = arPool();
  let best = null;
  // the strongest three that fit the budget
  for (let i = 0; i < pool.length; i++)
    for (let j = i + 1; j < pool.length; j++)
      for (let k = j + 1; k < Math.min(pool.length, 40); k++) {
        const t = [pool[i], pool[j], pool[k]];
        if (t.reduce((a, x) => a + arCost(x), 0) > AR_BUDGET) continue;
        const p = t.reduce((a, x) => a + arPow(x), 0);
        if (!best || p > best.p) best = { p, t };
      }
  AR.pick = best ? best.t.map(x => x.id) : [];
  render();
}
const arPool = () =>
  CARDS.filter(c => copies(c.id).length)
    .map(c => ({ id: c.id, g: sorted(c.id)[0].g }))
    .sort((a, b) => arPow(b) - arPow(a) || b.g - a.g);
function arJoin() {
  if (AR.pick.length !== 3) return toast('Pick 3 cards for your squad');
  arCall('cd_arena_join', { p_cards: AR.pick });
}
function arSel(k) {
  AR.sel = AR.sel === k ? null : k;
  render();
}
async function arTarget(seat) {
  if (!AR.sel) return;
  const k = AR.sel;
  sfx.tap && sfx.tap();
  const r = await arCall('cd_arena_act', { p_kind: k, p_target: +seat });
  if (r) AR.sel = null;
  render();
}

// ---------- the page ----------
function arenaHTML() {
  if (!ONLINE())
    return `<div class="panel lock"><div class="arlogo">${AR_EMBLEM}</div><h3>The Arena needs an account</h3><p class="mute" style="max-width:32em;margin:0 auto">Demise Arena is a 3v3 battle against other collectors. Play at collectorsdemise.com with an account to enter.</p></div>`;
  const v = AR.v;
  if (!v) {
    if (!AR.busy) setTimeout(arLoad, 0);
    return `<div class="panel mute">Opening the Arena…</div>`;
  }
  if (v.status === 'queue') return arQueueHTML(v);
  if (v.status === 'match') return arMatchHTML(v);
  return arLobbyHTML(v);
}
const AR_EMBLEM = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12l28 28M40 46l6-6M46 52l6-6M44 44l10 10"/><path d="M52 12L24 40M24 46l-6-6M18 52l-6-6M20 44L10 54"/><circle cx="32" cy="32" r="29" stroke-width="1.4" opacity=".5"/></svg>`;

function arLobbyHTML(v) {
  const pool = arPool();
  AR.pick = AR.pick.filter(id => pool.some(x => x.id === id));
  const used = AR.pick.reduce((a, id) => a + arCost(pool.find(x => x.id === id)), 0);
  const PER = 30,
    pages = Math.max(1, Math.ceil(pool.length / PER));
  AR.pg = Math.min(AR.pg, pages - 1);
  const card = x => CARDS[x.id - 1];
  const slots = [0, 1, 2]
    .map(i => {
      const x = AR.pick[i] != null && pool.find(y => y.id === AR.pick[i]);
      return x
        ? `<button class="dgslot on" data-a="arpick" data-v="${x.id}" aria-label="Remove ${card(x).name}">${cardHTML(card(x), x.g)}<small>⚔ ${arPow(x)} · ♥ ${30 + arPow(x)} · ◆ ${arCost(x)}</small><small class="arsk" style="--c1:${EL[card(x).el].c1}">${isMyth(card(x)) ? MYTH_SK[card(x).el] : AR_SK[card(x).el][0]}</small></button>`
        : `<div class="dgslot empty"><span>${i + 1}</span></div>`;
    })
    .join('');
  const list = pool
    .slice(AR.pg * PER, AR.pg * PER + PER)
    .map(x => {
      const on = AR.pick.includes(x.id),
        no = !on && (AR.pick.length >= 3 || used + arCost(x) > AR_BUDGET);
      return `<button class="dgc ${on ? 'on' : ''} ${no ? 'no' : ''}" data-a="arpick" data-v="${x.id}" aria-pressed="${on}">${cardHTML(card(x), x.g)}<small>⚔ ${arPow(x)} · ◆ ${arCost(x)} · ${isMyth(card(x)) ? MYTH_SK[card(x).el] : AR_SK[card(x).el][0]}</small></button>`;
    })
    .join('');
  const wr = v.played ? Math.round((v.wins / v.played) * 100) : 0;
  return `<div class="dgwrap">
  <div class="panel arhero"><div class="arlogo">${AR_EMBLEM}</div><div><h3>Demise Arena</h3><p class="mute" style="margin:2px 0 0">3 against 3.</p></div>
   <div class="arstats"><div><span class="mute">Rating</span><b>⚔ ${fmt(v.rating)}</b></div><div><span class="mute">Record</span><b>${fmt(v.wins)}W · ${fmt(v.played - v.wins)}L</b><small class="mute">${v.played ? `${wr}% wins` : 'No matches yet'}</small></div><div><span class="mute">Rewards today</span><b>${v.left} / 10</b><small class="mute">Win 300 · draw 150 · loss 100 coins</small></div></div></div>
  <h3 class="frh">Your squad <span class="mute" style="font-size:14px;font-family:inherit">${AR.pick.length}/3</span></h3>
  <div class="dgbudget ${used > AR_BUDGET ? 'over' : ''}"><div class="bar"><i style="width:${Math.min(100, (used / AR_BUDGET) * 100)}%"></i></div><span>Budget <b>${used}</b> / ${AR_BUDGET} points</span></div>
  <div class="dgparty arparty">${slots}</div>
  <div class="dgenter"><button data-a="arauto" ${pool.length >= 3 ? '' : 'disabled'}>Auto-pick strongest</button><button class="gold" data-a="arjoin" ${AR.pick.length === 3 && !AR.busy ? '' : 'disabled'}>⚔ Find a match</button></div>
  ${pool.length < 3 ? `<div class="panel">You need 3 different cards to form a squad. You have ${pool.length}. Open some packs first.</div>` : `<p class="mute" style="font-size:14px;margin:14px 0 8px">Your best copy of each card, strongest first. Tap to add or remove.</p><div class="dglist">${list}</div>${pages > 1 ? `<div class="pager"><button data-a="arpg" data-v="${AR.pg - 1}" ${AR.pg ? '' : 'disabled'}>‹ Prev</button><span class="mute">Page ${AR.pg + 1} of ${pages}</span><button data-a="arpg" data-v="${AR.pg + 1}" ${AR.pg < pages - 1 ? '' : 'disabled'}>Next ›</button></div>` : ''}`}
  </div>`;
}

function arQueueHTML(v) {
  const w = Math.floor(v.queue ? v.queue.waited : 0),
    n = v.queue ? v.queue.n : 1;
  return `<div class="panel arqueue"><div class="arseek">${AR_EMBLEM}<i></i><i></i><i></i></div>
  <h3>Searching for collectors…</h3>
  <p class="mute" id="arwait">${n > 1 ? `${n} collectors waiting` : 'Waiting for other collectors'} · <span data-ws="${Date.now() - w * 1000}">${w}s</span></p>
  <button data-a="arcancel">Cancel</button></div>`;
}

// ---------- the match ----------
const arTimeLeft = m => Math.max(0, Math.ceil((m.deadline - (Date.now() + AR.off)) / 1000));
function arSeatHTML(m, s, me) {
  const c = arCur(s),
    alive = arAlive(s),
    card = CARDS[c.id - 1],
    mine = me && s.seat === me.seat,
    meAlive = me && arAlive(me),
    meCur = me && arCur(me),
    ally = me && s.team === me.team;
  // which seats the chosen action can target
  let tgt = false;
  if (m.live && AR.sel && meAlive && alive && !AR.anim) {
    const wantAlly = AR.sel === 'grd' || (AR.sel === 'sk' && arAllySkill(meCur.el));
    tgt = wantAlly === ally;
  }
  const chosen = me && me.act && me.act.k && me.act.t === s.seat;
  const pct = Math.round((c.hp / c.mx) * 100);
  const pips = s.cards
    .map((x, i) => `<i class="${x.hp <= 0 ? 'ko' : i === s.cur ? 'cur' : ''}"></i>`)
    .join('');
  const tags = `${c.burn ? '<span class="arst burn" title="Burning">🔥</span>' : ''}${c.poison ? '<span class="arst poison" title="Poisoned">☠</span>' : ''}`;
  const inner = `<div class="arname">${avatarHTML(s.av, s.fr, 26)}<b>${esc(mine ? 'You' : maskName(s.name))}</b>${s.bot ? '<small class="arbot">BOT</small>' : s.afk ? '<small class="arbot">AFK</small>' : ''}${m.live && alive && s.ready ? '<span class="arready" title="Ready">✓</span>' : ''}</div>
    <div class="arcard">${cardHTML(card, c.g)}<div class="arstat">${tags}</div></div>
    <div class="arhp ${pct <= 30 ? 'low' : ''}"><i style="width:${pct}%"></i><span>${c.hp} / ${c.mx}</span></div>
    <div class="arpips">${pips}</div>`;
  const cls = `arf ${alive ? '' : 'out'} ${mine ? 'me' : ''} ${tgt ? 'tgt' : ''} ${chosen ? 'chosen' : ''}`;
  return tgt
    ? `<button class="${cls}" data-seat="${s.seat}" data-a="artgt" data-v="${s.seat}" aria-label="${tf('Target {@}', pn(s.name))}">${inner}</button>`
    : `<div class="${cls}" data-seat="${s.seat}">${inner}</div>`;
}
function arMatchHTML(v) {
  const m = v.match,
    me = m.me != null ? m.seats[m.me] : null,
    myTeam = me ? me.team : 0;
  const foes = m.seats.filter(s => s.team !== myTeam),
    mates = m.seats.filter(s => s.team === myTeam);
  const left = t =>
    m.seats.filter(s => s.team === t).reduce((a, s) => a + s.cards.filter(c => c.hp > 0).length, 0);
  const t = arTimeLeft(m);
  const round = Math.min(10, m.round);
  let bar = '';
  if (!m.live) bar = arResultHTML(m, me);
  else if (!me || !arAlive(me))
    bar = `<div class="aract wait"><b>All your cards are knocked out.</b><span class="mute">Cheer on your team: the match goes on.</span></div>`;
  else {
    const c = arCur(me),
      sk = isMyth(CARDS[c.id - 1]) ? [MYTH_SK[c.el], AR_SK[c.el][1] + ' Mythic: 50% stronger.'] : AR_SK[c.el],
      ready = me.cd === 0;
    const hint = AR.sel
      ? AR.sel === 'grd'
        ? 'Tap an ally to guard'
        : AR.sel === 'sk' && arAllySkill(c.el)
          ? `Tap an ally for ${sk[0]}`
          : 'Tap an enemy to strike'
      : me.act && me.act.k
        ? `Ready: ${me.act.k === 'atk' ? 'Attack' : me.act.k === 'grd' ? 'Guard' : sk[0]} on ${me.act.t === me.seat ? 'yourself' : pn(m.seats[me.act.t].name)}. You can still change it.`
        : 'Choose an action';
    bar = `<div class="aract"><div class="arbtns">
      <button class="${AR.sel === 'atk' ? 'on' : ''}" data-a="arsel" data-v="atk"><b>⚔ Attack</b><small>${arPow(c)} power</small></button>
      <button class="${AR.sel === 'grd' ? 'on' : ''}" data-a="arsel" data-v="grd"><b>🛡 Guard</b><small>An ally takes half damage</small></button>
      <button class="arskbtn ${AR.sel === 'sk' ? 'on' : ''}" style="--c1:${EL[c.el].c1};--c2:${EL[c.el].c2}" data-a="arsel" data-v="sk" ${ready ? '' : 'disabled'}><b>✦ ${sk[0]}</b><small>${ready ? sk[1] : `Ready in ${me.cd} round${me.cd === 1 ? '' : 's'}`}</small></button>
    </div><p class="arhint">${hint}</p></div>`;
  }
  return `<div class="arwrap">
  <div class="arhead"><div><span class="mute">Round</span><b>${round} / 10</b></div>
   <div class="artimer ${m.live ? '' : 'done'}"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle class="arring" cx="20" cy="20" r="17" style="stroke-dashoffset:${m.live ? 106.8 * (1 - Math.min(1, t / 10)) : 106.8}"/></svg><b id="artime">${m.live ? Math.min(10, t) : '—'}</b></div>
   <div class="arscore"><span class="mute">Cards standing</span><b><span class="us">${left(myTeam)}</span> : <span class="them">${left(1 - myTeam)}</span></b></div>
   ${m.live ? '<button class="arquit" data-a="arquit" title="Leave the match">Leave</button>' : ''}</div>
  <div class="arcap" aria-live="polite"><span>${m.live ? (me && arAlive(me) ? (me.act && me.act.k ? 'Waiting for the other fighters to choose…' : `<b>Round ${round}:</b> choose your move below, then tap a target.`) : 'Your team fights on.') : 'The match is over.'}</span></div>
  <div class="arboard ${AR.sel ? 'aiming' : ''}">
   <div class="arteam arfoe">${foes.map(s => arSeatHTML(m, s, me)).join('')}</div>
   <div class="armid"><span>VS</span></div>
   <div class="arteam arally">${mates.map(s => arSeatHTML(m, s, me)).join('')}</div>
   <div class="arfx" aria-hidden="true"></div>
  </div>
  ${bar}
  <div class="panel arlog" ${AR.log && AR.log.length ? '' : 'hidden'}><h3>${AR.anim ? 'This round' : `What happened in round ${AR.logRound || ''}`}</h3><ul>${(AR.log || []).map(t => `<li>${t}</li>`).join('')}</ul></div></div>`;
}
function arResultHTML(m, me) {
  const res = !me ? 'done' : m.winner === -1 ? 'draw' : m.winner === me.team ? 'win' : 'loss';
  const title = { win: 'Victory', loss: 'Defeat', draw: 'Draw', done: 'Match over' }[res];
  return `<div class="arres ${res}"><div class="arrestitle">${title}</div>
   ${me ? `<div class="kv" style="max-width:320px;margin:10px auto 14px"><span>Coins</span><span>${me.coins ? '+' + fmt(me.coins) : 'Daily rewards used up'}</span><span>Rating</span><span>${me.dr > 0 ? '+' : ''}${me.dr} → ⚔ ${fmt(AR.v.rating)}</span></div>` : ''}
   <div class="prow" style="justify-content:center"><button data-a="arleave">Back to the Arena</button><button class="gold" data-a="aragain">⚔ Play again</button></div></div>`;
}
// keep the round timer ticking without redrawing the page
setInterval(() => {
  const el = $('#artime');
  if (!el || !arLive()) return;
  const t = Math.min(10, arTimeLeft(AR.v.match));
  el.textContent = t;
  const ring = $('.arring');
  if (ring) ring.style.strokeDashoffset = 106.8 * (1 - t / 10);
  el.parentElement.classList.toggle('hurry', t <= 3);
}, 250);
// a page redraw would cut an animation short, so the Arena holds still while one plays
const arHold = () => AR.anim && arOn() && !!$('.arboard');

// ---------- playing a round back ----------
// Rounds play slowly enough to follow: every effect runs at AR_SLOW speed, and each move stays on screen
// with a caption for a moment before the next one.
const AR_SLOW = 1.6,
  AR_READ = 1200;
// Skip plays the rest of the round instantly
const wait = ms => new Promise(r => setTimeout(r, AR.skip ? 0 : ms * (AR.anim ? AR_SLOW : 1)));
const pause = ms => new Promise(r => setTimeout(r, AR.skip ? 0 : ms));
function arSkip() {
  if (!AR.anim) return;
  AR.skip = true;
  $$('.arfx .fx').forEach(x => x.remove());
  $$('.arboard *').forEach(x => x.getAnimations().forEach(a => a.finish()));
}
let arAnimate = null;
function arSlowMo(on) {
  if (on && !arAnimate) {
    arAnimate = Element.prototype.animate;
    Element.prototype.animate = function (k, o) {
      const k2 = AR.skip ? 0.01 : AR_SLOW;
      if (typeof o === 'number') o *= k2;
      else if (o) o = { ...o, duration: (o.duration || 0) * k2, delay: (o.delay || 0) * k2 };
      return arAnimate.call(this, k, o);
    };
  } else if (!on && arAnimate) {
    Element.prototype.animate = arAnimate;
    arAnimate = null;
  }
}
async function arPlay() {
  const board = $('.arboard'),
    next = AR.pending;
  if (!board || !arOn() || !next || document.hidden) {
    AR.v = AR.pending;
    AR.pending = null;
    AR.anim = false;
    if (arOn()) render();
    return;
  }
  AR.anim = true;
  AR.sel = null;
  $$('.arf.tgt').forEach(e => e.classList.remove('tgt'));
  board.classList.remove('aiming');
  const fx = new ArFx(board);
  AR.log = [];
  AR.skip = false;
  const ul = $('.arlog ul'),
    h = $('.arlog h3');
  if (ul) ul.innerHTML = '';
  if (h) h.textContent = 'This round';
  arSlowMo(true);
  try {
    fx.say(`<b>Round ${next.match.logRound}:</b> everyone's moves are revealed!`, true);
    await pause(1300);
    for (const e of next.match.log) await fx.event(e, AR.v.match, next.match);
  } catch (err) {
    console.warn(err);
  }
  arSlowMo(false);
  await pause(400);
  AR.anim = false;
  AR.logRound = next.match.logRound;
  const latest = AR.pending;
  AR.pending = null;
  AR.v = latest;
  if (arOn()) {
    render();
    if (!latest.match.live) arCelebrate(latest.match);
  }
}

// The animation layer: every effect is drawn in an overlay over the board and removed when it ends.
class ArFx {
  constructor(board) {
    this.board = board;
    this.layer = board.querySelector('.arfx');
  }
  seat(i) {
    return this.board.querySelector(`.arf[data-seat="${i}"]`);
  }
  card(i) {
    return this.board.querySelector(`.arf[data-seat="${i}"] .arcard`);
  }
  // centre of a seat's card, in the layer's coordinates
  at(i) {
    const b = this.layer.getBoundingClientRect(),
      r = (this.card(i) || this.seat(i)).getBoundingClientRect(),
      z = zf();
    return {
      x: (r.left - b.left + r.width / 2) / z,
      y: (r.top - b.top + r.height / 2) / z,
      w: r.width / z,
      h: r.height / z,
    };
  }
  el(cls, x, y, html = '', css = '') {
    const d = document.createElement('div');
    d.className = 'fx ' + cls;
    d.style.cssText = `left:${x}px;top:${y}px;${css}`;
    d.innerHTML = html;
    this.layer.appendChild(d);
    return d;
  }
  play(el, frames, opts) {
    const a = el.animate(frames, { fill: 'forwards', ...opts });
    return a.finished.then(() => opts.keep || el.remove());
  }
  svg(html) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'fx fxsvg');
    s.setAttribute('width', this.layer.clientWidth);
    s.setAttribute('height', this.layer.clientHeight);
    s.innerHTML = html;
    this.layer.appendChild(s);
    return s;
  }
  // a burst of particles from (x, y)
  burst(x, y, n, opts) {
    const o = Object.assign(
      { col: ['#fff'], min: 30, max: 90, size: [4, 9], dur: [450, 800], up: 0, cls: 'spark', inward: false },
      opts,
    );
    const all = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        d = o.min + Math.random() * (o.max - o.min),
        s = o.size[0] + Math.random() * (o.size[1] - o.size[0]),
        dx = Math.cos(a) * d,
        dy = Math.sin(a) * d - o.up * Math.random();
      const p = this.el(
        o.cls,
        x,
        y,
        '',
        `width:${s}px;height:${s}px;background:${o.col[i % o.col.length]};color:${o.col[i % o.col.length]}`,
      );
      const from = o.inward
        ? `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(0deg)`
        : 'translate(-50%,-50%) scale(1)';
      const to = o.inward
        ? 'translate(-50%,-50%) scale(.2) rotate(240deg)'
        : `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.2)`;
      all.push(
        this.play(
          p,
          [
            { transform: from, opacity: o.inward ? 0 : 1 },
            { opacity: 1, offset: 0.2 },
            { transform: to, opacity: o.inward ? 0.9 : 0 },
          ],
          {
            duration: o.dur[0] + Math.random() * (o.dur[1] - o.dur[0]),
            easing: o.inward ? 'cubic-bezier(.55,0,.9,.6)' : 'cubic-bezier(.15,.7,.3,1)',
            delay: o.delay ? Math.random() * o.delay : 0,
          },
        ),
      );
    }
    return Promise.all(all);
  }
  // a flash of light over the board, brightest where the blow lands
  boardFlash(rgb, at) {
    const f = this.el(
      'bflash',
      0,
      0,
      '',
      `background:radial-gradient(60% 60% at ${at.x}px ${at.y}px, rgba(${rgb},.55), rgba(${rgb},.12) 60%, transparent)`,
    );
    this.play(f, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], {
      duration: 420,
      easing: 'ease-out',
    });
  }
  num(i, txt, cls) {
    const p = this.at(i);
    const d = this.el('arnum ' + (cls || ''), p.x + (Math.random() * 30 - 15), p.y - 10, txt);
    return this.play(
      d,
      [
        { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
        { transform: 'translate(-50%,-90%) scale(1.25)', opacity: 1, offset: 0.18 },
        { transform: 'translate(-50%,-140%) scale(1)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%,-190%) scale(.9)', opacity: 0 },
      ],
      { duration: 1300, easing: 'ease-out' },
    );
  }
  shake(i, k = 1) {
    const c = this.card(i);
    if (!c) return Promise.resolve();
    const a = 7 * k;
    return c.animate(
      [
        { transform: 'none' },
        { transform: `translate(${-a}px,${a / 3}px) rotate(-2deg)` },
        { transform: `translate(${a}px,${-a / 3}px) rotate(2deg)` },
        { transform: `translate(${-a / 2}px,0)` },
        { transform: 'none' },
      ],
      { duration: 380 },
    ).finished;
  }
  flashCard(i, col, ms = 420) {
    const c = this.card(i);
    if (!c) return;
    const p = this.at(i);
    const g = this.el('glow', p.x, p.y, '', `width:${p.w * 1.25}px;height:${p.h * 1.15}px;--g:${col}`);
    this.play(
      g,
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' },
        { opacity: 1, offset: 0.25 },
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.1)' },
      ],
      { duration: ms },
    );
  }
  // the attacker steps toward the target and back
  async lunge(a, d, far = 0.28) {
    const c = this.card(a);
    if (!c) return;
    const A = this.at(a),
      D = this.at(d);
    const dx = (D.x - A.x) * far,
      dy = (D.y - A.y) * far;
    await c.animate(
      [
        { transform: 'none' },
        { transform: `translate(${dx}px,${dy}px) scale(1.08)`, offset: 0.45 },
        { transform: 'none' },
      ],
      { duration: 420, easing: 'cubic-bezier(.3,.9,.4,1)' },
    ).finished;
  }
  // charging up a skill: a ring of the element's colour gathers around the caster
  async charge(a, col) {
    const A = this.at(a);
    this.flashCard(a, col, 700);
    const r = this.el('ring', A.x, A.y, '', `--g:${col};width:${A.w * 1.6}px;height:${A.w * 1.6}px`);
    this.burst(A.x, A.y, 14, {
      col: [col, '#fff'],
      min: 60,
      max: 90,
      inward: true,
      dur: [380, 520],
      size: [3, 6],
    });
    await this.play(
      r,
      [
        { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(.55)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%,-50%) scale(.35)', opacity: 0 },
      ],
      { duration: 520, easing: 'ease-in' },
    );
  }
  // a projectile travelling from one card to another, with a trail
  async bolt(a, d, html, cls, dur = 480, arc = 0, trail) {
    const A = this.at(a),
      D = this.at(d);
    const o = this.el(cls, A.x, A.y, html);
    const mx = (A.x + D.x) / 2,
      my = (A.y + D.y) / 2 - arc;
    const steps = 12,
      frames = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps,
        x = (1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * mx + t * t * D.x,
        y = (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * my + t * t * D.y;
      frames.push({
        transform: `translate(calc(-50% + ${x - A.x}px), calc(-50% + ${y - A.y}px)) rotate(${Math.atan2(D.y - A.y, D.x - A.x)}rad)`,
      });
    }
    let alive = true;
    if (trail) {
      (async () => {
        while (alive) {
          const r = o.getBoundingClientRect(),
            b = this.layer.getBoundingClientRect();
          trail((r.left - b.left + r.width / 2) / zf(), (r.top - b.top + r.height / 2) / zf());
          await pause(28);
        }
      })();
    }
    await this.play(o, frames, { duration: dur, easing: 'cubic-bezier(.45,0,.75,1)' });
    alive = false;
  }
  setHp(i, hp, slot) {
    const s = this.seat(i);
    if (!s) return;
    const st = this.st && this.st.seats[i];
    const mx = st ? st.cards[slot != null ? slot : st.cur].mx : 100;
    const bar = s.querySelector('.arhp i'),
      txt = s.querySelector('.arhp span');
    if (bar) bar.style.width = `${Math.max(0, Math.round((hp / mx) * 100))}%`;
    if (txt) txt.textContent = `${hp} / ${mx}`;
    s.querySelector('.arhp').classList.toggle('low', hp / mx <= 0.3);
  }
  // knockout: the card cracks and shatters, the next card flips in
  async ko(i, e) {
    const c = this.card(i);
    if (!c) return;
    const p = this.at(i),
      st = this.st.seats[i];
    const col = EL[(st.cards[e.slot] || st.cards[0]).el].c1;
    const crack = this.svg(
      `<path d="M${p.x - p.w * 0.1} ${p.y - p.h * 0.45} L${p.x + p.w * 0.05} ${p.y - p.h * 0.1} L${p.x - p.w * 0.15} ${p.y + p.h * 0.05} L${p.x + p.w * 0.12} ${p.y + p.h * 0.42} M${p.x + p.w * 0.05} ${p.y - p.h * 0.1} L${p.x + p.w * 0.35} ${p.y - p.h * 0.2} M${p.x - p.w * 0.15} ${p.y + p.h * 0.05} L${p.x - p.w * 0.4} ${p.y + p.h * 0.18}" class="crack"/>`,
    );
    await wait(260);
    c.animate(
      [
        { filter: 'none', opacity: 1, transform: 'none' },
        { filter: 'grayscale(1) brightness(1.8)', opacity: 0, transform: 'scale(.85) rotate(-4deg)' },
      ],
      { duration: 420, fill: 'forwards' },
    );
    // the shards
    for (let k = 0; k < 14; k++) {
      const w = 8 + Math.random() * 18,
        a = Math.random() * Math.PI * 2,
        d = 50 + Math.random() * 80;
      const s = this.el(
        'shard',
        p.x + (Math.random() - 0.5) * p.w * 0.6,
        p.y + (Math.random() - 0.5) * p.h * 0.6,
        '',
        `width:${w}px;height:${w * 1.3}px;--g:${col}`,
      );
      this.play(
        s,
        [
          { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
          {
            transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 40}px)) rotate(${(Math.random() - 0.5) * 540}deg)`,
            opacity: 0,
          },
        ],
        { duration: 750 + Math.random() * 300, easing: 'cubic-bezier(.2,.6,.4,1)' },
      );
    }
    this.play(crack, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 });
    const t = this.el('kotag', p.x, p.y, 'KNOCKED OUT');
    this.play(
      t,
      [
        { transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.25 },
        { opacity: 1, offset: 0.75 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 },
      ],
      { duration: 1100 },
    );
    await wait(820);
    // the next card steps in
    const seat = this.seat(i);
    if (e.nx != null && seat) {
      const nc = st.cards[e.nx];
      st.cur = e.nx;
      c.innerHTML = `${cardHTML(CARDS[nc.id - 1], nc.g)}<div class="arstat"></div>`;
      c.getAnimations().forEach(x => x.cancel());
      this.setHp(i, nc.hp, e.nx);
      [...seat.querySelectorAll('.arpips i')].forEach(
        (x, k) => (x.className = st.cards[k].hp <= 0 || k === e.slot ? 'ko' : k === e.nx ? 'cur' : ''),
      );
      await c.animate(
        [
          { transform: 'perspective(600px) rotateY(90deg) scale(.9)', filter: 'brightness(2)' },
          { transform: 'perspective(600px) rotateY(0) scale(1)', filter: 'none' },
        ],
        { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1.2)' },
      ).finished;
    } else if (seat) {
      seat.classList.add('out');
      [...seat.querySelectorAll('.arpips i')].forEach(x => (x.className = 'ko'));
    }
  }
  // apply a hit's result: number, health, knockout
  async land(e, d, h, cls) {
    if (h.grd) this.guardPing(d);
    if (h.abs) this.num(d, `−${h.abs} 🛡`, 'shieldnum');
    this.num(d, h.dmg ? `−${h.dmg}` : 'Blocked', cls + (h.adv > 1 ? ' strong' : h.adv < 1 ? ' weak' : ''));
    if (h.adv > 1) this.tag(d, 'Super effective', '#ffcf4a');
    this.setHp(d, h.hp, h.slot);
    this.st.seats[d].cards[h.slot].hp = h.hp;
    await this.shake(d, h.dmg > 40 ? 1.6 : 1);
    if (h.ko) await this.ko(d, h);
  }
  tag(i, txt, col) {
    const p = this.at(i);
    const t = this.el('artag', p.x, p.y + p.h * 0.35, txt, `--g:${col}`);
    this.play(
      t,
      [
        { opacity: 0, transform: 'translate(-50%,-30%)' },
        { opacity: 1, transform: 'translate(-50%,-50%)', offset: 0.2 },
        { opacity: 1, offset: 0.8 },
        { opacity: 0, transform: 'translate(-50%,-80%)' },
      ],
      { duration: 1100 },
    );
  }
  guardPing(d) {
    const p = this.at(d);
    const g = this.el('crest', p.x, p.y, GUARD_SVG);
    this.play(
      g,
      [
        { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 0.95, offset: 0.3 },
        { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 },
      ],
      { duration: 700 },
    );
  }

  // who's who, for the captions
  who(i, cap) {
    const s = this.st.seats[i];
    return i === this.st.me ? (cap ? 'You' : 'you') : pn(s.name);
  }
  whose(i, cap) {
    const n = this.st.seats[i].name;
    return i === this.st.me ? (cap ? 'Your' : 'your') : `${pn(n)}${/s$/i.test(n) ? "'" : "'s"}`;
  }
  cardName(i, slot) {
    const s = this.st.seats[i],
      c = s.cards[slot != null ? slot : s.cur];
    return `<b class="arcn" style="--c1:${EL[c.el].c1}">${esc(CARDS[c.id - 1].name)}</b>`;
  }
  sk(el, my) {
    return `<b class="skn ${my ? 'myth' : ''}" style="--c1:${EL[el].c1}">${my ? MYTH_SK[el] : AR_SK[el][0]}</b>`;
  }
  // Turkish: "Orko'nun" (the ending follows the name's last vowel) and "Senin" for your own cards
  whoseTR(i) {
    if (i === this.st.me) return 'Senin';
    const n = this.st.seats[i].name,
      low = n.toLocaleLowerCase('tr-TR'),
      v = [...low].reverse().find(c => 'aeıioöuü'.includes(c)) || 'e',
      endV = 'aeıioöuü'.includes(low.at(-1)),
      i4 = 'aı'.includes(v) ? 'ı' : 'ou'.includes(v) ? 'u' : 'öü'.includes(v) ? 'ü' : 'i';
    return `${pn(n)}'${endV ? 'n' : ''}${i4}n`;
  }
  whoTR(i) {
    return i === this.st.me ? 'Sen' : pn(this.st.seats[i].name);
  }
  // the same sentences in Turkish
  narrateTR(e) {
    const A = e.a != null ? `${this.whoseTR(e.a)} ${this.cardName(e.a)}` : '',
      D = `${this.whoseTR(e.d)} ${this.cardName(e.d, e.slot)}`;
    const dmg = h =>
      `<b class="dm">${h.dmg} hasar</b>${h.adv > 1 ? ' (çok etkili!)' : h.adv < 1 ? ' (pek etkili değil)' : ''}${h.grd ? ', koruma yarıya indirdi' : ''}${h.abs ? `, ${h.abs} hasarı kalkan emdi` : ''}`;
    const ko = h => {
      if (!h.ko) return '';
      const nx =
        h.nx != null
          ? ` Sıradaki: ${this.cardName(e.d, h.nx)}.`
          : ` ${e.d === this.st.me ? 'Kartın kalmadı!' : `${this.whoseTR(e.d)} kartı kalmadı!`}`;
      return ` <b class="ko">Nakavt!</b>${nx}`;
    };
    switch (e.t) {
      case 'grd':
        return e.a === e.d
          ? `${this.whoTR(e.a)}: darbeye hazır, bu tur yarı hasar alır.`
          : `${this.whoTR(e.a)} koruyor: ${this.whoseTR(e.d)} kartı bu tur yarı hasar alır.`;
      case 'shield':
        return `${A}, ${this.sk('stone', e.my)} kullandı: ${this.whoseTR(e.d)} kartı bu tur <b>${e.v} hasarı</b> engelleyen bir kalkan aldı.`;
      case 'heal':
        return `${A}, ${this.sk('tide', e.my)} kullandı ve ${e.a === e.d ? 'kendini' : this.whoseTR(e.d) + ' ' + this.cardName(e.d) + ' kartını'} <b class="hl">${e.v}</b> iyileştirdi.`;
      case 'dot':
        return `${D} ${e.both ? 'yanıyor ve zehirleniyor' : e.el === 'ember' ? 'yanıyor' : 'zehirleniyor'}: <b class="dm">${e.dmg} hasar</b>.${ko(e)}`;
      case 'atk':
        return `${A} saldırdı → ${D}: ${dmg(e)}.${ko(e)}`;
      default: {
        const lead = `${A}, ${this.sk(e.el, e.my)} kullandı → ${D}: `;
        if (e.el === 'storm')
          return `${lead}iki şimşek, ${dmg(e)}${e.h2 ? ` ve <b class="dm">${e.h2.dmg} hasar</b>` : ''}.${ko(e.h2 && e.h2.ko ? e.h2 : e)}`;
        if (e.el === 'void') return `${lead}${dmg(e)}, korumayı ve kalkanları delip geçti.${ko(e)}`;
        if (e.el === 'ember') return `${lead}${dmg(e)}.${e.ko ? ko(e) : ' 2 tur boyunca yanacak.'}`;
        if (e.el === 'grove') return `${lead}${dmg(e)}.${e.ko ? ko(e) : ' 3 tur boyunca zehirli.'}`;
        return `${lead}${dmg(e)}.${ko(e)}`;
      }
    }
  }
  // the sentence that explains a move
  narrate(e) {
    if (LANG === 'tr') return this.narrateTR(e);
    const A = e.a != null ? `${this.whose(e.a, true)} ${this.cardName(e.a)}` : '',
      D = `${this.whose(e.d)} ${this.cardName(e.d, e.slot)}`;
    const dmg = h =>
      `<b class="dm">${h.dmg} damage</b>${h.adv > 1 ? ' (super effective!)' : h.adv < 1 ? ' (not very effective)' : ''}${h.grd ? ', halved by a guard' : ''}${h.abs ? `, ${h.abs} soaked up by a shield` : ''}`;
    const ko = h => {
      if (!h.ko) return '';
      const nx =
        h.nx != null
          ? ` ${this.cardName(e.d, h.nx)} steps in.`
          : ` ${this.who(e.d, true)} ${e.d === this.st.me ? 'are' : 'is'} out of cards!`;
      return ` <b class="ko">Knocked out!</b>${nx}`;
    };
    switch (e.t) {
      case 'grd':
        return e.a === e.d
          ? `${this.who(e.a, true)} ${e.a === this.st.me ? 'brace' : 'braces'} for impact and will take half damage this round.`
          : `${this.who(e.a, true)} ${e.a === this.st.me ? 'guard' : 'guards'} ${this.who(e.d)}: ${this.whose(e.d)} card takes half damage this round.`;
      case 'shield':
        return `${A} casts ${this.sk('stone', e.my)}: ${this.who(e.d)} ${e.d === this.st.me ? 'get' : 'gets'} a shield that blocks <b>${e.v} damage</b> this round.`;
      case 'heal':
        return `${A} casts ${this.sk('tide', e.my)} and heals ${e.a === e.d ? 'itself' : this.whose(e.d) + ' ' + this.cardName(e.d)} for <b class="hl">${e.v}</b>.`;
      case 'dot':
        return `${D} ${e.both ? 'burns and suffers poison' : e.el === 'ember' ? 'burns' : 'suffers poison'}: <b class="dm">${e.dmg} damage</b>.${ko(e)}`;
      case 'atk':
        return `${A} attacks ${D}: ${dmg(e)}.${ko(e)}`;
      default: {
        const lead = `${A} casts ${this.sk(e.el, e.my)} on ${D}: `;
        if (e.el === 'storm')
          return `${lead}two lightning strikes, ${dmg(e)}${e.h2 ? ` and <b class="dm">${e.h2.dmg} damage</b>` : ''}.${ko(e.h2 && e.h2.ko ? e.h2 : e)}`;
        if (e.el === 'void') return `${lead}${dmg(e)}, straight through any guard or shield.${ko(e)}`;
        if (e.el === 'ember') return `${lead}${dmg(e)}.${e.ko ? ko(e) : ' It will burn for 2 rounds.'}`;
        if (e.el === 'grove') return `${lead}${dmg(e)}.${e.ko ? ko(e) : ' It is poisoned for 3 rounds.'}`;
        return `${lead}${dmg(e)}.${ko(e)}`;
      }
    }
  }
  say(html, intro) {
    const c = $('.arcap');
    if (c) {
      c.innerHTML = `<span>${html}</span>${AR.skip ? '' : '<button class="arskip" data-a="arskip">Skip ▸▸</button>'}`;
      c.classList.toggle('intro', !!intro);
      c.animate(
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 260 },
      );
    }
  }
  mark(a, d, on) {
    if (a != null && this.seat(a)) this.seat(a).classList.toggle('acting', on);
    if (d != null && d !== a && this.seat(d)) this.seat(d).classList.toggle('targeted', on);
  }
  async event(e, before, after) {
    this.st = this.st || JSON.parse(JSON.stringify(before));
    if (!this.seat(e.d) && e.a != null && !this.seat(e.a)) return;
    // explain the move before it plays, and keep it in the round's log
    const txt = this.narrate(e);
    this.say(txt);
    AR.log.push(txt);
    const li = document.createElement('li');
    li.innerHTML = txt;
    const ul = $('.arlog ul');
    if (ul) {
      ul.appendChild(li);
      $('.arlog').hidden = false;
    }
    this.mark(e.a, e.d, true);
    await pause(500);
    const fn = {
      grd: () => this.guard(e),
      shield: () => this.stone(e),
      heal: () => this.tide(e),
      dot: () => this.dot(e),
      atk: () => this.basic(e),
      sk: () =>
        (
          ({ ember: this.ember, storm: this.storm, grove: this.grove, void: this.void })[e.el] || this.basic
        ).call(this, e),
    }[e.t];
    if (fn) await fn();
    // a moment to read before the next move
    await pause(AR_READ);
    this.mark(e.a, e.d, false);
  }

  // ---- Guard: a golden crest flies to the ally and settles over them
  async guard(e) {
    const A = this.at(e.a),
      D = this.at(e.d);
    this.flashCard(e.a, '#ffcf4a');
    await this.bolt(e.a, e.d, GUARD_SVG, 'crest fly', 520, 50, (x, y) =>
      this.burst(x, y, 2, { col: ['#ffcf4a', '#fff3c4'], min: 4, max: 16, size: [2, 4], dur: [300, 500] }),
    );
    const g = this.el('crest', D.x, D.y, GUARD_SVG);
    this.flashCard(e.d, '#ffcf4a', 600);
    this.tag(e.d, 'Guarded', '#ffcf4a');
    await this.play(
      g,
      [
        { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: 0.4 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 },
      ],
      { duration: 760 },
    );
    void A;
  }

  // ---- a plain attack, flavoured by the attacker's element
  async basic(e) {
    const el = e.el,
      col = EL[el].c1;
    await this.lunge(e.a, e.d);
    const D = this.at(e.d);
    const look = {
      ember: '<i class="orb ember"></i>',
      tide: '<i class="orb tide"></i>',
      stone: '<i class="rock"></i>',
      storm: '<i class="orb storm"></i>',
      grove: '<i class="leaf"></i>',
      void: '<i class="orb void"></i>',
    }[el];
    await this.bolt(e.a, e.d, look, 'proj', 380, 30, (x, y) =>
      this.burst(x, y, 1, { col: [col], min: 2, max: 10, size: [3, 6], dur: [260, 420] }),
    );
    // slash marks in the element's colour
    const s = this.el('slash', D.x, D.y, '<i></i><i></i><i></i>', `--g:${col}`);
    this.play(
      s,
      [
        { opacity: 0, transform: 'translate(-50%,-50%) rotate(-20deg) scale(.6)' },
        { opacity: 1, transform: 'translate(-50%,-50%) rotate(-20deg) scale(1.1)', offset: 0.35 },
        { opacity: 0, transform: 'translate(-50%,-50%) rotate(-20deg) scale(1.2)' },
      ],
      { duration: 420 },
    );
    this.burst(D.x, D.y, 12, { col: [col, '#fff'], min: 20, max: 60, dur: [300, 550] });
    await this.land(e, e.d, e, 'hit');
  }

  // ---- Ember · Inferno: a roaring fireball, an explosion of flame, and the target set burning
  async ember(e) {
    const D = this.at(e.d);
    await this.charge(e.a, '#ff8a4c');
    await this.bolt(e.a, e.d, '<i class="fireball"></i>', 'proj big', 620, 70, (x, y) => {
      this.burst(x, y, 3, {
        col: ['#ffd27a', '#ff8a4c', '#ff4b1f'],
        min: 4,
        max: 22,
        size: [5, 11],
        dur: [320, 560],
        up: 20,
        cls: 'spark flame',
      });
    });
    const boom = this.el('boom ember', D.x, D.y);
    this.play(
      boom,
      [
        { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(2.4)', opacity: 0 },
      ],
      { duration: 640, easing: 'cubic-bezier(.1,.7,.3,1)' },
    );
    const ring = this.el('ring', D.x, D.y, '', `--g:#ff6a2a;width:${D.w}px;height:${D.w}px`);
    this.play(
      ring,
      [
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 },
      ],
      { duration: 700 },
    );
    this.burst(D.x, D.y, 34, {
      col: ['#ffe3a1', '#ffb347', '#ff6a2a', '#ff3b1f'],
      min: 30,
      max: 120,
      size: [4, 10],
      dur: [500, 900],
      up: 40,
      cls: 'spark flame',
    });
    this.flashCard(e.d, '#ff6a2a', 700);
    this.boardFlash('255,120,40', D);
    await this.land(e, e.d, e, 'hit ember');
    if (!e.ko) {
      this.tag(e.d, 'Burning', '#ff8a4c');
      this.burst(D.x, D.y + D.h * 0.3, 14, {
        col: ['#ffb347', '#ff6a2a'],
        min: 6,
        max: 30,
        size: [6, 12],
        dur: [600, 900],
        up: 70,
        cls: 'spark flame',
      });
    }
  }

  // ---- Tide · Mending Wave: a wave rises around the ally, droplets climb, the wound closes
  async tide(e) {
    const D = this.at(e.d);
    await this.charge(e.a, '#4cc3ff');
    if (e.a !== e.d)
      await this.bolt(e.a, e.d, '<i class="orb tide"></i>', 'proj', 520, 60, (x, y) =>
        this.burst(x, y, 2, { col: ['#bfeaff', '#4cc3ff'], min: 3, max: 12, size: [3, 6], dur: [300, 500] }),
      );
    const w = this.el('wave', D.x, D.y + D.h * 0.32, '<i></i><i></i>', `width:${D.w * 1.3}px`);
    this.play(
      w,
      [
        { opacity: 0, transform: 'translate(-50%,0) scaleY(.2)' },
        { opacity: 1, transform: 'translate(-50%,-55%) scaleY(1)', offset: 0.45 },
        { opacity: 0, transform: 'translate(-50%,-90%) scaleY(.8)' },
      ],
      { duration: 1100, easing: 'ease-out' },
    );
    for (let k = 0; k < 3; k++) {
      const r = this.el('ripple', D.x, D.y + D.h * 0.38, '', `width:${D.w * 0.5}px;height:${D.w * 0.18}px`);
      this.play(
        r,
        [
          { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0.9 },
          { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 },
        ],
        { duration: 900, delay: k * 180 },
      );
    }
    // droplets rise through the card
    for (let k = 0; k < 18; k++) {
      const x = D.x + (Math.random() - 0.5) * D.w * 0.9;
      const d = this.el('drop', x, D.y + D.h * 0.45, '', `--s:${5 + Math.random() * 6}px`);
      this.play(
        d,
        [
          { transform: 'translate(-50%,0) scale(.6)', opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: `translate(-50%,-${D.h * (0.6 + Math.random() * 0.5)}px) scale(1)`, opacity: 0 },
        ],
        { duration: 900 + Math.random() * 500, delay: Math.random() * 400, easing: 'ease-out' },
      );
    }
    this.flashCard(e.d, '#4cc3ff', 900);
    await wait(420);
    this.num(e.d, `+${e.v}`, 'heal');
    this.tag(e.d, 'Mended', '#4cc3ff');
    this.setHp(e.d, e.hp);
    this.st.seats[e.d].cards[this.st.seats[e.d].cur].hp = e.hp;
    await wait(700);
  }

  // ---- Stone · Bulwark: shards of rock pull together into a runed hexagonal ward
  async stone(e) {
    const D = this.at(e.d);
    await this.charge(e.a, '#d9b48c');
    const R = Math.max(D.w, D.h) * 0.62;
    // rock fragments fly in from all sides
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2,
        far = R * 1.9;
      const s = this.el('rockbit', D.x, D.y, '', `--s:${7 + Math.random() * 9}px`);
      this.play(
        s,
        [
          {
            transform: `translate(calc(-50% + ${Math.cos(a) * far}px), calc(-50% + ${Math.sin(a) * far}px)) rotate(${Math.random() * 360}deg)`,
            opacity: 0,
          },
          { opacity: 1, offset: 0.3 },
          {
            transform: `translate(calc(-50% + ${Math.cos(a) * R}px), calc(-50% + ${Math.sin(a) * R}px)) rotate(0)`,
            opacity: 1,
            offset: 0.85,
          },
          {
            transform: `translate(calc(-50% + ${Math.cos(a) * R}px), calc(-50% + ${Math.sin(a) * R}px))`,
            opacity: 0,
          },
        ],
        { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' },
      );
    }
    await wait(520);
    const hex = [0, 1, 2, 3, 4, 5].map(k => {
      const a = (Math.PI / 3) * k - Math.PI / 2;
      return `${D.x + Math.cos(a) * R},${D.y + Math.sin(a) * R}`;
    });
    const runes = [0, 1, 2, 3, 4, 5].map(k => {
      const a = (Math.PI / 3) * k;
      return `<text x="${D.x + Math.cos(a) * R * 0.82}" y="${D.y + Math.sin(a) * R * 0.82 + 5}" class="rune">${'ᚱᛟᚦᛗᚨᛉ'[k]}</text>`;
    });
    const s = this.svg(
      `<polygon points="${hex.join(' ')}" class="hex"/><polygon points="${hex.join(' ')}" class="hex2"/>${runes.join('')}`,
    );
    this.flashCard(e.d, '#d9b48c', 900);
    this.num(e.d, `🛡 ${e.v}`, 'shieldnum');
    this.tag(e.d, 'Bulwark', '#d9b48c');
    this.shake(e.d, 0.4);
    await this.play(
      s,
      [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
      { duration: 1300 },
    );
  }

  // ---- Storm · Chain Lightning: the sky splits, two forking bolts slam the target
  async storm(e) {
    await this.charge(e.a, '#ffe45c');
    const strike = async (h, n) => {
      const A = this.at(e.a),
        D = this.at(e.d);
      const s = this.svg('');
      const path = () => {
        let pts = [[A.x, A.y]];
        const seg = 9;
        for (let k = 1; k < seg; k++) {
          const t = k / seg,
            j = (1 - Math.abs(t - 0.5) * 2) * 26;
          pts.push([
            A.x + (D.x - A.x) * t + (Math.random() - 0.5) * j * 2,
            A.y + (D.y - A.y) * t + (Math.random() - 0.5) * j * 2,
          ]);
        }
        pts.push([D.x, D.y]);
        const fork = pts[4];
        const fx2 = fork[0] + (Math.random() - 0.5) * 80,
          fy2 = fork[1] + (Math.random() - 0.5) * 80;
        return `<polyline points="${pts.map(p => p.join(',')).join(' ')}" class="bolt glow"/><polyline points="${pts.map(p => p.join(',')).join(' ')}" class="bolt"/><polyline points="${fork.join(',')} ${(fork[0] + fx2) / 2 + 10},${(fork[1] + fy2) / 2} ${fx2},${fy2}" class="bolt thin"/>`;
      };
      this.boardFlash('255,240,150', D);
      for (let f = 0; f < 4; f++) {
        s.innerHTML = path();
        s.style.opacity = f % 2 ? 0.55 : 1;
        await wait(55);
      }
      s.remove();
      this.burst(D.x, D.y, 22, {
        col: ['#fffbe0', '#ffe45c', '#9fd3ff'],
        min: 20,
        max: 80,
        size: [2, 5],
        dur: [250, 500],
        cls: 'spark zap',
      });
      const ring = this.el('ring', D.x, D.y, '', `--g:#ffe45c;width:${D.w * 0.8}px;height:${D.w * 0.8}px`);
      this.play(
        ring,
        [
          { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
          { transform: 'translate(-50%,-50%) scale(2)', opacity: 0 },
        ],
        { duration: 450 },
      );
      this.flashCard(e.d, '#ffe45c', 350);
      await this.land(e, e.d, h, 'hit storm');
      void n;
    };
    await strike(e, 1);
    if (e.h2) {
      await wait(120);
      await strike(e.h2, 2);
    }
  }

  // ---- Grove · Thornbind: thorned vines burst from the ground and coil around the target, venom seeps in
  async grove(e) {
    const D = this.at(e.d);
    await this.charge(e.a, '#7be07b');
    // seeds fly
    await this.bolt(e.a, e.d, '<i class="leaf"></i>', 'proj', 440, 40, (x, y) =>
      this.burst(x, y, 2, { col: ['#b6f5a0', '#7be07b'], min: 3, max: 12, size: [3, 6], dur: [300, 500] }),
    );
    const vines = [];
    for (let k = 0; k < 5; k++) {
      const x0 = D.x + (k - 2) * D.w * 0.22,
        y0 = D.y + D.h * 0.55;
      const sw = (k % 2 ? 1 : -1) * D.w * 0.45;
      const d = `M${x0} ${y0} C ${x0 + sw} ${y0 - D.h * 0.3}, ${x0 - sw} ${y0 - D.h * 0.6}, ${x0 + sw * 0.5} ${D.y - D.h * 0.45}`;
      vines.push(
        `<path d="${d}" class="vine" style="animation-delay:${k * 60}ms"/><path d="${d}" class="vine thorns" style="animation-delay:${k * 60}ms"/>`,
      );
    }
    const s = this.svg(vines.join(''));
    this.burst(D.x, D.y + D.h * 0.5, 16, {
      col: ['#3c8a3c', '#7be07b', '#5a3d1e'],
      min: 10,
      max: 50,
      size: [3, 7],
      dur: [400, 700],
      up: 30,
    });
    await wait(480);
    // falling leaves and a cloud of venom
    for (let k = 0; k < 8; k++) {
      const l = this.el('leaf free', D.x + (Math.random() - 0.5) * D.w, D.y - D.h * 0.4);
      this.play(
        l,
        [
          { transform: 'translate(-50%,-50%) rotate(0)', opacity: 0 },
          { opacity: 1, offset: 0.2 },
          {
            transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 60}px), calc(-50% + ${D.h * 0.8}px)) rotate(${200 + Math.random() * 300}deg)`,
            opacity: 0,
          },
        ],
        { duration: 1200, delay: Math.random() * 300 },
      );
    }
    this.burst(D.x, D.y, 14, {
      col: ['rgba(140,255,120,.55)', 'rgba(90,200,80,.5)'],
      min: 10,
      max: 50,
      size: [14, 26],
      dur: [800, 1100],
      up: 30,
      cls: 'spark mist',
    });
    this.flashCard(e.d, '#7be07b', 700);
    await this.land(e, e.d, e, 'hit grove');
    if (!e.ko) this.tag(e.d, 'Poisoned', '#7be07b');
    this.play(s, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 700 });
    await wait(300);
  }

  // ---- Void · Rift: the light drains away, reality tears open over the target and swallows the strike
  async void(e) {
    const D = this.at(e.d),
      A = this.at(e.a);
    // the board darkens around the caster
    const dark = this.el('voiddark', 0, 0);
    this.play(
      dark,
      [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
      { duration: 2600 },
    );
    await this.charge(e.a, '#c18bff');
    // whispers of the void curl off the caster
    for (let k = 0; k < 6; k++) {
      const w = this.el('wisp', A.x, A.y);
      const a = Math.random() * Math.PI * 2;
      this.play(
        w,
        [
          { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0.9 },
          {
            transform: `translate(calc(-50% + ${Math.cos(a) * 60}px), calc(-50% + ${Math.sin(a) * 60 - 30}px)) scale(1.6) rotate(${Math.random() * 180}deg)`,
            opacity: 0,
          },
        ],
        { duration: 900, delay: k * 60 },
      );
    }
    // the rift opens: a black heart, a violet rim, a slow spiral
    const size = Math.max(D.w, D.h) * 1.15;
    const rift = this.el(
      'rift',
      D.x,
      D.y,
      '<i class="swirl"></i><i class="core"></i><i class="edge"></i>',
      `width:${size}px;height:${size * 0.62}px`,
    );
    this.play(
      rift,
      [
        { transform: 'translate(-50%,-50%) scaleX(.02) scaleY(.6) rotate(-12deg)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scaleX(1) scaleY(1) rotate(-12deg)', opacity: 1, offset: 0.28 },
        {
          transform: 'translate(-50%,-50%) scaleX(1.06) scaleY(1.04) rotate(-8deg)',
          opacity: 1,
          offset: 0.72,
        },
        { transform: 'translate(-50%,-50%) scale(0) rotate(40deg)', opacity: 0 },
      ],
      { duration: 1900, easing: 'cubic-bezier(.3,.8,.3,1)' },
    );
    // everything around is pulled in: shards of light spiral into the tear
    this.burst(D.x, D.y, 42, {
      col: ['#c18bff', '#7d3cff', '#ff7ae0', '#e9dbff'],
      min: size * 0.55,
      max: size * 1.1,
      size: [2, 6],
      dur: [700, 1100],
      inward: true,
      delay: 500,
      cls: 'spark vshard',
    });
    // the target is dragged and warped
    const c = this.card(e.d);
    if (c)
      c.animate(
        [
          { transform: 'none', filter: 'none' },
          {
            transform: 'scale(.94) skewX(6deg)',
            filter: 'hue-rotate(60deg) saturate(1.6) contrast(1.3)',
            offset: 0.3,
          },
          {
            transform: 'translate(3px,-2px) scale(.9) skewX(-8deg)',
            filter: 'hue-rotate(-40deg) brightness(.6) blur(1px)',
            offset: 0.5,
          },
          {
            transform: 'translate(-3px,1px) scale(.92) skewX(4deg)',
            filter: 'hue-rotate(90deg) brightness(.5)',
            offset: 0.7,
          },
          { transform: 'none', filter: 'none' },
        ],
        { duration: 1500, easing: 'steps(14, end)' },
      );
    await wait(1250);
    // it snaps shut: an implosion, a violet flash and a shockwave
    this.boardFlash('170,100,255', D);
    const imp = this.el('implode', D.x, D.y);
    this.play(
      imp,
      [
        { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1, offset: 0.4 },
        { transform: 'translate(-50%,-50%) scale(2.8)', opacity: 0 },
      ],
      { duration: 700, easing: 'cubic-bezier(.5,0,.2,1)' },
    );
    for (let k = 0; k < 2; k++) {
      const ring = this.el('ring void', D.x, D.y, '', `--g:#c18bff;width:${D.w}px;height:${D.w}px`);
      this.play(
        ring,
        [
          { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
          { transform: 'translate(-50%,-50%) scale(3.2)', opacity: 0 },
        ],
        { duration: 800, delay: 120 + k * 160, easing: 'cubic-bezier(.1,.6,.3,1)' },
      );
    }
    this.burst(D.x, D.y, 26, {
      col: ['#e9dbff', '#c18bff', '#ff7ae0'],
      min: 40,
      max: 130,
      size: [2, 5],
      dur: [500, 900],
      cls: 'spark vshard',
    });
    this.tag(e.d, 'Ignores guard', '#c18bff');
    await this.land(e, e.d, e, 'hit void');
  }

  // ---- burn and poison ticks
  async dot(e) {
    const D = this.at(e.d);
    if (e.el === 'ember' || e.both)
      this.burst(D.x, D.y + D.h * 0.3, 16, {
        col: ['#ffd27a', '#ff8a4c', '#ff3b1f'],
        min: 6,
        max: 36,
        size: [5, 11],
        dur: [500, 900],
        up: 80,
        cls: 'spark flame',
      });
    if (e.el === 'grove' || e.both)
      this.burst(D.x, D.y + D.h * 0.2, 12, {
        col: ['rgba(150,255,120,.6)', 'rgba(80,190,70,.55)'],
        min: 6,
        max: 30,
        size: [10, 18],
        dur: [700, 1000],
        up: 60,
        cls: 'spark mist',
      });
    this.flashCard(e.d, e.el === 'ember' ? '#ff6a2a' : '#7be07b', 500);
    this.num(e.d, `−${e.dmg}`, 'dot ' + e.el);
    this.setHp(e.d, e.hp, e.slot);
    this.st.seats[e.d].cards[e.slot].hp = e.hp;
    await wait(650);
    if (e.ko) await this.ko(e.d, e);
  }
}
const GUARD_SVG = `<svg viewBox="0 0 48 48"><path d="M24 4l16 6v12c0 11-7 18-16 22C15 40 8 33 8 22V10z" fill="rgba(255,207,74,.25)" stroke="#ffcf4a" stroke-width="2.5"/><path d="M24 12v22M16 20h16" stroke="#fff3c4" stroke-width="2" stroke-linecap="round"/></svg>`;

// The end of a match: a burst of light for a win, a fading ember for a loss
function arCelebrate(m) {
  const me = m.me != null ? m.seats[m.me] : null;
  if (!me) return;
  if (m.winner === me.team) {
    sfx.chime && sfx.chime(5);
    flash('#ffcf4a');
  }
}
