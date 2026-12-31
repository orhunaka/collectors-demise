// How to Play: a guide to every page, as a "start here" path plus one fold-out section per topic.
// The betting minigames are switched off, so they are not explained here.
'use strict';

const HELP_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>';
let HELP = { open: 'basics' };

const menuIcon = v => (MENU.find(m => m[0] === v) || [])[2] || HELP_ICON;

// [key, title, page to open (or null), one-line summary, points]
function helpTopics() {
  return [
    [
      'basics',
      'The basics',
      null,
      'Cards, rarities, grades and your score.',
      [
        `There are five sets: <b>Genesis</b>, <b>Eclipse</b>, <b>Requiem</b>, <b>Zenith</b> and <b>Abyss</b>. Each new set opens once you have found ${UNLOCK_AT} different cards from the one before it.`,
        'Every card has an <b>element</b>: Ember, Tide, Grove, Storm, Stone or Void. Each one beats the next: Ember beats Grove, Grove beats Stone, Stone beats Storm, Storm beats Tide, Tide beats Void and Void beats Ember.',
        'Zenith has three <b>Fusion</b> cards (marked ⟡) and Abyss has one, each with two elements. They count as both: strong against what either element beats, and weak to what beats either one.',
        `<span>Every card has a <b>rarity</b>:</span> ${RAR.map(r => `<span class="hrar" style="--rc:${r.col}">${r.n}</span>`).join(' ')}`,
        'Every copy you pull also gets a <b>grade</b> from 1 to 100: 80 and up is Near Mint, 90 Mint, 95 Gem Mint, and a perfect 100 is Pristine, the rarest thing in the game.',
        'Your <b>collection score</b> (★ at the top) counts the best copy of every card you own by rarity and grade (your best Holo and Alt Art of a card count too), plus bonuses for finishing sets and element groups. A card at Pristine 100 adds half its points again. Your score sets your rank, from Novice upward.',
        'Coins (● at the top) buy packs and power everything else. Your binder earns coins every hour, even while you are away.',
      ],
    ],
    [
      'col',
      'Binder',
      'col',
      'Your collection, set by set.',
      [
        'Every card you have found is shown with the grade of your best copy. Cards you have not found yet are dark slots with their number. Each Epic, Legendary and Mythic card also has a Holo and an Alt Art slot. Set completion still counts only the regular cards.',
        'Tap a card to see its details: its stats, what it is strong against and every copy you own. You can sell spare copies from there.',
        'Use the filters to find cards by element or rarity, or to show only what you are missing.',
        'Reach card-count milestones and finish element sets (every card of one element) to claim coins and packs right on this page.',
      ],
    ],
    [
      'packs',
      'Packs',
      'packs',
      'Open packs to find cards.',
      [
        'Each set has three packs. Pricier packs have better odds, and every pack lists its exact odds.',
        'Each set also has a <b>Holo Pack</b> and an <b>Alt Art Pack</b>: 3 cards, all Epic or better, every one that version. They open together with the set.',
        '<b>Missing cards today</b>: every day the Pack Shop offers 3 cards you are missing, from the sets you are still collecting. They cost coins only and come at a random grade, like a pack pull. New offers arrive at midnight, Türkiye time.',
        'Once a set is <b>mastered</b> (every card, Holo and Alt Art at Pristine 100), its packs are retired: free packs and rewards skip it, and its unopened packs become packs of your newest set.',
        'Tap <b>Open</b> to swipe through the cards one by one. Pick a number with − and + (or <b>Max</b>) to buy many packs at once, <b>Buy &amp; Open</b> them straight away, or tap <b>Open all</b> to open every pack of that kind you own.',
        'Free packs wait at the top of the page: a basic pack every 10 minutes, a Premium every 2 hours and an Elite every 8 hours. Each one waits until you open it, and its cards come from every set you have unlocked.',
        'A card marked <b>New</b> is one you did not have; <b>Upgrade</b> means it beat your best grade.',
      ],
    ],
    [
      'delve',
      'The Delve',
      'duel',
      'Take one Common hero down, floor after floor, as deep as you dare.',
      [
        'Choose one of your <b>Common</b> cards as your hero; your best copy of it goes down. Its power is rarity + grade ÷ 10, +1 for every 10 grades above 50, and +1 for every floor you go down. Its HP is 20 + grade ÷ 10. A run costs 2,000 coins.',
        'Every floor is a new map that stays dark until you explore it. Tap to walk. Clear every <b>monster room</b> (red) to open the <b>stairs</b>. There is also a <b>chest</b> (coins, sometimes a pack) and a <b>shrine</b> (a heal, +6 power for the floor, or your skill ready at once). From floor 3 one room holds an <b>elite</b>, and every 5th floor a <b>boss</b> guards the stairs.',
        'In a fight, tap <b>Attack</b>: your hero and the monster each roll a d20 and add their power (+8 for the element that beats the other). Win the clash to hurt the monster (1 damage, +1 for every 5 points you win by); lose and you take its hit, which grows deeper down. A natural 20 is a Critical, a natural 1 a Fumble. Monsters grow stronger on every floor, and a fight that drags past 20 turns enrages the monster.',
        "Your hero's <b>element skill</b> (Inferno, Mending Wave, Thornbind, Chain Lightning, Bulwark or Rift) grows every 5 floors. After you use it, it rests 3 turns, and the monster still strikes back.",
        'Every 5 floors you choose a <b>boon</b> (Common, Rare or Epic) that lasts the whole run. After every boss the <b>Wandering Merchant</b> sells upgrades for the coins you found.',
        'Coins you find stay in the Delve, for the merchant. <b>Packs</b> you find (from bosses and chests) are yours when the run ends: all of them if you leave by the stairs, half if you fall. Packs are Elite packs of your newest unlocked set.',
        '<b>Element of the Week</b>: every Monday a new element is featured. Its cards turn up 1.5× as often in packs and get +3 power here, and the weekly challenge ranks who defeats the most Delve monsters with a hero of that element. The top 3 win Elite packs and coins when the week ends.',
      ],
    ],
    [
      'wb',
      'World Boss',
      'wb',
      'Every day for one hour, all collectors fight one giant boss together. Needs an account.',
      [
        'The boss rises every day at 21:00 Türkiye time (the menu shows the time left, or LIVE). You have one hour to bring down its shared health bar together. The boss grows stronger with every raider who joins, so even a small raid can win.',
        'Join with any 3 cards. The element that beats the boss deals 1.5× damage. At 75%, 50% and 25% health the boss changes element and raises a shield. Only its weak element breaks the shield quickly (2×, other elements ¼); shattering it staggers the boss for 15 seconds of +50% damage. Below 10% health it becomes enraged: it attacks faster and harder but takes 25% more damage.',
        'Tap <b>Attack</b> and all 3 of your cards hit together (stunned cards sit out); the attack recharges in 10 seconds. Each card can also use its element skill every 20 seconds, and skills help the whole raid: Thornbind makes everyone hit harder, Bulwark blocks the next boss attack, Mending Wave wakes stunned cards, Rift cracks a shield as if it were the weak element.',
        'The boss strikes back every minute or so. When it winds up, tap Brace before the countdown ends: you take nothing and your next strike is a 1.5× Riposte. Miss it and one of your cards is stunned for a minute (two cards for 90 seconds when it is enraged).',
        "When the hour ends, everyone who dealt damage earns a chest by damage: coins and Elite packs (fewer if the boss survives). Helping slay it earns the Boss Slayer badge, the killing blow earns Final Blow, and the top 10 unlock the Raider's Crest profile frame. If the boss falls, every raider also wins one random animated crest or profile picture; if it survives, only the top 3 by damage do (nothing if it's a duplicate).",
      ],
    ],
    [
      'mini',
      'Arena and minigames',
      'duel',
      'Fight other collectors, or play a quick game, on the Delve & Minigames page.',
      [
        '<b>Demise Arena</b> (needs an account): a 3v3 battle. Pick a squad of 3 cards (up to 12 points: Common 1 … Mythic 6) and find a match. Zenith Mythics cast a stronger version of their element skill (50% more), with its own name. Empty seats are filled by bots after 15 seconds.',
        "One card from each squad fights at a time. Each round you have 10 seconds to <b>Attack</b> an enemy, <b>Guard</b> an ally (they take half damage) or use your card's <b>element skill</b> (every 3rd round). Everyone's moves play out together.",
        'Skills: Ember <b>Inferno</b> burns, Tide <b>Mending Wave</b> heals, Stone <b>Bulwark</b> shields, Storm <b>Chain Lightning</b> hits twice, Grove <b>Thornbind</b> poisons and Void <b>Rift</b> ignores guard and shields.',
        'Knock out all 9 enemy cards, or have more standing after 10 rounds. Matches pay coins (up to 10 a day) and change your Arena rating. If you miss 3 rounds in a row, a bot plays for you.',
        '<b>Binder Maker</b>: file shuffled cards into a binder in the right order (set, then card number). Every binder earns coins and raises your Bindermaker level, which boosts your hourly income.',
        ...(IN_APP()
          ? []
          : [
              '<b>Grave Six</b> (on a computer): a first-person shooter with bots. Finished matches pay souls for loot boxes with weapon looks. Souls and looks stay in your browser and are separate from your coins and cards.',
            ]),
      ],
    ],
    [
      'quests',
      'Quests',
      'quests',
      'Small goals that pay coins.',
      [
        'Five quests are active at all times, like "Open 3 packs" or "Defeat 5 monsters in the Delve". Claim a finished one and a new one appears.',
      ],
    ],
    [
      'market',
      'Market',
      'market',
      'Sell your duplicates for coins.',
      [
        'Your best copy of each card is always kept (and your best Holo and Alt Art copy too), so only true duplicates are listed.',
        'Price depends on rarity, grade and set: Mint 90+ sells for 2.5×, Gem Mint 95+ for 4× and a Pristine 100 for 12×.',
        'Sell one card at a time, every Common and Uncommon at once, or all duplicates at once.',
        'The <b>Cosmetics</b> tab sells card sleeves, Binder backgrounds and titles for coins, at fixed prices. Buy one and it goes on at once; switch between the ones you own any time. Friends see your title and sleeve.',
      ],
    ],
    [
      'forge',
      'Grade Forge',
      'forge',
      'Raise the grade of your best copy.',
      [
        'Open it from the Binder: <b>Grade Forge</b> is the tab next to <b>Collection</b> at the top of the page.',
        "Each try costs coins and one duplicate of the same card (your lowest-grade copy). It's chance-based: the higher the grade, the lower the odds.",
        'Switch to <b>Holo &amp; Alt Art</b> at the top to forge those versions. A Holo forges with a spare Holo of the same card, an Alt Art with a spare Alt Art; plain copies are never used for them.',
        'Below 95, a miss can sometimes lower the grade by a point or two, so decide how far to push. From 95 up, a miss never lowers the grade.',
        '<b>Batch forge</b>: use − and + on each card to choose how many tries it gets (up to its spare duplicates), then tap <b>Forge all</b> to run them in one go. A card stops early if it reaches 100 or runs out of duplicates, and everything stops if you run out of coins. Max all fills in every card at once.',
      ],
    ],
    [
      'asc',
      'Ascension',
      'asc',
      'Start over, stronger, once you have every card.',
      [
        'Each Ascension asks for one more complete set: your first needs only Genesis, the second Genesis and Eclipse, the third adds Requiem, the fourth Zenith and the fifth Abyss. After that, every Ascension asks for every set, and there is no top level. Only the normal cards count, not Holo or Alt Art. Your cards, packs and coins reset; your badges, friends, stats and perks stay.',
        'Each time you ascend you pick one of three <b>perks</b> that last forever, like more coins an hour or better odds in packs. Not happy with the three on offer? A <b>Perk Reroll</b> shows three new ones for 50,000 coins, 15% more each time, back to 50,000 after you ascend.',
        'Each Ascension level adds 15% to your score, forever. Legacy banked before v8.0 stays on your score.',
        "In every set, Epic and better pulls can come out as a <b>Holo</b> or a sketchbook <b>Alt Art</b>. Each set's Holo and Alt Art packs open with the set and bring only them.",
      ],
    ],
    [
      'lb',
      'Leaderboards',
      'lb',
      'See how you rank against everyone.',
      [
        'Four boards: collection score, Ascension, cards found and Delve depth. Each shows the top 3 and where you stand.',
        'Leaderboards need an account.',
      ],
    ],
    [
      'create',
      "Creator's Dashboard",
      'create',
      'Design your own card each month.',
      [
        'Upload an image and give your card a name. All month long, everyone gives thumbs up to the designs they like.',
        'On the last day of the month the most liked design wins: its creator gets it as a creator card and the Top Creator badge.',
        "Your creator cards are kept in the <b>Creators Binder</b>, a special binder on the Binder page with no limit. They don't count toward sets or your score; they're just for show.",
        "Other players can find past winning designs in the <b>Creator's Pack</b> in the Pack Shop (25,000 coins, one card, 5% chance of a creator card).",
      ],
    ],
    [
      'friends',
      'Friends and trading',
      'friends',
      'Add friends to earn more and trade cards.',
      [
        'Friends and Chat share the <b>Social</b> entry in the menu: switch between them with the tabs at the top.',
        'Share your friend code or link. Every friend adds 10% to your hourly coins, for up to 10 friends.',
        'Open a friend to see their collection and send a trade: up to 5 of your cards and some coins for up to 5 of theirs. They can accept or decline.',
      ],
    ],
    [
      'chat',
      'Chat',
      'chat',
      'Talk with every player, or privately with friends.',
      [
        'The global room is open to everyone; private chats are only between friends.',
        'Tap ⋯ on a message to report it or block its sender.',
      ],
    ],
    [
      'profile',
      'Profile, income and badges',
      'profile',
      'Your stats, coin income and badges.',
      [
        'Your binder earns coins every hour: 1,000, plus 50 per card found, plus 250 × the square root of your collection score (it grows more slowly the bigger your score gets), with bonuses from Bindermaker levels and friends. It keeps earning for up to 8 hours while you are away.',
        'Tap <b>Edit profile</b> to choose your profile picture and frame, all drawn in the game, and write a short About me (up to 150 characters). Your friends see them on your friend card.',
        'Badges are earned once and kept forever. Some are holographic and very rare.',
        'Your score breakdown shows exactly where every point comes from.',
      ],
    ],
    [
      'settings',
      'Settings',
      'settings',
      'Sound, account and more.',
      [
        'Turn music and sound effects on or off, sign in or out, hide offensive words in chat and manage blocked players.',
        'Without an account the game saves on this device only. With one, your progress is saved online and works on every device.',
        "The version number under <b>About</b> opens the full list of updates. After each new version, a short <b>What's new</b> window shows once.",
      ],
    ],
  ];
}

