// Buying and opening packs: the swipe-up reveal stack and the pack summary.
'use strict';

// pack opening
function pickR(o) {
  let t = o.reduce((a, b) => a + b, 0),
    x = R() * t;
  for (let i = 0; i < o.length; i++) {
    x -= o[i];
    if (x < 0) return i;
  }
  return 0;
}
function roll(gem) {
  if (R() < gem) return R() < 0.12 ? 100 : 90 + Math.floor(R() * 10);
  const a = (R() + R() + R()) / 3;
  return Math.round(18 + 74 * a);
}
// Fine Grain: +2 grade per level on pulled cards, up to 99 (a 100 stays 100)
const grain = g => (g >= 100 ? g : Math.min(99, g + 2 * perkLv('grain')));
// Creator's Pack: a painter's palette with a brush, paint drops and sparkles (drawn once)
const CRP_ART = (() => {
  let dots = '';
  const r = mul(4242);
  for (let i = 0; i < 18; i++)
    dots += `<circle cx="${(r() * 100).toFixed(1)}" cy="${(r() * 100).toFixed(1)}" r="${(0.5 + r() * 1.4).toFixed(1)}" fill="#fff" opacity="${(0.2 + r() * 0.5).toFixed(2)}"/>`;
  const star = (x, y, s, o) =>
    `<path d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z" fill="#fff" opacity="${o}"/>`;
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<linearGradient id="crpPal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4d6"/><stop offset="1" stop-color="#f3c98b"/></linearGradient>
<linearGradient id="crpBr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd24a"/><stop offset="1" stop-color="#ff5c93"/></linearGradient></defs>
${dots}<g transform="translate(50 45) scale(.86) translate(-50 -52)"><circle cx="50" cy="52" r="36" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8" stroke-dasharray="3 4"/>
<g transform="translate(50 54) rotate(-12) translate(-50 -54)">
<path d="M50 24C30 24 18 37 18 52c0 15 12 26 27 26 6 0 7-4 5-8-2-5 1-9 7-9h7c10 0 18-7 18-17 0-12-14-20-32-20Z" fill="url(#crpPal)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
<circle cx="61" cy="56" r="5.2" fill="#1a1230" opacity=".9"/>
<circle cx="33" cy="47" r="6" fill="#ff5c93" stroke="#fff" stroke-width="1.2"/>
<circle cx="43" cy="34" r="6" fill="#ffd24a" stroke="#fff" stroke-width="1.2"/>
<circle cx="59" cy="33" r="6" fill="#4fd6ff" stroke="#fff" stroke-width="1.2"/>
<circle cx="71" cy="42" r="5.5" fill="#c18bff" stroke="#fff" stroke-width="1.2"/>
<circle cx="32" cy="63" r="5.5" fill="#3ee0b8" stroke="#fff" stroke-width="1.2"/></g>
<g transform="translate(66 64) rotate(38)"><rect x="-3" y="-30" width="6" height="30" rx="3" fill="url(#crpBr)" stroke="#fff" stroke-width="1.6"/><rect x="-3.6" y="-1" width="7.2" height="6" fill="#d9dde8" stroke="#fff" stroke-width="1"/><path d="M-3.2 5h6.4c0 6-1.6 10-3.2 13-1.6-3-3.2-7-3.2-13Z" fill="#ff5c93" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></g>
${star(22, 26, 5, 0.9)}${star(80, 22, 4, 0.75)}${star(84, 74, 3.2, 0.7)}</g></svg>`;
})();
function packArt(k) {
  if (k === 'creator') return CRP_ART;
  const P = packDef(k),
    ti = P.var ? 2 : TIERS.indexOf(P.tier);
  return art({
    id: 900 + P.set * 10 + (P.var ? 3 + P.var : ti),
    el: P.el,
    ri: P.var ? 5 : ti * 2 + 1,
    set: P.set,
  });
}
const pbox = (k, extra = '') => {
  const P = packDef(k);
  return `<div class="pbox s${P.set}${k === 'creator' ? ' crp' : ''}${P.var ? ' vp' + P.var : ''}" style="--c1:${EL[P.el].c1};--c2:${EL[P.el].c2}">${packArt(k)}${extra}<h3>${P.n}</h3></div>`;
};
async function openPack(k) {
  const P = PACKS[k];
  if (!P || S.packs[k] < 1 || (ONLINE() && BUSY)) return;
  if (!ONLINE() && !packOk(k)) return toast('These packs are still locked');
  const before = score();
  let pulls = [];
  if (ONLINE()) {
    sfx.tear();
    modal(`<div class="stage">${pbox(k)}<p class="mute">Tearing it open…</p></div>`);
    const t0 = performance.now();
    const res = await act('cd_open_pack', { p_pack: k });
    if (!res) {
      $('#modal').classList.add('hide');
      render();
      return;
    }
    pulls = res.pulls.map(p => ({ c: CARDS[p.id - 1], g: p.g, isNew: p.isNew, up: p.up, v: p.v || 0 }));
    if (res.unlocked && res.unlocked.length)
      setTimeout(() => {
        const si = Math.max(
          1,
          SETS.findIndex(s => s.n === res.unlocked[0]),
        );
        toast(`${res.unlocked[0]} set unlocked! A free ${PACKS[PK(si, 'basic')].n} is waiting.`);
      }, 1200);
    const gain = score() - before;
    pulls.sort((a, b) => a.c.ri - b.c.ri || a.g - b.g);
    setTimeout(
      () => {
        if (!$('#modal').classList.contains('hide')) startReveal(k, pulls, gain);
      },
      Math.max(0, 950 - (performance.now() - t0)),
    );
    return;
  }
  pulls = openLocal(k);
  save();
  const gain = score() - before,
    dup = pulls.filter(p => !p.isNew && !p.up).length;
  pulls.sort((a, b) => a.c.ri - b.c.ri || a.g - b.g);
  sfx.tear();
  modal(`<div class="stage">${pbox(k)}<p class="mute">Tearing it open…</p></div>`);
  setTimeout(() => {
    if (!$('#modal').classList.contains('hide')) startReveal(k, pulls, gain);
  }, 950);
}
// Offline: opens one pack of kind k and returns its pulls (the server does the same when signed in)
function openLocal(k) {
  const P = PACKS[k],
    pulls = [];
  S.packs[k]--;
  const pool = r => CARDS.filter(c => c.set === P.set && c.ri === r);
  for (let i = 0; i < P.k; i++) {
    let r = pickR(luckOdds(P.odds));
    if (P.guar && i === P.k - 1 && r < P.guar && !pulls.some(p => p.c.ri >= P.guar)) r = P.guar;
    const c = weekPick(pool(r)),
      g = grain(roll(P.gem * (1 + 0.25 * perkLv('gem')))),
      v = P.var || rollVariant(c),
      // each version is judged on its own: a first Holo (or Alt Art) is new, not a duplicate
      same = copies(c.id).filter(x => (x.v || 0) === v),
      pb = same.length ? Math.max(...same.map(x => x.g)) : null,
      cardNew = !copies(c.id).length;
    (S.cards[c.id] = S.cards[c.id] || []).push({ u: ++S.uid, g, v });
    const p = { c, g, v, isNew: pb == null, up: pb != null && g > pb };
    pulls.push(p);
    qev('pull', { ...p, isNew: cardNew }); // quests count a card as new only once, whatever its version
    S.stats.pulled++;
    const b = S.stats.best;
    if (!b || value(c, g) > value(CARDS[b.id - 1], b.g)) S.stats.best = { id: c.id, g };
  }
  S.stats.packs++;
  qev('open', { tier: P.tier });
  return pulls;
}

// Free packs open the moment they're claimed; each card comes from a random set among the ones you've unlocked
async function claimFree(t) {
  const f = FREE.find(x => x.t === t) || FREE[0],
    k = 'free_' + f.t;
  if (Date.now() < (S[f.k] || 0) || (ONLINE() && BUSY)) return;
  const before = score();
  let pulls = [];
  sfx.tear();
  modal(`<div class="stage">${pbox(k)}<p class="mute">Tearing it open…</p></div>`);
  const t0 = performance.now();
  if (ONLINE()) {
    const res = await act('cd_claim_free_pack', { p_tier: f.t });
    if (!res) {
      $('#modal').classList.add('hide');
      render();
      return;
    }
    pulls = res.pulls.map(p => ({ c: CARDS[p.id - 1], g: p.g, isNew: p.isNew, up: p.up, v: p.v || 0 }));
    const unl = [...new Set(res.unlocked || [])];
    if (unl.length)
      setTimeout(() => toast(`${unl.join(' and ')} unlocked! Check the Pack Shop for your free pack.`), 1600);
  } else {
    pulls = openFreeLocal(f.t);
    S[f.k] = Date.now() + f.ms;
    save();
  }
  const gain = score() - before;
  pulls.sort((a, b) => a.c.ri - b.c.ri || a.g - b.g);
  setTimeout(
    () => {
      if (!$('#modal').classList.contains('hide')) startReveal(k, pulls, gain);
    },
    Math.max(0, 950 - (performance.now() - t0)),
  );
}
// Creator's Pack: bought and opened in one go
async function openCreatorPack() {
  if (!ONLINE() || BUSY || S.coins < CRPACK.price) return;
  const before = score(),
    t0 = performance.now();
  sfx.tear();
  modal(`<div class="stage">${pbox('creator')}<p class="mute">Tearing it open…</p></div>`);
  const res = await act('cd_creator_pack', {});
  if (!res) {
    $('#modal').classList.add('hide');
    render();
    return;
  }
  setTimeout(
    () => {
      if ($('#modal').classList.contains('hide')) return;
      if (res.creator) {
        // the lucky draw: a creator card (the Creators Binder reloads its list)
        CR.data = null;
        sfx.chime(5);
        $('#mbox').innerHTML =
          `<button class="x" data-a="close" aria-label="Close">✕</button><div class="crdrop"><h2>Creator card!</h2><div class="crgrid">${designHTML(res.creator, 0, { static: true })}</div><p class="mute">Added to your Creators Binder.</p><button class="pri" data-a="close">Done</button></div>`;
        return;
      }
      const pulls = res.pulls.map(p => ({
        c: CARDS[p.id - 1],
        g: p.g,
        isNew: p.isNew,
        up: p.up,
        v: p.v || 0,
      }));
      startReveal('creator', pulls, score() - before);
    },
    Math.max(0, 950 - (performance.now() - t0)),
  );
}
// Offline: the same rules as the server
function openFreeLocal(t) {
  const P = FREEP['free_' + t],
    sets = liveSets(), // mastered sets are skipped
    pulls = [];
  for (let i = 0; i < P.k; i++) {
    let r = pickR(luckOdds(P.odds));
    if (P.guar && i === P.k - 1 && r < P.guar && !pulls.some(p => p.c.ri >= P.guar)) r = P.guar;
    const si = pick(sets),
      c = weekPick(CARDS.filter(x => x.set === si && x.ri === r)),
      g = grain(roll(P.gem * (1 + 0.25 * perkLv('gem')))),
      v = rollVariant(c),
      same = copies(c.id).filter(x => (x.v || 0) === v),
      pb = same.length ? Math.max(...same.map(x => x.g)) : null,
      cardNew = !copies(c.id).length;
    (S.cards[c.id] = S.cards[c.id] || []).push({ u: ++S.uid, g, v });
    const p = { c, g, v, isNew: pb == null, up: pb != null && g > pb };
    pulls.push(p);
    qev('pull', { ...p, isNew: cardNew });
    S.stats.pulled++;
    const b = S.stats.best;
    if (!b || value(c, g) > value(CARDS[b.id - 1], b.g)) S.stats.best = { id: c.id, g };
  }
  S.stats.packs++;
  qev('open', { tier: P.tier });
  checkUnlock();
  return pulls;
}

// v6.7.1 bulk packs: buy any number, Buy & Open any number, or Open all you own. Big runs go to the server in
// batches of 50 (one request each) with a progress bar, and the summary groups repeats, so hundreds of packs stay smooth.
const BULK_CHUNK = 50,
  BULK_MAX = 500, // most packs one Buy & Open or Open all handles in one go
  BUY_MAX = 1000;
// the quantity chosen on each pack's stepper
const PQ = {};
const pqOf = k => Math.max(1, Math.min(BUY_MAX, PQ[k] || 1));
const pqAfford = k => Math.max(0, Math.min(BUY_MAX, Math.floor(S.coins / PACKS[k].price)));
function pqSet(k, n) {
  PQ[k] = Math.max(1, Math.min(BUY_MAX, Math.floor(+n) || 1));
  const box = document.querySelector(`.pack[data-pk="${k}"]`);
  if (box) box.outerHTML = packPanel(k);
}
async function buyMany(k) {
  const P = PACKS[k],
    n = pqOf(k);
  if (!P || !packOk(k) || (ONLINE() && BUSY)) return;
  if (S.coins < P.price * n) return toast(`You need ${fmt(P.price * n)} coins for ${n} packs`);
  if (ONLINE()) {
    if (!(await act('cd_buy_pack', { p_pack: k, p_n: n }))) return;
  } else {
    S.coins -= P.price * n;
    S.packs[k] = (S.packs[k] || 0) + n;
    save();
  }
  render();
  toast(`${n === 1 ? P.n : `${fmt(n)} × ${P.n}`} added`);
}
const bulkStage = (k, done, n, verb) =>
  `<div class="stage">${pbox(k)}<p class="mute">${verb} ${fmt(n)} pack${n === 1 ? '' : 's'}…</p>${
    n > BULK_CHUNK
      ? `<div class="bar bulkbar"><i style="width:${(done / n) * 100}%"></i></div><small class="mute">${fmt(done)} / ${fmt(n)}</small>`
      : ''
  }</div>`;
// buy: true = Buy & Open (buys as it goes), false = Open all (packs you already own)
async function bulkOpen(k, buy) {
  const P = PACKS[k];
  if (!P || (ONLINE() && BUSY)) return;
  if (!packOk(k)) return toast('These packs are still locked');
  let n = buy ? Math.min(pqOf(k), BULK_MAX) : Math.min(S.packs[k] || 0, BULK_MAX);
  if (n < 1) return;
  if (buy && S.coins < P.price * n) return toast(`You need ${fmt(P.price * n)} coins for ${n} packs`);
  const before = score(),
    pulls = [],
    unl = new Set(),
    t0 = performance.now();
  let done = 0;
  sfx.tear();
  modal(bulkStage(k, 0, n, buy ? 'Buying and tearing open' : 'Tearing open'));
  // only the progress bar moves: redrawing the stage would start the pack's tear animation over again
  const tick = () => {
    const bar = $('#mbox .bulkbar i'),
      cnt = $('#mbox .bulkbar + small');
    if (bar) bar.style.width = (done / n) * 100 + '%';
    if (cnt) cnt.textContent = `${fmt(done)} / ${fmt(n)}`;
  };
  while (done < n) {
    const m = Math.min(BULK_CHUNK, n - done);
    if (ONLINE()) {
      const res = await act(buy ? 'cd_buy_open' : 'cd_open_packs', { p_pack: k, p_n: m });
      if (!res) break; // keep what was already opened
      res.pulls.forEach(p =>
        pulls.push({ c: CARDS[p.id - 1], g: p.g, isNew: p.isNew, up: p.up, v: p.v || 0 }),
      );
      (res.unlocked || []).forEach(x => unl.add(x));
      done += res.opened || m;
    } else {
      if (buy) {
        S.coins -= P.price * m;
        S.packs[k] = (S.packs[k] || 0) + m;
      }
      for (let i = 0; i < m; i++) pulls.push(...openLocal(k));
      done += m;
      save();
      await new Promise(r => setTimeout(r, 0)); // let the page breathe between batches
    }
    tick();
  }
  if (!done) {
    $('#modal').classList.add('hide');
    return render();
  }
  if (unl.size)
    setTimeout(
      () => toast(`${[...unl].join(' and ')} unlocked! Check the Pack Shop for your free pack.`),
      1600,
    );
  const gain = score() - before;
  setTimeout(
    () => {
      if (!$('#modal').classList.contains('hide')) bulkSummary(k, done, pulls, gain, buy);
    },
    Math.max(0, 950 - (performance.now() - t0)),
  );
}
const buyOpen = k => bulkOpen(k, true);
const openAll = k => bulkOpen(k, false);
// Every card deals in, one after another, without any scrolling: done with the deal sound when they all fit on screen,
// a little slower when the list is longer than the screen (phones), so cards are still dealing as you scroll down.
function dealOnScroll(g) {
  const cards = [...g.querySelectorAll('.sumc.wait')];
  if (!cards.length) return;
  // --i is in steps of 90 ms
  // the last card starts 0.83 s in and finishes with the deal sound (12 ticks, ~1.3 s)
  // computers (a mouse) always finish with the sound; touch screens keep a slower pace when the list is longer
  // than the screen, so cards are still dealing as you scroll down
  const pc = matchMedia('(hover: hover) and (pointer: fine)').matches,
    d = !pc && g.scrollHeight > g.clientHeight + 4 ? 0.6 : Math.min(0.5, 9.2 / Math.max(1, cards.length - 1));
  cards.forEach((c, i) => {
    c.style.setProperty('--i', i * d);
    c.classList.remove('wait');
  });
}
const BULK_SHOW = 120; // most card tiles a summary draws (big runs group repeats first)
function bulkSummary(k, n, pulls, gain, buy = true) {
  const P = PACKS[k],
    nw = pulls.filter(p => p.isNew).length,
    up = pulls.filter(p => p.up).length,
    dup = pulls.length - nw - up;
  // best first: rarest, then highest grade
  pulls.sort((a, b) => b.c.ri - a.c.ri || b.g - a.g);
  // more than 12 packs: one tile per card and version (its best pull), with how many times it turned up
  const many = n > 12;
  let tiles = pulls;
  if (many) {
    const m = new Map();
    for (const p of pulls) {
      const key = p.c.id + ':' + p.v,
        t = m.get(key);
      if (!t) m.set(key, { ...p, n: 1 });
      else {
        t.n++;
        t.isNew = t.isNew || p.isNew;
        t.up = t.up || p.up;
      }
    }
    tiles = [...m.values()];
  }
  const shown = tiles.slice(0, BULK_SHOW),
    again = buy ? pqOf(k) : 0,
    againN = Math.min(again, BULK_MAX);
  $('#mbox').classList.remove('revealing');
  // the cards scroll inside the window; the title and buttons stay in view
  $('#mbox').classList.add('bulkbox');
  $('#mbox').innerHTML =
    `<button class="x" data-a="close" aria-label="Close">✕</button><div class="reveal"><h2>${fmt(n)} × ${P.n}</h2>
  <div class="bulkstats"><span><b>${pulls.length}</b> cards</span><span class="new"><b>${nw}</b> new</span><span class="up"><b>${up}</b> upgrade${up === 1 ? '' : 's'}</span><span><b>${dup}</b> duplicate${dup === 1 ? '' : 's'}</span><span class="bsc">Score <b>+${fmt(gain)}</b></span></div>
  <div class="sumg bulkg">${shown.map(p => `<div class="sumc wait">${cardHTML(p.c, p.g, p.v)}${tagHTML(p)}${p.n > 1 ? `<b class="bulkn">×${p.n}</b>` : ''}</div>`).join('')}</div>
  ${tiles.length > shown.length ? `<p class="mute bulkmore">Showing the best ${shown.length} of ${fmt(tiles.length)} different cards.</p>` : ''}
  <div class="ract">${
    buy && againN && S.coins >= P.price * againN
      ? `<button class="gold" data-a="buyopen" data-v="${k}">Buy &amp; Open ${fmt(againN)} again · ${fmt(P.price * againN)}</button>`
      : !buy && S.packs[k] > 0
        ? `<button class="gold" data-a="openall" data-v="${k}">Open all again (${fmt(Math.min(S.packs[k], BULK_MAX))})</button>`
        : ''
  }<button class="pri" data-a="close">Done</button></div></div>`;
  $('#mbox').scrollTop = 0;
  $('.bulkg').scrollTop = 0;
  bulkFit();
  dealOnScroll($('.bulkg'));
  sfx.deal(Math.min(shown.length, 12));
  const top = pulls[0].c.ri;
  if (top >= 2) setTimeout(() => sfx.chime(top), 500);
  if (top >= 4) flash(RAR[top].col);
  const first = $('.sumc');
  if (top >= 2 && first) setTimeout(() => burst(first, RAR[top].col, top >= 4 ? 30 : 16), 600);
}

// An Epic or better pull is a Holo 10% of the time and an Alt Art 4%, in every set (offline; the server does the same).
// v8.0: they no longer wait for an Ascension.
const rollVariant = c => {
  if (c.ri < 3) return 0;
  const x = Math.random();
  return x < 0.04 ? 2 : x < 0.14 ? 1 : 0;
};
// The bulk results scroll only when the cards really don't fit. The deal animation's small overshoot and the
// tags under the cards used to tip a single row over by a few pixels, which showed a scrollbar for one row.
function bulkFit() {
  const g = $('.bulkbox .bulkg');
  if (g) g.classList.toggle('scrolly', g.scrollHeight > g.clientHeight + 12);
}
addEventListener('resize', bulkFit);
const tagHTML = p =>
  p.v
    ? `<span class="tag ${p.v === 2 ? 'alt' : 'holo'}">${VAR[p.v]}</span>`
    : p.isNew
      ? '<span class="tag new">New</span>'
      : p.up
        ? '<span class="tag up">Upgrade</span>'
        : '';
let RV = null;
function startReveal(k, pulls, gain) {
  const P = packDef(k);
  RV = { k, pulls, gain, cur: 0, ready: false };
  $('#mbox').classList.remove('bulkbox');
  $('#mbox').classList.add('revealing');
  $('#mbox').innerHTML =
    `<button class="x" data-a="close" aria-label="Close">✕</button><div class="reveal rv"><div class="rvh"><h2>${P.n}</h2><span class="pill" id="rvc"></span></div>
  <div class="stack" id="stack">${pulls.map((p, i) => `<div class="sk" data-i="${i}"><div class="skin" style="--i:${pulls.length - 1 - i}"><div class="fi"><div class="fb ${p.c.ri >= 3 ? 'g' + p.c.ri : ''}">CD</div><div class="ff">${cardHTML(p.c, p.g, p.v)}${tagHTML(p)}</div></div></div></div>`).join('')}</div>
  <p class="hint" id="hint"><span>↑</span> <em>Swipe up for the next card</em></p>
  <div class="tray" id="tray" aria-label="Cards revealed so far"></div>
  <div class="ract"><button data-a="revall">Reveal all</button></div></div>`;
  layout();
  bindSwipe();
  sfx.deal(pulls.length);
  setTimeout(showTop, pulls.length * 110 + 350);
}
const topEl = () => RV && $(`#stack .sk[data-i="${RV.cur}"]`);
function layout() {
  const n = RV.pulls.length;
  $$('#stack .sk').forEach(el => {
    const o = +el.dataset.i - RV.cur;
    if (o < 0) return;
    el.style.zIndex = 50 - o;
    el.style.transform = `translateY(${o * 10}px) scale(${(1 - o * 0.045).toFixed(3)})`;
    el.style.filter = o ? `brightness(${(1 - o * 0.14).toFixed(2)})` : '';
  });
  $('#rvc').textContent = `Card ${Math.min(RV.cur + 1, n)} of ${n}`;
}
function showTop() {
  if (!RV) return;
  const idx = RV.cur,
    el = topEl(),
    p = RV.pulls[idx];
  if (!el) return;
  const r = p.c.ri;
  if (r >= 3) {
    el.classList.add('tease');
    sfx.riser();
  }
  setTimeout(
    () => {
      if (!RV || RV.cur !== idx) return;
      el.classList.remove('tease');
      el.classList.add('on');
      sfx.flip();
      if (r >= 2) setTimeout(() => sfx.chime(r), 180);
      if (r >= 2) setTimeout(() => burst(el, RAR[r].col, r >= 4 ? 30 : 16), 280);
      if (r >= 4) setTimeout(() => flash(RAR[r].col), 220);
      setTimeout(() => {
        if (!RV || RV.cur !== idx) return;
        RV.ready = true;
        const h = $('#hint');
        h.querySelector('em').textContent =
          idx === RV.pulls.length - 1 ? 'Swipe up to finish' : 'Swipe up for the next card';
        h.classList.add('on');
      }, 450);
    },
    r >= 3 ? 1100 : 250,
  );
}
function nextCard() {
  if (!RV || !RV.ready) return;
  RV.ready = false;
  $('#hint').classList.remove('on');
  sfx.swipe();
  const el = topEl(),
    p = RV.pulls[RV.cur];
  el.style.transition = 'transform .45s cubic-bezier(.5,0,.8,.4),opacity .45s';
  el.style.transform = 'translateY(-140%) rotate(-12deg)';
  el.style.opacity = 0;
  $('#tray').insertAdjacentHTML(
    'beforeend',
    `<div class="tr r${p.c.r}" style="--c1:${EL[p.c.el].c1};--c2:${EL[p.c.el].c2}" title="${p.c.name}">${art(p.c)}<b>${p.g}</b></div>`,
  );
  RV.cur++;
  setTimeout(() => el.remove(), 470);
  if (RV.cur >= RV.pulls.length) setTimeout(packSummary, 420);
  else {
    layout();
    showTop();
  }
}
function bindSwipe() {
  const st = $('#stack');
  let y0 = null,
    x0 = 0,
    dy = 0,
    dx = 0,
    el = null;
  st.addEventListener('pointerdown', e => {
    if (!RV || !RV.ready) return;
    el = topEl();
    if (!el || !el.contains(e.target)) return;
    y0 = e.clientY;
    x0 = e.clientX;
    dy = dx = 0;
    el.style.transition = 'none';
    try {
      st.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  st.addEventListener('pointermove', e => {
    if (y0 == null) return;
    dy = Math.min(0, e.clientY - y0) / zf();
    dx = (e.clientX - x0) / zf();
    el.style.transform = `translateY(${dy}px) rotate(${(dx * 0.05).toFixed(2)}deg)`;
  });
  const reset = () => {
    el.style.transition = '';
    el.style.transform = 'translateY(0) scale(1)';
  };
  st.addEventListener('pointerup', () => {
    if (y0 == null) return;
    y0 = null;
    if (dy < -60 || (Math.abs(dy) < 6 && Math.abs(dx) < 6)) nextCard();
    else reset();
  });
  st.addEventListener('pointercancel', () => {
    if (y0 == null) return;
    y0 = null;
    reset();
  });
}
function packSummary() {
  if (!RV) return;
  const { k, pulls, gain } = RV;
  RV = null;
  const P = packDef(k),
    nw = pulls.filter(p => p.isNew).length,
    up = pulls.filter(p => p.up).length,
    dup = pulls.filter(p => !p.isNew && !p.up).length;
  $('#mbox').classList.remove('revealing', 'bulkbox');
  $('#mbox').innerHTML =
    `<button class="x" data-a="close" aria-label="Close">✕</button><div class="reveal"><h2>${P.n}</h2><p class="mute" style="text-align:center;margin:6px 0 0">Collection score +${fmt(gain)} · ${nw} new · ${up} upgrade${up === 1 ? '' : 's'} · ${dup} duplicate${dup === 1 ? '' : 's'}</p>
  <div class="sumg">${pulls.map((p, i) => `<div class="sumc" style="--i:${i}">${cardHTML(p.c, p.g, p.v)}${tagHTML(p)}</div>`).join('')}</div>
  <div class="ract">${S.packs[k] > 0 ? `<button data-a="open" data-v="${k}">Open another (${S.packs[k]})</button>` : ''}<button class="pri" data-a="close">Done</button></div></div>`;
  const tb = pulls[pulls.length - 1].c.ri,
    last = $$('.sumc').pop();
  if (tb >= 2) setTimeout(() => burst(last, RAR[tb].col, tb >= 4 ? 30 : 16), pulls.length * 90 + 400);
}
function skipReveal() {
  if (!RV) return;
  const top = Math.max(...RV.pulls.map(p => p.c.ri));
  sfx.swipe();
  sfx.deal(RV.pulls.length);
  packSummary();
  if (top >= 2) setTimeout(() => sfx.chime(top), 400);
  if (top >= 4) flash(RAR[top].col);
}

// ---------- Daily missing-card offers (v8.0) ----------
// Every day (Turkey time) the Pack Shop offers 3 cards you're missing from the sets you still collect. Coins only,
// normal versions only, at a random grade like a pack pull. A card bought today stays in the list, marked bought.
const OFR = { data: null, loading: false };
const offerPrice = c => 100 * SETS[c.set].mult * [10, 10, 10, 25, 40, 60][c.ri];
const trDay = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const fnv = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
// offline: the same rules as the server, with this browser's own daily shuffle
function localOffers() {
  const day = trDay();
  if (!S.offers || S.offers.day !== day) S.offers = { day, bought: [] };
  const live = liveSets(),
    h = id => fnv(S.name + day + id),
    ids = CARDS.filter(
      c => live.includes(c.set) && (S.offers.bought.includes(c.id) || !copies(c.id).some(x => !x.v)),
    )
      .sort((a, b) => h(a.id) - h(b.id))
      .slice(0, 3)
      .map(c => c.id);
  return {
    day,
    endsAt: Date.parse(day + 'T00:00:00+03:00') + 864e5,
    cards: ids.map(id => ({ id, price: offerPrice(CARDS[id - 1]), bought: S.offers.bought.includes(id) })),
  };
}
async function loadOffers() {
  if (!ONLINE() || OFR.loading) return;
  OFR.loading = true;
  try {
    const { data, error } = await CLOUD.sb.rpc('cd_offers');
    if (error) throw error;
    OFR.data = data;
  } catch (_) {
    OFR.data = OFR.data || { cards: [], err: true };
  } finally {
    OFR.loading = false;
  }
  if (view === 'packs') render('data');
}
function offersHTML() {
  let d = ONLINE() ? OFR.data : localOffers();
  if (ONLINE() && (!d || (d.endsAt && Date.now() >= d.endsAt))) {
    loadOffers();
    if (!d)
      return `<h3 class="frh">Missing cards today</h3><div class="panel lock"><p class="mute">Loading today's offers…</p></div>`;
  }
  const head = `<div class="ofhead"><h3>Missing cards today</h3><span class="mute">${d.endsAt ? tf('New offers in {@}', tm(d.endsAt - Date.now())) : ''}</span></div>`;
  if (!d.cards.length)
    return `${head}<div class="panel lock"><p class="mute">You have every card of the sets you are collecting. Nothing to offer today.</p></div>`;
  return `${head}<div class="ofgrid">${d.cards
    .map(o => {
      const c = CARDS[o.id - 1];
      return `<div class="ofc ${o.bought ? 'done' : ''}">${cardHTML(c)}${
        o.bought
          ? `<button disabled>✓ ${t('Bought')}</button>`
          : `<button class="pri" data-a="buyoffer" data-v="${o.id}" ${S.coins >= o.price ? '' : 'disabled'}><span class="coin"></span>${fmt(o.price)}</button>`
      }</div>`;
    })
    .join(
      '',
    )}</div><p class="mute ofnote">Coins only. The card comes at a random grade, like a pack pull.</p>`;
}
async function buyOffer(id) {
  id = +id;
  const c = CARDS[id - 1],
    before = score();
  let g;
  if (ONLINE()) {
    const res = await act('cd_buy_offer', { p_card: id });
    if (!res) return;
    OFR.data = res.offers;
    g = res.pull.g;
  } else {
    const d = localOffers(),
      o = d.cards.find(x => x.id === id);
    if (!o || o.bought || S.coins < o.price) return;
    S.coins -= o.price;
    g = grain(roll(0.03 * (1 + 0.25 * perkLv('gem'))));
    (S.cards[id] = S.cards[id] || []).push({ u: ++S.uid, g, v: 0 });
    S.offers.bought.push(id);
    checkUnlock();
    save();
  }
  sfx.flip && sfx.flip();
  const gain = score() - before;
  modal(
    `<div class="ofbuy"><h2>${t('Bought!')}</h2><div class="ofbig">${cardHTML(c, g)}</div><p class="mute">${tf('Grade {#} · Score +{#}', g, fmt(gain))}</p><div class="ract"><button class="pri" data-a="close">${t('Done')}</button></div></div>`,
  );
}
