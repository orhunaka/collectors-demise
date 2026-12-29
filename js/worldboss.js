// World Boss (v5.5): every day from 21:00 to 22:00 Türkiye time, everyone fights one boss with a shared health bar.
// Admins can also summon test bosses at any time, which only they see and which pay nothing.
'use strict';

const WB_SK = {
  ember: 'Inferno: a huge burning hit',
  tide: 'Mending Wave: wakes exhausted cards for you and two other raiders',
  stone: 'Bulwark: wards the raid against the next boss attack',
  storm: 'Chain Lightning: strikes twice',
  grove: 'Thornbind: the boss takes +10% damage from everyone for a minute',
  void: 'Rift: cracks a phase shield as if it were the weak element',
};
let WB = {
  toastDay: '',
  v: null,
  pick: [],
  pg: 0,
  busy: false,
  anim: false,
  off: 0,
  key: '',
  lastFeed: 0,
  slam: 0, // the boss attack whose landing was already shown
  final: null, // a final blow to celebrate once your own strike animation is over
};
// the elements that beat the boss's current element (they crack its shield at 2x)
const wbWeakEls = el => ELK.filter(k => hits(k, el));

const wbNow = () => Date.now() + WB.off;
const wbLeft = ms => Math.max(0, Math.ceil((ms - wbNow()) / 1000));
const wbClock = s =>
  s >= 3600
    ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
    : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// the daily hour, from the clock alone: 18:00-19:00 UTC
const wbStartToday = () => {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 18);
};
const wbNext = () => {
  const t = wbStartToday();
  return Date.now() < t + 3600e3 ? t : t + 86400e3;
};
const wbHourLive = () => Date.now() >= wbStartToday() && Date.now() < wbStartToday() + 3600e3;
const wbLocalTime = ms => new Date(ms).toLocaleTimeString(LOCALE(), { hour: '2-digit', minute: '2-digit' });
// the menu shows LIVE during the hour, otherwise how long until it starts
function wbBadge() {
  const b = WB.v && WB.v.boss;
  if (wbHourLive()) return b && !b.test && b.status !== 'live' && b.started >= wbStartToday() ? 0 : 'LIVE';
  const m = Math.ceil((wbNext() - Date.now()) / 60000);
  return m <= 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}

async function wbCall(fn, args) {
  if (WB.busy) return null;
  WB.busy = true;
  let data = null;
  try {
    const r = await CLOUD.sb.rpc(fn, args || {});
    if (r.error) throw r.error;
    data = r.data;
  } catch (e) {
    toast(authErrText(e));
  }
  WB.busy = false;
  if (data) wbApply(data, true);
  return data;
}
const wbOn = () => view === 'wb';
setInterval(() => {
  if (!ONLINE() || !S) return;
  if (wbOn() && !WB.busy && !document.hidden)
    CLOUD.sb.rpc('cd_wb_state').then(({ data, error }) => !error && wbApply(data));
  // a nudge when the hour begins
  const day = new Date().toISOString().slice(0, 10);
  if (wbHourLive() && WB.toastDay !== day && Date.now() - wbStartToday() < 5 * 60e3) {
    WB.toastDay = day;
    toast('☠ The World Boss has risen! Open World Boss in the menu to fight.');
    header();
  }
}, 2000);
setInterval(() => ONLINE() && S && header(), 60e3);

