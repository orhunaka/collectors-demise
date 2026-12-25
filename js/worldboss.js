// World Boss (v5.5): every day from 21:00 to 22:00 Türkiye time, everyone fights one boss with a shared health bar.
// Admins can also summon test bosses at any time, which only they see and which pay nothing.
'use strict';

const WB_HP = [10000, 25000, 60000, 150000, 500000];
const WB_MINS = [5, 10, 15, 30, 60];
const WB_SK = {
  ember: 'Inferno: a huge burning hit',
  tide: 'Mending Wave: wakes exhausted cards for you and two other raiders',
  stone: 'Bulwark: wards the raid against the next Cataclysm',
  storm: 'Chain Lightning: strikes twice',
  grove: 'Thornbind: the boss takes +10% damage from everyone for a minute',
  void: 'Rift: pierces the boss armour',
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
  form: { mins: 10, hp: 25000, el: '' },
};

const BEATS_F = el => BEATS[el];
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
const wbLocalTime = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
// the menu shows LIVE during the hour, otherwise how long until it starts
function wbBadge() {
  const b = WB.v && WB.v.boss;
  if (wbHourLive()) return b && !b.test && b.status !== 'live' && b.started >= wbStartToday() ? 0 : 'LIVE';
  const m = Math.ceil((wbNext() - Date.now()) / 60000);
  return m <= 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}
const wbLive = () => WB.v && WB.v.boss && WB.v.boss.status === 'live';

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
  if (v.feed && v.feed.length) WB.lastFeed = v.feed[0].id;
  const key = v.boss ? `${v.boss.id}|${v.boss.status}|${!!v.me}|${v.boss.phase}|${v.boss.paid}` : 'none';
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
    if (!WB.anim) render();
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
    ${b.test ? `<div class="panel wbtest"><span><b>Test boss:</b> only you can see this one. No rewards are given; the end screen shows what raiders would earn.</span><button data-a="wbend">End boss</button></div>` : ''}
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
  return `<div class="wbstage arboard" style="--c1:${EL[b.el].c1};--c2:${EL[b.el].c2}">
    <div class="wbhead"><div><h2>${esc(b.name)}</h2><span class="wbaspect" style="--c1:${EL[b.el].c1}">${EL[b.el].n} aspect · phase ${b.phase + 1} of 4</span></div>
      <div class="wbclock"><span class="mute">Time left</span><b data-until="${b.ends}">${wbClock(wbLeft(b.ends))}</b><small class="mute" id="wbraid">${v.raiders} raider${v.raiders === 1 ? '' : 's'} here</small></div></div>
    <div class="arf wbboss" data-seat="b"><div class="arcard">${WB_BEAST(b.el)}</div></div>
    <div id="wbhp">${wbHpHTML(b)}</div>
    <div class="wbchips" id="wbchips">${wbChipsHTML(b)}</div>
  </div>`;
}
const wbHpHTML = b =>
  `<div class="wbhp"><i style="width:${(b.hp / b.mx) * 100}%"></i>${[75, 50, 25].map(m => `<em style="left:${m}%"></em>`).join('')}<span>${fmt(b.hp)} / ${fmt(b.mx)}</span></div>`;
