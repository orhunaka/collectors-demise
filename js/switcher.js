// Card Switcher minigame: trade a duplicate plus coins for a chance at a card you are missing from the same set.
// When signed in, the server decides the outcome; offline play uses the same rules locally.
'use strict';

const SWITCH = {
  caps: [0.2, 0.24, 0.28, 0.32, 0.38, 0.45], // best possible chance, by the duplicate's rarity
  scale: 500, // coins (x set multiplier) that reach about 63% of the cap
  min: 10,
  max: 1500, // x set multiplier
  odds: [62, 25, 9.5, 2.8, 0.6, 0.1], // which missing card you get: Wanderer Pack odds
};
let SW = { tab: 'dg', sel: null, coins: 100 };

const swMax = si => Math.round(SWITCH.max * SETS[si].mult);
const swChance = (c, coins) =>
  SWITCH.caps[c.ri] * (1 - Math.exp(-Math.max(0, coins) / (SWITCH.scale * SETS[c.set].mult)));
const swPct = p => (p * 100).toFixed(p < 0.1 ? 1 : 0) + '%';
const missingIn = si => setCards(si).filter(c => !copies(c.id).length);
// duplicates from sets that still have cards to find
const swDupes = () => dupes().filter(d => missingIn(d.c.set).length);
const swFind = u => swDupes().find(d => String(d.x.u) === String(u));

function switcherHTML() {
  const list = swDupes();
  let sel = SW.sel != null ? swFind(SW.sel) : null;
  if (!sel && list.length) {
    sel = list[0];
    SW.sel = sel.x.u;
  }
  const how = `<div class="panel swhow"><h3>Card Switcher</h3><p style="margin:0">Trade in a duplicate and add coins for a chance to get a card you're still missing from the same set. Every coin raises the chance, but it gets harder the more you add, and rarer duplicates give a better chance. The duplicate and the coins are used up either way.</p></div>`;
  if (!list.length)
    return (
      how +
      `<div class="panel" style="text-align:center"><p class="mute" style="margin:0">You have no duplicates from a set you're still completing. Open more packs and come back.</p></div>`
    );
  const groups = SETS.map((st, si) => ({ st, si, items: list.filter(d => d.c.set === si) })).filter(
    g => g.items.length,
  );
  const picker = groups
    .map(
      g =>
        `<h4 class="swset">${g.st.n} <span class="mute">· ${missingIn(g.si).length} still missing</span></h4><div class="swgrid">${g.items
          .map(
            d =>
              `<button class="swc ${String(d.x.u) === String(SW.sel) ? 'on' : ''}" data-a="swpick" data-v="${d.x.u}" aria-label="${esc(d.c.name)}, grade ${d.x.g}">${cardHTML(d.c, d.x.g, d.x.v)}</button>`,
          )
          .join('')}</div>`,
    )
    .join('');
  const c = sel.c,
    mx = Math.min(swMax(c.set), S.coins),
    coins = Math.max(SWITCH.min, Math.min(SW.coins, mx));
  SW.coins = coins;
  const enough = S.coins >= SWITCH.min;
  const side = `<div class="panel swside"><div class="swbig">${cardHTML(c, sel.x.g, sel.x.v)}</div>
    <div class="swctl"><div class="mute">Trading in</div><b style="font-family:Cinzel,serif;font-size:20px">${c.name}</b><div class="mute" style="font-size:14px">${RAR[c.ri].n} · grade ${sel.x.g} · ${SETS[c.set].n}</div>
    <label class="swlab" for="swcoins"><span>Coins to add</span><b id="swcv">${fmt(coins)}</b></label>
    <input type="range" id="swcoins" data-sw="coins" min="${SWITCH.min}" max="${Math.max(SWITCH.min, mx)}" step="5" value="${coins}" ${enough ? '' : 'disabled'}>
    <div class="swchance"><span>Chance</span><b id="swch">${swPct(swChance(c, coins))}</b></div>
    <p class="mute" style="font-size:13px;margin:4px 0 12px">Best possible with ${/^[AEIOU]/.test(RAR[c.ri].n) ? 'an' : 'a'} ${RAR[c.ri].n} duplicate: ${swPct(SWITCH.caps[c.ri])}. Win: a random ${SETS[c.set].n} card you don't have yet (${missingIn(c.set).length} left).</p>
    <button class="gold" data-a="swgo" ${enough ? '' : 'disabled'}>Switch</button></div></div>`;
  return how + `<div class="swwrap"><div class="swpick">${picker}</div>${side}</div>`;
}

