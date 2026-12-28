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
        `There are four sets: <b>Genesis</b>, <b>Eclipse</b>, <b>Requiem</b> and <b>Zenith</b>. Each new set opens once you have found ${UNLOCK_AT} different cards from the one before it.`,
        'Every card has an <b>element</b>: Ember, Tide, Grove, Storm, Stone or Void. Each one beats the next: Ember beats Grove, Grove beats Stone, Stone beats Storm, Storm beats Tide, Tide beats Void and Void beats Ember.',
        'Zenith has three <b>Fusion</b> cards (marked ⟡) with two elements. They count as both: strong against what either element beats, and weak to what beats either one.',
        `<span>Every card has a <b>rarity</b>:</span> ${RAR.map(r => `<span class="hrar" style="--rc:${r.col}">${r.n}</span>`).join(' ')}`,
        'Every copy you pull also gets a <b>grade</b> from 1 to 100: 80 and up is Near Mint, 90 Mint, 95 Gem Mint, and a perfect 100 is Pristine, the rarest thing in the game.',
        'Your <b>collection score</b> (★ at the top) counts the best copy of every card you own by rarity and grade, plus bonuses for finishing sets and element groups. Your score sets your rank, from Novice upward.',
        'Coins (● at the top) buy packs and power everything else. Your binder earns coins every hour, even while you are away.',
      ],
    ],
    [
      'col',
      'Binder',
      'col',
      'Your collection, set by set.',
      [
        'Every card you have found is shown with the grade of your best copy. Cards you have not found yet are dark slots with their number. Once the Holo and Alt Art of a set are unlocked (see Ascension), each of its Epic, Legendary and Mythic cards also gets a Holo and an Alt Art slot. Set completion still counts only the regular cards.',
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
        'Each set also has a <b>Holo Pack</b> and an <b>Alt Art Pack</b>: 3 cards, all Epic or better, every one that version. They open once you own every normal card of the set, no Ascension needed.',
        'Tap <b>Open</b> to swipe through the cards one by one. Pick a number with − and + (or <b>Max</b>) to buy many packs at once, <b>Buy &amp; Open</b> them straight away, or tap <b>Open all</b> to open every pack of that kind you own.',
        'Free packs wait at the top of the page: a basic pack every 10 minutes, a Premium every 2 hours and an Elite every 8 hours. Each one waits until you open it, and its cards come from every set you have unlocked.',
        'A card marked <b>New</b> is one you did not have; <b>Upgrade</b> means it beat your best grade.',
      ],
    ],
    [
      'dungeon',
      'The Dungeon',
      'duel',
      'Take a party of 5 cards down 10 floors.',
      [
        'Pick 5 different cards from your binder. Each tier has a <b>budget</b>: cards cost points by rarity (Common 1 up to Mythic 6), and Normal and Nightmare cap the rarity you can bring.',
        'On each floor, choose a path: <b>Monsters</b>, <b>Treasure</b>, a <b>Shrine</b> (a blessing for the run) or an <b>Event</b> (a choice with a risk). Floors 3, 6 and 9 are guard floors, and treasure, shrines and events are sometimes guarded too.',
        "In a fight, tap <b>Attack</b> and your whole party clashes with the first monster together. The party's power is the average of its living cards (rarity + grade ÷ 10, +8 for each card whose element beats the monster's), plus one d20 roll (the monster rolls one too). A natural 20 is a Critical: an automatic win for 2 damage. A natural 1 is a Fumble: an automatic loss. Win the clash to hurt the monster; lose and one of your cards takes the hit.",
        'Instead of attacking, a card can use its <b>element skill</b>: Inferno deals 1 damage (2 if Ember beats the monster), Mending Wave heals every card 1 HP, Thornbind takes 4 power from the monster, Chain Lightning hits the first two monsters, Bulwark blocks the next hit and Rift deals 1 damage through a Ward. Skills share one cooldown: after any skill, no card can use one for 3 turns. The monster still takes its turn: it rolls its d20 against your party, and if it wins, one of your cards is hit.',
        '<b>Element of the Week</b>: every Monday a new element is featured. Its cards turn up 1.5× as often in packs and get +3 power here, and the weekly challenge ranks who defeats the most monsters with them. The top 3 win Elite packs and coins when the week ends.',
        'Floor 10 holds the <b>boss of the week</b>, with its own rule. Beat it to clear the tier: Normal opens Nightmare, Nightmare opens the Abyss, and the Abyss goes on forever.',
        'Every run needs a key. You get one free key a day and can buy more. Your cards are never lost, and loot is yours the moment you find it.',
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
      'Fight other collectors, or play a quick game, on the Dungeon & Minigames page.',
      [
        '<b>Demise Arena</b> (needs an account): a 3v3 battle. Pick a squad of 3 cards (up to 12 points: Common 1 … Mythic 6) and find a match. Zenith Mythics cast a stronger version of their element skill (50% more), with its own name. Empty seats are filled by bots after 15 seconds.',
        "One card from each squad fights at a time. Each round you have 10 seconds to <b>Attack</b> an enemy, <b>Guard</b> an ally (they take half damage) or use your card's <b>element skill</b> (every 3rd round). Everyone's moves play out together.",
        'Skills: Ember <b>Inferno</b> burns, Tide <b>Mending Wave</b> heals, Stone <b>Bulwark</b> shields, Storm <b>Chain Lightning</b> hits twice, Grove <b>Thornbind</b> poisons and Void <b>Rift</b> ignores guard and shields.',
        'Knock out all 9 enemy cards, or have more standing after 10 rounds. Matches pay coins (up to 10 a day) and change your Arena rating. If you miss 3 rounds in a row, a bot plays for you.',
        '<b>Binder Maker</b>: file shuffled cards into a binder in the right order (set, then card number). Every binder earns coins and raises your Bindermaker level, which boosts your hourly income.',
      ],
    ],
    [
      'quests',
      'Quests',
      'quests',
      'Small goals that pay coins.',
      [
        'Five quests are active at all times, like "Open 3 packs" or "Defeat 5 monsters in the Dungeon". Claim a finished one and a new one appears.',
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
      ],
    ],
    [
      'forge',
      'Grade Forge',
      'forge',
      'Raise the grade of your best copy.',
      [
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
        'Each Ascension asks for one more complete set: your first needs only Genesis, the second Genesis and Eclipse, the third adds Requiem and the fourth Zenith. Once the Holo and Alt Art of a set are unlocked, they count too: your second Ascension needs every Genesis Holo and Alt Art as well. Your cards, packs and coins reset; your badges, friends, stats and perks stay.',
        'It still pays to collect more before you ascend: every card adds to your score, and 20% of your score is banked forever as Legacy.',
        'Each time you ascend you pick one of three <b>perks</b> that last forever, like more coins an hour or better odds in packs. Not happy with the three on offer? A <b>Perk Reroll</b> shows three new ones for 50,000 coins, 15% more each time, back to 50,000 after you ascend.',
        'Each Ascension level adds 10% to your score, and 20% of your score is banked forever as <b>Legacy</b>.',
        "Every Ascension unlocks <b>Holo</b> and sketchbook <b>Alt Art</b> cards for one more set: Genesis at Ascension 1, Eclipse at 2, Requiem at 3 and Zenith at 4. In an unlocked set, Epic and better pulls can come out as a Holo or an Alt Art. Before that, a set's Holo and Alt Art packs already bring them.",
      ],
    ],
    [
      'lb',
      'Leaderboards',
      'lb',
      'See how you rank against everyone.',
      [
        'Four boards: Ascension Legacy, collection score, cards found and Dungeon depth. Each shows the top 3 and where you stand.',
        'Leaderboards need an account.',
      ],
    ],
    [
      'create',
      "Creator's Dashboard",
      'create',
      'Design your own card each week.',
      [
        'Upload an image and give your card a name. From Monday to Saturday, everyone gives thumbs up to the designs they like.',
        'On Sunday the most liked design wins: its creator gets it as a creator card and the Weekly Creator badge.',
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
        'Your binder earns coins every hour: 1,000, plus 50 per card found, plus 1 per score point, with bonuses from Bindermaker levels and friends. It keeps earning for up to 8 hours while you are away.',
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
      ],
    ],
  ];
}

function vHelp() {
  const T = helpTopics();
  const steps = [
    ['packs', 'Open packs', 'Start with your free packs and find your first cards.'],
    ['quests', 'Do quests', 'Finish quests for coins, then buy more packs.'],
    ['duel', 'Enter the Dungeon', 'Take your best cards down for loot and glory.'],
    ['col', 'Complete sets', 'Find every card and chase perfect grades.'],
  ];
  return `<div class="vh"><h2>How to Play</h2></div>
  <div class="panel hhero"><div><h3>Collect every card. Chase the perfect grade.</h3><p class="mute">Open packs to find cards, grow your binder, and use your collection in the Dungeon and minigames. Every card has a rarity and every copy a grade, so there's always something better to pull.</p></div>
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
