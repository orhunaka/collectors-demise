// Screens: header, menu, binder, packs, quests, market, profile, settings, leaderboards, updates.
// Friends lives in js/friends.js.
'use strict';

// Header and menu
const MENU = [
  [
    'col',
    'Binder',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="7" height="10" rx="1.5"/><rect x="14" y="4" width="7" height="10" rx="1.5"/><path d="M3 19h18"/></svg>',
  ],
  [
    'packs',
    'Packs',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12l-1 4 1 14H6l1-14z"/><path d="M7 7h10"/></svg>',
  ],
  [
    'duel',
    'Delve & Minigames',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l10 10M4 4h4M4 4v4M20 4L10 14M20 4h-4M20 4v4M7 14l3 3-3 3-3-3zM17 14l-3 3 3 3 3-3z"/></svg>',
  ],
  [
    'wb',
    'World Boss',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9L4 3l5 4M18 9l2-6-5 4"/><path d="M12 5c-4 0-7 3-7 7 0 3 2 6 4 7h6c2-1 4-4 4-7 0-4-3-7-7-7z"/><path d="M9 12l2 1M15 12l-2 1M10 16h4"/></svg>',
  ],
  [
    'quests',
    'Quests',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  ],
  [
    'market',
    'Market',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 7v10M9 9.5c0-1 1.3-1.5 3-1.5s3 .7 3 2-1.3 1.7-3 2-3 .8-3 2 1.3 2 3 2 3-.5 3-1.5"/></svg>',
  ],
  [
    'asc',
    'Ascension',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l3 6-3 3-3-3z"/><path d="M5 14l7 7 7-7"/><path d="M8 11l-3 3M16 11l3 3"/></svg>',
  ],
  [
    'lb',
    'Leaderboards',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6"/></svg>',
  ],
  [
    'create',
    "Creator's Dashboard",
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12.5 6.5l5 5"/></svg>',
  ],
  [
    'friends',
    'Social',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.6.1 4.4 1.8 5 4.9"/></svg>',
  ],
  [
    'profile',
    'Profile',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  ],
];
const GEAR_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
// v8.0 shorter menu: some pages share one menu entry and switch between each other with tabs at the top
const NAV_GROUPS = [
  [
    'col',
    [
      ['col', 'Collection'],
      ['forge', 'Grade Forge'],
    ],
  ],
  [
    'friends',
    [
      ['friends', 'Friends'],
      ['chat', 'Chat'],
    ],
  ],
  [
    'help',
    [
      ['help', 'How to Play'],
      ['lore', 'Lore'],
    ],
  ],
  [
    'market',
    [
      ['market', 'Sell'],
      ['cosm', 'Cosmetics'],
    ],
  ],
];
const navOf = v => (NAV_GROUPS.find(([, t]) => t.some(([k]) => k === v)) || [v])[0];
function subNav(v, b = {}) {
  const g = NAV_GROUPS.find(([, t]) => t.some(([k]) => k === v));
  if (!g) return '';
  return `<nav class="subnav" aria-label="${g[1].map(([, l]) => l).join(' / ')}">${g[1]
    .map(([k, l]) => {
      const n = k === 'chat' ? b.chat : k === 'friends' ? b.fr : 0;
      return `<button class="${k === v ? 'on' : ''}" data-a="nav" data-v="${k}" ${k === v ? 'aria-current="page"' : ''}>${t(l)}${n ? `<span class="bd">${n}</span>` : ''}${k === 'chat' && b.chatpm ? '<span class="bd pm">✉</span>' : ''}</button>`;
    })
    .join('')}</nav>`;
}
function menuHTML(b) {
  return (
    `<div class="dhead"><b>Collector's Demise</b><button class="dx" data-a="menuclose" aria-label="Close menu">✕</button></div>` +
    MENU.map(
      ([v, l, ic], i) =>
        `<button class="mi ${navOf(view) === v ? 'on' : ''}" style="--i:${i}" data-a="nav" data-v="${v}">${ic}<span>${l}</span>${b[v] ? `<span class="bd">${b[v]}</span>` : ''}${v === 'friends' && b.chatpm ? `<span class="bd pm" title="Private messages">${b.chatpm}</span>` : ''}</button>`,
    ).join('') +
    `<div class="dsep"></div><button class="mi ${navOf(view) === 'help' ? 'on' : ''}" style="--i:${MENU.length}" data-a="nav" data-v="help">${HELP_ICON}<span>Guide</span></button>` +
    `<button class="mi ${view === 'settings' ? 'on' : ''}" style="--i:${MENU.length + 1}" data-a="nav" data-v="settings">${GEAR_ICON}<span>Settings</span></button>` +
    langHTML() +
    `<div class="dfoot">Collector's Demise <button class="lnk" data-a="nav" data-v="updates">v${CONFIG.version}</button></div>`
  );
}
function openMenu() {
  const d = $('#drawer');
  d.classList.remove('hide', 'closing');
  $('#mbtn').setAttribute('aria-expanded', 'true');
  setTimeout(() => {
    const f = $('#dpanel .mi.on') || $('#dpanel .mi');
    f && f.focus();
  }, 60);
}
function closeMenu() {
  const d = $('#drawer');
  if (d.classList.contains('hide')) return;
  d.classList.add('closing');
  $('#mbtn').setAttribute('aria-expanded', 'false');
  setTimeout(() => {
    d.classList.add('hide');
    d.classList.remove('closing');
  }, 220);
}
function header() {
  const sc = score(),
    rk = rank(sc);
  $('#who').innerHTML = `<b>${esc(S.name)}</b>${rk.n}`;
  const cEl = $('#coins'),
    sEl = $('#score');
  if (shownCoins !== null && shownCoins !== S.coins) {
    cEl.dataset.from = shownCoins;
    countUp(cEl, S.coins, 0, 600);
    $('#coinp').classList.remove('bump');
    void $('#coinp').offsetWidth;
    $('#coinp').classList.add('bump');
  } else cEl.textContent = fmt(S.coins);
  if (shownScore !== null && shownScore !== sc) {
    sEl.classList.remove('bump');
    void sEl.offsetWidth;
    sEl.classList.add('bump');
  }
  sEl.textContent = `★ ${fmt(sc)}`;
  $('#coinp').title = `Your binder earns ${fmt(incomeInfo().rate)} coins an hour`;
  shownCoins = S.coins;
  shownScore = sc;
  const bd = (header.bd = {
    quests: S.quests.filter(q => q.p >= q.n).length,
    market: dupes().length,
    col: SETS.reduce((s, _, si) => s + setClaimN(si), 0),
    packs: Object.values(S.packs).reduce((a, b) => a + b, 0) + freeReady(),
    fr: ONLINE() ? (S.friendReqs || 0) + (S.tradeReqs || 0) : 0,
    friends: ONLINE() ? (S.friendReqs || 0) + (S.tradeReqs || 0) + chatPub() : 0,
    asc: ascReady() && ascOffer().length ? '✦' : 0,
    chat: ONLINE() ? chatPub() : 0,
    chatpm: ONLINE() ? chatPriv() : 0,
    wb: ONLINE() ? wbBadge() : 0,
  });
  // only redraw the menu when it changed, so its slide-in animation doesn't replay every minute
  const menu = menuHTML(bd);
  if (header.menu !== menu) $('#dpanel').innerHTML = header.menu = menu;
  // the World Boss countdown is informational: only a live boss lights the menu dot
  $('.mdot').classList.toggle(
    'hide',
    !Object.entries(bd).some(([k, x]) => x && (k !== 'wb' || x === 'LIVE')),
  );
}