function vHelp() {
  const T = helpTopics();
  const steps = [
    ['packs', 'Open packs', 'Start with your free packs and find your first cards.'],
    ['quests', 'Do quests', 'Finish quests for coins, then buy more packs.'],
    ['duel', 'Enter the Delve', 'Take your best Common down for packs and glory.'],
    ['col', 'Complete sets', 'Find every card and chase perfect grades.'],
  ];
  return `<div class="vh"><h2>How to Play</h2></div>
  <div class="panel hhero"><div><h3>Collect every card. Chase the perfect grade.</h3><p class="mute">Open packs to find cards, grow your binder, and use your collection in the Delve and minigames. Every card has a rarity and every copy a grade, so there's always something better to pull.</p></div>
  <ol class="hsteps">${steps
    .map(
      ([v, t, d], i) =>
        `<li><button data-a="nav" data-v="${v}"><span class="hn">${i + 1}</span><b>${t}</b><small>${d}</small></button></li>`,
    )
    .join('')}</ol></div>
  <div class="hchips">${T.map(([k, t]) => `<button class="${HELP.open === k ? 'on' : ''}" data-a="helpgo" data-v="${k}">${t}</button>`).join('')}</div>
  <div class="hlist">${T.map(
    ([k, t, page, sum, pts]) =>
      `<details class="panel hsec" id="help-${k}" ${HELP.open === k ? 'open' : ''}><summary><span class="hic">${page ? menuIcon(page) : HELP_ICON}</span><span><b>${t}</b><small class="mute">${sum}</small></span><span class="hch" aria-hidden="true">›</span></summary>
    <ul>${pts.map(p => `<li>${p}</li>`).join('')}</ul>${page ? `<button class="lnk hgo" data-a="nav" data-v="${page}">Go to ${t.split(' and ')[0]} →</button>` : ''}</details>`,
  ).join('')}</div>
  <p class="mute" style="font-size:14px;text-align:center;margin:18px 0 6px">Still stuck? Ask in Chat, or write to hello@collectorsdemise.com.</p>`;
}

// Remember which topic is open, so a redraw keeps it open
document.addEventListener(
  'toggle',
  e => {
    const d = e.target;
    if (d.classList && d.classList.contains('hsec') && d.open) HELP.open = d.id.replace('help-', '');
  },
  true,
);
// Open one topic (from the chips) and bring it into view
function helpGo(k) {
  HELP.open = k;
  render();
  $('#help-' + k)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
