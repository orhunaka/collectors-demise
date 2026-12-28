// The Dungeon (v5.0): a roguelike run of 10 floors with a party of 5 cards from your binder.
// Floors 1-9 offer 2-3 paths (monsters, treasure, shrine, event); floor 10 is the boss of the week.
// Online, every roll happens on the server (cd_dg_*); offline, the same rules run here.
'use strict';

const DG_TIERS = ['Normal', 'Nightmare', 'Abyss'];
// Past Abyss the tiers never end: Abyss II, III, ...
const ROMAN = n =>
  [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ].reduce((s, [v, l]) => {
    while (n >= v) {
      s += l;
      n -= v;
    }
    return s;
  }, '');
const tierName = t => (t < 2 ? DG_TIERS[t] : t === 2 ? 'Abyss' : `Abyss ${ROMAN(t - 1)}`);
// Party budget: a card costs its rarity + 1 (Common 1 ... Mythic 6), and each tier has a rarity ceiling
const dgCost = x => dgCard(x).ri + 1;
const dgBudget = t => (t === 0 ? 16 : t === 1 ? 21 : 26);
const dgMaxR = t => (t === 0 ? 3 : t === 1 ? 4 : 5);
const dgOff = t => (t <= 2 ? 17 * t : 34 + 2 * (t - 2));
const dgMult = t => 1 + Math.min(t, 2) + 0.25 * Math.max(t - 2, 0);
const DG_HP = [2, 2, 3, 3, 4, 4];
const DG_KEY = 400;
const DG_ELS = ['ember', 'tide', 'grove', 'storm', 'stone', 'void'];
const FOE_N = {
  ember: ['Cinder Imp', 'Ash Hound', 'Pyre Wraith'],
  tide: ['Brine Lurker', 'Drowned Knight', 'Riptide Eel'],
  grove: ['Thorn Crawler', 'Rotbark Brute', 'Spore Mother'],
  storm: ['Spark Fiend', 'Gale Harpy', 'Tempest Hound'],
  stone: ['Gravel Mite', 'Rubble Golem', 'Cave Troll'],
  void: ['Hollow Shade', 'Rift Leech', 'Null Watcher'],
};
const BOSS_N = {
  ember: 'Pyrelord Vashk',
  tide: 'The Drowned Queen',
  grove: 'The Rotting Crown',
  storm: 'Stormcaller Ixa',
  stone: 'Mountain King Orr',
  void: 'The Hollow King',
};
// the element that beats this one
const counterEl = el => Object.keys(BEATS).find(k => BEATS[k] === el);
const DG_RULE = {
  ward: el => `Warded: your ${EL[counterEl(el)].n} cards deal no damage to it`,
  rage: () => 'Rage: it gains +1 power after every clash',
  thorns: () => 'Thorns: beating it by less than 6 still costs your card 1 HP',
};
const PATH = {
  m: ['⚔️', 'Monsters', 'Fight for coins'],
  t: ['💰', 'Treasure', 'Coins, maybe a pack'],
  s: ['✨', 'Shrine', 'A blessing for this run'],
  e: ['❓', 'Event', 'A choice with a risk'],
};

const dgWeek = () => Math.floor((Date.now() / 1000 + 259200) / 604800);
const dgBoss = () => ({ el: DG_ELS[dgWeek() % 6], rule: ['ward', 'rage', 'thorns'][dgWeek() % 3] });
const utcDay = () => new Date().toISOString().slice(0, 10);
const dgCard = x => CARDS[x.id - 1];
const dgPow = x => RP[dgCard(x).ri] + Math.round(x.g / 10);
const foeName = f => (f.boss ? BOSS_N[f.el] : FOE_N[f.el][f.ni || 0]);

// The Dungeon state, the same shape online (from the server) and offline (kept in S.dgo)
function DGS() {
  if (ONLINE()) return S.dg || { keys: 0, free: false, tier: 0, best: 0, boss: dgBoss(), run: null };
  const o = (S.dgo = S.dgo || { keys: 0, day: null, tier: 0, best: 0, run: null });
  return { keys: o.keys, free: o.day !== utcDay(), tier: o.tier, best: o.best, boss: dgBoss(), run: o.run };
}
// "Nightmare · floor 7" for a best depth of 17
const dgDepth = b => {
  if (!b) return 'Not yet';
  const t = Math.floor((b - 1) / 10);
  return `${tierName(t)} · ${b - t * 10 === 10 ? 'cleared' : 'floor ' + (b - t * 10)}`;
};

let DGU = { pick: [], tier: 0, clash: null, busy: false, leave: false, pg: 0 };