function wbApply(v, mine) {
  if (!v) return;
  WB.off = v.now - Date.now();
  const p = WB.v;
  WB.v = v;
  // other raiders' hits float up from the boss
  const fresh = (v.feed || []).filter(f => f.id > WB.lastFeed).reverse();
  if (p && $('.wbstage') && !mine) fresh.forEach((f, i) => setTimeout(() => wbOther(f), i * 350));
  // big moments from other raiders: phase shields, shattered shields, enrage
  if (p && $('.wbstage') && !mine)
    fresh.forEach(f => {
      if (f.kind === 'phase')
        wbBanner(`Phase ${v.boss ? v.boss.phase + 1 : ''}`, 'Shield up!', EL[f.el] ? EL[f.el].c1 : '#9fb4ff');
      else if (f.kind === 'shatter')
        wbBanner('Shield shattered!', tf('{@} broke it · staggered', f.name), '#ffcf4a');
      else if (f.kind === 'enrage')
        wbBanner('ENRAGED', 'It attacks faster, but takes more damage', '#ff4d4d');
    });
  if (v.feed && v.feed.length) WB.lastFeed = v.feed[0].id;
  // the boss just fell: the final blow gets its moment (after your own strike animation, if it was yours)
  if (
    p &&
    p.boss &&
    v.boss &&
    p.boss.id === v.boss.id &&
    p.boss.status === 'live' &&
    v.boss.status === 'won'
  ) {
    const f = { name: v.boss.finalBy, boss: v.boss.name, me: mine };
    if (mine) WB.final = f;
    else wbFinal(f);
  }
  const key = v.boss
    ? `${v.boss.id}|${v.boss.status}|${!!v.me}|${v.boss.phase}|${v.boss.paid}|${v.boss.enraged}`
    : 'none';
  // a finished daily boss pays out on the server: bring the coins and packs in
  if (
    v.boss &&
    v.boss.paid &&
    !(p && p.boss && p.boss.paid && p.boss.id === v.boss.id) &&
    typeof refresh === 'function'
  )
    refresh();
  if (!wbOn()) return;
  if (key !== WB.key || !$('.wbwrap')) {
    WB.key = key;
    // your own killing blow: let its strike play on the stage first (wbStrike renders after the final-blow screen)
    // the first data after opening the page slides its pieces in
    if (!WB.anim && !(mine && WB.final)) render(p ? false : 'data');
  } else wbPaint();
}

