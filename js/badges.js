// Badges: earned once and kept forever. Online, the server awards them; offline play awards them locally.
'use strict';

const BADGE_ICONS = {
  fusion: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/><path d="M12 7.2v9.6"/>',
  anchor:
    '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 10h8M4 13c0 4.5 3.6 8 8 8s8-3.5 8-8M4 13l-1.5 2M4 13l2 1.5M20 13l1.5 2M20 13l-2 1.5"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  crown: '<path d="M4 18h16M5 17l-1-9 5 4 3-6 3 6 5-4-1 9z"/>',
  arena: '<path d="M5 5l11 11M14 18l4-4M16 20l4-4"/><path d="M19 5L8 16M10 18l-4-4M8 20l-4-4"/>',
  laurel:
    '<path d="M12 21V11"/><path d="M12 12c-4 0-6-3-6-7 3 0 6 2 6 7zM12 12c4 0 6-3 6-7-3 0-6 2-6 7z"/><path d="M8 17c-2 0-4-1-5-4 2-1 4 0 5 4zM16 17c2 0 4-1 5-4-2-1-4 0-5 4z"/>',
  prism: '<path d="M12 3l8 15H4z"/><path d="M12 3v15M7.5 12h9"/><path d="M20 18l2 2M4 18l-2 2"/>',
  pencil: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3M4 20l1-4"/>',
  reis: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z"/><path d="M5 21h14"/><circle cx="12" cy="13.5" r="1.3" fill="currentColor"/>',
  tester:
    '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 14h9"/><circle cx="10.5" cy="17" r=".8" fill="currentColor"/><circle cx="13.5" cy="18.5" r=".6" fill="currentColor"/>',
  set: '<rect x="7" y="3" width="11" height="15" rx="2"/><path d="M5 6.5v12a2 2 0 0 0 2 2h9"/><path d="M12.5 7.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/>',
  duel: '<path d="M4 4l10 10M4 4h4M4 4v4M20 4L10 14M20 4h-4M20 4v4M7 14l3 3-3 3-3-3zM17 14l-3 3 3 3 3-3z"/>',
  bm: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 7h6M9 10h4"/>',
  friend:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.6.1 4.4 1.8 5 4.9"/>',
  wcreator:
    '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  perf: '<path d="M6 3h12l3 5-9 13L3 8z"/><path d="M3 8h18M9 3l3 5 3-5M12 8v13M7.5 8L12 21l4.5-13"/>',
  asc: '<path d="M12 3l3 6-3 3-3-3z"/><path d="M5 14l7 7 7-7"/><path d="M8 11l-3 3M16 11l3 3"/>',
  upg: '<path d="M4 10h11l5-3v4l-4 2v2H8v-2c-2 0-4-1-4-3z"/><path d="M9 15l-1 5M15 15l1 5M6 20h12"/>',
  trade: '<path d="M3 9l4-4 4 4M7 5v10M21 15l-4 4-4-4M17 19V9"/>',
  dg: '<path d="M4 21V10a8 8 0 0 1 16 0v11"/><path d="M8 21v-9a4 4 0 0 1 8 0v9M3 21h18"/>',
  skull:
    '<path d="M12 3a8 8 0 0 0-8 8c0 3 1.5 4.6 3 5.5V20h10v-3.5c1.5-.9 3-2.5 3-5.5a8 8 0 0 0-8-8z"/><circle cx="9" cy="11.5" r="1.6"/><circle cx="15" cy="11.5" r="1.6"/><path d="M10 20v-2M14 20v-2"/>',
};
// Score bonus for each perfect-set badge, times the set's weight (the server uses the same number)
const PERF_BONUS = 5000;
// Holographic badges: a turning ring, and a coloured tile background on the profile
const SPECIAL = [
  'reis',
  'tester',
  'asc',
  'perf0',
  'perf1',
  'perf2',
  'perf3',
  'perf4',
  'pantheon',
  'deep',
  'dv30',
];
// [id, name, how it's earned, color, icon]
const BADGES = [
  ['reis', 'The “Reis”', 'The boss. A title given by the creator of Collector’s Demise.', '#ff3b3b', 'reis'],
  ['tester', 'Gametester', "Played Collector's Demise in its early days. Thank you!", '#ffcf4a', 'tester'],
  ['set0', 'Genesis Complete', 'Collected every Genesis card', '#3fe0c0', 'set'],
  ['set1', 'Eclipse Complete', 'Collected every Eclipse card', '#c9d2ff', 'set'],
  ['set2', 'Requiem Complete', 'Collected every Requiem card', '#ff3b5c', 'set'],
  ['set3', 'Zenith Complete', 'Collected every Zenith card', '#ffe08a', 'set'],
  ['set4', 'Abyss Complete', 'Collected every Abyss card', '#5fb4ff', 'set'],
  ['asc', 'Ascended', 'Gave up a full collection to ascend', '#b8a4ff', 'asc'],
  [
    'perf0',
    'Genesis Absolute',
    'Every Genesis card at Pristine 100, plus its Holo and Alt Art',
    '#3fe0c0',
    'perf',
  ],
  [
    'perf1',
    'Total Eclipse',
    'Every Eclipse card at Pristine 100, plus its Holo and Alt Art',
    '#c9d2ff',
    'perf',
  ],
  [
    'perf2',
    'Requiem Eternal',
    'Every Requiem card at Pristine 100, plus its Holo and Alt Art',
    '#ff3b5c',
    'perf',
  ],
  [
    'perf3',
    'Highest Light',
    'Every Zenith card at Pristine 100, plus its Holo and Alt Art',
    '#ffe08a',
    'perf',
  ],
  ['perf4', 'Bottomless', 'Every Abyss card at Pristine 100, plus its Holo and Alt Art', '#5fb4ff', 'perf'],
  ['fusion', 'Fusion Master', 'Found all three Zenith Fusion cards', '#ffb86b', 'fusion'],
  ['pantheon', 'Zenith Pantheon', 'Found all six Zenith Mythics', '#ffe08a', 'sun'],
  ['deep', 'Lords of the Deep', 'Found all six Abyss Mythics', '#5fb4ff', 'anchor'],
  ['dv30', 'Abyss Walker', 'Reached floor 30 of the Delve', '#ff3b5c', 'skull'],
  ...SETS.map((st, si) => [
    'holo' + si,
    `${st.n} Prism`,
    `Every ${st.n} Epic, Legendary and Mythic as a Holo`,
    '#9af4ff',
    'prism',
  ]),
  ...SETS.map((st, si) => [
    'alt' + si,
    `${st.n} Sketchbook`,
    `Every ${st.n} Epic, Legendary and Mythic as an Alt Art`,
    '#efe6d2',
    'pencil',
  ]),
  ['dv1', 'Into the Delve', 'Finished a Delve run', '#ff8a3d', 'dg'],
  ['dv10', 'Delver', 'Reached floor 10 of the Delve', '#ffb347', 'dg'],
  ['dv20', 'Deep Delver', 'Reached floor 20 of the Delve', '#c18bff', 'dg'],
  ['dvboss', 'Bossbreaker', 'Defeated a boss in the Delve', '#ffcf4a', 'crown'],
  ['bm', 'Binder Maker', 'Finished a binder in Binder Maker', '#5fd38e', 'bm'],
  ['wb0', 'Boss Slayer', 'Helped slay a World Boss', '#ff5c5c', 'skull'],
  ['wb1', 'Final Blow', 'Landed the killing blow on a World Boss', '#ffcf4a', 'crown'],
  ['ar0', 'Gladiator', 'Fought a match in the Demise Arena', '#ff5c5c', 'arena'],
  ['ar1', 'Arena Champion', 'Won 10 matches in the Demise Arena', '#ffcf4a', 'laurel'],
  ['upg', 'Forgemaster', 'Upgraded a card in the Grade Forge', '#ff9d3d', 'upg'],
  ['friend', 'Friendly', 'Made a friend', '#4fd6ff', 'friend'],
  ['trade', 'Trader', 'Completed a trade with a friend', '#ff5c93', 'trade'],
  [
    'wcreator',
    'Weekly Creator',
    "Made the most liked design of a week on the Creator's Dashboard",
    '#ffd84a',
    'wcreator',
  ],
];
// One-time badges that survive Reset progress
const KEEP_BADGES = ['reis', 'tester', 'wcreator'];
const BADGE = Object.fromEntries(BADGES.map(b => [b[0], b]));
// The badges that offline play can earn (friends, trades and Gametester need an account)
const LOCAL_BADGES = [
  'set0',
  'set1',
  'set2',
  'perf0',
  'perf1',
  'perf2',
  'set3',
  'perf3',
  'set4',
  'perf4',
  'fusion',
  'pantheon',
  'deep',
  'dv1',
  'dv10',
  'dv20',
  'dv30',
  'dvboss',
  'bm',
  'holo0',
  'holo1',
  'holo2',
  'holo3',
  'alt0',
  'alt1',
  'alt2',
  'holo4',
  'alt3',
  'alt4',
];

