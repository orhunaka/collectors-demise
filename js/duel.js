// Dungeon & Minigames page: the Dungeon (which replaced Duels in v5.0) and the minigames, in tabs.
'use strict';

// The page's open tab
let SW = { tab: 'dg' };

const GAME_TABS = [
  ['dg', 'Dungeon'],
  ['ar', 'Arena'],
  ['bm', 'Binder Maker'],
];

function vDuel() {
  // the World Boss test room is listed only for admins
  const TABS = GAME_TABS.concat(typeof WB !== 'undefined' && WB.ok ? [['wb', 'World Boss · test']] : []);
  if (!TABS.some(([k]) => k === SW.tab)) SW.tab = 'dg';
  const tabs = `<div class="vh"><h2>Dungeon &amp; Minigames</h2><span class="mute">${S.stats.dgc ? `${fmt(S.stats.dgc)} clear${S.stats.dgc === 1 ? '' : 's'}` : ''}</span></div>
  <div class="tabs mhide" role="tablist">${TABS.map(
    ([k, l]) =>
      `<button role="tab" aria-selected="${SW.tab === k}" class="${SW.tab === k ? 'on' : ''}" data-a="mgtab" data-v="${k}">${l}</button>`,
  ).join('')}</div>${mobileSelect(TABS, SW.tab, 'mgtab', 'Choose a game')}`;
  if (SW.tab === 'bm') return tabs + binderHTML();
  if (SW.tab === 'wb') return tabs + wbHTML();
  // a match takes the whole page, like a Dungeon run
  if (SW.tab === 'ar') return AR.v && AR.v.status === 'match' ? arenaHTML() : tabs + arenaHTML();
  // during a run the Dungeon takes the whole page, so the tabs can't be switched by accident
  const r = DGS().run;
  return r ? dungeonHTML() : tabs + dungeonHTML();
}