// ---------- offline rules (mirror the server) ----------
const dgStat = (k, n = 1) => (S.stats[k] = (S.stats[k] || 0) + n);
const addLoot = (run, rw) => {
  for (const k in rw) run.loot[k] = (run.loot[k] || 0) + rw[k];
};
const dgDepthLocal = run => (S.dgo.best = Math.max(S.dgo.best, run.tier * 10 + run.floor));
const alive = p => p.filter(x => x.hp > 0).length;
function dgMap() {
  const m = [];
  // floors 3, 6 and 9 are guard floors: monsters only
  for (let f = 1; f <= 9; f++)
    m.push(f % 3 ? shuffle(['m', ...shuffle(['t', 's', 'e']).slice(0, ri(1, 2))]) : ['m']);
  return m;
}
function dgFoes(f, t) {
  const n = 1 + (f >= 3) + (f >= 6),
    h = 1 + (f >= 4) + (f >= 8),
    o = [];
  for (let i = 0; i < n; i++)
    o.push({
      el: pick(DG_ELS),
      ni: ri(0, 2),
      p: Math.round(4 + 3.5 * f) + dgOff(t) + ri(0, 4),
      hp: h,
      mx: h,
    });
  return o;
}
// A shrine's blessing, applied to the run
function dgShrine(r) {
  const kind = pick(['heal', 'might', 'el']);
  let el = null;
  if (kind === 'heal') r.party.forEach(x => x.hp > 0 && (x.hp = x.mx));
  else if (kind === 'might') r.buff += 3;
  else {
    el = dgCard(pick(r.party)).el;
    r.ebuf[el] = (r.ebuf[el] || 0) + 5;
  }
  return { node: 's', kind, el };
}
const dgEventPick = r => {
  const kind = pick(['chest', 'altar', 'merchant']);
  return { node: 'e', kind, cost: kind === 'merchant' ? Math.round(20 * r.floor * dgMult(r.tier)) : null };
};
function hurt(p, strong, n) {
  const live = p.map((x, i) => i).filter(i => p[i].hp > 0);
  if (!live.length) return;
  const i = strong ? live.reduce((a, b) => (dgPow(p[b]) > dgPow(p[a]) ? b : a)) : pick(live);
  p[i].hp = Math.max(0, p[i].hp - n);
}
// After a turn: a cleared floor pays out, a fallen party ends the run (offline; the server does the same)
function dgAfterLocal(r) {
  if (!r.foes.length) {
    if (r.floor === 10) {
      const rw =
        r.tier === 0
          ? { c: 500, premium: 1 }
          : r.tier === 1
            ? { c: 1200, elite: 1 }
            : { c: 3000 + 500 * (r.tier - 2), elite: 2 };
      give(rw);
      addLoot(r, rw);
      Object.assign(r, { phase: 'end', out: 'clear', info: { ...r.info, rw } });
      S.dgo.tier = Math.max(S.dgo.tier, r.tier + 1);
      S.dgo.best = Math.max(S.dgo.best, r.tier * 10 + 10);
      dgStat('dgc');
      dgStat('dgc' + Math.min(r.tier, 2));
    } else {
      const rw = { c: Math.round((15 + 6 * r.floor) * dgMult(r.tier)) };
      const t = r.info && r.info.trw;
      if (t) for (const k in t) rw[k] = (rw[k] || 0) + t[k];
      give(rw);
      addLoot(r, rw);
      const after = r.info && r.info.after;
      // a guarded shrine blesses you now; a guarded event begins now
      if (after === 's') Object.assign(r, { phase: 'rest', info: { ...dgShrine(r), rw, guarded: true } });
      else if (after === 'e') Object.assign(r, { phase: 'event', info: { ...dgEventPick(r), grw: rw } });
      else Object.assign(r, { phase: 'rest', info: { ...r.info, rw } });
      if (after !== 'e') dgDepthLocal(r);
    }
  } else if (!alive(r.party)) {
    Object.assign(r, { phase: 'end', out: 'fall' });
    dgStat('dgf');
  }
}
// the element skills in a Dungeon fight: one shared cooldown (after any skill, all rest 3 turns), and the monster still rolls back
const DG_SK = {
  ember: 'Inferno',
  tide: 'Mending Wave',
  grove: 'Thornbind',
  storm: 'Chain Lightning',
  stone: 'Bulwark',
  void: 'Rift',
};
const DG_SKD = {
  ember: '1 damage, 2 if Ember beats it',
  tide: 'Every living card heals 1 HP',
  grove: 'The monster loses 4 power',
  storm: '1 damage to the first two monsters',
  stone: "Blocks the monster's next hit",
  void: '1 damage that ignores a Ward',
};
const LOCAL = {
  start({ p_tier, p_cards }) {
    const o = S.dgo;
    if (o.run && !o.run.out) throw new Error('Finish or leave your current run first.');
    if (p_tier > o.tier) throw new Error('That tier is still locked.');
    const party = p_cards.map(u => {
      for (const c of CARDS) {
        const x = copies(c.id).find(y => y.u === u);
        if (x) return { u, id: c.id, g: x.g, hp: DG_HP[c.ri], mx: DG_HP[c.ri] };
      }
    });
    if (party.some(x => !x) || new Set(party.map(x => x.id)).size !== 5)
      throw new Error('Your party needs 5 different cards from your binder.');
    if (party.some(x => dgCard(x).ri > dgMaxR(p_tier)))
      throw new Error(`${tierName(p_tier)} allows ${RAR[dgMaxR(p_tier)].n} cards at most.`);
    if (party.reduce((a, x) => a + dgCost(x), 0) > dgBudget(p_tier))
      throw new Error(`Your party is over the budget of ${dgBudget(p_tier)} points for this tier.`);
    if (o.day !== utcDay()) o.day = utcDay();
    else if (o.keys > 0) o.keys--;
    else throw new Error('You have no keys left. Buy one, or come back tomorrow for a free key.');
    o.run = {
      tier: p_tier,
      floor: 1,
      phase: 'path',
      map: dgMap(),
      party,
      foes: [],
      buff: 0,
      ebuf: {},
      info: null,
      loot: {},
      kills: 0,
      boss: dgBoss(),
      out: null,
    };
    dgStat('dgr');
  },
  go({ p_opt }) {
    const r = S.dgo.run,
      k = r.map[r.floor - 1][p_opt];
    if (k === 'm')
      return Object.assign(r, { phase: 'fight', foes: dgFoes(r.floor, r.tier), info: { node: 'm' } });
    let trw = null;
    if (k === 't') {
      trw = { c: Math.round((30 + 10 * r.floor) * dgMult(r.tier)) };
      if (R() < 0.15) trw[['basic', 'premium', 'elite'][Math.min(r.tier, 2)]] = 1;
    }
    // 30% of treasure, shrines and events are guarded: monsters first, the reward comes with the win
    if (R() < 0.3)
      return Object.assign(r, {
        phase: 'fight',
        foes: dgFoes(r.floor, r.tier),
        info: { node: 'm', ambush: true, after: k, ...(trw ? { trw } : {}) },
      });
    if (k === 't') {
      give(trw);
      addLoot(r, trw);
      Object.assign(r, { phase: 'rest', info: { node: 't', rw: trw } });
      dgDepthLocal(r);
    } else if (k === 's') {
      Object.assign(r, { phase: 'rest', info: dgShrine(r) });
      dgDepthLocal(r);
    } else Object.assign(r, { phase: 'event', info: dgEventPick(r) });
  },
  event({ p_take }) {
    const r = S.dgo.run,
      info = r.info;
    let res = 'left',
      rw = null;
    if (p_take) {
      if (info.kind === 'chest') {
        if (R() < 0.6) {
          rw = { c: Math.round((50 + 20 * r.floor) * dgMult(r.tier) * 2) };
          give(rw);
          addLoot(r, rw);
          res = 'gold';
        } else {
          hurt(r.party, false, 1);
          res = 'trap';
        }
      } else if (info.kind === 'altar') {
        hurt(r.party, true, 1);
        r.buff += 4;
        res = 'pact';
      } else {
        if (S.coins < info.cost) throw new Error("You don't have enough coins.");
        S.coins -= info.cost;
        r.party.forEach(x => (x.hp = x.mx));
        res = 'healed';
      }
    }
    r.info = { ...info, res, rw };
    if (!alive(r.party)) {
      Object.assign(r, { phase: 'end', out: 'fall' });
      dgStat('dgf');
    } else {
      r.phase = 'rest';
      dgDepthLocal(r);
    }
  },
  next() {
    const r = S.dgo.run;
    if (r.floor >= 9)
      Object.assign(r, {
        floor: 10,
        phase: 'fight',
        info: { node: 'b' },
        foes: [
          {
            el: r.boss.el,
            ni: 0,
            boss: true,
            rule: r.boss.rule,
            p: 43 + dgOff(r.tier),
            hp: 5 + Math.min(r.tier, 3),
            mx: 5 + Math.min(r.tier, 3),
          },
        ],
      });
    else Object.assign(r, { floor: r.floor + 1, phase: 'path', info: null, foes: [] });
  },
  // v6.7.x the squad attack (every living card clashes together; power is their average) or one card's element skill
  act({ p_skill }) {
    const r = S.dgo.run,
      f = r.foes[0];
    r.turn = r.turn || 0;
    r.sk = r.sk || {};
    const alive = r.party.map((c, i) => (c.hp > 0 ? i : -1)).filter(i => i >= 0);
    let clash,
      wkAny = false,
      extraKills = 0;
    // the squad's power against the first monster (Attack, and the monster's roll back after a skill)
    let n = 0,
      sum = 0,
      advs = 0,
      bfs = 0,
      wks = 0,
      fadvs = 0,
      ward = false;
    for (const i of alive) {
      const c = r.party[i],
        k = dgCard(c);
      if (f.rule === 'ward' && hits(k, f.el)) {
        ward = true;
        continue;
      }
      const wk = isWeekCard(k) ? 3 : 0;
      if (wk) wkAny = true;
      n++;
      sum += dgPow(c);
      advs += hits(k, f.el) ? 8 : 0;
      bfs += r.buff + (r.ebuf[k.el] || 0) + wk;
      wks += wk;
      fadvs += hits(f.el, k) ? 8 : 0;
    }
    const m = Math.max(1, n),
      base = Math.round(sum / m),
      adv = Math.round(advs / m),
      bf = Math.round(bfs / m),
      wk = Math.round(wks / m),
      fadv = Math.round(fadvs / m);
    if (p_skill == null) {
      const sg = ri(1, 20),
        fsg = ri(1, 20),
        pp = base + adv + bf + sg,
        fp = f.p + fadv + fsg,
        d = pp - fp;
      let df = 0,
        dc = 0,
        crit = null,
        thorn = false,
        blk = false;
      if (d > 0) df = d >= 15 ? 2 : 1;
      else if (d < 0) dc = d <= -15 ? 2 : 1;
      else df = dc = 1;
      if (sg === 20 && fsg !== 20) [crit, df, dc] = ['crit', 2, 0];
      else if (fsg === 20 && sg !== 20) [crit, df, dc] = ['fcrit', 0, 2];
      else if (sg === 1 && fsg !== 1) [crit, df, dc] = ['fumble', 0, Math.max(dc, 1)];
      else if (fsg === 1 && sg !== 1) [crit, df, dc] = ['ffumble', Math.max(df, 1), 0];
      if (!sum) df = 0;
      if (f.rule === 'thorns' && d > 0 && d < 6 && !crit) {
        dc++;
        thorn = true;
      }
      if (dc > 0 && r.bulwark) {
        dc = 0;
        blk = true;
        r.bulwark = false;
      }
      const hit = alive[ri(0, alive.length - 1)];
      if (dc > 0) r.party[hit].hp = Math.max(0, r.party[hit].hp - dc);
      f.hp = Math.max(0, f.hp - df);
      if (f.rule === 'rage') f.p++;
      clash = {
        squad: true,
        n: alive.length,
        slot: hit,
        base,
        adv,
        bf,
        sg,
        pp,
        fbase: f.p - (f.rule === 'rage' ? 1 : 0),
        fadv,
        fsg,
        fp,
        df,
        dc,
        ward,
        thorn,
        crit,
        wk,
        blk,
      };
    } else {
      const c = r.party[p_skill];
      if (!c || c.hp <= 0) throw new Error('That card has fallen.');
      if ((r.sk[p_skill] || 0) > r.turn) throw new Error('That skill is not ready yet.');
      const k = dgCard(c),
        el = k.el;
      if (isWeekCard(k)) wkAny = true;
      let df = 0,
        heal = 0;
      if (el === 'ember') df = f.rule === 'ward' && hits(k, f.el) ? 0 : hits(k, f.el) ? 2 : 1;
      else if (el === 'void') df = 1;
      else if (el === 'storm') {
        df = 1;
        const f2 = r.foes[1];
        if (f2) {
          f2.hp = Math.max(0, f2.hp - 1);
          if (f2.hp <= 0) {
            r.foes.splice(1, 1);
            r.kills++;
            extraKills++;
          }
        }
      } else if (el === 'grove') f.p = Math.max(1, f.p - 4);
      else if (el === 'tide') {
        for (const x of r.party) if (x.hp > 0) x.hp = Math.min(x.mx, x.hp + 1);
        heal = 1;
      } else r.bulwark = true;
      f.hp = Math.max(0, f.hp - df);
      // one shared cooldown: after any skill, every card's skills rest for 3 turns
      r.party.forEach((_, i) => (r.sk[i] = r.turn + 4));
      clash = { skill: DG_SK[el], el, slot: p_skill, df, dc: 0, heal, kills2: extraKills };
      // the monster still takes its turn: a d20 roll against the squad, and if it wins, one card is hit
      if (f.hp > 0) {
        const sg = ri(1, 20),
          fsg = ri(1, 20),
          pp = base + adv + bf + sg,
          fp = f.p + fadv + fsg,
          d = pp - fp;
        let dc = d <= -15 ? 2 : d < 0 ? 1 : 0,
          crit = null,
          blk = false;
        if (fsg === 20 && sg !== 20) [crit, dc] = ['fcrit', 2];
        else if (sg === 20 && fsg !== 20) [crit, dc] = ['crit', 0];
        else if (sg === 1 && fsg !== 1) [crit, dc] = ['fumble', Math.max(dc, 1)];
        else if (fsg === 1 && sg !== 1) [crit, dc] = ['ffumble', 0];
        if (dc > 0 && r.bulwark) {
          dc = 0;
          blk = true;
          r.bulwark = false;
        }
        const hit = alive[ri(0, alive.length - 1)];
        if (dc > 0) r.party[hit].hp = Math.max(0, r.party[hit].hp - dc);
        if (f.rule === 'rage') f.p++;
        Object.assign(clash, {
          counter: true,
          hit,
          base,
          adv,
          bf,
          sg,
          pp,
          fbase: f.p - (f.rule === 'rage' ? 1 : 0),
          fadv,
          fsg,
          fp,
          dc,
          blk,
          crit,
        });
      }
    }
    r.turn++;
    for (let i = 0; i < extraKills; i++) {
      dgStat('dgk');
      qev('dg', {});
    }
    clash.kill = f.hp <= 0;
    if (clash.kill) {
      r.foes.shift();
      r.kills++;
      dgStat('dgk');
      qev('dg', {});
    }
    dgAfterLocal(r);
    return { clash };
  },
  leave() {
    const o = S.dgo;
    if (o.run && !o.run.out) dgStat('dgf');
    o.run = null;
  },
  buy_key() {
    if (S.coins < DG_KEY) throw new Error(`A key costs ${DG_KEY} coins.`);
    S.coins -= DG_KEY;
    S.dgo.keys++;
  },
};