// Phones get a dropdown in place of a row of tabs (opts: [value, label])
// A game-styled dropdown (not the phone's own picker): a button showing the current choice, and a list that
// opens under it. Each choice is an ordinary data-a button, so picking one runs the same action as the tabs.
const mobileSelect = (opts, cur, act, label) => ddHTML(opts, cur, act, label, 'msel');
// v6.7.1: the same game-styled dropdown on every screen size, in place of the system's own <select>
const gameSelect = (opts, cur, act, label, cls = '') => ddHTML(opts, cur, act, label, 'gsel ' + cls);
function ddHTML(opts, cur, act, label, cls) {
  const now = opts.find(([v]) => String(v) === String(cur)) || opts[0];
  return `<div class="${cls} mdd"><button class="mddb" data-a="ddtoggle" aria-haspopup="listbox" aria-expanded="false" aria-label="${label}"><span>${now[1]}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="mddl" role="listbox" aria-label="${label}">${opts
    .map(
      ([v, l]) =>
        `<button role="option" class="${String(v) === String(cur) ? 'on' : ''}" aria-selected="${String(v) === String(cur)}" data-a="${act}" data-v="${v}">${l}</button>`,
    )
    .join('')}</div></div>`;
}
// open / close a dropdown; any other click or Escape closes it
function ddClose(except) {
  $$('.mdd.open').forEach(d => {
    if (d === except) return;
    d.classList.remove('open');
    d.querySelector('.mddb')?.setAttribute('aria-expanded', 'false');
  });
}
// packs waiting to be opened from one set (rewards land here), shown as a badge on the Pack Shop's set picker
// Binder rewards of a set that are ready to claim: card milestones and finished elements
const setClaimN = si =>
  msFor(si).filter(m => uniqIn(si) >= m.n && !S.claimed.includes(pre(si) + 'm' + m.n)).length +
  ELK.filter(k => setDone(si, k) && !S.claimed.includes(pre(si) + 'e' + k)).length;
const setPacksN = si =>
  Object.entries(S.packs || {}).reduce((n, [k, v]) => n + (PACKS[k] && PACKS[k].set === si ? v || 0 : 0), 0);
const setTabs = (cur, act, mobile) => {
  const pkB = si => {
    const n = act === 'pset' ? setPacksN(si) : 0,
      c = act === 'cset' ? setClaimN(si) : 0;
    return n
      ? ` <span class="setpk" title="${tf('{#} packs to open', n)}">🎴 ${fmt(n)}</span>`
      : c
        ? ` <span class="setpk" title="${tf('{#} rewards to claim', c)}">🎁 ${fmt(c)}</span>`
        : '';
  };
  const label = si =>
    `${unlocked(si) ? '' : '🔒 '}${unlocked(si) && setMastered(si) ? '✦ ' : ''}${SETS[si].n} · ${binderN(si).join('/')}${pkB(si)}`;
  // the Binder also has the Creators Binder: every creator card you own
  const cr = act === 'cset' && ONLINE(),
    crN = CR.data ? CR.data.owned.length : null,
    crLabel = `✦ Creators${crN != null ? ` · ${crN}` : ''}`;
  return `<div class="tabs ${mobile ? 'mhide' : ''}">${SETS.map((st, si) => `<button class="${si === cur ? 'on' : ''}" data-a="${act}" data-v="${si}">${label(si)}</button>`).join('')}${cr ? `<button class="crtab ${cur === 'cr' ? 'on' : ''}" data-a="cset" data-v="cr">${crLabel}</button>` : ''}</div>${
    mobile
      ? mobileSelect(
          [...SETS.map((st, si) => [si, label(si)]), ...(cr ? [['cr', crLabel]] : [])],
          cur,
          act,
          'Choose a set',
        )
      : ''
  }`;
};
const lockHTML = si =>
  `<div class="panel lock"><svg viewBox="0 0 24 24" fill="none" stroke="#c18bff" stroke-width="1.6"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><h3>${SETS[si].n} is sealed</h3><p class="mute" style="max-width:32em;margin:0 auto 14px">Discover ${UNLOCK_AT} ${SETS[si - 1].n} cards to unlock it. You have ${uniqIn(si - 1)}. Its packs cost ${SETS[si].mult}× more, and its cards sell for ${SETS[si].mult}× more and count for more score.</p><div class="bar" style="max-width:360px;margin:auto"><i style="width:${Math.min(100, (uniqIn(si - 1) / UNLOCK_AT) * 100)}%"></i></div></div>`;

// A mastered set's packs are retired: nothing in them is still missing
const masteredHTML = si =>
  `<div class="panel lock mastp"><div class="mastic">✦</div><h3>${SETS[si].n} is mastered</h3><p class="mute" style="max-width:34em;margin:0 auto">Every card, Holo and Alt Art of ${SETS[si].n} is at Pristine 100, so its packs have nothing left to find. Free packs and rewards now come from the sets you are still collecting, and unopened ${SETS[si].n} packs become ${SETS[Math.max(...liveSets())].n} packs.</p></div>`;

