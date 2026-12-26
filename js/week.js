// Element of the Week (v6.7): one element is featured each week, Monday 00:00 to Monday 00:00 Istanbul time.
// Its cards turn up 1.5x as often in packs and get +3 power in the Dungeon (weekEl / weekPick in data.js), and the
// weekly challenge ranks who defeats the most Dungeon monsters with them. The top 3 are paid on Monday (server).
'use strict';

// the challenge as the server last reported it (cd_weekly); loaded when a page with the banner opens
let WK = { data: null, at: 0, busy: false };
const WK_ICON = { ember: '🔥', tide: '🌊', grove: '🌿', storm: '⚡', stone: '⛰️', void: '🌑' };
const elIcon = k => `<span aria-hidden="true">${WK_ICON[k]}</span>`;

async function loadWeek(force) {
  if (!ONLINE() || WK.busy || (!force && WK.data && Date.now() - WK.at < 60000)) return;
  WK.busy = true;
  try {
    const { data, error } = await CLOUD.sb.rpc('cd_weekly');
    if (!error && data) {
      const had = JSON.stringify(WK.data);
      WK.data = data;
      WK.at = Date.now();
      if (JSON.stringify(data) !== had && ['packs', 'duel', 'lb'].includes(view)) {
        const el = document.getElementById('wkban');
        if (el) el.outerHTML = weekHTML(el.dataset.where);
        if (view === 'lb') render(false);
      }
    }
  } catch (e) {}
  WK.busy = false;
}

const wkLeft = () => {
  const s = Math.max(0, Math.floor((weekEnds() - Date.now()) / 1000)),
    d = Math.floor(s / 86400),
    h = Math.floor((s % 86400) / 3600),
    m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
};

// The banner at the top of the Pack Shop and the Dungeon
function weekHTML(where) {
  const k = weekEl(),
    e = EL[k],
    d = WK.data && WK.data.week === weekIdx() ? WK.data : null;
  setTimeout(() => loadWeek(), 0);
  const mine = !ONLINE()
    ? ''
    : d
      ? d.me
        ? `You: <b>${fmt(d.me)}</b> defeated · #${d.rank}`
        : 'Defeat a monster with one to get on the board'
      : '';
  return `<div class="panel wkban" id="wkban" data-where="${where}" style="--c1:${e.c1};--c2:${e.c2}">
    <div class="wkel">${elIcon(k)}</div>
    <div class="wktxt"><b>${e.n} Week</b><span>${e.n} cards turn up 1.5× as often in packs and get <b>+3 power</b> in the Dungeon.${
      where === 'dg' || where === 'lb'
        ? ` <b>Challenge:</b> defeat the most Dungeon monsters with ${e.n} cards. The top 3 win Elite packs and coins.`
        : ''
    }</span>${mine ? `<small>${mine}</small>` : ''}</div>
    <div class="wkend"><small class="mute">Ends in</small><b>${wkLeft()}</b>${
      ONLINE() && where !== 'lb'
        ? `<button class="lnk" data-a="nav" data-v="lb">Challenge board</button>`
        : ''
    }</div></div>`;
}

// The challenge as a Leaderboards board (same shape as cd_leaderboard: top with ranks, then you)
function weekBoard() {
  const d = WK.data;
  if (!d || d.week !== weekIdx()) return null;
  return {
    top: d.top.map((x, i) => ({ rank: i + 1, name: x.name, n: x.n, me: x.me })),
    me: d.me ? { rank: d.rank, name: S.name, n: d.me } : null,
  };
}
