// Player actions, event wiring and start-up.
'use strict';

const A = {
  menu: () => openMenu(),
  lbk: () => loadLb(),
  menuclose: () => closeMenu(),
  nav: v => {
    closeMenu();
    view = v;
    armReset = false;
    if (v === 'friends') FR.tr = null;
    render(true);
    scrollTo(0, 0);
  },
  crbinder: () => {
    F.set = 'cr';
    A.nav('col');
  },
  cset: v => {
    F.set = v === 'cr' ? 'cr' : +v;
    if (F.set === 'cr' && ONLINE() && !CR.data) loadCreators();
    render(true);
  },
  pset: v => {
    pset = +v;
    render(true);
  },
  open: v => openPack(v),
  buyopen: v => buyOpen(v),
  crpack: () => openCreatorPack(),
  openall: v => openAll(v),
  buy: v => buyMany(v),
  // Binder filters (game dropdown): "field|value"
  fset: v => {
    const [k, val] = String(v).split('|');
    F[k] = val;
    render(true);
  },
  pqm: v => pqSet(v, pqOf(v) - 1),
  pqp: v => pqSet(v, pqOf(v) + 1),
  pqmax: v => pqSet(v, Math.max(1, pqAfford(v))),
  free: v => claimFree(v),
  card: v => detail(...String(v).split(':').map(Number)),
  vmiss: v => {
    const [id, k] = v.split(':').map(Number),
      c = CARDS[id - 1];
    toast(
      `${VAR[k]} ${cnoV(c, k)} undiscovered · ${SETS[c.set].n} ${RAR[c.ri].n} pulls can come out as ${VAR[k]}, or find it in the ${SETS[c.set].n} ${VAR[k]} Pack`,
    );
  },
  miss: v => {
    const c = CARDS[v - 1];
    toast(`${cno(c)} undiscovered · ${RAR[c.ri].n} ${EL[c.el].n} card`);
  },
  sellc: (v, b) => {
    const [id, u] = v.split(':').map(Number),
      c = CARDS[id - 1],
      cs = sorted(id);
    if (cs.length < 2 || kept(id).has(u)) return;
    const go = async () => {
      await sell([{ c, x: cs.find(y => y.u === u) }]);
      if (!$('#modal').classList.contains('hide')) copies(id).length > 1 ? detail(id) : closeModal();
      render();
    };
    const row = b.closest('.row');
    if (row) {
      row.classList.add('out');
      setTimeout(go, 300);
    } else go();
  },
  frpg: v => {
    FR.pg = +v;
    render();
    $('.frpager')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  mkpg: v => {
    MK.pg = +v;
    render();
    $('.pager')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  sellall: () => {
    // Holo and Alt Art copies are only ever sold one by one
    const d = dupes().filter(x => !x.x.v);
    if (d.length)
      outAll('.row:not(.var)', async () => {
        await sell(d);
        MK.pg = 0;
        render();
      });
  },
  // Holo and Alt Art copies beyond the best of each kind; the second tap confirms
  online: () => onlineList(),
  sellvar: (v, b) => {
    const d = dupes().filter(x => x.x.v);
    if (!d.length) return;
    if (!b.dataset.ok) {
      b.dataset.ok = '1';
      b.classList.add('confirm');
      b.textContent = `Tap again to sell ${d.length} Holo & Alt Art`;
      return setTimeout(() => b.isConnected && render(), 3500);
    }
    outAll('.row.var', async () => {
      await sell(d);
      MK.pg = 0;
      render();
    });
  },
  sellcu: async () => {
    const d = dupes().filter(x => x.c.ri <= 1 && !x.x.v);
    if (d.length) {
      await sell(d);
      render();
    }
  },
  claimq: async (v, b) => {
    const q = S.quests[v];
    if (!q || q.p < q.n) return;
    if (ONLINE()) {
      if (BUSY) return;
      return claimChoice('Quest complete', q.rw, async ad => {
        const el = $$('.q')[v];
        el && el.classList.add('pop');
        burst(b, '#ffcf4a', 12);
        const res = await act('cd_claim_quest', { p_slot: q.slot, p_ad: ad });
        render();
        if (res) toast('Reward: ' + rwTxt(res.reward));
      });
    }
    b.closest('.q').classList.add('pop');
    burst(b, '#ffcf4a', 12);
    setTimeout(() => {
      give(q.rw);
      S.quests.splice(v, 1, newQuest());
      save();
      render();
      toast('Reward: ' + rwTxt(q.rw));
    }, 400);
  },
  claimall: async (v, b) => {
    const done = S.quests.filter(q => q.p >= q.n);
    if (done.length < 2 || BUSY) return;
    $$('.q.done').forEach(el => el.classList.add('pop'));
    burst(b, '#ffcf4a', 18);
    const tot = {};
    const add = rw => Object.keys(rw).forEach(k => (tot[k] = (tot[k] || 0) + rw[k]));
    if (ONLINE()) {
      b.disabled = true;
      for (const slot of done.map(q => q.slot)) {
        const res = await act('cd_claim_quest', { p_slot: slot, p_ad: false });
        if (!res) break;
        add(res.reward || {});
      }
      render();
    } else {
      await new Promise(r => setTimeout(r, 400));
      for (const q of done) {
        give(q.rw);
        add(q.rw);
        S.quests.splice(S.quests.indexOf(q), 1, newQuest());
      }
      save();
      render();
    }
    if (Object.keys(tot).length) toast('Rewards: ' + rwTxt(tot));
  },
  reroll: async (v, b) => {
    if (S.coins < REROLL) return;
    if (ONLINE()) {
      if (BUSY) return;
      b.closest('.q').classList.add('pop');
      await act('cd_reroll_quest', { p_slot: S.quests[v].slot });
      render();
      return;
    }
    S.coins -= REROLL;
    b.closest('.q').classList.add('pop');
    setTimeout(() => {
      S.quests.splice(v, 1, newQuest());
      save();
      render();
    }, 350);
  },
  ms: async (v, b) => {
    const [si, n] = v.split(':').map(Number),
      m = MS.find(x => x.n === n),
      k = pre(si) + 'm' + n;
    if (!m || uniqIn(si) < n || S.claimed.includes(k)) return;
    if (ONLINE())
      return claimChoice(`${n} cards collected`, msRw(m, si), async ad => {
        burst(b, '#ffcf4a', 18);
        const res = await act('cd_claim_milestone', { p_set: si, p_n: n, p_ad: ad });
        if (res) {
          render();
          toast('Milestone: ' + rwTxt(res.reward));
        }
      });
    burst(b, '#ffcf4a', 18);
    S.claimed.push(k);
    const rw = msRw(m, si);
    give(rw);
    save();
    setTimeout(() => {
      render();
      toast('Milestone: ' + rwTxt(rw));
    }, 350);
  },
  eset: async (v, b) => {
    const [s, k] = v.split(':'),
      si = +s,
      key = pre(si) + 'e' + k;
    if (!setDone(si, k) || S.claimed.includes(key)) return;
    if (ONLINE())
      return claimChoice(`${EL[k].n} set complete`, setRw(si), async ad => {
        burst(b, EL[k].c1, 18);
        const res = await act('cd_claim_element_set', { p_set: si, p_el: k, p_ad: ad });
        if (res) {
          render();
          toast(`${EL[k].n} set complete: ${rwTxt(res.reward)}`);
        }
      });
    burst(b, EL[k].c1, 18);
    S.claimed.push(key);
    const rw = setRw(si);
    give(rw);
    save();
    setTimeout(() => {
      render();
      toast(`${EL[k].n} set complete: ${rwTxt(rw)}`);
    }, 350);
  },
  close: () => closeModal(),
  dvatk: () => dvAct(null),
  dvsk: v => dvAct(+v),
  dvpick: v => dvPick(v),
  dvbest: () => dvBest(),
  dvgo: () => dvGo(),
  dvreset: () => dvReset(),
  dvboon: v => dvBoon(v),
  dvoffer: () => dvOfferShow(),
  dvleave: () => dvLeave(false),
  dvquit: () => dvQuit(),
  dvgiveup: () => dvLeave(true),
  dvbuy: v => dvBuy(v),
  dvshopx: () => dvShopLeave(),
  dvshop: () => dvShopShow(),
  // the next move, picked straight from the dice window
  dvnext: v => {
    DV.next = v;
    closeModal();
  },
  dvdown: () => dvDown(),
  revall: () => skipReveal(),
  frload: () => loadFriends(),
  fradd: () => addFriend(),
  frok: v => acceptFriend(v),
  frno: v => removeFriend(v, 'decline'),
  frcancel: v => removeFriend(v, 'cancel'),
  frrm: v => removeFriend(v, 'friend'),
  frcopy: v => copyFriend(v),
  trade: v => startTrade(v),
  trback: () => {
    FR.tr = null;
    render(true);
  },
  trside: v => tradeSide(v),
  trset: v => tradeSet(v),
  trfilter: () => tradeFilter(),
  trpick: v => tradePick(v),
  trun: v => tradeUnpick(v),
  trsend: () => sendTrade(),
  trok: v => acceptTrade(v),
  trno: v => friendAct('cd_trade_remove', { p_id: +v }, () => 'Trade offer closed'),
  ascpick: v => {
    ASC.pick = v;
    ASC.armed = false;
    render();
  },
  ascgo: () => ascGo(),
  ascrr: () => ascReroll(),
  adclaim: v => adClaim(v),
  adfree: () => adFreePack(),

  chatroom: v => chatOpen(v),
  delaccask: () => deleteAccountModal(),
  chatmenu: v => chatMenu(v),
  chatreport: v => chatReport(v),
  chatblock: v => chatBlock(v),
  blocked: () => blockedModal(),
  unblock: v => unblock(v),
  wfilter: (v, el) => setFilter(el.checked),
  zoom: v => {
    const z = ZOOMS.includes(+v) ? +v : 1;
    try {
      localStorage.setItem('cd_zoom', z);
    } catch (_) {}
    applyZoom(z);
    if (view === 'settings') render(true); // the zoom dropdown shows the new level
  },
  bdunowned: (v, el) => {
    BD_UNOWNED = el.checked;
    const p = el.closest('.badges');
    if (p) p.outerHTML = badgesHTML();
  },
  delacc: () => deleteAccount(),
  retryonline: () => {
    if (navigator.onLine) {
      showOffline(false);
      if (ONLINE()) refresh();
    } else toast('Still offline. Check your connection.');
  },
  haptics: (v, el) => setHaptics(el.checked),
  buyoffer: v => buyOffer(v),
  costab: v => {
    CSH.tab = v;
    render(true);
  },
  cosbuy: v => cosBuy(v),
  coson: v => cosEquip(v.slice(0, 2), v),
  cosoff: v => cosEquip(v, null),
  wnall: () => {
    $('#modal').classList.add('hide');
    A.nav('updates');
  },
  xmas: (v, el) => {
    try {
      localStorage.setItem('cd_xmas', el.checked ? '1' : '0');
    } catch (_) {}
    applyXmas();
  },
  chatsend: () => chatSend(),
  chatdel: v => chatDelete(v),
  upsel: v => upPick(v),
  uppg: v => {
    UP.pg = +v;
    render();
    $('.uppager')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  upgo: () => upGo(),
  upmode: v => upMode(v),
  upfrom: v => {
    closeModal();
    view = 'forge';
    UP.sel = +v;
    UP.last = null;
    render(true);
    window.scrollTo(0, 0);
  },
  crload: () => loadCreators(),
  crsubmit: () => crSubmit(),
  crvote: v => crVote(v),
  crrep: v => crReport(v),
  crdel: v => crDelete(v),
  crrestore: v => crRestore(v),
  testsnd: () => {
    sfx.swipe();
    setTimeout(() => sfx.chime(4), 250);
  },
  ddtoggle: (v, b) => {
    const d = b.closest('.mdd'),
      open = !d.classList.contains('open');
    ddClose(d);
    d.classList.toggle('open', open);
    b.setAttribute('aria-expanded', String(open));
    if (open) d.querySelector('.mddl .on')?.scrollIntoView({ block: 'nearest' });
  },
  mgtab: v => {
    SW.tab = v;
    render(true);
  },
  helpgo: v => helpGo(v),
  arpick: v => arToggle(v),
  arauto: () => arAuto(),
  arjoin: () => arJoin(),
  arcancel: () => arCall('cd_arena_cancel'),
  arsel: v => arSel(v),
  arskip: () => arSkip(),
  wbpick: v => wbToggle(v),
  wbauto: () => wbAuto(),
  wbjoin: () => wbCall('cd_wb_join', { p_cards: WB.pick }),
  wbpg: v => {
    WB.pg = Math.max(0, +v);
    render();
  },
  wbhit: v => wbStrike(v, false),
  wbbrace: () => wbBrace(),
  wbsk: v => wbStrike(v, true),
  artgt: v => arTarget(v),
  arpg: v => {
    AR.pg = Math.max(0, +v);
    render();
  },
  arleave: () => arCall('cd_arena_leave'),
  aragain: async () => {
    if (await arCall('cd_arena_leave')) arJoin();
  },
  arquit: async b => {
    if (!AR.quit) {
      AR.quit = true;
      toast('Tap Leave again to leave. A bot takes your seat and it counts as a loss.');
      setTimeout(() => (AR.quit = false), 4000);
      return;
    }
    AR.quit = false;
    await arCall('cd_arena_leave');
  },
  pfedit: () => pfOpen(),
  pfav: v => pfPick('av', v),
  pffr: v => pfPick('fr', v),
  pfsave: () => pfSave(),
  upqp: v => upQ(v, 1),
  upqm: v => upQ(v, -1),
  upqmax: () => upQMax(),
  upqclr: () => {
    UP.q = {};
    render();
  },
  upbatch: () => upBatch(),
  bmstart: () => bmStart(),
  bmin: v => bmIn(v),
  bmout: v => bmOut(v),
  bmfinish: () => bmFinish(),
  reset: async () => {
    if (!armReset) {
      armReset = true;
      render();
      return;
    }
    armReset = false;
    Object.assign(DV, { party: null, map: null, fight: null, over: null, offer: null, shop: false });
    if (ONLINE()) {
      if (await act('cd_reset_progress')) {
        view = 'col';
        shownCoins = null;
        render(true);
        toast('Progress reset');
      }
      return;
    }
    // keep what a reset never takes: one-time badges and the profile with its unlocked pictures and frames
    const old = S,
      badges = Object.fromEntries(Object.entries(old.badges || {}).filter(([k]) => KEEP_BADGES.includes(k)));
    fresh(old.name);
    Object.assign(S, {
      badges,
      avatar: old.avatar,
      frame: old.frame,
      bio: old.bio,
      cosOwn: old.cosOwn,
      sleeve: old.sleeve,
      bindBg: old.bindBg,
      title: old.title,
    });
    save();
    view = 'col';
    shownCoins = null;
    render(true);
    toast('Progress reset');
  },
  switch: () => {
    save();
    S = null;
    showStart();
  },
  lang: v => setLang(v),
  logout: async () => {
    try {
      presenceLeave();
      chatLeave();
      // only this window or device: the same account stays logged in everywhere else
      CLOUD.user = null;
      await CLOUD.sb.auth.signOut({ scope: 'local' });
    } catch (e) {}
    CLOUD.user = null;
    S = null;
    showStart();
    setAuthMode('login');
    aMsg('', 'You are logged out.');
  },
  atab: v => setAuthMode(v),
  forgot: async () => {
    const em = $('#aemail').value.trim();
    if (!em) {
      aMsg('Enter your email above, then tap Forgot password.');
      return;
    }
    aMsg('', 'Sending…');
    const { error } = await CLOUD.sb.auth.resetPasswordForEmail(em, {
      redirectTo: location.origin + location.pathname,
    });
    error ? aMsg(authErrText(error)) : aMsg('', 'If that email has an account, a reset link is on its way.');
  },
  cont: () => {
    let n;
    try {
      n = localStorage.getItem('aeth:last');
    } catch (e) {}
    const s = n && load(n);
    if (s) {
      S = s;
      enter();
    }
  },
};

document.addEventListener('click', e => {
  if (!e.target.closest('.mdd .mddb')) ddClose();
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a;
  if (a === 'close' && b.id === 'modal' && e.target !== b) return;
  A[a]?.(b.dataset.v, b);
});
document.addEventListener('input', e => {
  if (e.target.dataset?.cr === 'name') return void (CR.name = e.target.value);
  if (e.target.dataset?.fr === 'code') return void (FR.code = e.target.value);
  if (e.target.dataset?.tr) return tradeCoins(e.target.dataset.tr, e.target.value);
  // a pack's quantity box: remember it as it's typed, redraw the buttons when it's done (change, below)
  if (e.target.dataset?.pq)
    return void (PQ[e.target.dataset.pq] = Math.max(1, Math.min(BUY_MAX, Math.floor(+e.target.value) || 1)));
  const k = e.target.dataset?.vol;
  if (!k) return;
  const v = +e.target.value;
  setVol(k, v / 100);
  const o = $('#' + e.target.id + '-v');
  if (o) o.textContent = v + '%';
});
document.addEventListener('change', e => {
  if (e.target.dataset?.pq) return pqSet(e.target.dataset.pq, e.target.value);
  const f = e.target.dataset?.f;
  if (f) {
    F[f] = e.target.value;
    render(true);
  }
});
document.addEventListener('change', e => {
  if (e.target.matches && e.target.matches('[data-crfile]')) crPickFile(e.target);
  // the phone dropdowns that stand in for tab rows
  const sel = e.target.dataset?.sel;
  if (sel && A[sel]) A[sel](e.target.value, e.target);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('.mdd.open')) return ddClose();
  if (e.key === 'Enter' && e.target.id === 'frcode') {
    e.preventDefault();
    return addFriend();
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'onl') {
    e.preventDefault();
    return onlineList();
  }
  if (e.key === 'Escape' && !$('#drawer').classList.contains('hide')) {
    closeMenu();
    $('#mbtn').focus();
    return;
  }
  if ($('#modal').classList.contains('hide')) return;
  if (e.key === 'Escape') closeModal();
  else if (RV && (e.key === 'ArrowUp' || e.key === ' ')) {
    e.preventDefault();
    nextCard();
  }
});

$('#sf').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#pname').value.trim().replace(/\s+/g, ' ');
  if (n.length < 2) {
    $('#serr').textContent = 'Pick a name with at least 2 characters.';
    return;
  }
  const s = load(n);
  if (s) {
    S = s;
    toast(`Welcome back, ${n}`);
  } else {
    fresh(n);
    save();
    toast(`Welcome, ${n}. Your first packs are waiting.`);
    view = 'packs';
  }
  enter();
});