function badgeIcon(id, size = 'm') {
  const [, n, , col, ic] = BADGE[id];
  return `<span class="bdg ${size} ${SPECIAL.includes(id) ? 'holo ' + id : ''}" style="--bc:${col}" title="${esc(n)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BADGE_ICONS[ic]}</svg></span>`;
}

// The profile shows earned badges only, unless the "Unowned" switch is on (starts off)
let BD_UNOWNED = false;

// Profile panel: earned badges first (the special ones lead), then the ones still to earn
function badgesHTML() {
  const got = S.badges || {},
    have = BADGES.filter(b => got[b[0]]),
    left = BADGES.filter(
      b =>
        !got[b[0]] &&
        b[0] !== 'reis' &&
        // a set's Holo and Alt Art badges appear once its variants can be found
        !(/^(holo|alt)\d$/.test(b[0]) && !vOn(+b[0].slice(-1))) &&
        (ONLINE() || LOCAL_BADGES.includes(b[0])),
    );
  const when = id => new Date(got[id]).toLocaleDateString(LOCALE());
  const perfNote = () => 'Gives a big boost to your collection score. One of the rarest badges in the game.';
  // the extra line the special badges carry, shown when you hover or long-press their tile
  const note = id =>
    id === 'reis'
      ? 'One of a kind. Only one player has ever been given this badge.'
      : id === 'tester'
        ? 'Only players from the early version have this badge.'
        : id === 'asc'
          ? `Ascension level ${ascLevel()}. The mark of a collector who started over.`
          : id === 'pantheon'
            ? 'All six Zenith Mythics, from the Reborn Sun to the Last Light.'
            : id === 'deep'
              ? 'All six Abyss Mythics, from the Heart of the Vent to the Bottomless.'
              : perfNote();
  // every badge uses the same tile; the special ones (owned) get a coloured background
  const item = (b, on) =>
    `<div class="bditem ${on ? '' : 'off'} ${on && SPECIAL.includes(b[0]) ? 'sp ' + b[0] : ''}" ${on && SPECIAL.includes(b[0]) ? `title="${esc(note(b[0]))}"` : ''}>${badgeIcon(b[0])}<div><b>${b[1]}</b><span class="mute">${b[2]}${on ? ` · ${when(b[0])}` : ''}</span></div></div>`;
  // special badges lead the list
  const own = [...have.filter(b => SPECIAL.includes(b[0])), ...have.filter(b => !SPECIAL.includes(b[0]))]
    .map(b => item(b, true))
    .join('');
  const rest = BD_UNOWNED ? left.map(b => item(b, false)).join('') : '';
  return `<div class="panel badges"><div class="bdhead"><h3>Badges <span class="mute">${have.length} / ${have.length + left.length}</span></h3>
    <label class="sw"><span>Unowned</span><input type="checkbox" role="switch" data-a="bdunowned" ${BD_UNOWNED ? 'checked' : ''}><i aria-hidden="true"></i></label></div>
    ${own || rest ? `<div class="bdlist">${own}${rest}</div>` : `<p class="mute bdnone">${have.length ? 'Turn on Unowned to see the badges you can still earn.' : 'No badges yet. Turn on Unowned to see what you can earn.'}</p>`}</div>`;
}