// Runs one Dungeon action on the server, or locally when offline
async function dg(name, args = {}) {
  if (ONLINE()) return act('cd_dg_' + name, args);
  DGS();
  try {
    const res = LOCAL[name](args) || {};
    save();
    return res;
  } catch (e) {
    toast(e.message);
    return null;
  }
}

// ---------- actions ----------
const pickPool = () =>
  CARDS.filter(c => copies(c.id).length)
    .map(c => {
      const x = sorted(c.id)[0];
      return { u: x.u, id: c.id, g: x.g };
    })
    .sort((a, b) => dgPow(b) - dgPow(a) || b.g - a.g);
function dgToggle(u) {
  u = +u;
  const i = DGU.pick.indexOf(u);
  if (i >= 0) DGU.pick.splice(i, 1);
  else if (DGU.pick.length >= 5) toast('Your party is full. Tap a card to remove it.');
  else {
    const pool = pickPool(),
      x = pool.find(y => y.u === u),
      used = DGU.pick.reduce((a, v) => a + dgCost(pool.find(y => y.u === v)), 0);
    if (dgCard(x).ri > dgMaxR(DGU.tier))
      toast(`${tierName(DGU.tier)} allows ${RAR[dgMaxR(DGU.tier)].n} cards at most.`);
    else if (used + dgCost(x) > dgBudget(DGU.tier))
      toast(`That would go over the budget of ${dgBudget(DGU.tier)} points.`);
    else DGU.pick.push(u);
  }
  render();
}
// The strongest party that fits the tier: a small knapsack over (cards picked, points spent)
function bestParty(t) {
  const pool = pickPool().filter(x => dgCard(x).ri <= dgMaxR(t)),
    B = dgBudget(t);
  const dp = Array.from({ length: 6 }, () => Array(B + 1).fill(null));
  dp[0][0] = { v: 0, a: [] };
  for (const x of pool) {
    const c = dgCost(x),
      v = dgPow(x) + 3 * DG_HP[dgCard(x).ri];
    for (let k = 4; k >= 0; k--)
      for (let b = B - c; b >= 0; b--) {
        const p = dp[k][b];
        if (p && (!dp[k + 1][b + c] || dp[k + 1][b + c].v < p.v + v))
          dp[k + 1][b + c] = { v: p.v + v, a: [...p.a, x.u] };
      }
  }
  const best = dp[5].filter(Boolean).sort((a, b) => b.v - a.v)[0];
  return best ? best.a : [];
}
function dgAuto() {
  DGU.pick = bestParty(DGU.tier);
  if (DGU.pick.length < 5) toast('You need 5 different cards that fit this tier.');
  render();
}
async function dgStart() {
  const pool = pickPool();
  DGU.pick = DGU.pick.filter(u => pool.some(x => x.u === u));
  if (DGU.pick.length !== 5) return toast('Pick 5 cards for your party.');
  const res = await dg('start', { p_tier: DGU.tier, p_cards: DGU.pick });
  if (!res) return;
  DGU.clash = null;
  DGU.leave = false;
  sfx.deal && sfx.deal(5);
  render(true);
  scrollTo(0, 0);
}
async function dgGo(i) {
  DGU.clash = null;
  const res = await dg('go', { p_opt: +i });
  if (!res) return;
  render();
  const r = DGS().run;
  if (r && r.info && r.info.node === 't') {
    const e = $('.dgres');
    e && burst(e, '#ffcf4a', 18);
  }
}
async function dgEvent(take) {
  const res = await dg('event', { p_take: take === '1' });
  if (res) render();
}
async function dgNext() {
  DGU.clash = null;
  const res = await dg('next');
  if (!res) return;
  render(true);
  const r = DGS().run;
  if (r && r.floor === 10) flash && flash(EL[r.boss.el].c1);
}
// The squad attack (skill null) or one card's element skill
async function dgAct(skill) {
  if (DGU.busy) return;
  DGU.busy = true;
  const r0 = DGS().run,
    foe = r0 && r0.foes[0] ? foeName(r0.foes[0]) : '';
  const res = await dg('act', { p_skill: skill == null ? null : +skill });
  DGU.busy = false;
  if (!res) return render();
  const clash = { ...res.clash, foe };
  // the dice first: the HP, the result and the hit animation wait until the throw is closed
  if (clash.sg) await diceRoll(clash);
  DGU.clash = clash;
  render();
  $$('.dgclash .pw').forEach(el => countUp(el, +el.dataset.to, 450, 300));
  const c = res.clash,
    r = DGS().run;
  if (c.kill) {
    const f = $('.dgclash .foeside');
    f && burst(f, '#3fe0c0', 16);
    sfx.chime && sfx.chime(1);
  }
  if (r && r.out === 'clear')
    setTimeout(() => {
      const e = $('.dgend');
      e && burst(e, '#ffcf4a', 34);
    }, 200);
}
async function dgLeave() {
  const r = DGS().run;
  if (r && !r.out && !DGU.leave) {
    DGU.leave = true;
    render();
    return;
  }
  DGU.leave = false;
  const res = await dg('leave');
  if (!res) return;
  DGU.clash = null;
  render(true);
}
async function dgBuyKey() {
  const res = await dg('buy_key');
  if (res) {
    toast('You bought a Dungeon key');
    render();
  }
}
async function dgAdKey() {
  if (!(await showRewardAd('dungeon_key'))) return;
  const res = await act('cd_dg_ad_key');
  if (res) {
    toast('You got a Dungeon key');
    render();
  }
}