function wbChipsHTML(b) {
  const n = wbNow();
  return [
    b.armor > n
      ? `<span class="wbchip armor">🛡 Armoured · half damage <b data-until="${b.armor}">${wbLeft(b.armor)}s</b> (Rift pierces it)</span>`
      : '',
    b.weak > n
      ? `<span class="wbchip weak">🌿 Weakened · +10% damage <b data-until="${b.weak}">${wbLeft(b.weak)}s</b></span>`
      : '',
    b.ward ? `<span class="wbchip ward">⬡ Warded · the next Cataclysm is blocked</span>` : '',
    `<span class="wbchip cata">☄ Next Cataclysm in <b data-until="${b.cata}">${wbClock(wbLeft(b.cata))}</b></span>`,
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
        <small class="mute">⚔ ${fmt(c.pow * 10)}${adv === 'strong' ? ' · <b class="good">1.5× vs boss</b>' : adv === 'weak' ? ' · <b class="bad">0.75× vs boss</b>' : ''}</small>
        <div class="wbbtns"><button data-a="wbhit" data-v="${i}" ${ex || !me.charges ? 'disabled' : ''}>⚔ Strike</button>
        <button class="arskbtn" style="--c1:${EL[c.el].c1};--c2:${EL[c.el].c2}" data-a="wbsk" data-v="${i}" ${ex || sk || !me.charges ? 'disabled' : ''} title="${esc(WB_SK[c.el])}${isMyth(card) ? ' Mythic: 50% stronger.' : ''}">✦ ${isMyth(card) ? MYTH_SK[c.el] : AR_SK[c.el][0]}${sk ? ` <b data-until="${me.sk[i]}">${wbLeft(me.sk[i])}s</b>` : ''}</button></div></div>`;
    })
    .join('');
  return `<div class="panel wbme"><div class="wbmehead"><div><h3>Your raid squad</h3><span class="mute">Damage <b>${fmt(me.dmg)}</b> · ${me.strikes} strike${me.strikes === 1 ? '' : 's'} · rank #${me.rank}</span></div>
    <div class="wbcharges" id="wbcharges">${wbChargesHTML(me)}</div></div>
    <div class="wbsquad" id="wbsquad">${cards}</div>
    <p class="mute" style="font-size:13px;margin:10px 0 0">Each strike uses a charge; a charge comes back every 20 seconds. A skill can be used once a minute per card. Hover or long-press a skill to see what it does for the raid.</p></div>`;
}
const wbChargesHTML = me =>
  `<span class="mute">Strikes</span>${[0, 1, 2].map(i => `<i class="${i < me.charges ? 'on' : ''}"></i>`).join('')}${me.next ? `<small class="mute">+1 in <b data-until="${me.next}">${wbLeft(me.next)}s</b></small>` : '<small class="mute">full</small>'}`;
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
  return `<div class="panel"><h3>Join the raid</h3><p class="mute" style="margin:0 0 10px">Pick any 3 cards, no point limit. Bring the element that beats the boss for 1.5× damage. The boss changes element at each phase, so a mixed squad helps.</p>
    <div class="dgenter"><button data-a="wbauto">Auto-pick strongest</button><button class="gold" data-a="wbjoin" ${WB.pick.length === 3 && !WB.busy ? '' : 'disabled'}>⚔ Join with ${WB.pick.length}/3</button></div>
    <div class="dglist" style="margin-top:12px">${list}</div>${pages > 1 ? `<div class="pager"><button data-a="wbpg" data-v="${WB.pg - 1}" ${WB.pg ? '' : 'disabled'}>‹ Prev</button><span class="mute">Page ${WB.pg + 1} of ${pages}</span><button data-a="wbpg" data-v="${WB.pg + 1}" ${WB.pg < pages - 1 ? '' : 'disabled'}>Next ›</button></div>` : ''}</div>`;
}
function wbFeedHTML(v) {
  return (v.feed || [])
    .slice(0, 20)
    .map(f => {
      const t = new Date(f.at).toTimeString().slice(0, 5);
      if (f.kind === 'hit' || f.kind === 'skill')
        return `<li class="${f.me ? 'me' : ''}"><span class="mute">${t}</span> <b>${esc(f.me ? 'You' : f.name)}</b>'s <b style="color:${EL[f.el].c1}">${esc(CARDS[f.card - 1].name)}</b> ${f.kind === 'skill' ? `casts <b style="color:${EL[f.el].c1}">${esc(f.info)}</b>` : 'strikes'} for <b class="dm">${fmt(f.dmg)}</b></li>`;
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
      <li><b>3 strike charges,</b> one back every 20 seconds, so stay the whole hour. Element skills help the whole raid.</li>
      <li><b>Cataclysms</b> exhaust one of your cards every 5 minutes, unless someone has warded the raid with Stone's Bulwark.</li>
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
    <p class="mute">${b.test ? 'Test boss · ' : ''}${esc(b.name)}${won && b.finalBy ? ` · final blow by <b>${esc(b.finalBy)}</b>` : ''} · ${v.total} raider${v.total === 1 ? '' : 's'}</p>
    ${r ? `<div class="kv" style="max-width:340px;margin:10px auto"><span>Your damage</span><span>${fmt(v.me.dmg)} (${r.share}%)</span><span>Rank</span><span>#${r.rank}</span><span>Chest</span><span>${r.tier}</span><span>${b.test ? 'Would earn' : 'You earned'}</span><span>${fmt(r.coins)} coins${r.packs ? ` · ${r.packs} Elite pack${r.packs === 1 ? '' : 's'}` : ''}${r.frame ? " · Raider's Crest frame" : ''}</span></div>${r.cos ? wbCosHTML(r) : ''}<p class="mute" style="font-size:13px">${b.test ? 'Test boss: nothing was given.' : b.paid ? 'Your rewards are in your account.' : ''}</p>` : ''}
    <ol class="wbtop" style="max-width:340px;margin:8px auto 0;text-align:left">${wbTopHTML(v)}</ol></div>`;
}
function wbSummonHTML() {
  const f = WB.form;
  const opt = (arr, cur, fmtf) =>
    arr
      .map(x => `<option value="${x}" ${String(x) === String(cur) ? 'selected' : ''}>${fmtf(x)}</option>`)
      .join('');
  return `<details class="panel wbadmin"><summary><b>Admin:</b> summon a test boss</summary><p class="mute" style="margin:10px 0 12px">Only you can see test bosses, and they pay nothing. Pick how long the fight lasts and how much health the boss has. Cataclysms come every 2 minutes in fights of 15 minutes or less, every 5 minutes in longer ones.</p>
    <div class="wbform"><label>Length<select data-wbf="mins">${opt(WB_MINS, f.mins, x => `${x} minutes`)}</select></label>
    <label>Health<select data-wbf="hp">${opt(WB_HP, f.hp, x => fmt(x))}</select></label>
    <label>Element<select data-wbf="el"><option value="">Random</option>${ELK.map(k => `<option value="${k}" ${f.el === k ? 'selected' : ''}>${EL[k].n}</option>`).join('')}</select></label></div>
    <button class="gold" data-a="wbstart" style="margin-top:12px">☠ Summon a test boss</button></details>`;
}
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.wbf;
  if (!k) return;
  WB.form[k] = k === 'el' ? e.target.value : +e.target.value;
});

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
    el.textContent = el.closest('.wbclock, .wbexh, .wbchip.cata, .wbclockbig') ? wbClock(s) : `${s}s`;
  });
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
  if (r.hit.won || r.hit.phase) render();
  else wbPaint();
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
    if (e.armor) this.tag(d, 'Armoured: half damage', '#b9aed2');
    this.num(d, `−${fmt(h.dmg)}`, cls + (h.adv > 1 ? ' strong' : h.adv < 1 ? ' weak' : ''));
    if (h.adv > 1) this.tag(d, 'Super effective', '#ffcf4a');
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
      };
    if (h.d2) e.h2 = { dmg: h.d2, adv: h.adv, grd: false, abs: 0, ko: false, slot: 0, hp: 1 };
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