// Small row of earned badges, for friend cards: one line, with "+N" for the ones that don't fit
const badgeRow = got =>
  BADGES.filter(b => got && got[b[0]])
    .map(b => badgeIcon(b[0], 's'))
    .join('') + '<span class="bmore" hidden></span>';
function fitBadges() {
  for (const row of $$('.frbadges')) {
    const icons = [...row.querySelectorAll('.bdg')],
      more = row.querySelector('.bmore');
    icons.forEach(i => (i.style.display = ''));
    if (!more) continue;
    more.hidden = true;
    if (row.scrollWidth <= row.clientWidth + 1) continue;
    more.hidden = false;
    const gone = [];
    for (let i = icons.length - 1; i > 0; i--) {
      icons[i].style.display = 'none';
      gone.unshift(icons[i].title);
      more.textContent = `+${gone.length}`;
      if (row.scrollWidth <= row.clientWidth + 1) break;
    }
    more.title = gone.join(', ');
    more.setAttribute('aria-label', `${gone.length} more badges: ${gone.join(', ')}`);
  }
}
let fitT;
window.addEventListener('resize', () => {
  clearTimeout(fitT);
  fitT = setTimeout(fitBadges, 120);
});

// Tell the player about badges they just earned
function newBadges(before, after) {
  if (!before || !after) return;
  const fresh = BADGES.filter(b => after[b[0]] && !before[b[0]]);
  fresh.forEach((b, i) => setTimeout(() => toast(`New badge: ${b[1]}`), 2200 + i * 2600));
}