// ---------- views ----------
const foeArt = (el, big) =>
  `<svg class="foeart ${big ? 'big' : ''}" viewBox="0 0 100 104" aria-hidden="true"><defs><radialGradient id="fg${el}" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="${EL[el].c1}" stop-opacity=".55"/><stop offset="1" stop-color="#0b0712" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="52" r="48" fill="url(#fg${el})"/><path d="${SYM[2][el]}" fill="${EL[el].c2}" stroke="${EL[el].c1}" stroke-width="2.5" stroke-linejoin="round" opacity=".92"/></svg>`;
const hpPips = (hp, mx) =>
  `<span class="hpp">${Array.from({ length: mx }, (_, i) => `<i class="${i < hp ? 'on' : ''}"></i>`).join('')}</span>`;
const lootTxt = l => (Object.keys(l || {}).length ? rwTxt(l) : 'Nothing yet');

function dungeonHTML() {
  const G = DGS(),
    r = G.run;
  return r ? runHTML(G, r) : lobbyHTML(G);
}

function lobbyHTML(G) {
  const pool = pickPool();
  DGU.pick = DGU.pick.filter(u => pool.some(x => x.u === u));
  if (DGU.tier > G.tier) DGU.tier = G.tier;
  const T = DGU.tier,
    maxR = dgMaxR(T),
    budget = dgBudget(T);
  // cards above the tier's rarity ceiling leave the party when the tier changes
  DGU.pick = DGU.pick.filter(u => dgCard(pool.find(x => x.u === u)).ri <= maxR);
  const used = DGU.pick.reduce((a, u) => a + dgCost(pool.find(x => x.u === u)), 0),
    over = used > budget;
  const boss = G.boss,
    canEnter = DGU.pick.length === 5 && !over && (G.free || G.keys > 0);
  const nextFree = new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString(LOCALE(), {
    hour: '2-digit',
    minute: '2-digit',
  });
  const PER = 30,
    pages = Math.max(1, Math.ceil(pool.length / PER));
  DGU.pg = Math.min(DGU.pg, pages - 1);
  const slots = [0, 1, 2, 3, 4]
    .map(i => {
      const u = DGU.pick[i],
        x = u != null && pool.find(y => y.u === u);
      return x
        ? `<button class="dgslot on" data-a="dgpick" data-v="${u}" aria-label="Remove ${dgCard(x).name}">${cardHTML(dgCard(x), x.g)}<small>⚔ ${dgPow(x)} · ◆ ${dgCost(x)} · ${hpPips(DG_HP[dgCard(x).ri], DG_HP[dgCard(x).ri])}</small></button>`
        : `<div class="dgslot empty"><span>${i + 1}</span></div>`;
    })
    .join('');
  const list = pool
    .slice(DGU.pg * PER, DGU.pg * PER + PER)
    .map(x => {
      const c = dgCard(x),
        on = DGU.pick.includes(x.u);
      const no = !on && (c.ri > maxR || used + dgCost(x) > budget || DGU.pick.length >= 5);
      return `<button class="dgc ${on ? 'on' : ''} ${no ? 'no' : ''}" data-a="dgpick" data-v="${x.u}" aria-pressed="${on}">${cardHTML(c, x.g)}<small>⚔ ${dgPow(x)} · ◆ ${dgCost(x)} · ♥ ${DG_HP[c.ri]}</small></button>`;
    })
    .join('');
  return `${weekHTML('dg')}<div class="dgwrap">
  <div class="panel dghero"><div class="dgkeys"><div><span class="mute">Keys</span><b>🗝 ${G.keys + (G.free ? 1 : 0)}</b><small class="mute">${G.free ? 'Your free key for today is ready.' : `Next free key at ${nextFree}.`}</small></div>
   <div class="dgkbtns"><button data-a="dgbuy" ${S.coins >= DG_KEY ? '' : 'disabled'}>Buy a key · ${fmt(DG_KEY)}</button>${ONLINE() && canAd() ? '<button class="adbtn" data-a="dgad">▶ Watch an ad for a key</button>' : ''}</div></div>
   <div class="dgboss" style="--c1:${EL[boss.el].c1};--c2:${EL[boss.el].c2}">${foeArt(boss.el, true)}<div><span class="mute">Boss of the week</span><b>${BOSS_N[boss.el]}</b><small>${EL[boss.el].n} · ${DG_RULE[boss.rule](boss.el)}</small><small class="mute">A new boss every Monday.</small></div></div></div>
  <h3 class="frh">Tier</h3><div class="dgtiers">${DG_TIERS.map((n, t) => {
    const on = t === 2 ? T >= 2 : T === t,
      v = t === 2 && T >= 2 ? T : t;
    return `<button class="dgtier t${t} ${on ? 'on' : ''}" data-a="dgtier" data-v="${v}" ${t > G.tier ? 'disabled' : ''}><b>${t > G.tier ? '🔒 ' : ''}${n}</b><small>${t > G.tier ? `Clear ${DG_TIERS[t - 1]} to unlock` : `${dgBudget(t)} points · ${t === 2 ? 'any rarity' : 'up to ' + RAR[dgMaxR(t)].n}`}</small></button>`;
  }).join('')}</div>
  ${T >= 2 && G.tier > 2 ? `<div class="dgabyss"><button data-a="dgtier" data-v="${T - 1}" ${T > 2 ? '' : 'disabled'} aria-label="Shallower">‹</button><div><b>${tierName(T)}</b><small class="mute">Monsters +${dgOff(T) - dgOff(2)} power · loot ×${dgMult(T)}</small></div><button data-a="dgtier" data-v="${T + 1}" ${T < G.tier ? '' : 'disabled'} aria-label="Deeper">›</button></div>` : ''}
  ${T >= 2 ? '<p class="mute" style="font-size:14px;margin:8px 0 0">The Abyss never ends: every clear opens a deeper level.</p>' : ''}
  <h3 class="frh">Your party <span class="mute" style="font-size:14px;font-family:inherit">${DGU.pick.length}/5</span></h3>
  <div class="dgbudget ${over ? 'over' : ''}"><div class="bar"><i style="width:${Math.min(100, (used / budget) * 100)}%"></i></div><span>Budget <b>${used}</b> / ${budget} points${T < 2 ? ` · up to ${RAR[maxR].n}` : ''}</span></div>
  <div class="dgparty">${slots}</div>
  <div class="dgenter"><button data-a="dgauto" ${pool.length >= 5 ? '' : 'disabled'}>Auto-pick strongest</button><button class="gold" data-a="dgstart" ${canEnter ? '' : 'disabled'}>Enter ${tierName(T)} · ${G.free ? 'free key' : '1 key'}</button></div>${over ? `<p class="dgwarn">Your party is over the budget. Swap a card for a cheaper one.</p>` : ''}
  ${pool.length < 5 ? `<div class="panel">You need 5 different cards to form a party. You have ${pool.length}. Open some packs first.</div>` : `<p class="mute" style="font-size:14px;margin:14px 0 8px">Your best copy of each card, strongest first. Tap to add or remove.</p><div class="dglist">${list}</div>${pages > 1 ? `<div class="pager"><button data-a="dgpg" data-v="${DGU.pg - 1}" ${DGU.pg ? '' : 'disabled'}>‹ Prev</button><span class="mute">Page ${DGU.pg + 1} of ${pages}</span><button data-a="dgpg" data-v="${DGU.pg + 1}" ${DGU.pg < pages - 1 ? '' : 'disabled'}>Next ›</button></div>` : ''}`}
  <div class="panel dgstats"><div class="kv"><span>Deepest</span><span>${dgDepth(G.best)}</span><span>Runs</span><span>${fmt(S.stats.dgr || 0)}</span><span>Cleared</span><span>${fmt(S.stats.dgc || 0)}</span><span>Monsters defeated</span><span>${fmt(S.stats.dgk || 0)}</span></div></div></div>`;
}