// ---------- the page ----------
function vWB() {
  return `<div class="vh"><h2>World Boss</h2><span class="mute">Every day at ${wbLocalTime(wbNext())} your time</span></div>${wbHTML()}`;
}
function wbHTML() {
  if (!ONLINE())
    return `<div class="panel lock"><h3>The World Boss needs an account</h3><p class="mute" style="margin:0">Every day, all collectors fight one giant boss together. Play at collectorsdemise.com with an account to join the raid.</p></div>`;
  const v = WB.v;
  if (!v) {
    if (!WB.busy) setTimeout(() => wbCall('cd_wb_state'), 0);
    return `<div class="panel mute">Loading…</div>`;
  }
  const b = v.boss;
  if (!b || b.status !== 'live') return wbWaitHTML(v);
  return `<div class="wbwrap">
    ${wbStageHTML(v)}
    ${v.me ? wbSquadHTML(v) : wbJoinHTML()}
    <div class="wbcols"><div class="panel"><h3>Live feed</h3><ul class="wbfeed" id="wbfeed">${wbFeedHTML(v)}</ul></div>
    <div class="panel"><h3>Top damage</h3><ol class="wbtop" id="wbtop">${wbTopHTML(v)}</ol></div></div>
    <div class="arfx" aria-hidden="true"></div>
  </div>`;
}
const WB_BEAST = el => {
  const c1 = EL[el].c1,
    c2 = EL[el].c2;
  return `<svg viewBox="0 0 200 200" class="wbbeast" style="--c1:${c1};--c2:${c2}">
   <defs><radialGradient id="wbg${el}" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="${c1}" stop-opacity=".95"/><stop offset=".55" stop-color="${c2}" stop-opacity=".75"/><stop offset="1" stop-color="#0b0614" stop-opacity="0"/></radialGradient></defs>
   <circle cx="100" cy="100" r="96" fill="url(#wbg${el})" opacity=".55"/>
   <g class="wbring"><circle cx="100" cy="100" r="86" fill="none" stroke="${c1}" stroke-width="1.5" stroke-dasharray="3 9" opacity=".8"/>
   ${'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ'
     .split('')
     .map(
       (r, i) =>
         `<text x="${100 + Math.cos((i / 12) * Math.PI * 2) * 78}" y="${104 + Math.sin((i / 12) * Math.PI * 2) * 78}" text-anchor="middle" font-size="11" fill="${c1}" opacity=".85">${r}</text>`,
     )
     .join('')}</g>
   <path d="M58 72 L38 26 L72 60 Z M142 72 L162 26 L128 60 Z" fill="${c1}" stroke="#0b0614" stroke-width="2"/>
   <path d="M100 48 C66 48 52 74 54 104 C56 132 74 154 100 162 C126 154 144 132 146 104 C148 74 134 48 100 48 Z" fill="#120a1e" stroke="${c1}" stroke-width="3"/>
   <path d="M70 92 L92 102 L70 108 Z M130 92 L108 102 L130 108 Z" fill="${c1}" class="wbeyes"/>
   <path d="M78 132 L86 124 L92 134 L100 124 L108 134 L114 124 L122 132 L112 146 L88 146 Z" fill="#e9e0cf" opacity=".9"/>
   <circle cx="100" cy="72" r="6" fill="${c1}" class="wbeyes"/>
  </svg>`;
};
function wbStageHTML(v) {
  const b = v.boss;
  return `<div class="wbstage arboard ${b.enraged ? 'enraged' : ''}" style="--c1:${EL[b.el].c1};--c2:${EL[b.el].c2}">
    <div class="wbatk" id="wbatk" hidden></div>
    <div class="wbhead"><div><h2>${esc(b.name)}</h2><span class="wbaspect" style="--c1:${EL[b.el].c1}">${EL[b.el].n} aspect · phase ${b.phase + 1} of 4${b.enraged ? ' · <b class="wbrage">ENRAGED</b>' : ''}</span></div>
      <div class="wbclock"><span class="mute">Time left</span><b data-until="${b.ends}">${wbClock(wbLeft(b.ends))}</b><small class="mute" id="wbraid">${v.raiders} raider${v.raiders === 1 ? '' : 's'} here</small></div></div>
    <div class="arf wbboss" data-seat="b"><div class="arcard">${WB_BEAST(b.el)}</div></div>
    <div id="wbhp">${wbHpHTML(b)}</div>
    <div class="wbchips" id="wbchips">${wbChipsHTML(b)}</div>
  </div>`;
}
const wbHpHTML = b =>
  `<div class="wbhp"><i style="width:${(b.hp / b.mx) * 100}%"></i>${[75, 50, 25, 10].map(m => `<em style="left:${m}%" class="${m === 10 ? 'rage' : ''}"></em>`).join('')}<span>${fmt(b.hp)} / ${fmt(b.mx)}</span></div>${
    b.shield > 0
      ? `<div class="wbshield"><i style="width:${(b.shield / Math.max(1, b.shieldMx)) * 100}%"></i><span>🛡 Shield ${fmt(b.shield)} · break it with ${wbWeakEls(
          b.el,
        )
          .map(k => `<b style="color:${EL[k].c1}">${EL[k].n}</b>`)
          .join(' or ')}</span></div>`
      : ''
  }`;
