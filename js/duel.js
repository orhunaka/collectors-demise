// Delve & Minigames page: the Delve (which replaced the Dungeon in v7.0), the minigames and Grave Six, in tabs.
'use strict';

// The page's open tab
let SW = { tab: 'dv' };

const GAME_TABS = [
  ['dv', 'Delve'],
  ['ar', 'Arena'],
  ['bm', 'Binder Maker'],
  ['gs', 'Grave Six'],
];

// Its Turkish lives here, not in tr.js, because tr.js is rebuilt from tables that don't have it.
Object.assign(TR_DICT, {
  'Grave Six': 'Grave Six',
  'Play Grave Six': 'Grave Six oyna',
  'A first-person shooter in the yard of {@}. One revolver, two kinds of knife, and bots on both sides.':
    '{@} avlusunda birinci şahıs nişancı oyunu. Bir altıpatlar, iki tür bıçak ve iki tarafta botlar.',
  'Finished matches pay souls, which open loot boxes with new looks for your weapons. Souls and weapon skins are kept in this browser, apart from your coins and cards.':
    'Biten maçlar ruh kazandırır; ruhlar, silahların için yeni görünümler içeren ganimet kutularını açar. Ruhlar ve silah görünümleri bu tarayıcıda tutulur, altınlarından ve kartlarından ayrıdır.',
  'Grave Six needs a mouse and keyboard. Open it on a computer to play.':
    'Grave Six fare ve klavye ister. Oynamak için bir bilgisayarda aç.',
  '<b>Grave Six</b> (on a computer): a first-person shooter with bots. Finished matches pay souls for loot boxes with weapon looks. Souls and looks stay in your browser and are separate from your coins and cards.':
    '<b>Grave Six</b> (bilgisayarda): botlarla birinci şahıs nişancı oyunu. Biten maçlar, silah görünümleri içeren ganimet kutuları için ruh kazandırır. Ruhlar ve görünümler tarayıcında kalır, altınlarından ve kartlarından ayrıdır.',
});

// Grave Six is a first-person shooter on its own page (grave-six/). It needs a mouse and keyboard, so the
// iOS app doesn't list it and phones on the website get a note instead of the button.
const gsTouch = () => matchMedia('(hover: none) and (pointer: coarse)').matches;
function graveHTML() {
  return `<div class="panel gsix"><img src="grave-six/cover.jpg" width="1200" height="630" alt="">
  <div><h3>Grave Six</h3><p>A first-person shooter in the yard of Requiem. One revolver, two kinds of knife, and bots on both sides.</p>
  <p class="mute">Finished matches pay souls, which open loot boxes with new looks for your weapons. Souls and weapon skins are kept in this browser, apart from your coins and cards.</p>
  ${gsTouch() ? '<p class="gsnote">Grave Six needs a mouse and keyboard. Open it on a computer to play.</p>' : '<a class="gsgo" href="grave-six/">Play Grave Six</a>'}</div></div>`;
}

function vDuel() {
  const TABS = IN_APP() ? GAME_TABS.filter(([k]) => k !== 'gs') : GAME_TABS;
  if (!TABS.some(([k]) => k === SW.tab)) SW.tab = 'dv';
  const tabs = `<div class="vh"><h2>Delve &amp; Minigames</h2><span class="mute">${dvBestFloor() ? tf('Deepest floor: {#}', dvBestFloor()) : ''}</span></div>
  <div class="tabs mhide" role="tablist">${TABS.map(
    ([k, l]) =>
      `<button role="tab" aria-selected="${SW.tab === k}" class="${SW.tab === k ? 'on' : ''}" data-a="mgtab" data-v="${k}">${l}</button>`,
  ).join('')}</div>${mobileSelect(TABS, SW.tab, 'mgtab', 'Choose a game')}`;
  if (SW.tab === 'bm') return tabs + binderHTML();
  if (SW.tab === 'gs') return tabs + graveHTML();
  // a match takes the whole page, like a Delve run
  if (SW.tab === 'ar') return AR.v && AR.v.status === 'match' ? arenaHTML() : tabs + arenaHTML();
  // during a run the Delve takes the whole page, so the tabs can't be switched by accident
  return dvInRun() ? delveHTML() : tabs + delveHTML();
}
