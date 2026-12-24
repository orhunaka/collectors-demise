// Dungeon & Minigames page: the Dungeon (which replaced Duels in v5.0) and the minigames, in tabs.
'use strict';

// The minigames that stake coins on chance are switched off everywhere (no simulated gambling).
// Their code stays so they could come back; take a key out of BET_GAMES to show it again.
const BET_GAMES = ['switch', 'flip', 'gf', 'gd'];
const gameShown = k => !BET_GAMES.includes(k);

const GAME_TABS = [
  ['dg', 'Dungeon'],
  ['switch', 'Card Switcher'],
  ['flip', 'Coinflip'],
  ['bm', 'Binder Maker'],
  ['gf', 'Grim Fifty'],
  ['gd', 'Guess the Demise'],
];

function vDuel() {
  if (!gameShown(SW.tab)) SW.tab = 'dg';
  const tabs = `<div class="vh"><h2>Dungeon &amp; Minigames</h2><span class="mute">${S.stats.dgc ? `${fmt(S.stats.dgc)} clear${S.stats.dgc === 1 ? '' : 's'}` : ''}</span></div>
  <div class="tabs mhide" role="tablist">${GAME_TABS.filter(([k]) => gameShown(k))
    .map(
      ([k, l]) =>
        `<button role="tab" aria-selected="${SW.tab === k}" class="${SW.tab === k ? 'on' : ''}" data-a="mgtab" data-v="${k}">${l}</button>`,
    )
    .join('')}</div>${mobileSelect(
    GAME_TABS.filter(([k]) => gameShown(k)),
    SW.tab,
    'mgtab',
    'Choose a game',
  )}`;
  if (SW.tab === 'switch') return tabs + switcherHTML();
  if (SW.tab === 'flip') return tabs + flipHTML();
  if (SW.tab === 'bm') return tabs + binderHTML();
  if (SW.tab === 'gf') return tabs + fiftyHTML();
  if (SW.tab === 'gd') return tabs + guessHTML();
  // during a run the Dungeon takes the whole page, so the tabs can't be switched by accident
  const r = DGS().run;
  return r ? dungeonHTML() : tabs + dungeonHTML();
}