function wbChipsHTML(b) {
  const n = wbNow();
  return [
    b.stagger > n
      ? `<span class="wbchip stagger">💥 Staggered · +50% damage <b data-until="${b.stagger}">${wbLeft(b.stagger)}s</b></span>`
      : '',
    b.enraged ? `<span class="wbchip rage">🔥 Enraged · takes +25% damage, attacks faster</span>` : '',
    b.weak > n
      ? `<span class="wbchip weak">🌿 Weakened · +10% damage <b data-until="${b.weak}">${wbLeft(b.weak)}s</b></span>`
      : '',
    b.ward ? `<span class="wbchip ward">⬡ Warded · the next boss attack is blocked</span>` : '',
    `<span class="wbchip">${EL[b.el].n} is weak to ${EL[ELK.find(k => BEATS[k] === b.el) || b.el].n}</span>`,
  ].join('');
}
function wbSquadHTML(v) {
  const me = v.me,
    n = wbNow();
  const cards = me.squad
    .map((c, i) => {
      const card = CARDS[c.id - 1],
        ex = me.exh[i] && me.exh[i] > n,
        sk = me.sk[i] && me.sk[i] > n,
        adv = hits(card, v.boss.el) ? 'strong' : hits(v.boss.el, card) ? 'weak' : '';
      return `<div class="arf wbcard ${ex ? 'out' : ''}" data-seat="${i}"><div class="arcard">${cardHTML(card, c.g)}${ex ? `<div class="wbexh">Exhausted<b data-until="${me.exh[i]}">${wbClock(wbLeft(me.exh[i]))}</b></div>` : ''}</div>
        <small class="mute">⚔ ${fmt(c.pow * 10)}${adv === 'strong' ? ' · <b class="good">1.5× vs boss</b>' : adv === 'weak' ? ' · <b class="bad">0.75× vs boss</b>' : ''}${v.boss.shield > 0 ? (hits(card, v.boss.el) ? ' · <b class="good">💥 2× vs shield</b>' : ' · <b class="bad">¼ vs shield</b>') : ''}</small>
        <div class="wbbtns"><button class="arskbtn" style="--c1:${EL[c.el].c1};--c2:${EL[c.el].c2}" data-a="wbsk" data-v="${i}" ${ex || sk ? 'disabled' : ''} ${sk && !ex ? `data-ready="${me.sk[i]}"` : ''} title="${esc(WB_SK[c.el])}${isMyth(card) ? ' Mythic: 50% stronger.' : ''}">✦ ${isMyth(card) ? MYTH_SK[c.el] : AR_SK[c.el][0]}${sk ? ` <b data-until="${me.sk[i]}">${wbLeft(me.sk[i])}s</b>` : ''}</button></div></div>`;
    })
    .join('');
  return `<div class="panel wbme"><div class="wbmehead"><div><h3>Your raid squad</h3><span class="mute">Damage <b>${fmt(me.dmg)}</b> · ${me.strikes} strike${me.strikes === 1 ? '' : 's'} · rank #${me.rank}</span>${me.riposte ? '<span class="wbrip">⚔ Riposte ready: your next strike deals 1.5×</span>' : ''}</div>
    <div class="wbcharges" id="wbcharges">${wbAtkHTML(v)}</div></div>
    <div class="wbsquad" id="wbsquad">${cards}</div></div>`;
}
// The squad attack: every card that isn't stunned hits together, then it recharges for 10 seconds
function wbAtkHTML(v) {
  const me = v.me,
    n = wbNow(),
    up = me.squad.filter((c, i) => !(me.exh[i] && me.exh[i] > n)),
    wait = me.atk && me.atk > n;
  return `<button class="gold wbgo" data-a="wbhit" data-v="0" ${!up.length || wait ? 'disabled' : ''} ${wait && up.length ? `data-ready="${me.atk}"` : ''}>⚔ Attack <small>${up.length ? `⚔ ${fmt(up.reduce((s, c) => s + c.pow * 10, 0))}` : 'All stunned'}</small>${wait ? ` <b data-until="${me.atk}">${wbLeft(me.atk)}s</b>` : ''}</button>`;
}
function wbJoinHTML() {
  const pool = arPool();
  WB.pick = WB.pick.filter(id => pool.some(x => x.id === id));
  const PER = 30,
    pages = Math.max(1, Math.ceil(pool.length / PER));
  WB.pg = Math.min(WB.pg, pages - 1);
  const list = pool
    .slice(WB.pg * PER, WB.pg * PER + PER)
    .map(x => {
      const on = WB.pick.includes(x.id),
        c = CARDS[x.id - 1];
      return `<button class="dgc ${on ? 'on' : ''} ${!on && WB.pick.length >= 3 ? 'no' : ''}" data-a="wbpick" data-v="${x.id}" aria-pressed="${on}">${cardHTML(c, x.g)}<small>⚔ ${fmt(arPow(x) * 10)} · ${isMyth(c) ? MYTH_SK[c.el] : AR_SK[c.el][0]}</small></button>`;
    })
    .join('');
  return `<div class="panel"><h3>Join the raid</h3>
    <div class="dgenter"><button data-a="wbauto">Auto-pick strongest</button><button class="gold" data-a="wbjoin" ${WB.pick.length === 3 && !WB.busy ? '' : 'disabled'}>⚔ Join with ${WB.pick.length}/3</button></div>
    <div class="dglist" style="margin-top:12px">${list}</div>${pages > 1 ? `<div class="pager"><button data-a="wbpg" data-v="${WB.pg - 1}" ${WB.pg ? '' : 'disabled'}>‹ Prev</button><span class="mute">Page ${WB.pg + 1} of ${pages}</span><button data-a="wbpg" data-v="${WB.pg + 1}" ${WB.pg < pages - 1 ? '' : 'disabled'}>Next ›</button></div>` : ''}</div>`;
}
function wbFeedHTML(v) {
  return (v.feed || [])
    .slice(0, 20)
    .map(f => {
      const t = new Date(f.at).toTimeString().slice(0, 5);
      if (f.kind === 'hit' && f.info === 'squad')
        return `<li class="${f.me ? 'me' : ''}"><span class="mute">${t}</span> ${f.me ? '<b>Your</b>' : `<b>${esc(f.name)}</b>'s`} squad attacks for <b class="dm">${fmt(f.dmg)}</b></li>`;
      if (f.kind === 'hit' || f.kind === 'skill')
        return `<li class="${f.me ? 'me' : ''}"><span class="mute">${t}</span> ${f.me ? '<b>Your</b>' : `<b>${esc(f.name)}</b>'s`} <b style="color:${EL[f.el].c1}">${esc(CARDS[f.card - 1].name)}</b> ${f.kind === 'skill' ? `casts <b style="color:${EL[f.el].c1}">${esc(f.info)}</b>` : 'strikes'} for <b class="dm">${fmt(f.dmg)}</b></li>`;
      if (f.kind === 'won')
        return `<li class="big"><span class="mute">${t}</span> 🏆 <b>${esc(f.name)}</b> ${esc(f.info)}</li>`;
      return `<li class="ev ${f.kind}"><span class="mute">${t}</span> ${esc(f.info)}</li>`;
    })
    .join('');
}
const wbTopHTML = v =>
  v.top.length
    ? v.top
        .map(
          t =>
            `<li class="${t.me ? 'me' : ''}"><span>${esc(t.me ? 'You' : t.name)}</span><b>${fmt(t.dmg)}</b></li>`,
        )
        .join('')
    : '<li class="mute">No damage yet. Be the first!</li>';