// The Creators Binder: creator cards you won or found in a Creator's Pack. No limit, no set to complete.
function vCreatorsBinder() {
  const d = CR.data,
    own = d ? d.owned : null;
  return `<div class="vh"><h2>Creators Binder</h2></div>${setTabs('cr', 'cset', true)}<div class="panel crbinder">${
    !own
      ? `<p class="mute">${CR.err ? esc(CR.err) : 'Loading…'}</p>`
      : own.length
        ? `<p class="mute crbn">${tf(own.length === 1 ? '{#} creator card' : '{#} creator cards', own.length)}</p><div class="crgrid">${own.map((x, i) => designHTML(x, i, { static: true })).join('')}</div>`
        : `<p class="mute">No creator cards yet. Win the week on the Creator's Dashboard, or find one in a Creator's Pack in the Pack Shop.</p><div class="prow"><button class="pri" data-a="nav" data-v="create">Creator's Dashboard</button><button data-a="nav" data-v="packs">Pack Shop</button></div>`
  }</div>`;
}
function vCol() {
  if (F.set === 'cr') {
    if (ONLINE()) return vCreatorsBinder();
    F.set = 0;
  }
  const si = F.set,
    st = SETS[si];
  if (!unlocked(si))
    return `<div class="vh"><h2>${st.n} Collection</h2></div>${setTabs(si, 'cset', true)}${lockHTML(si)}`;
  const u = uniqIn(si),
    [bn, bt] = binderN(si),
    vs = vOn(si),
    sc = score(),
    rk = rank(sc);
  let list = setCards(si).filter(
    c => (F.el === 'all' || els(c).includes(F.el)) && (F.r === 'all' || c.r === F.r),
  );
  if (F.sort === 'rar') list.sort((a, b) => b.ri - a.ri || a.id - b.id);
  // best grade and copies are sorted per slot further down: Holo and Alt Art slots carry their own grades
  const FLBL = { own: 'Show', el: 'Element', r: 'Rarity', sort: 'Sort' };
  const opt = (id, cur, arr) =>
    gameSelect(
      arr.map(([v, l]) => [`${id}|${v}`, l]),
      `${id}|${cur}`,
      'fset',
      FLBL[id] || id,
    );
  const mast = setMastered(si);
  return `${mast ? '<div class="setbg" aria-hidden="true"><i></i><i></i><i></i></div>' : bindBgHTML()}<div class="vh"><h2>${st.n} Collection</h2>${mast ? `<span class="mastered">✦ ${t('Mastered')}</span>` : ''}</div>
  ${setTabs(si, 'cset', true)}
  <div class="hero ${mast ? 'mast' : ''}"><div class="panel"><div class="big"><span class="cu" data-to="${bn}">${bn}</span><small> / ${bt} ${vs ? 'collected' : 'discovered'}</small></div><div class="bar" style="margin-top:12px"><i style="width:${(bn / bt) * 100}%"></i></div>${vs ? `<small class="mute bsub">${u} / ${setCards(si).length} cards discovered for set completion. Holo and Alt Art slots are extra.</small>` : ''}
   <div class="ms">${msFor(si)
     .map(m => {
       const k = pre(si) + 'm' + m.n,
         ok = S.claimed.includes(k),
         ready = !ok && u >= m.n;
       return `<button class="chip ${ok ? 'ok' : ready ? 'ready' : ''}" data-a="ms" data-v="${si}:${m.n}" ${ready ? '' : 'disabled'} title="${rwTxt(msRw(m, si))}">${m.n} cards${ok ? ' ✓' : ready ? ' · Claim' : ''}</button>`;
     })
     .join('')}</div>
   ${
     vOn(si)
       ? `<div class="vcount"><span><b class="vtag">Holo</b> ${varIn(si, 1)[0]} / ${varIn(si, 1)[1]}</span><span><b class="vtag alt">Alt Art</b> ${varIn(si, 2)[0]} / ${varIn(si, 2)[1]}</span><small class="mute">Epic, Legendary and Mythic cards</small></div>`
       : `<div class="vcount vlock" aria-label="Holo and Alt Art cards are locked: collect every normal card of the set"><span><b class="vtag">Holo</b> <span class="vx" aria-hidden="true">✕</span></span><span><b class="vtag alt">Alt Art</b> <span class="vx" aria-hidden="true">✕</span></span><small class="mute">Collect every normal card to unlock</small></div>`
   }</div>
  <div class="panel els">${ELK.map(k => {
    const all = setCards(si).filter(c => c.el === k),
      h = all.filter(c => copies(c.id).length).length,
      done = h === all.length,
      cl = S.claimed.includes(pre(si) + 'e' + k);
    return `<div class="el" style="--c1:${EL[k].c1};--c2:${EL[k].c2}"><b>${EL[k].n}</b>${h}/${all.length}${done && !cl ? ` <button class="chip ready" style="min-height:30px;padding:2px 8px" data-a="eset" data-v="${si}:${k}">Claim</button>` : done ? ' ✓' : ''}<div class="bar"><i style="width:${(h / all.length) * 100}%"></i></div></div>`;
  }).join('')}</div></div>
  <div class="filters">${opt('own', F.own, [
    ['all', 'All cards'],
    ['own', 'Owned'],
    ['miss', 'Missing'],
  ])}${opt('el', F.el, [['all', 'All elements'], ...ELK.map(k => [k, EL[k].n])])}${opt('r', F.r, [['all', 'All rarities'], ...RAR.map(r => [r.k, r.n])])}${opt(
    'sort',
    F.sort,
    [
      ['num', 'Sort: number'],
      ['rar', 'Sort: rarity'],
      ['grade', 'Sort: best grade'],
      ['count', 'Sort: copies'],
    ],
  )}</div>
  <div class="grid">${
    list
      .flatMap(c => (vs && c.ri >= 3 ? [0, 1, 2] : [vs ? 0 : null]).map(v => ({ c, v })))
      .map(({ c, v }) => ({
        c,
        v,
        cs: v == null ? sorted(c.id) : sorted(c.id).filter(x => (x.v || 0) === v),
      }))
      .filter(({ cs }) => F.own === 'all' || (F.own === 'own') === !!cs.length)
      // each slot by its own copies: the grade shown on it, or how many of that version you have
      .sort((a, b) =>
        F.sort === 'grade'
          ? (b.cs.length ? b.cs[0].g : -1) - (a.cs.length ? a.cs[0].g : -1) ||
            b.c.ri - a.c.ri ||
            a.c.id - b.c.id
          : F.sort === 'count'
            ? b.cs.length - a.cs.length || a.c.id - b.c.id
            : 0,
      )
      .map(({ c, v, cs }, i) => {
        const n = cs.length,
          st = `style="--i:${Math.min(i, 40)}"`;
        if (n)
          return `<button class="slot ${slvCls()}" ${st} data-a="card" data-v="${c.id}${v == null ? '' : ':' + v}" aria-label="${v ? VAR[v] + ' ' : ''}${c.name}">${n > 1 ? `<span class="cnt">×${n}</span>` : ''}${cardHTML(c, cs[0].g, v == null ? showCopy(c.id).v : v)}</button>`;
        return v
          ? `<button class="slot" ${st} data-a="vmiss" data-v="${c.id}:${v}" aria-label="Undiscovered ${VAR[v]} ${cnoV(c, v)}"><div class="miss r${c.r} vmiss${v}"><span>${cnoV(c, v)}</span><small>${VAR[v]}</small></div></button>`
          : `<button class="slot" ${st} data-a="miss" data-v="${c.id}" aria-label="Undiscovered card ${cno(c)}"><div class="miss r${c.r}"><span>${cno(c)}</span><small>${RAR[c.ri].n}</small></div></button>`;
      })
      .join('') || '<p class="mute">No cards match these filters.</p>'
  }</div>`;
}

// The free packs: three timers side by side (one per pack), each holding one pack until it's claimed
function freeHTML() {
  const sets = liveSets().map(si => SETS[si].n),
    from = sets.length > 1 ? `${sets.slice(0, -1).join(', ')} and ${sets[sets.length - 1]}` : sets[0];
  return `<div class="frhead"><h3>Free packs</h3><span class="mute">They open right away, with cards from ${sets.length > 1 ? 'all your unlocked sets' : 'your unlocked set'}: ${from}.</span></div><div class="frg">${FREE.map(
    f => {
      const left = (S[f.k] || 0) - Date.now(),
        name = FREEP['free_' + f.t].n;
      return left <= 0
        ? `<div class="frs ready"><div><b>${name}</b><small class="mute">Every ${f.every}</small></div><button class="pri" data-a="free" data-v="${f.t}">Open</button></div>`
        : `<div class="frs"><div><b>${name}</b><small class="mute">Every ${f.every}</small></div><div class="frees">${f.t === 'basic' && canAd() ? '<button class="adbtn" data-a="adfree"><span class="adplay">▶</span> Get it now</button>' : ''}<span class="pill frt" data-k="${f.k}">${tm(left)}</span></div></div>`;
    },
  ).join('')}</div>`;
}
// countdown: m:ss, or h:mm:ss for the longer timers
const tm = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000)),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
// one pack in the shop: art, what it holds, its odds and the buy buttons
function packPanel(k) {
  const P = PACKS[k],
    si = P.set,
    st = SETS[si];
  return `<div class="panel pack" data-pk="${k}">${pbox(k, `<span class="own">${fmt(S.packs[k])} owned</span>`)}
  <div>${P.d}${si ? ` <b style="color:#d7dcff">${st.n} set.</b>` : ''}</div><div class="odds">${luckOdds(
    P.odds,
  )
    .map((o, i) =>
      o ? `<span class="r${RAR[i].k}"><b>${RAR[i].n}</b> ${+o.toFixed(o < 1 ? 2 : 1)}%</span>` : '',
    )
    .join('')}<span>Gem grade chance ${+(P.gem * (1 + 0.25 * perkLv('gem')) * 100).toFixed(1)}%</span></div>
  ${packBtns(k)}</div>`;
}
// v6.7.1: open one or all you own, and a quantity to buy (or buy and open) in one go
function packBtns(k) {
  const P = PACKS[k],
    own = S.packs[k] || 0,
    n = pqOf(k),
    no = Math.min(n, BULK_MAX),
    cost = P.price * n;
  return `<div class="pctl"><div class="prow pbtns"><button class="pri" data-a="open" data-v="${k}" ${own ? '' : 'disabled'}>Open</button><button class="pri" data-a="openall" data-v="${k}" ${own > 1 ? '' : 'disabled'}>Open all${own > 1 ? ` (${fmt(Math.min(own, BULK_MAX))})` : ''}</button></div>
  <div class="pqty" role="group" aria-label="How many packs"><button data-a="pqm" data-v="${k}" ${n > 1 ? '' : 'disabled'} aria-label="One fewer">−</button><input type="number" inputmode="numeric" min="1" max="${BUY_MAX}" step="1" data-pq="${k}" value="${n}" aria-label="How many packs"><button data-a="pqp" data-v="${k}" ${n < BUY_MAX ? '' : 'disabled'} aria-label="One more">+</button><button class="pqmax" data-a="pqmax" data-v="${k}" ${pqAfford(k) > 1 ? '' : 'disabled'}>Max</button></div>
  <div class="prow pbtns pbuy"><button class="gold" data-a="buy" data-v="${k}" ${S.coins >= cost ? '' : 'disabled'}>Buy ${n > 1 ? `×${fmt(n)} ` : ''}· ${fmt(cost)} <span class="coin"></span></button><button class="gold" data-a="buyopen" data-v="${k}" ${S.coins >= P.price * no ? '' : 'disabled'}>Buy &amp; Open ${no > 1 ? `×${fmt(no)} ` : ''}· ${fmt(P.price * no)} <span class="coin"></span></button></div></div>`;
}
// v6.1 a set's Holo and Alt Art packs, or what is still needed to open them
function varPacksHTML(si) {
  const st = SETS[si],
    have = normIn(si),
    all = setCards(si).length;
  if (varPackOk(si))
    return `<h3 class="vph">Holo &amp; Alt Art packs</h3><div class="packs">${VTIERS.map(t => packPanel(PK(si, t))).join('')}</div>`;
  const row = (done, txt) =>
    `<li class="${done ? 'ok' : ''}"><span class="vpck">${done ? '✓' : ''}</span>${txt}</li>`;
  return `<h3 class="vph">Holo &amp; Alt Art packs</h3><div class="panel vplock"><div class="vpbox">${VTIERS.map(t => pbox(PK(si, t))).join('')}</div><div><b>🔒 ${st.n} Holo Pack and Alt Art Pack</b><p class="mute">3 cards, all Epic or better, every card a Holo or an Alt Art. To open them:</p><ul class="vpreq">${row(have >= all, `Collect every normal ${st.n} card <span class="mute">(${have} / ${all})</span>`)}</ul></div></div>`;
}
// Creator's Pack (needs an account: creator cards live on the server)
function crPackHTML() {
  return `<h3 class="vph">Creator's Pack</h3><div class="panel vplock crpack"><div class="vpbox crbox">${pbox('creator')}</div><div><b>1 card · 5% chance of a creator card</b><p class="mute">A creator card is one of the winning designs from the Creator's Dashboard that you don't have yet. Otherwise the card is Rare or better, from the sets you are still collecting.</p>${
    !ONLINE()
      ? '<p class="mute">Creator\'s Packs need an account.</p>'
      : S.crLeft === 0
        ? '<p class="crdone">You have every creator card. The Creator\'s Pack opens again when a new design wins.</p>'
        : `<button class="gold" data-a="crpack" ${S.coins >= CRPACK.price ? '' : 'disabled'}>Buy &amp; Open · ${fmt(CRPACK.price)} <span class="coin"></span></button>`
  }</div></div>`;
}
function vPacks() {
  const si = pset,
    st = SETS[si];
  return `<div class="vh"><h2>Pack Shop</h2></div>
  ${weekHTML('packs')}
  <div class="panel free" id="free">${freeHTML()}</div>
  <p class="inote"><span class="coin"></span>Your binder earns <b>${fmt(incomeInfo().rate)} coins an hour</b>. <button class="lnk" data-a="nav" data-v="profile">How it works</button></p>
  ${crPackHTML()}
  ${offersHTML()}
  ${setTabs(si, 'pset', true)}
  ${
    !unlocked(si)
      ? lockHTML(si)
      : !liveSets().includes(si)
        ? masteredHTML(si)
        : `<div class="packs">${TIERS.map(t => packPanel(PK(si, t))).join('')}</div>${varPacksHTML(si)}`
  }`;
}

function vQuests() {
  const ready = S.quests.filter(q => q.p >= q.n).length;
  return `<div class="vh"><h2>Quests</h2></div>
  ${ready > 1 ? `<div class="qall"><span><b>${ready} quests</b> ready to claim</span><button class="pri" data-a="claimall">Claim all</button></div>` : ''}
  <div class="ql">${S.quests
    .map((q, i) => {
      const d = q.p >= q.n;
      return `<div class="panel q ${d ? 'done' : ''}" style="--i:${i}"><div><h3>${q.txt}</h3><div class="rw">Reward: ${rwTxt(q.rw)}</div></div>
  <div class="acts">${d ? `<button data-a="claimq" data-v="${i}">Claim</button>` : `<button data-a="reroll" data-v="${i}" ${S.coins >= REROLL ? '' : 'disabled'} title="Swap for a different quest">Reroll · ${REROLL}</button>`}</div>
  <div style="grid-column:1/-1"><div class="bar"><i style="width:${(q.p / q.n) * 100}%"></i></div><small class="mute">${fmt(q.p)} / ${fmt(q.n)}</small></div></div>`;
    })
    .join('')}</div>`;
}

function vMarket() {
  const d = dupes(),
    bulk = d.filter(x => !x.x.v),
    tot = bulk.reduce((s, x) => s + sellValue(x.c, x.x.g), 0),
    low = d.filter(x => x.c.ri <= 1),
    lt = low.reduce((s, x) => s + sellValue(x.c, x.x.g), 0),
    vd = d.filter(x => x.x.v),
    vt = vd.reduce((s, x) => s + sellValue(x.c, x.x.g, x.x.v), 0),
    pg = mkPage(d.length);
  return `<div class="vh"><h2>Market</h2></div>
  <div class="panel sum"><div class="big">${d.length}<small> duplicates · ${fmt(tot)} coins</small></div>
  <div class="sumb"><button data-a="sellcu" ${low.length ? '' : 'disabled'}>Sell Common & Uncommon (${fmt(lt)})</button><button class="gold" data-a="sellall" ${bulk.length ? '' : 'disabled'}>Sell all duplicates</button>
  <button class="var" data-a="sellvar" ${vd.length ? '' : 'disabled'}>Sell Holo & Alt Art duplicates (${fmt(vt)})</button></div></div>
  ${pg.html}<div class="rows">${
    d
      .slice(pg.from, pg.to)
      .map(
        ({ c, x }, i) =>
          `<div class="row ${x.v ? 'var' : ''}" style="--i:${Math.min(i, 20)}"><span class="thw">${thumb(c, x.v)}${x.v ? `<span class="vtag ${x.v === 2 ? 'alt' : ''}">${VAR[x.v]}</span>` : ''}</span><div><b>${c.name}</b><small>${SETS[c.set].n} · ${RAR[c.ri].n} · <span class="nw">Grade ${x.g} ${tier(x.g)}</span></small></div><span class="v"><span class="coin"></span>${fmt(sellValue(c, x.g, x.v))}</span><button data-a="sellc" data-v="${c.id}:${x.u}">Sell</button></div>`,
      )
      .join('') ||
    '<div class="panel mute">No duplicates yet. Open packs and extra copies will show up here.</div>'
  }</div>${pg.html}`;
}

const MK = { pg: 0, per: 50 };
function mkPage(n) {
  const pages = Math.max(1, Math.ceil(n / MK.per));
  MK.pg = Math.min(Math.max(0, MK.pg), pages - 1);
  const from = MK.pg * MK.per,
    to = Math.min(n, from + MK.per);
  const html =
    pages > 1
      ? `<div class="pager"><button data-a="mkpg" data-v="${MK.pg - 1}" ${MK.pg ? '' : 'disabled'}>‹ Prev</button><span class="mute">Page ${MK.pg + 1} of ${pages} · ${fmt(from + 1)}–${fmt(to)} of ${fmt(n)}</span><button data-a="mkpg" data-v="${MK.pg + 1}" ${MK.pg < pages - 1 ? '' : 'disabled'}>Next ›</button></div>`
      : '';
  return { from, to, html };
}

function incomeHTML() {
  const inc = incomeInfo();
  return `<div class="panel income"><h3>Coin income</h3>
   <div class="irate"><span class="coin"></span><b>${fmt(inc.rate)}</b><span class="mute">coins an hour</span></div>
   <div class="kv"><span>Every collector</span><span>+${fmt(inc.base)}</span><span>Cards found (${inc.cards}), ${INCOME.perCard} each</span><span>+${fmt(inc.fromCards ?? INCOME.perCard * inc.cards)}</span><span>Collection score (${fmt(inc.score)}), ${INCOME.perScore === 1 ? '1 per point' : `1 per ${INCOME.perScore}`}</span><span>+${fmt(inc.fromScore)}</span>${inc.bmPct ? `<span>Bindermaker level ${inc.bmLevel}</span><span>+${inc.bmPct}%</span>` : ''}${inc.friendPct ? `<span>Friends (${inc.friends}), ${FRIENDS.pct}% each up to ${FRIENDS.max}</span><span>+${inc.friendPct}%</span>` : ''}${inc.ascPct ? `<span>Golden Touch (Ascension perk)</span><span>+${inc.ascPct}%</span>` : ''}<span>Earned so far</span><span>${fmt(S.stats.inc || 0)}</span></div></div>`;
}

function vProfile() {
  const sc = score(),
    rk = rank(sc),
    st = S.stats,
    b = st.best,
    all = CARDS.flatMap(c => copies(c.id).map(x => x.g)),
    cv = CARDS.reduce((s, c) => s + (best(c.id) != null ? value(c, best(c.id)) : 0), 0);
  const prog = rk.next ? ((sc - RANKS[rk.i][0]) / (rk.next[0] - RANKS[rk.i][0])) * 100 : 100;
  return `<div class="vh"><h2>Profile</h2></div>
  ${profileHead()}
  <div class="pgrid"><div class="panel"><div class="mute">Rank</div><div class="big" style="font-size:clamp(30px,5vw,44px)">${rk.n}</div><div class="bar" style="margin:12px 0 6px"><i style="width:${prog}%"></i></div><small class="mute">${rk.next ? `${fmt(sc)} / ${fmt(rk.next[0])} to ${rk.next[1]}` : 'Top rank reached'}</small>
   <h3 style="margin:18px 0 8px;font-size:18px">Collection score</h3><div class="kv">${SETS.map((s, si) => {
     const p = scoreParts(si);
     return `<span>${s.n}: cards (rarity × best grade)</span><span>${fmt(p.base)}</span><span>${s.n}: pristine, element and full-set bonuses</span><span>${fmt(p.pr + p.sets + p.full)}</span>${p.perf ? `<span>${s.n}: ${BADGE['perf' + si][1]} badge</span><span>${fmt(p.perf)}</span>` : ''}`;
   }).join(
     '',
   )}${ascLevel() ? `<span>Ascension ✦${ascLevel()}: +${ascLevel() * 15}% score</span><span>${fmt(Math.round(scoreBase() * ascMult()) - Math.round(scoreBase()))}</span>` : ''}${legacy() ? `<span>Legacy, banked when you ascended</span><span>${fmt(legacy())}</span>` : ''}<span style="font-weight:800">Total</span><span>${fmt(sc)}</span></div></div>
  <div class="panel">${b ? `<div style="display:grid;grid-template-columns:110px minmax(0,1fr);gap:14px;align-items:center;margin-bottom:14px"><div>${cardHTML(CARDS[b.id - 1], b.g)}</div><div><div class="mute">Most valuable pull</div><b style="font-family:Cinzel,serif;font-size:20px">${CARDS[b.id - 1].name}</b><div>${RAR[CARDS[b.id - 1].ri].n} · ${tier(b.g)}</div></div></div>` : ''}
   <div class="kv">${ascLevel() ? `<span>Ascension</span><span>✦ ${ascLevel()}</span>` : ''}<span>Cards discovered</span><span>${uniq()} / ${CARDS.length}</span><span>Packs opened</span><span>${fmt(st.packs)}</span><span>Cards pulled</span><span>${fmt(st.pulled)}</span><span>Duplicates sold</span><span>${fmt(st.sold)}</span><span>Coins from sales</span><span>${fmt(st.earned)}</span><span>Deepest Delve floor</span><span>${dvDepth(dvBestFloor())}</span><span>Delve runs</span><span>${fmt(st.dvr || 0)}</span><span>Monsters defeated</span><span>${fmt(st.dvk || 0)}</span><span>Binder value (best copies)</span><span>${fmt(cv)}</span></div></div>
  ${badgesHTML()}
  ${incomeHTML()}
  <div class="panel"><h3 style="font-size:18px;margin-bottom:10px">Grade spread of every copy</h3><div class="dist">${tierList
    .map(([m, n], i) => {
      const hi = i ? tierList[i - 1][0] : 101,
        k = all.filter(g => g >= m && g < hi).length;
      return `<div><span>${n}</span><div class="bar"><i style="width:${all.length ? (k / all.length) * 100 : 0}%"></i></div><b>${k}</b></div>`;
    })
    .join('')}</div></div>
  </div>`;
}

// Display zoom: scales the whole game (handy on big screens and in the desktop app, which has no browser zoom)
const ZOOMS = [0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 2];
// a level is offered only if it leaves at least 360 px of width (big zoom on a phone would cut the page off)
// screen positions (getBoundingClientRect, pointer events) are in real pixels; divide by this to get page pixels
const zf = () => parseFloat(document.documentElement.style.zoom) || 1;
const zoomFits = z => z <= 1 || innerWidth / z >= 360;
const getZoom = () => {
  try {
    const z = +localStorage.getItem('cd_zoom');
    return ZOOMS.includes(z) && zoomFits(z) ? z : 1;
  } catch (_) {
    return 1;
  }
};
function applyZoom(z) {
  const r = document.documentElement;
  r.style.zoom = z === 1 ? '' : z;
  r.style.setProperty('--z', z);
}
// Christmas theme: on by itself from 15 December to 6 January, unless the player switches it off (this device)
const xmasSeason = () => {
  const d = new Date(),
    m = d.getMonth(),
    day = d.getDate();
  return (m === 11 && day >= 15) || (m === 0 && day <= 6);
};
const xmasOn = () => {
  try {
    return xmasSeason() && localStorage.getItem('cd_xmas') !== '0';
  } catch (_) {
    return xmasSeason();
  }
};
function applyXmas() {
  const on = xmasOn();
  document.body.classList.toggle('xmas', on);
  let s = document.getElementById('snow');
  if (on && !s) {
    s = document.createElement('div');
    s.id = 'snow';
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(s);
  } else if (!on && s) s.remove();
}
function vSettings() {
  const vol = (id, k, label, v) =>
    `<label class="vol" for="${id}"><span>${label}</span><input type="range" id="${id}" data-vol="${k}" min="0" max="100" step="1" value="${Math.round(v * 100)}"><b id="${id}-v">${Math.round(v * 100)}%</b></label>`;
  return `<div class="vh"><h2>Settings</h2></div>
  <div class="sgrid">
  <div class="panel"><h3>Sound</h3>
   ${vol('volm', 'm', 'Music', SND.mv)}
   ${vol('volf', 'f', 'Sound effects', SND.fv)}
   <button data-a="testsnd" style="margin-top:6px">Test sound effects</button>${IN_APP() ? `<label class="tgl"><span>Vibration<small class="mute">A light tap when you press buttons</small></span><input type="checkbox" data-a="haptics" ${HAPTIC.on ? 'checked' : ''}></label>` : ''}</div>
  <div class="panel"><h3>Display</h3><label class="zsel"><span>Zoom<small class="mute">Makes everything bigger or smaller</small></span>${gameSelect(
    ZOOMS.filter(zoomFits).map(z => [z, `${Math.round(z * 100)}%${z === 1 ? ' (normal)' : ''}`]),
    getZoom(),
    'zoom',
    'Zoom',
    'zdd',
  )}</label>${xmasSeason() ? `<label class="tgl"><span>Festive theme<small class="mute">Snow and gift-wrapped packs until 6 January</small></span><input type="checkbox" data-a="xmas" ${xmasOn() ? 'checked' : ''}></label>` : ''}</div>
  <div class="panel"><h3>${CLOUD.user ? 'Account' : 'Player'}</h3>${CLOUD.user ? `<p style="margin-top:0">Signed in as <b>${esc(CLOUD.user.email || '')}</b> (${esc(S.name)})<br><span class="mute" id="sync">${CLOUD.status || 'Saved to your account'}</span></p>` : `<p class="mute" style="margin-top:0">Playing as <b>${esc(S.name)}</b>. Progress saves in this browser under your collector name.</p>`}<div class="prow">${CLOUD.user ? '<button data-a="logout">Log out</button>' : '<button data-a="switch">Switch collector</button>'}<button data-a="reset" style="${armReset ? 'background:var(--bad);color:#fff' : ''}">${armReset ? 'Tap again to wipe' : 'Reset progress'}</button></div><small class="mute rsnote">${armReset ? 'This wipes everything: cards, coins, quests, the Delve, Ascension and badges. You keep one-time badges like Gametester, your profile and your unlocked pictures and frames.' : 'Reset progress starts you over from scratch, Ascension and badges included.'}</small><label class="tgl"><span>Hide offensive words<small class="mute">In chat and on player-made cards</small></span><input type="checkbox" data-a="wfilter" ${FILTER.on ? 'checked' : ''}></label>${CLOUD.user ? '<button class="lnk dellnk" style="color:inherit" data-a="blocked">Blocked players</button><button class="lnk dellnk" data-a="delaccask">Delete my account</button>' : ''}</div>
  <div class="panel"><h3>About</h3><div class="kv"><span>Version</span><span><button class="lnk" data-a="nav" data-v="updates">v${CONFIG.version}</button></span></div><p class="mute" style="font-size:14px;margin:12px 0 0"><a href="terms.html" style="color:inherit">Terms of Use</a> · <a href="privacy.html" style="color:inherit">Privacy policy</a> · Contact: hello@collectorsdemise.com</p></div>
  </div>`;
}

// ---- leaderboards ----
let LB = { data: {}, loading: false, err: null };
const LBK = [
  ['score', 'Collection score'],
  ['asc', 'Ascension'],
  ['cards', 'Cards found'],
  ['depth', 'Delve depth'],
  ['arena', 'Arena rating'],
];
// Shows "Loading…" on a page's Refresh button without redrawing the page
function busyBtn(sel, on) {
  const b = $(sel);
  if (!b) return;
  b.disabled = on;
  b.textContent = on ? 'Loading…' : 'Refresh';
}
// Loads the rankings in the background. The page is only redrawn when something changed,
// so the rows don't slide in again on every refresh.
// Loads all three leaderboards together. The page is only redrawn when something changed.
async function loadLb() {
  if (!ONLINE()) return render();
  const seq = (loadLb.seq = (loadLb.seq || 0) + 1);
  const had = JSON.stringify(LB.data);
  LB.loading = true;
  LB.err = null;
  busyBtn('#view .vh [data-a=lbk]', true);
  try {
    const res = await Promise.all(LBK.map(([k]) => CLOUD.sb.rpc('cd_leaderboard', { p_kind: k })));
    const bad = res.find(r => r.error);
    if (bad) throw bad.error;
    if (seq === loadLb.seq) LB.data = Object.fromEntries(LBK.map(([k], i) => [k, res[i].data]));
    await loadWeek(true);
  } catch (e) {
    LB.err = authErrText(e);
  }
  if (seq !== loadLb.seq) return; // a newer load took over
  LB.loading = false;
  if (view !== 'lb') return;
  if (LB.err || JSON.stringify(LB.data) !== had) render(had !== '{}' ? false : 'data');
  else busyBtn('#view .vh [data-a=lbk]', false);
}
function vLb() {
  const val = (kind, r) =>
    kind === 'asc'
      ? `✦ ${fmt(r.asc || 0)}`
      : kind === 'cards'
        ? `${fmt(r.cards)} cards`
        : kind === 'depth'
          ? dvDepth(r.depth)
          : kind === 'arena'
            ? `⚔ ${fmt(r.rating)}`
            : kind === 'week'
              ? `${fmt(r.n)} defeated`
              : `★ ${fmt(r.score)}`;
  const d0 = LB.data.asc || LB.data.score;
  const head = `<div class="vh"><h2>Leaderboards</h2>${ONLINE() ? `<span class="mute">${d0 ? `${fmt(d0.total)} collector${d0.total === 1 ? '' : 's'}` : ''} <button data-a="lbk" ${LB.loading ? 'disabled' : ''} style="margin-left:8px">${LB.loading ? 'Loading…' : 'Refresh'}</button></span>` : ''}</div>`;
  if (!ONLINE())
    return (
      head +
      `<div class="panel lock"><svg viewBox="0 0 24 24" fill="none" stroke="#ffcf4a" stroke-width="1.6" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6"/></svg><h3>Leaderboards need an account</h3><p class="mute" style="max-width:30em;margin:0 auto 14px">Play at collectorsdemise.com with an account to see how your collection ranks against other collectors.</p><div class="kv" style="max-width:300px;margin:auto"><span>Your collection score</span><span>★ ${fmt(score())}</span><span>Cards found</span><span>${uniq()}</span><span>Deepest Delve floor</span><span>${dvDepth(dvBestFloor())}</span></div></div>`
    );
  if (LB.err && !d0) return head + `<div class="panel">Couldn't load the rankings: ${esc(LB.err)}</div>`;
  if (!d0) return head + `<div class="panel mute">Loading the rankings…</div>`;
  const hs = [56, 40, 28];
  // One board: the top 3 on a podium, then your own position if you're not on it
  const board = ([kind, title]) => {
    const d = kind === 'week' ? weekBoard() : LB.data[kind];
    if (!d) return '';
    const h = `<h3 class="lbt">${title}${d.me ? `<span class="mute">you're #${d.me.rank}</span>` : ''}</h3>`;
    if (!d.top.length)
      return `<div class="panel lbsec">${h}<p class="mute">${kind === 'week' ? `Nobody has defeated a monster with ${EL[weekEl()].n} cards yet this week.` : 'No collectors ranked yet.'}</p></div>`;
    const top = d.top.slice(0, 3);
    const podium = `<div class="podium">${[1, 0, 2]

      .map(i => {
        if (!top[i]) return '<div></div>'; // keeps #1 in the middle
        const r = top[i],
          pl = Math.min(r.rank, 3);
        return `<div class="pod p${pl} ${r.me ? 'me' : ''}" style="--i:${i}"><div class="medal">${r.rank}</div><b${r.name.length > 11 ? ' class="lng"' : ''}>${esc(r.name)}${r.asc ? ` <span class="ascmk">✦${r.asc}</span>` : ''}${r.me ? ' (you)' : ''}</b>${titleHTML(r.title)}<span>${val(kind, r)}</span><i style="height:${Math.round(hs[pl - 1] * (kind === 'score' ? 1.4 : 1))}px"></i></div>`;
      })
      .join('')}</div>`;
    const mine =
      d.me && !top.some(x => x.me)
        ? `<div class="lrow me" style="margin-top:12px"><span class="lrk">#${d.me.rank}</span><b>${esc(d.me.name)}${d.me.asc ? ` <span class="ascmk">✦${d.me.asc}</span>` : ''} (you)</b><span class="lv">${val(kind, d.me)}</span></div>`
        : '';
    return `<div class="panel lbsec ${kind === 'score' ? 'lbbig' : ''}">${h}${podium}${mine}</div>`;
  };
  return (
    head +
    weekHTML('lb') +
    `<div class="lbgrid">${[...LBK, ['week', `${EL[weekEl()].n} Week challenge`]].map(board).join('')}</div>`
  );
}