$('#af').addEventListener('submit', async e => {
  e.preventDefault();
  if (!CLOUD.sb) return;
  const em = $('#aemail').value.trim(),
    pw = $('#apass').value,
    b = $('#asub');
  if (AUTHMODE === 'reg') {
    const nm = $('#aname').value.trim().replace(/\s+/g, ' ');
    if (nm.length < 2) {
      aMsg('Pick a collector name with at least 2 characters.');
      return;
    }
    if (pw.length < 8) {
      aMsg('Use at least 8 characters for your password.');
      return;
    }
    b.disabled = true;
    // collector names are unique: check before making the account (if the check can't run, the server still
    // adds a number to a name that is taken)
    try {
      const { data: free, error: ne } = await CLOUD.sb.rpc('cd_name_free', { p_name: nm });
      if (!ne && free === false) {
        b.disabled = false;
        aMsg('That collector name is taken. Pick another one.');
        return;
      }
    } catch (e) {}
    aMsg('', 'Creating your account…');
    const { data, error } = await CLOUD.sb.auth.signUp({
      email: em,
      password: pw,
      options: { data: { name: nm }, emailRedirectTo: location.origin + location.pathname },
    });
    b.disabled = false;
    if (error) {
      aMsg(authErrText(error));
      return;
    }
    if (data.session) {
      $('#apass').value = '';
      await signedIn(data.session.user);
    } else {
      setAuthMode('login');
      aMsg('', 'Almost done! Check your email for a confirmation link, then log in here.');
    }
  } else {
    b.disabled = true;
    aMsg('', 'Logging in…');
    const { data, error } = await CLOUD.sb.auth.signInWithPassword({ email: em, password: pw });
    b.disabled = false;
    if (error) {
      aMsg(authErrText(error));
      return;
    }
    $('#apass').value = '';
    await signedIn(data.user);
  }
});
$('#npf').addEventListener('submit', async e => {
  e.preventDefault();
  const pw = $('#npass').value;
  if (pw.length < 8) {
    $('#serr').textContent = 'Use at least 8 characters.';
    return;
  }
  const { data, error } = await CLOUD.sb.auth.updateUser({ password: pw });
  if (error) {
    $('#serr').textContent = authErrText(error);
    return;
  }
  $('#npass').value = '';
  try {
    history.replaceState(null, '', location.pathname);
  } catch (_) {}
  $('#npf').classList.add('hide');
  toast('Password updated');
  await signedIn(data.user);
});
document.addEventListener('visibilitychange', () => {
  if (!CLOUD.user) return;
  if (!document.hidden) refresh();
});
function showStart() {
  document.body.classList.remove('playing');
  $('#game').classList.add('hide');
  closeMenu();
  $('#start').classList.remove('hide');
  $('#modal').classList.add('hide');
  $('#fan').innerHTML = cardHTML(CARDS[46], 97) + cardHTML(CARDS[99], 100) + cardHTML(CARDS[47], 95);
  if (CLOUD.on) {
    $('#sf').classList.add('hide');
    $('#cont').classList.add('hide');
    $('#auth').classList.remove('hide');
    $('#npf').classList.add('hide');
    return;
  }
  let n = null;
  try {
    n = localStorage.getItem('aeth:last');
  } catch (e) {}
  const c = $('#cont');
  if (n && load(n)) {
    c.textContent = `Continue as ${n}`;
    c.classList.remove('hide');
  } else c.classList.add('hide');
}
function enter() {
  if (!ONLINE()) migrate();
  shownCoins = null;
  shownScore = null;
  $('#start').classList.add('hide');
  $('#game').classList.remove('hide');
  document.body.classList.add('playing');
  let away = 0;
  if (!ONLINE()) {
    away = collectLocal();
    checkUnlock();
    save();
  }
  render(true);
  if (away) setTimeout(() => showIncome(away, true), 600);
  else setTimeout(whatsNew, 900);
}