function partyHTML(r, fight) {
  const f = fight && r.foes[0];
  return `<div class="dgparty run">${r.party
    .map((x, i) => {
      const c = dgCard(x),
        dead = x.hp <= 0,
        bf = r.buff + (r.ebuf[c.el] || 0),
        adv = f && hits(c, f.el),
        weak = f && hits(f.el, c),
        warded = f && f.rule === 'ward' && hits(c, f.el),
        hit =
          DGU.clash && (DGU.clash.counter ? DGU.clash.dc > 0 && DGU.clash.hit === i : DGU.clash.slot === i);
      const pw = dgPow(x) + bf + (adv ? 8 : 0);
      const inner = `${cardHTML(c, x.g)}<small>${hpPips(x.hp, x.mx)}</small><small class="dgpw ${adv ? 'adv' : ''} ${weak ? 'weak' : ''}">${dead ? 'Fallen' : `⚔ ${pw}+${adv ? ' ▲' : ''}${weak ? ' ▼' : ''}${warded ? ' 🛡' : ''}`}</small>`;
      if (!fight || dead) return `<div class="dgslot pc ${dead ? 'dead' : ''}">${inner}</div>`;
      const wait = Math.max(0, ((r.sk || {})[i] || 0) - (r.turn || 0));
      return `<div class="dgslot pc ${hit ? 'hit' : ''}">${inner}<button class="arskbtn dgsk" style="--c1:${EL[c.el].c1};--c2:${EL[c.el].c2}" data-a="dgsk" data-v="${i}" ${DGU.busy || wait ? 'disabled' : ''} title="${DG_SKD[c.el]}">✦ ${DG_SK[c.el]}${wait ? ` · ${wait}` : ''}</button></div>`;
    })
    .join('')}</div>`;
}