function wbWaitHTML(v) {
  const next = v.next || wbNext();
  const soon = new Date(next).toDateString() === new Date().toDateString() ? 'Today' : 'Tomorrow';
  return `<div class="wbwrap"><div class="panel wbwait"><div class="wbclockbig"><span class="mute">The next World Boss rises in</span><b data-until="${next}">${wbClock(wbLeft(next))}</b><small class="mute">${soon} at ${wbLocalTime(next)} your time · every day for one hour</small></div>
    <ul class="wbhow">
      <li><b>One boss, everyone together.</b> All collectors share one giant health bar, and it grows with every raider who joins. Slay it within the hour.</li>
      <li><b>Bring 3 cards,</b> any you like. The element that beats the boss deals 1.5× damage, and the boss changes element at 75%, 50% and 25%.</li>
      <li><b>Attack with your whole squad:</b> all 3 cards hit together, then the attack recharges in 10 seconds. Each card's element skill recharges in 20 seconds and helps the whole raid.</li>
      <li><b>The boss strikes back.</b> When it winds up an attack, tap Brace before it lands: you take nothing and your next strike is a 1.5× Riposte. Too slow, and a card is stunned.</li>
      <li><b>Shields and rage.</b> At 75%, 50% and 25% it changes element and raises a shield that only its weak element breaks quickly; shatter it for 15 seconds of +50% damage. Below 10% it becomes enraged.</li>
      <li><b>Rewards by damage:</b> coins and Elite packs from your chest, the Boss Slayer and Final Blow badges, and the Raider's Crest profile frame for the top 10.</li>
      <li><b>Boss loot:</b> one random animated crest or profile picture for every raider if the boss falls, or for the top 3 by damage if it survives. If you already own it, you get nothing for that item.</li>
    </ul></div>
    ${wbResultHTML(v)}
    </div>`;
}
// The random crest or picture a raider won (or already had)
function wbCosHTML(r) {
  const k = r.cos,
    i = +k.slice(2),
    pic = k[0] === 'a' ? avatarHTML(i, myFr(), 72) : avatarHTML(myAv(), i, 72);
  return `<div class="wbcos ${r.cosDup ? 'dup' : ''}">${pic}<div><small class="mute">Boss loot · ${cosKind(k)}</small><b>${esc(cosName(k))}</b><span class="mute">${r.cosDup ? 'Already yours, so nothing was given.' : 'New! Equip it from Edit profile.'}</span></div></div>`;
}
function wbResultHTML(v) {
  const b = v.boss;
  if (!b || b.status === 'live' || b.test) return '';
  const won = b.status === 'won',
    r = v.me && v.me.reward;
  return `<div class="arres ${won ? 'win' : 'loss'}"><div class="arrestitle">${won ? 'Boss slain' : b.status === 'lost' ? 'The boss survived' : 'Boss ended'}</div>
    <p class="mute">${b.test ? 'Test boss · ' : ''}${esc(b.name)}${won && b.finalBy ? tf(' · final blow by <b>{@}</b>', esc(b.finalBy)) : ''} · ${tf(v.total === 1 ? '{#} raider' : '{#} raiders', v.total)}</p>
    ${r ? `<div class="kv" style="max-width:340px;margin:10px auto"><span>Your damage</span><span>${fmt(v.me.dmg)} (${r.share}%)</span><span>Rank</span><span>#${r.rank}</span><span>Chest</span><span>${r.tier}</span><span>${b.test ? 'Would earn' : 'You earned'}</span><span>${fmt(r.coins)} coins${r.packs ? ` · ${r.packs} Elite pack${r.packs === 1 ? '' : 's'}` : ''}${r.frame ? " · Raider's Crest frame" : ''}</span></div>${r.cos ? wbCosHTML(r) : ''}<p class="mute" style="font-size:13px">${b.test ? 'Test boss: nothing was given.' : b.paid ? 'Your rewards are in your account.' : ''}</p>` : ''}
    <ol class="wbtop" style="max-width:340px;margin:8px auto 0;text-align:left">${wbTopHTML(v)}</ol></div>`;
}

// update the live parts without redrawing the boss
function wbPaint() {
  const v = WB.v;
  if (!v || !v.boss) return;
  const set = (id, html) => {
    const el = document.getElementById(id);
    if (el && el.innerHTML !== html) el.innerHTML = html;
  };
  set('wbhp', wbHpHTML(v.boss));
  set('wbchips', wbChipsHTML(v.boss));
  set('wbfeed', wbFeedHTML(v));
  set('wbtop', wbTopHTML(v));
  const r = document.getElementById('wbraid');
  if (r) r.textContent = `${v.raiders} raider${v.raiders === 1 ? '' : 's'} here`;
  if (v.me && !WB.anim) {
    const sq = $('.wbme');
    if (sq) sq.outerHTML = wbSquadHTML(v);
  }
}
// countdowns tick every quarter second
setInterval(() => {
  if (!wbOn()) return;
  $$('[data-until]').forEach(el => {
    const s = wbLeft(+el.dataset.until);
    el.textContent = el.closest('.wbclock, .wbexh, .wbclockbig') ? wbClock(s) : `${s}s`;
  });
  $$('button[data-ready]').forEach(b => {
    if (wbLeft(+b.dataset.ready) > 0) return;
    b.disabled = false;
    b.removeAttribute('data-ready');
    b.querySelector('[data-until]')?.remove();
  });
  wbAtkTick();
}, 250);

// ---------- actions ----------
function wbToggle(id) {
  id = +id;
  if (WB.pick.includes(id)) WB.pick = WB.pick.filter(x => x !== id);
  else if (WB.pick.length < 3) WB.pick.push(id);
  render();
}
function wbAuto() {
  WB.pick = arPool()
    .slice(0, 3)
    .map(x => x.id);
  render();
}
async function wbStrike(slot, skill) {
  if (WB.anim) return;
  const r = await wbCall('cd_wb_strike', { p_slot: +slot, p_skill: skill });
  if (!r || !r.hit || !$('.wbstage')) return;
  WB.anim = true;
  try {
    await new WbFx($('.wbwrap')).strike(r.hit);
  } catch (e) {
    console.warn(e);
  }
  WB.anim = false;
  if (r.hit.shatter) wbBanner('Shield shattered!', 'Staggered: +50% damage for 15 s', '#ffcf4a');
  else if (r.hit.enrage) wbBanner('ENRAGED', 'It attacks faster, but takes more damage', '#ff4d4d');
  else if (r.hit.phase && WB.v && WB.v.boss)
    wbBanner(
      `Phase ${WB.v.boss.phase + 1}`,
      `Shield up! Weak to ${wbWeakEls(WB.v.boss.el)
        .map(k => EL[k].n)
        .join(' or ')}`,
      EL[WB.v.boss.el].c1,
    );
  if (WB.final) {
    wbFinal(WB.final);
    WB.final = null;
  }
  if (r.hit.won || r.hit.phase) render();
  else wbPaint();
}
// ---------- v6.5: the boss attacks (wind-up, Brace, the slam), banners and the final blow ----------
async function wbBrace() {
  const r = await wbCall('cd_wb_brace');
  if (r) {
    if (navigator.vibrate) navigator.vibrate(30);
    wbAtkTick(true);
  }
}
// runs four times a second while the page is open
function wbAtkTick(force) {
  const v = WB.v,
    b = v && v.boss,
    box = document.getElementById('wbatk');
  if (!box || !b || b.status !== 'live') return;
  const left = b.cata - wbNow(),
    win = (b.braceWin || 6) * 1000;
  const stage = $('.wbstage');
  if (left <= win && left > 0) {
    const braced = v.me && v.me.braced,
      html = `<b class="wbatkname">⚠ ${esc(b.atk)}!</b><span class="wbatkt">${(left / 1000).toFixed(1)}s</span>${
        !v.me
          ? '<small>Join the raid to brace</small>'
          : braced
            ? '<span class="wbbraced">🛡 Braced! Riposte ready</span>'
            : '<button class="wbbrace" data-a="wbbrace">🛡 BRACE!</button>'
      }`;
    // keep the button in place between ticks so taps always land
    if (box.hidden || force || box.dataset.st !== String(!!braced)) {
      box.innerHTML = html;
      box.dataset.st = String(!!braced);
    } else {
      const t = box.querySelector('.wbatkt');
      if (t) t.textContent = `${(left / 1000).toFixed(1)}s`;
    }
    box.hidden = false;
    if (stage) stage.classList.add('windup');
  } else {
    box.hidden = true;
    if (stage) stage.classList.remove('windup');
  }
  // the attack lands: once per attack
  if (left <= 0 && left > -3000 && WB.slam !== b.cata) {
    WB.slam = b.cata;
    wbSlam(b, v.me);
  }
}
function wbSlam(b, me) {
  const stage = $('.wbstage');
  if (!stage) return;
  stage.classList.remove('slam');
  void stage.offsetWidth;
  stage.classList.add('slam');
  setTimeout(() => stage.classList.remove('slam'), 700);
  if (navigator.vibrate) navigator.vibrate(me && !me.braced && !b.ward ? [60, 40, 90] : 20);
  try {
    sfx.tear();
  } catch (e) {}
  wbBanner(
    `${b.atk}!`,
    b.ward
      ? 'The Stone ward holds'
      : !me
        ? ''
        : me.braced
          ? 'Braced! Your next strike is a Riposte'
          : 'You were hit: a card is stunned',
    b.ward || (me && me.braced) ? '#9fe6b0' : '#ff6b6b',
  );
  // the server lands it a moment later: fetch the result
  setTimeout(() => !WB.busy && wbCall('cd_wb_state'), 1400);
}
function wbBanner(title, sub, col) {
  const stage = $('.wbstage');
  if (!stage) return;
  const d = document.createElement('div');
  d.className = 'wbbanner';
  d.style.setProperty('--bc', col || '#fff');
  d.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
  stage.appendChild(d);
  setTimeout(() => d.remove(), 2400);
}
function wbFinal(f) {
  if (!f || !f.name) return;
  const d = document.createElement('div');
  d.className = 'wbfinal';
  d.innerHTML = `<div><small>FINAL BLOW</small><b>${esc(f.me ? 'You' : f.name)}</b><span>${esc(f.boss)} has fallen</span></div>`;
  document.body.appendChild(d);
  if (navigator.vibrate) navigator.vibrate([80, 60, 160]);
  try {
    sfx.chime();
  } catch (e) {}
  setTimeout(() => d.classList.add('out'), 3000);
  setTimeout(() => d.remove(), 3700);
}
const wbHold = () => WB.anim && wbOn() && !!$('.wbstage');

// ---------- animations: the Arena's effects, aimed at the boss ----------
class WbFx extends ArFx {
  constructor(board) {
    super(board);
    this.st = { me: -1, seats: {} };
    ['0', '1', '2', 'b'].forEach(
      k => (this.st.seats[k] = { name: '', cur: 0, cards: [{ hp: 1, mx: 1, el: 'void', id: 1 }] }),
    );
  }
  setHp() {}
  async land(e, d, h, cls) {
    if (e.riposte) this.tag(d, 'Riposte 1.5×', '#9fe6b0');
    if (e.shield)
      this.tag(d, e.weakHit ? 'Shield cracked!' : 'Shield absorbs it', e.weakHit ? '#ffcf4a' : '#9fb4ff');
    this.num(
      d,
      `${e.shield ? '🛡 ' : ''}−${fmt(h.dmg)}`,
      cls + (h.adv > 1 ? ' strong' : h.adv < 1 ? ' weak' : ''),
    );
    if (h.adv > 1 && !e.shield) this.tag(d, 'Super effective', '#ffcf4a');
    this.flashCard(d, '#ffffff', 300);
    await this.shake(d, h.dmg > 600 ? 1.4 : 0.8);
  }
  async strike(h) {
    const a = String(h.slot),
      e = {
        a,
        d: 'b',
        el: h.el,
        dmg: h.d1,
        adv: h.adv,
        armor: h.armor,
        grd: false,
        abs: 0,
        ko: false,
        slot: 0,
        hp: 1,
        shield: h.shield,
        weakHit: h.weakHit,
        riposte: h.riposte,
      };
    if (h.d2)
      e.h2 = {
        dmg: h.d2,
        adv: h.adv,
        grd: false,
        abs: 0,
        ko: false,
        slot: 0,
        hp: 1,
        shield: h.shield,
        weakHit: h.weakHit,
      };
    if (!h.skill) return this.basic(e);
    if (h.el === 'tide') {
      await this.tide({ ...e, d: a, v: h.woke ? `${h.woke} woken` : '0 woken' });
      return this.basic(e);
    }
    if (h.el === 'stone') {
      await this.stone({ ...e, d: a, v: 'Ward' });
      return this.basic(e);
    }
    return this[h.el](e);
  }
}
// another raider's hit: a smaller number and a spark from above
function wbOther(f) {
  if ((f.kind !== 'hit' && f.kind !== 'skill') || f.me || !$('.wbstage')) return;
  const fx = new WbFx($('.wbwrap'));
  const p = fx.at('b');
  fx.burst(p.x, p.y - p.h * 0.2, 10, { col: [EL[f.el].c1, '#fff'], min: 20, max: 60, dur: [300, 600] });
  fx.num('b', `${esc(f.name)} −${fmt(f.dmg)}`, 'other');
}
