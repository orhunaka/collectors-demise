// Player state and game rules for offline play: collection queries, score, rewards, quests, saving.
'use strict';

let S = null,
  view = 'col',
  F = { set: 0, own: 'all', el: 'all', r: 'all', sort: 'num' },
  pset = 0,
  armReset = false,
  shownCoins = null,
  shownScore = null;

const copies = id => S.cards[id] || [];
const best = id => {
  const a = copies(id);
  return a.length ? Math.max(...a.map(x => x.g)) : null;
};
const uniqIn = si => setCards(si).filter(c => copies(c.id).length).length;
const uniq = () => CARDS.filter(c => copies(c.id).length).length;
const unlocked = si => si === 0 || uniqIn(si - 1) >= UNLOCK_AT;
// v6.1 a set's Holo and Alt Art packs: open once you own a normal copy of every one of its cards (no Ascension needed)
const normIn = si => setCards(si).filter(c => copies(c.id).some(x => !x.v)).length;
// v8.0: a set's Holo and Alt Art packs open together with the set
const varPackOk = si => unlocked(si);
// a mastered set's packs are retired: only sets still being collected sell packs (the server does the same)
const packOk = k =>
  unlocked(PACKS[k].set) && (!PACKS[k].var || varPackOk(PACKS[k].set)) && liveSets().includes(PACKS[k].set);
const sorted = id => [...copies(id)].sort((a, b) => b.g - a.g);
// The copy to show off: an Alt Art first, then a Holo, then the best grade
const showCopy = id => [...copies(id)].sort((a, b) => (b.v || 0) - (a.v || 0) || b.g - a.g)[0];
// Duplicates the Grade Forge may use up: never the best copy, never a Holo or Alt Art
// Holo (v 1) or Alt Art (v 2) found for a set's Epic, Legendary and Mythic cards: [found, total]
const varIn = (si, v) => {
  const cs = setCards(si).filter(c => c.ri >= 3);
  return [cs.filter(c => copies(c.id).some(x => x.v === v)).length, cs.length];
};
// The copies the binder keeps: the best of each version (regular, Holo, Alt Art)
const kept = id => {
  const k = new Set(),
    seen = new Set();
  for (const x of sorted(id))
    if (!seen.has(x.v || 0)) {
      seen.add(x.v || 0);
      k.add(x.u);
    }
  return k;
};
const fodder = id => {
  const k = kept(id);
  return sorted(id).filter(x => !x.v && !k.has(x.u));
};
// v8.0: every set's Holo and Alt Art can be found from the start, so the binder always has their slots
const vOn = si => true;
// v7.1.1: a set is mastered when every card is in the binder at Pristine 100, and every Epic, Legendary and Mythic
// as a Pristine 100 Holo and Alt Art too: its Binder page gets its own gold background
const setMastered = si => {
  const cs = setCards(si),
    p100 = (c, v) => copies(c.id).some(x => (x.v || 0) === v && x.g >= 100);
  return cs.length > 0 && cs.every(c => p100(c, 0) && (c.ri < 3 || (p100(c, 1) && p100(c, 2))));
};
// The sets packs and rewards still come from: unlocked and not mastered (every unlocked set once all are mastered)
const liveSets = () => {
  const u = SETS.map((_, si) => si).filter(unlocked),
    l = u.filter(si => !setMastered(si));
  return l.length ? l : u;
};
// Offline: unopened packs of a mastered set become the same packs of the newest set still being collected
function retirePacks() {
  const live = liveSets(),
    to = Math.max(...live);
  SETS.forEach((_, si) => {
    if (live.includes(si) || !unlocked(si)) return;
    TIERS.forEach(t => {
      const a = PK(si, t),
        b = PK(to, t);
      if ((S.packs[a] || 0) > 0) {
        S.packs[b] = (S.packs[b] || 0) + S.packs[a];
        S.packs[a] = 0;
      }
    });
  });
}
// Binder slots filled / total: regular versions, plus Holo and Alt Art when they are on
const binderN = si => {
  const cs = setCards(si);
  let n = cs.filter(c => copies(c.id).some(x => !x.v)).length,
    t = cs.length;
  if (vOn(si))
    for (const v of [1, 2]) {
      const [a, b] = varIn(si, v);
      n += a;
      t += b;
    }
  return [n, t];
};
function dupes() {
  const o = [];
  for (const c of CARDS) {
    const k = kept(c.id);
    sorted(c.id)
      .filter(x => !k.has(x.u))
      .forEach(x => o.push({ c, x }));
  }
  return o.sort((a, b) => value(b.c, b.x.g) - value(a.c, a.x.g));
}
const setDone = (si, k) =>
  setCards(si)
    .filter(c => c.el === k)
    .every(c => copies(c.id).length);
