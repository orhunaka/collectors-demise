// Dungeon & Minigames page: the Dungeon (which replaced Duels in v5.0) and the minigames, in tabs.
'use strict';

function vDuel() {
  const tabs = `<div class="vh"><h2>Dungeon &amp; Minigames</h2><span class="mute">${S.stats.dgc ? `${fmt(S.stats.dgc)} clear${S.stats.dgc === 1 ? '' : 's'}` : ''}</span></div>
  <div class="tabs" role="tablist">${[
    ['dg', 'Dungeon'],
    ['switch', 'Card Switcher'],
    ['flip', 'Coinflip'],
    ['bm', 'Binder Maker'],
    ['gf', 'Grim Fifty'],
    ['gd', 'Guess the Demise'],
  ]
    .map(
      ([k, l]) =>
        `<button role="tab" aria-selected="${SW.tab === k}" class="${SW.tab === k ? 'on' : ''}" data-a="mgtab" data-v="${k}">${l}</button>`,
    )
    .join('')}</div>`;
  if (SW.tab === 'switch') return tabs + switcherHTML();
  if (SW.tab === 'flip') return tabs + flipHTML();
  if (SW.tab === 'bm') return tabs + binderHTML();
  if (SW.tab === 'gf') return tabs + fiftyHTML();
  if (SW.tab === 'gd') return tabs + guessHTML();
  // during a run the Dungeon takes the whole page, so the tabs can't be switched by accident
  const r = DGS().run;
  return r ? dungeonHTML() : tabs + dungeonHTML();
}