function runHTML(G, r) {
  const T = tierName(r.tier),
    boss = r.boss,
    bufs = [
      r.buff ? `All cards +${r.buff}` : '',
      ...Object.entries(r.ebuf || {}).map(([k, v]) => `${EL[k].n} +${v}`),
    ].filter(Boolean);
  const track = `<div class="dgtrack">${Array.from({ length: 10 }, (_, i) => `<i class="${i + 1 < r.floor || (i + 1 === r.floor && r.out === 'clear') ? 'done' : i + 1 === r.floor ? 'cur' : ''} ${i === 9 ? 'boss' : ''} ${i < 9 && r.map[i].length === 1 ? 'guard' : ''}" ${i < 9 && r.map[i].length === 1 ? 'title="Guard floor: monsters only"' : ''}>${i === 9 ? '☠' : i + 1}</i>`).join('')}</div>`;
  const head = `<div class="vh"><h2>${T} · floor ${r.floor}</h2><button data-a="dgleave" class="${DGU.leave ? 'arm' : ''}">${r.out ? 'Back to the Dungeon' : DGU.leave ? 'Tap again to leave' : 'Leave run'}</button></div>${track}
  <div class="dgbar"><span>💰 ${lootTxt(r.loot)}</span><span>☠ ${r.kills} defeated</span>${bufs.length ? `<span>✨ ${bufs.join(' · ')}</span>` : ''}</div>`;
  let body = '';
  if (r.phase === 'path') {
    body = `<div class="panel"><h3 style="margin:0 0 12px;font-size:18px">Choose your path</h3><div class="dgpaths">${r.map[
      r.floor - 1
    ]
      .map(
        (k, i) =>
          `<button class="dgpath p${k}" data-a="dggo" data-v="${i}"><span class="pi">${PATH[k][0]}</span><b>${PATH[k][1]}</b><small>${PATH[k][2]}</small></button>`,
      )
      .join(
        '',
      )}</div><p class="mute" style="margin:12px 0 0;font-size:14px">${r.map[r.floor - 1].length > 1 ? 'Treasure, shrines and events are sometimes guarded. ' : ''}${r.floor === 9 ? 'The boss waits on the next floor.' : ''}</p></div>`;
  } else if (r.phase === 'fight') {
    const c = DGU.clash;
    const foes = `<div class="dgfoes">${r.foes
      .map(
        (f, i) =>
          `<div class="foe ${i === 0 ? 'front' : ''} ${f.boss ? 'boss' : ''}" style="--c1:${EL[f.el].c1};--c2:${EL[f.el].c2}">${foeArt(f.el, f.boss)}<b>${foeName(f)}</b><small>${EL[f.el].n} · ⚔ ${f.p}+</small>${hpPips(f.hp, f.mx)}${f.boss ? `<small class="rule">${DG_RULE[f.rule](f.el)}</small>` : ''}${i === 0 ? '<span class="fr">Next</span>' : ''}</div>`,
      )
      .join('')}</div>`;
    body = `<div class="panel">${r.floor === 10 ? `<h3 style="margin:0 0 10px;font-size:18px">${BOSS_N[boss.el]}</h3>` : r.info && r.info.ambush ? `<h3 class="dgamb">Ambush! ${{ s: 'The shrine is guarded.', e: 'Something blocks the way.' }[r.info.after] || 'The treasure is guarded.'}</h3>` : r.map[r.floor - 1].length === 1 ? '<h3 class="dgamb guard">Guard floor: there is no way around them.</h3>' : ''}${foes}${c ? clashHTML(r, c) : `<p class="mute dghint">${tf('Attack {@} with your whole party, or use a card skill below. ▲ element advantage · ▼ it has the advantage over you.', foeName(r.foes[0]))}</p>`}${squadBtn(r)}</div>`;
  } else if (r.phase === 'event') {
    const i = r.info,
      txt = {
        chest: [
          'A chest, humming with old magic',
          'It could be full of gold, or it could be a trap that hurts one of your cards.',
          'Open it',
        ],
        altar: [
          'A blood altar',
          'Offer 1 HP from your strongest card, and every card gains +4 power for the rest of the run.',
          'Make the pact',
        ],
        merchant: [
          'A wandering healer',
          `For ${fmt(i.cost)} coins, every card in your party is healed to full, even the fallen.`,
          `Pay ${fmt(i.cost)}`,
        ],
      }[i.kind];
    body = `<div class="panel dgev"><span class="pi">❓</span>${i.grw ? `<p class="dggrw">${tf('You beat the guards and earned {@}.', rwTxt(i.grw))}</p>` : ''}<h3>${txt[0]}</h3><p class="mute">${txt[1]}</p><div class="ract"><button class="gold" data-a="dgev" data-v="1" ${i.kind === 'merchant' && S.coins < i.cost ? 'disabled' : ''}>${txt[2]}</button><button data-a="dgev" data-v="0">Walk away</button></div></div>`;
  } else if (r.phase === 'rest') {
    body = `<div class="panel dgres">${restTxt(r)}<div class="ract"><button class="pri" data-a="dgnext">${r.floor >= 9 ? tf('Face {@}', BOSS_N[boss.el]) : `Descend to floor ${r.floor + 1}`}</button></div></div>`;
  } else {
    const win = r.out === 'clear',
      unlocked = win && G.tier === r.tier + 1;
    body = `<div class="panel dgend ${win ? 'win' : 'fall'}"><h2>${win ? 'Dungeon cleared' : 'Your party has fallen'}</h2><p>${win ? tf('You defeated {@}.', BOSS_N[boss.el]) : tf('You reached floor {#} of {@}.', r.floor, T)} ${tf(r.kills === 1 ? '{#} monster defeated.' : '{#} monsters defeated.', r.kills)}</p><p><b>${tf('Loot: {@}', t(lootTxt(r.loot)))}</b></p>${unlocked ? `<p class="dgunl">${tierName(r.tier + 1)} is now unlocked.</p>` : ''}${DGU.clash ? clashHTML(r, DGU.clash, true) : ''}<div class="ract"><button class="pri" data-a="dgleave">Back to the Dungeon</button></div></div>`;
  }
  return `<div class="dgwrap run">${head}${body}<h3 class="frh">Your party</h3>${partyHTML(r, r.phase === 'fight')}</div>`;
}