function scoreParts(si) {
  let base = 0,
    pr = 0,
    sets = 0;
  const st = SETS[si];
  for (const c of setCards(si)) {
    const b = best(c.id);
    if (b == null) continue;
    base += RAR[c.ri].pts * st.pts * (0.4 + (0.6 * b) / 100);
    // Pristine 100 adds half the card's points again (v8.0)
    if (b === 100) pr += 0.5 * RAR[c.ri].pts * st.pts;
  }
  // every Holo and Alt Art version is its own slot too: its best copy scores like a card (v7.0.1)
  let vr = 0,
    vpr = 0;
  for (const c of setCards(si))
    for (const v of [1, 2]) {
      const vs = copies(c.id).filter(x => (x.v || 0) === v);
      if (!vs.length) continue;
      const g = Math.max(...vs.map(x => x.g));
      vr += RAR[c.ri].pts * st.pts * (0.4 + (0.6 * g) / 100);
      if (g === 100) vpr += 0.5 * RAR[c.ri].pts * st.pts;
    }
  base += Math.round(vr);
  pr += vpr;
  for (const k of ELK) if (setDone(si, k)) sets += 150 * st.pts;
  const full = uniqIn(si) === setCards(si).length ? 1000 * st.pts : 0;
  // Perfect-set badge (every card at Pristine 100): a big bonus that stays once earned
  const perf = S.badges && S.badges['perf' + si] ? PERF_BONUS * st.pts : 0;
  base = Math.round(base);
  return { base, pr, sets, full, perf, total: Math.round(base + pr + sets + full + perf) };
}
// Cards and bonuses, before Ascension
const scoreBase = () => SETS.reduce((s, _, i) => s + scoreParts(i).total, 0);
// Every Ascension level adds 15% to the score (v8.0). Legacy is no longer banked; what was banked before stays.
const ascMult = () => 1 + 0.15 * ((S && S.asc) || 0);
const legacy = () => (S && S.legacy) || 0;
const score = () => Math.round(scoreBase() * ascMult()) + legacy();
function rank(sc) {
  let i = 0;
  RANKS.forEach((r, j) => {
    if (sc >= r[0]) i = j;
  });
  return { i, n: RANKS[i][1], next: RANKS[i + 1] };
}

const PN = k => PACKS[k].n;
function rwTxt(rw) {
  const a = [];
  if (rw.c) a.push(fmt(rw.c) + (LANG === 'tr' ? ' altın' : ' coins'));
  for (const k in PACKS) if (rw[k]) a.push(`${rw[k]}× ${PN(k)}`);
  return a.join(' + ');
}
function give(rw) {
  S.coins += rw.c || 0;
  for (const k in PACKS) S.packs[k] += rw[k] || 0;
}

// quests
// Quest rewards are deliberately small: a typical quest pays 20-40% of a Wanderer Pack.
const QRW = {
  open: q => ({ c: 30 * q.n }),
  openp: q => ({ c: 75 * q.n }),
  rar: q => ({ c: q.x === 3 ? 200 : 90 }),
  grade: q => ({ c: q.x === 95 ? 300 : q.x === 90 ? 125 : 60 }),
  sell: q => ({ c: 12 * q.n }),
  earn: q => ({ c: Math.round(q.n * 0.4) }),
  elem: q => ({ c: 25 * q.n }),
  newc: q => ({ c: 50 * q.n }),
  dg: q => ({ c: 25 * q.n }),
  ecl: q => ({ c: 50 * q.n }),
};
const QT = {
  open: () => {
    const n = ri(2, 4);
    return { t: 'open', n, txt: `Open ${n} packs` };
  },
  openp: () => {
    const n = ri(1, 2);
    return { t: 'openp', n, txt: `Open ${n} pack${n > 1 ? 's' : ''} above starter tier` };
  },
  rar: () => {
    const x = pick([2, 2, 3]);
    return { t: 'rar', n: 1, x, txt: `Pull a ${RAR[x].n} or better card` };
  },
  grade: () => {
    const x = pick([85, 90, 95]);
    return { t: 'grade', n: 1, x, txt: `Pull a card graded ${x} or higher` };
  },
  sell: () => {
    const n = ri(3, 8);
    return { t: 'sell', n, txt: `Sell ${n} duplicate cards` };
  },
  earn: () => {
    const n = pick([100, 200, 300]);
    return { t: 'earn', n, txt: `Earn ${n} coins from selling` };
  },
  elem: () => {
    const x = pick(ELK),
      n = ri(2, 4);
    return { t: 'elem', n, x, txt: `Pull ${n} ${EL[x].n} cards` };
  },
  newc: () => {
    const n = ri(1, 3);
    return { t: 'newc', n, txt: `Discover ${n} new card${n > 1 ? 's' : ''}` };
  },
  dg: () => {
    const n = ri(3, 8);
    return { t: 'dg', n, txt: `Defeat ${n} monsters in the Delve` };
  },
  ecl: () => {
    const n = ri(2, 4);
    return { t: 'ecl', n, txt: `Pull ${n} Eclipse cards` };
  },
};
const REROLL = 30;
function newQuest() {
  const act = S.quests.map(q => q.t);
  let ks = Object.keys(QT).filter(k => !act.includes(k));
  ks = ks.filter(
    k =>
      (k !== 'newc' || CARDS.length - uniq() >= 3) &&
      (k !== 'ecl' || unlocked(1)) &&
      (k !== 'dg' || CARDS.some(c => c.ri === 0 && copies(c.id).length)),
  );
  if (!ks.length) ks = ['open', 'sell'];
  const q = QT[pick(ks)]();
  q.rw = QRW[q.t](q);
  q.id = ++S.uid;
  q.p = 0;
  return q;
}
function qev(type, d) {
  for (const q of S.quests) {
    if (q.p >= q.n) continue;
    if (type === 'open') {
      if (q.t === 'open' || (q.t === 'openp' && d.tier !== 'basic')) q.p++;
    }
    if (type === 'pull') {
      if (q.t === 'rar' && d.c.ri >= q.x) q.p = 1;
      if (q.t === 'grade' && d.g >= q.x) q.p = 1;
      if (q.t === 'elem' && d.c.el === q.x) q.p++;
      if (q.t === 'newc' && d.isNew) q.p++;
      if (q.t === 'ecl' && d.c.set === 1) q.p++;
    }
    if (type === 'sell') {
      if (q.t === 'sell') q.p += d.n;
      if (q.t === 'earn') q.p += d.coins;
    }
    if (type === 'dg' && q.t === 'dg') q.p++;
    q.p = Math.min(q.p, q.n);
  }
}