// keeps the slider readout and chance live without redrawing the page
function swSlide(v) {
  SW.coins = +v;
  const sel = swFind(SW.sel);
  if (!sel) return;
  const a = $('#swcv'),
    b = $('#swch');
  if (a) a.textContent = fmt(SW.coins);
  if (b) b.textContent = swPct(swChance(sel.c, SW.coins));
}

// offline: the same rules as the server's cd_switch
function switchLocal(sel, coins) {
  const c = sel.c,
    chance = swChance(c, coins);
  S.coins -= coins;
  S.cards[c.id] = copies(c.id).filter(y => y.u !== sel.x.u);
  S.stats.sw = (S.stats.sw || 0) + 1;
  let card = null;
  if (Math.random() < chance) {
    const miss = missingIn(c.set),
      w = SWITCH.odds.map((o, i) => (miss.some(m => m.ri === i) ? o : 0));
    const ri = pickR(w),
      pool = miss.filter(m => m.ri === ri);
    const won = pick(pool.length ? pool : miss),
      g = roll(0.03);
    S.cards[won.id] = [...copies(won.id), { g, u: ++S.uid }];
    S.stats.swWon = (S.stats.swWon || 0) + 1;
    card = { id: won.id, g };
  }
  save();
  return { win: !!card, chance, card };
}

async function switchGo() {
  const sel = swFind(SW.sel);
  if (!sel) return;
  const coins = Math.max(SWITCH.min, Math.min(SW.coins, swMax(sel.c.set), S.coins));
  if (S.coins < coins) return toast('Not enough coins');
  modal(
    `<div class="reveal swanim"><h2>Card Switcher</h2><p class="mute" style="text-align:center;margin:6px 0 0">${fmt(coins)} coins · ${swPct(swChance(sel.c, coins))} chance</p><div class="swstage"><div class="swcard shaking">${cardHTML(sel.c, sel.x.g)}</div></div></div>`,
  );
  sfx.tear();
  const t0 = performance.now();
  let res;
  if (ONLINE()) {
    res = await act('cd_switch', { p_copy: sel.x.u, p_coins: coins }, true);
    if (!res) return closeModal();
  } else res = switchLocal(sel, coins);
  await new Promise(r => setTimeout(r, Math.max(0, 1700 - (performance.now() - t0))));
  if (ONLINE() && res.state) setState(res.state);
  SW.sel = null;
  const stage = $('.swstage');
  if (!stage) return render();
  if (res.win) {
    const c = CARDS[res.card.id - 1];
    stage.innerHTML = `<div class="swcard swwin">${cardHTML(c, res.card.g)}<span class="tag new">New</span></div>`;
    sfx.chime(Math.max(2, c.ri));
    setTimeout(() => burst($('.swwin'), RAR[c.ri].col, 24), 200);
    if (c.ri >= 4) flash(RAR[c.ri].col);
    $('.swanim').insertAdjacentHTML(
      'beforeend',
      `<p class="swres win">Switched! You found <b>${c.name}</b>.</p><div class="ract"><button data-a="close">Back</button><button class="pri" data-a="swagain">Switch again</button></div>`,
    );
    if (res.unlocked && res.unlocked.length)
      setTimeout(() => toast(`${res.unlocked[0]} set unlocked!`), 1400);
  } else {
    $('.swcard').classList.remove('shaking');
    $('.swcard').classList.add('crumble');
    sfx.swipe();
    $('.swanim').insertAdjacentHTML(
      'beforeend',
      `<p class="swres">No luck this time. The duplicate crumbled to dust.</p><div class="ract"><button data-a="close">Back</button><button class="pri" data-a="swagain">Try again</button></div>`,
    );
  }
  header();
}