// The Attack button: your living party's average power against the first monster
function squadBtn(r) {
  const f = r.foes[0],
    live = r.party.filter(x => x.hp > 0 && !(f.rule === 'ward' && hits(dgCard(x), f.el))),
    pw = live.length
      ? Math.round(
          live.reduce((s, x) => {
            const c = dgCard(x);
            return (
              s + dgPow(x) + r.buff + (r.ebuf[c.el] || 0) + (hits(c, f.el) ? 8 : 0) + (isWeekCard(c) ? 3 : 0)
            );
          }, 0) / live.length,
        )
      : 0;
  return `<div class="dgsq"><button class="gold" data-a="dgsq" ${DGU.busy ? 'disabled' : ''}>⚔ Attack <small>⚔ ${pw}+</small></button>${r.bulwark ? '<span class="mute">⬡ Bulwark: the next hit is blocked</span>' : ''}</div>`;
}
function clashHTML(r, c, small) {
  const x = r.party[c.slot],
    card = dgCard(x);
  if (c.skill)
    return `<div class="dgclash skill ${small ? 'small' : ''}"><p class="dgcres good" style="--c1:${EL[c.el].c1}">✦ <b>${c.skill}</b> · ${skillRes(c)}</p>${
      c.counter
        ? `<p class="dgcres ${c.dc ? 'bad' : 'good'}">${tf('The monster strikes back: 🎲 {#} against 🎲 {#}', c.fsg, c.sg)} · ${
            c.blk
              ? 'Bulwark blocked the hit'
              : c.dc
                ? tf('{@} takes {#} damage', dgCard(r.party[c.hit]).name, c.dc)
                : 'it misses'
          }</p>`
        : ''
    }</div>`;
  const res = clashRes(c, card.name);
  // the d20s: gold on a natural 20, red on a natural 1 (older clashes may still carry a 0-6 surge)
  const die = n =>
    `<span class="d20 ${n === 20 ? 'nat20' : n === 1 ? 'nat1' : ''}" title="d20 roll">🎲 ${n}</span>`;
  const crit = {
    crit: '✨ CRITICAL! Natural 20',
    fcrit: '💀 The monster rolls a natural 20!',
    fumble: '💥 FUMBLE! Natural 1',
    ffumble: '🍀 The monster fumbles: natural 1',
  }[c.crit];
  return `<div class="dgclash ${small ? 'small' : ''}"><div class="side"><b>${c.me || (c.squad ? t('Your party') : card.name)}</b><div class="pw" data-to="${c.pp}">${c.pp}</div>${die(c.sg)}<small>base ${c.base}${c.adv ? ` · element +${c.adv}` : ''}${c.bf - (c.wk || 0) ? ` · blessings +${c.bf - (c.wk || 0)}` : ''}${c.wk ? ` · ${EL[weekEl()].n} Week +${c.wk}` : ''}</small></div><span class="vs">VS</span><div class="side foeside"><b>${c.foe || 'Monster'}</b><div class="pw" data-to="${c.fp}">${c.fp}</div>${die(c.fsg)}<small>base ${c.fbase}${c.fadv ? ` · element +${c.fadv}` : ''}</small></div>${crit ? `<p class="dgcrit ${c.crit === 'crit' || c.crit === 'ffumble' ? 'good' : 'bad'}">${crit}</p>` : ''}<p class="dgcres ${c.df > 0 ? 'good' : 'bad'}">${res}${c.thorn ? ' · thorns cost 1 HP' : ''}${c.dc && c.df ? (c.squad ? ` · ${card.name} −${c.dc} HP` : ` · your card −${c.dc} HP`) : ''}${c.blk && c.df ? ' · Bulwark blocked the hit' : ''}</p></div>`;
}