function fresh(name) {
  S = {
    v: 2,
    name,
    coins: 500,
    packs: { basic: 2, premium: 1, elite: 0 },
    cards: {},
    quests: [],
    stats: { packs: 0, pulled: 0, sold: 0, earned: 0, best: null },
    claimed: [],
    freeAt: Date.now(),
    free2At: Date.now(),
    free3At: Date.now(),
    incomeAt: Date.now(),
    uid: 0,
  };
  migrate();
  return S;
}
function migrate() {
  if (S.eco !== 2) {
    (S.quests || []).forEach(q => {
      if (QRW[q.t]) q.rw = QRW[q.t](q);
    });
    S.eco = 2;
  }
  S.packs = S.packs || {};
  for (const k in PACKS) S.packs[k] = S.packs[k] || 0;
  // v6.2 older saves: the free Premium and Elite packs start ready
  S.free2At = S.free2At || Date.now();
  S.free3At = S.free3At || Date.now();
  S.stats = Object.assign({ packs: 0, pulled: 0, sold: 0, earned: 0, best: null }, S.stats);
  S.claimed = S.claimed || [];
  S.perks = S.perks || {};
  S.asc = S.asc || 0;
  S.legacy = S.legacy || 0;
  S.quests = S.quests || [];
  // v7.0: the Delve replaced the Dungeon; old Duel and Dungeon quests count Delve monsters, and Dungeon data goes
  S.quests.forEach(q => {
    if (q.t === 'duel') Object.assign(q, { t: 'dg', n: 4, p: 0, rw: { c: 100 } });
    if (q.t === 'dg') q.txt = `Defeat ${q.n} monsters in the Delve`;
  });
  if (S.dgo) delete S.dgo;
  for (const k of ['duel', 'dgc0', 'dgc1', 'dgc2']) if (S.badges) delete S.badges[k];
  for (const k of ['dgk', 'dgf', 'dgc', 'dgc0', 'dgc1', 'dgc2', 'dgr']) if (S.stats) delete S.stats[k];
  for (const c in S.cards) S.cards[c].forEach(x => x.u == null && (x.u = ++S.uid));
  while (S.quests.length < 5) S.quests.push(newQuest());
}
const key = n => 'aeth:' + n.toLowerCase();
function save() {
  if (CLOUD.user) return;
  awardLocal();
  retirePacks();
  try {
    localStorage.setItem(key(S.name), JSON.stringify(S));
    localStorage.setItem('aeth:last', S.name);
  } catch (e) {}
}
function load(n) {
  try {
    const t = localStorage.getItem(key(n));
    return t ? JSON.parse(t) : null;
  } catch (e) {
    return null;
  }
}
function checkUnlock() {
  SETS.forEach((st, si) => {
    if (si && unlocked(si) && !S.claimed.includes('u' + si)) {
      S.claimed.push('u' + si);
      S.packs[PK(si, 'basic')]++;
      save();
      setTimeout(() => toast(`${st.n} set unlocked! A free ${PACKS[PK(si, 'basic')].n} is waiting.`), 300);
    }
  });
}