// Updates: release notes, newest first (the list lives in data.js)
function vUpdates() {
  return (
    `<div class="vh"><h2>Updates</h2></div>` +
    (LANG === 'tr' ? '<p class="mute" data-nt>Güncelleme notları İngilizce yazılmıştır.</p>' : '') +
    UPDATES.map(
      (u, i, all) =>
        (u.v.split('.')[0] !== (all[i - 1] || { v: '' }).v.split('.')[0]
          ? `<div class="uera v${u.v.split('.')[0]}"><span>Version ${u.v.split('.')[0]}</span></div>`
          : '') +
        `<article class="panel upd v${u.v.split('.')[0]}" style="--i:${i}" data-nt>
        <div class="uhead"><span class="uver">v${u.v}</span><h3>${u.title}</h3><time datetime="${u.date}">${new Date(u.date).toLocaleDateString(LANG === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</time></div>
        <p class="mute">${u.intro}</p>
        ${u.groups.map(([h, items]) => `<h4>${h}</h4><ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>`).join('')}
      </article>`,
    ).join('')
  );
}

function render(anim) {
  if (!S) return;
  header();
  // an Arena round is being played back: a redraw would cut it short
  if (anim !== true && typeof arHold === 'function' && arHold()) return;
  if (anim !== true && typeof wbHold === 'function' && wbHold()) return;
  const v = $('#view');
  // keep the cursor where it was if a redraw happens while typing (chat, friend code…)
  const fe = document.activeElement,
    fid = fe && fe.id && v.contains(fe) ? fe.id : null,
    fsel = fid && fe.selectionStart != null ? [fe.selectionStart, fe.selectionEnd] : null;
  v.innerHTML =
    subNav(view, header.bd || {}) +
    (
      {
        col: vCol,
        packs: vPacks,
        duel: vDuel,
        quests: vQuests,
        market: vMarket,
        forge: vForge,
        asc: vAscend,
        profile: vProfile,
        settings: vSettings,
        help: vHelp,
        lore: vLore,
        wb: vWB,
        lb: vLb,
        friends: vFriends,
        chat: vChat,
        create: vCreate,
        cosm: vCosm,
        updates: vUpdates,
      }[view] || vCol
    )();
  // opening these pages refreshes them in the background ('data' redraws after a load don't)
  if (view === 'lb' && anim === true) setTimeout(() => loadLb(), 0);
  if (view === 'friends' && anim === true && FR.data) setTimeout(() => loadFriends(), 0);
  if (view === 'create' && anim === true && CR.data) setTimeout(() => loadCreators(), 0);
  if (view === 'packs' && anim === true && OFR.data) setTimeout(() => loadOffers(), 0);
  // Opening a page slides it in ('anim'); data that arrives afterwards only slides in its rows ('listin').
  // Plain redraws (a coin tick, a refresh with no changes) don't animate at all.
  v.classList.remove('anim', 'listin');
  if (anim) {
    void v.offsetWidth;
    v.classList.add(...(anim === true ? ['anim', 'listin'] : ['listin']));
    clearTimeout(render.t);
    render.t = setTimeout(() => v.classList.remove('anim', 'listin'), 1600);
  }
  // pages that open with their pieces one after another: each piece gets its place in the line (--k)
  if (anim)
    $$(
      '#view .dglist > *, #view .hsteps > *, #view .hchips > *, #view .hlist > *, #view .sgrid > *, #view .wbhow > *, #view .perks > *, #view .crform > *, #view .ascpg > *',
    ).forEach(el => el.style.setProperty('--k', Math.min([...el.parentNode.children].indexOf(el), 16)));
  if (view === 'friends') fitBadges();
  if (view === 'col' && anim === true) {
    const c = $('.cu');
    c && countUp(c, +c.dataset.to, 150, 800);
  }
  if (fid) {
    const ne = document.getElementById(fid);
    if (ne) {
      ne.focus({ preventScroll: true });
      if (fsel) ne.setSelectionRange(fsel[0], fsel[1]);
    }
  }
}