// v8.0: Updates left the menu. Instead, the first time a player opens a new version, a short "What's new" window
// shows the newest Updates entry once (brand-new players and the first visit after v8.0 skip it). The full list stays under Settings > About.
function whatsNew() {
  const u = UPDATES[0];
  let seen = null;
  try {
    seen = localStorage.getItem('cd_seen_ver');
    localStorage.setItem('cd_seen_ver', CONFIG.version);
  } catch (_) {
    return;
  }
  // no version seen yet (a new player, or the first visit since this window existed): remember it, show nothing
  if (!u || !seen || seen === CONFIG.version) return;
  if (!$('#modal').classList.contains('hide')) return;
  modal(`<div class="wnew" data-nt><span class="uver">v${u.v}</span><h2>What's new: ${u.title}</h2><p class="mute">${u.intro}</p>
  <ul>${u.groups.map(([h]) => `<li>${h}</li>`).join('')}</ul>
  <div class="ract"><button class="pri" data-a="close">Got it</button><button data-a="wnall">See all updates</button></div></div>`);
}

let wasReady = null;
setInterval(() => {
  if (!S || view !== 'packs' || !$('#modal').classList.contains('hide')) return;
  // redraw when a timer runs out (its Claim button appears); otherwise just tick the countdowns
  const ready = freeReady();
  if (wasReady !== null && ready !== wasReady) {
    wasReady = ready;
    render();
    return;
  }
  wasReady = ready;
  $$('.frt').forEach(t => (t.textContent = tm((S[t.dataset.k] || 0) - Date.now())));
}, 1000);

applyXmas();
const hot = window.claude?.hot;
if (!CLOUD.on) hot?.snapshot?.(() => (S ? { S, view } : {}));
const boot = d => {
  if (d && d.S) {
    S = d.S;
    view = d.view || 'col';
    enter();
  } else showStart();
};
if (CLOUD.on) {
  showStart();
  cloudInit();
} else hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