// Offline play: award badges from the local collection and stats
function awardLocal() {
  if (!S || ONLINE()) return;
  const st = S.stats || {},
    got = (S.badges = S.badges || {}),
    before = { ...got },
    now = Date.now();
  const earned = {
    dv1: (st.dvr || 0) > 0,
    dv10: ((S.dvo && S.dvo.best) || 0) >= 10,
    dv20: ((S.dvo && S.dvo.best) || 0) >= 20,
    dv30: ((S.dvo && S.dvo.best) || 0) >= 30,
    dvboss: (st.dvbs || 0) > 0,
    bm: (st.bm || 0) > 0,
    upg: (st.up || 0) > 0,
    asc: (st.asc || 0) > 0,
  };
  SETS.forEach((_, si) => {
    earned['set' + si] = uniqIn(si) >= setCards(si).length;
    // every card at 100, and every Epic or better also as a Holo and an Alt Art at 100
    earned['perf' + si] = setCards(si).every(c =>
      [0, 1, 2].every(v => (v && c.ri < 3) || copies(c.id).some(x => (x.v || 0) === v && x.g === 100)),
    );
    earned['holo' + si] = varIn(si, 1)[0] === varIn(si, 1)[1];
    earned['alt' + si] = varIn(si, 2)[0] === varIn(si, 2)[1];
  });
  earned.fusion = CARDS.filter(c => c.el2 && c.set === 3).every(c => copies(c.id).length);
  earned.pantheon = setCards(3)
    .filter(c => c.ri === 5)
    .every(c => copies(c.id).length);
  earned.deep = setCards(4)
    .filter(c => c.ri === 5)
    .every(c => copies(c.id).length);
  for (const k in earned) if (earned[k] && !got[k]) got[k] = now;
  newBadges(before, got);
}