function detail(id, v) {
  const c = CARDS[id - 1],
    cs = sorted(id),
    E = EL[c.el],
    k = kept(id),
    b = (v != null && cs.find(x => (x.v || 0) === v)) || cs[0],
    shownV = v != null && cs.some(x => (x.v || 0) === v) ? v : showCopy(id).v;
  modal(`<div class="det"><div><div class="tilt">${cardHTML(c, b.g, shownV)}</div></div><div><span class="mute">${SETS[c.set].n} ${cnoV(c, shownV)} · ${elName(c)}${c.el2 ? ' Fusion' : ''} · <span class="r${c.r}" style="color:var(--rc);font-weight:800">${RAR[c.ri].n}</span></span><h2>${c.name}</h2>
  <div class="slab"><span>Grade ${b.g}</span><span>${tier(b.g)}</span></div>
  ${fodder(id).length && cs[0].g < 100 ? `<button class="upbtn" data-a="upfrom" data-v="${id}">Upgrade in the Grade Forge · ${Math.round(upOdds(cs[0].g) * 100)}%</button>` : ''}
  <div class="kv"><span>Attack</span><span>${c.atk}</span><span>Health</span><span>${c.hp}</span>${c.ri === 0 ? `<span>Delve power</span><span>⚔ ${dvPow({ id, g: b.g })} · ♥ ${dvHeroHP({ g: b.g })}</span>` : ''}<span>Strong against</span><span>${els(
    c,
  )
    .map(e => EL[BEATS[e]].n)
    .join(
      ' and ',
    )}</span>${isMyth(c) ? `<span>Mythic skill</span><span>${MYTH_SK[c.el]} (+50%)</span>` : ''}<span>Score contribution</span><span>${fmt(RAR[c.ri].pts * SETS[c.set].pts * (0.4 + (0.6 * b.g) / 100))}</span></div>
  <p class="flv">${c.fl}</p><b>Your copies (${cs.length})</b>
  <div class="cps">${cs.map((x, i) => `<div class="cp"><span>${x.v ? `<b class="vtag ${x.v === 2 ? 'alt' : ''}">${VAR[x.v]}</b> ` : ''}Grade <b>${x.g}</b> · ${tier(x.g)}</span>${k.has(x.u) ? '<span class="chip" style="min-height:30px">Kept in binder</span>' : `<button data-a="sellc" data-v="${id}:${x.u}">Sell · ${fmt(sellValue(c, x.g, x.v))}</button>`}</div>`).join('')}</div></div></div>`);
  const t = $('.tilt');
  t.addEventListener('pointermove', e => {
    const r = t.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5;
    t.style.transform = `perspective(700px) rotateY(${x * 22}deg) rotateX(${-y * 22}deg) scale(1.03)`;
  });
  t.addEventListener('pointerleave', () => (t.style.transform = ''));
}

async function sell(list) {
  if (ONLINE()) {
    const res = await act('cd_sell', { p_ids: list.map(o => o.x.u) });
    if (res) toast(`Sold ${res.sold} card${res.sold > 1 ? 's' : ''} for ${fmt(res.coins)} coins`);
    return !!res;
  }
  let coins = 0;
  for (const { c, x } of list) {
    S.cards[c.id] = copies(c.id).filter(y => y.u !== x.u);
    coins += sellValue(c, x.g, x.v);
  }
  S.coins += coins;
  S.stats.sold += list.length;
  S.stats.earned += coins;
  qev('sell', { n: list.length, coins });
  save();
  toast(`Sold ${list.length} card${list.length > 1 ? 's' : ''} for ${fmt(coins)} coins`);
}
const outAll = (sel, fn) => {
  const r = $$(sel);
  r.forEach((e, i) => {
    e.style.animationDelay = Math.min(i, 12) * 30 + 'ms';
    e.classList.add('out');
  });
  setTimeout(fn, r.length ? Math.min(r.length, 12) * 30 + 300 : 0);
};
