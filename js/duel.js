// Delve & Minigames page: the Delve (which replaced the Dungeon in v7.0) and the minigames, in tabs.
'use strict';

// The page's open tab
let SW = { tab: 'dv' };

const GAME_TABS = [
  ['dv', 'Delve'],
  ['ar', 'Arena'],
  ['bm', 'Binder Maker'],
];

function vDuel() {
  const TABS = GAME_TABS;
  if (!TABS.some(([k]) => k === SW.tab)) SW.tab = 'dv';
  const tabs = `<div class="vh"><h2>Delve &amp; Minigames</h2><span class="mute">${dvBestFloor() ? tf('Deepest floor: {#}', dvBestFloor()) : ''}</span></div>
  <div class="tabs mhide" role="tablist">${TABS.map(
    ([k, l]) =>
      `<button role="tab" aria-selected="${SW.tab === k}" class="${SW.tab === k ? 'on' : ''}" data-a="mgtab" data-v="${k}">${l}</button>`,
  ).join('')}</div>${mobileSelect(TABS, SW.tab, 'mgtab', 'Choose a game')}`;
  if (SW.tab === 'bm') return tabs + binderHTML();
  // a match takes the whole page, like a Delve run
  if (SW.tab === 'ar') return AR.v && AR.v.status === 'match' ? arenaHTML() : tabs + arenaHTML();
  // during a run the Delve takes the whole page, so the tabs can't be switched by accident
  return dvInRun() ? delveHTML() : tabs + delveHTML();
}