// ---- the d20 throw: every roll of the dice (Attack, and the monster's roll back after a skill) ----
// a d20 seen face-on: the outline, the faces around the top one, and the number on top
function d20SVG(n, foe) {
  const H = [
      [50, 3],
      [91, 26],
      [91, 74],
      [50, 97],
      [9, 74],
      [9, 26],
    ],
    T = [
      [50, 27],
      [73, 67],
      [27, 67],
    ],
    poly = (pts, cls) => `<polygon class="${cls}" points="${pts.map(p => p.join(',')).join(' ')}"/>`,
    faces = [
      [H[0], H[1], T[0], 'f2'],
      [H[1], T[1], T[0], 'f1'],
      [H[1], H[2], T[1], 'f3'],
      [H[2], H[3], T[1], 'f2'],
      [H[3], T[2], T[1], 'f1'],
      [H[3], H[4], T[2], 'f3'],
      [H[4], H[5], T[2], 'f2'],
      [H[5], T[0], T[2], 'f1'],
      [H[5], H[0], T[0], 'f3'],
    ];
  return `<svg viewBox="0 0 100 100" class="d20svg ${foe ? 'mon' : ''}" aria-hidden="true">${faces.map(f => poly(f.slice(0, 3), f[3])).join('')}${poly(T, 'top')}<text x="50" y="57" class="dnum">${n}</text></svg>`;
}
// throw both dice, land them on the server's numbers, then show the sums and what happened
function diceRoll(c, party, next) {
  return new Promise(done => {
    const r = party ? { party } : DGS().run,
      card = r && r.party[c.counter ? c.hit : c.slot] ? dgCard(r.party[c.counter ? c.hit : c.slot]) : null,
      name = card ? card.name : '',
      me = c.base + c.adv + c.bf,
      them = c.fbase + c.fadv;
    const res = c.counter
      ? c.blk
        ? 'Bulwark blocked the hit'
        : c.dc
          ? tf('{@} takes {#} damage', name, c.dc)
          : 'The monster misses'
      : clashRes(c, name);
    const good = c.counter ? !c.dc : c.df > 0 && !c.dc;
    const crit = {
      crit: '✨ CRITICAL! Natural 20',
      fcrit: '💀 The monster rolls a natural 20!',
      fumble: '💥 FUMBLE! Natural 1',
      ffumble: '🍀 The monster fumbles: natural 1',
    }[c.crit];
    modal(
      `<div class="dice">${
        c.counter
          ? `<h2>✦ ${c.skill}</h2><p class="dgcres good dskill">${skillRes(c)}</p><p class="mute">The monster strikes back</p>`
          : `<h2>⚔ Attack</h2><p class="mute">${c.me ? tf('{@} against {@}', c.me, c.foe || 'the monster') : tf('Your party against {@}', c.foe || 'the monster')}</p>`
      }<div class="drow"><div class="dside"><b>${c.me || t('Your party')}</b><div class="dthrow">${d20SVG(1)}</div><p class="dsum">🎲 ${c.sg} + ⚔ ${me} = <b>${c.pp}</b></p></div><span class="vs">VS</span><div class="dside"><b>${c.foe || 'Monster'}</b><div class="dthrow mon">${d20SVG(1, true)}</div><p class="dsum">🎲 ${c.fsg} + ⚔ ${them} = <b>${c.fp}</b></p></div></div>${
        crit
          ? `<p class="dgcrit dlate ${c.crit === 'crit' || c.crit === 'ffumble' ? 'good' : 'bad'}">${crit}</p>`
          : ''
      }<p class="dgcres dlate ${good ? 'good' : 'bad'}">${res}</p>${next ? `<div class="dnext dlate">${next}<button class="ghost" data-a="close">Continue</button></div>` : '<button class="pri dlate" data-a="close">Continue</button>'}</div>`,
    );
    sfx.dice && sfx.dice();
    const nums = $$('#mbox .dnum'),
      final = [c.sg, c.fsg],
      t0 = performance.now();
    // the numbers flicker while the dice tumble, then settle on the real rolls
    const flick = setInterval(() => {
      const el = performance.now() - t0;
      nums.forEach((n, i) => {
        if (el < 950 + i * 160) n.textContent = 1 + Math.floor(Math.random() * 20);
      });
    }, 70);
    closeModal.hook = done;
    setTimeout(() => {
      clearInterval(flick);
      const box = $('#mbox .dice');
      if (!box) return;
      nums.forEach((n, i) => {
        n.textContent = final[i];
        const th = n.closest('.dthrow');
        th.classList.add(final[i] === 20 ? 'nat20' : final[i] === 1 ? 'nat1' : 'land');
      });
      box.classList.add('landed');
      if (c.sg === 20 || c.fsg === 20) sfx.chime && sfx.chime(c.sg === 20 ? 4 : 1);
    }, 1150);
  });
}
// what a skill did, in a few words
function skillRes(c) {
  return (
    (c.kill
      ? 'Defeated!'
      : c.df
        ? `Hit! −${c.df} HP`
        : c.heal
          ? 'Every living card heals 1 HP'
          : c.el === 'grove'
            ? 'The monster loses 4 power'
            : c.el === 'stone'
              ? "The monster's next hit is blocked"
              : 'Warded: no damage') + (c.kills2 ? ' · the second monster falls' : '')
  );
}
// what an Attack did, in a few words (the clash panel and the dice say the same)
function clashRes(c, name) {
  return c.kill
    ? 'Defeated!'
    : c.df && c.dc
      ? 'Both hit'
      : c.df
        ? `Hit! −${c.df} HP`
        : c.blk && !c.dc
          ? 'Bulwark blocked the hit'
          : c.ward
            ? 'Warded: no damage'
            : tf('{@} takes {#} damage', name, c.dc);
}

function restTxt(r) {
  const i = r.info || {};
  if (i.node === 'm')
    return i.ambush
      ? `<h3>💰 Guards defeated</h3><p>${tf('The treasure is yours: {@}.', rwTxt(i.rw || {}))}</p>`
      : `<h3>⚔️ Monsters defeated</h3><p>${tf('You earned {@}.', rwTxt(i.rw || {}))}</p>`;
  if (i.node === 't') return `<h3>💰 Treasure</h3><p>${tf('You found {@}.', rwTxt(i.rw || {}))}</p>`;
  if (i.node === 's')
    return `<h3>✨ Shrine</h3>${i.guarded ? `<p>${tf('You beat the guards and earned {@}.', rwTxt(i.rw || {}))}</p>` : ''}<p>${i.kind === 'heal' ? 'Your living cards are healed to full.' : i.kind === 'might' ? 'Every card gains +3 power for this run.' : `${EL[i.el].n} cards gain +5 power for this run.`}</p>`;
  const res = {
    left: 'You walked away.',
    gold: tf('The chest was full of gold: {@}.', rwTxt(i.rw || {})),
    trap: 'A trap! One of your cards lost 1 HP.',
    pact: 'The altar took 1 HP from your strongest card. Every card gains +4 power.',
    healed: 'Your whole party is healed to full.',
  }[i.res];
  return `<h3>❓ Event</h3><p>${res}</p>`;
}
