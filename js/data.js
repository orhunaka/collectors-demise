// Static game data: elements, rarities, sets, the card list, grades, packs, ranks and bots.
'use strict';

const EL = {
  ember: { n: 'Ember', c1: '#ff8a4c', c2: '#4a0c06' },
  tide: { n: 'Tide', c1: '#4cc3ff', c2: '#06204a' },
  grove: { n: 'Grove', c1: '#7be07b', c2: '#0d3315' },
  storm: { n: 'Storm', c1: '#ffe45c', c2: '#2c2466' },
  stone: { n: 'Stone', c1: '#d9b48c', c2: '#33241a' },
  void: { n: 'Void', c1: '#c18bff', c2: '#14072b' },
};
const ELK = Object.keys(EL);
// v6.7 Element of the Week: weeks start Monday 00:00 Istanbul time (UTC+3), week 0 began on 21 December 2026.
// Must match game.week_idx / game.week_el on the server.
const weekIdx = () => Math.floor((Date.now() + 3 * 3600e3 - Date.UTC(2026, 11, 21)) / 604800e3);
const weekEl = () => ELK[((weekIdx() % 6) + 6) % 6];
const weekEnds = () => Date.UTC(2026, 11, 21) - 3 * 3600e3 + (weekIdx() + 1) * 604800e3;
const isWeekCard = c => c && (c.el === weekEl() || c.el2 === weekEl());
// a pack's pick within a rarity: the week's element turns up 1.5x as often
const weekPick = list => {
  const w = list.map(c => (isWeekCard(c) ? 1.5 : 1)),
    t = w.reduce((a, b) => a + b, 0);
  let x = Math.random() * t;
  for (let i = 0; i < list.length; i++) if ((x -= w[i]) < 0) return list[i];
  return list[list.length - 1];
};
const BEATS = { ember: 'grove', grove: 'stone', stone: 'storm', storm: 'tide', tide: 'void', void: 'ember' };
const RAR = [
  { k: 'C', n: 'Common', pts: 10, val: 5, col: '#a3acb7' },
  { k: 'U', n: 'Uncommon', pts: 20, val: 12, col: '#5fd38e' },
  { k: 'R', n: 'Rare', pts: 40, val: 30, col: '#4fa9ff' },
  { k: 'E', n: 'Epic', pts: 80, val: 80, col: '#c375ff' },
  { k: 'L', n: 'Legendary', pts: 160, val: 200, col: '#ffc53d' },
  { k: 'M', n: 'Mythic', pts: 400, val: 600, col: '#ff5c93' },
];
const RK = { C: 0, U: 1, R: 2, E: 3, L: 4, M: 5 };
const RP = [10, 16, 24, 34, 46, 62];

// Each new set costs more (2.5x, and 2x for Zenith and Abyss); unlocks after 15 cards of the previous set.
const SETS = [
  {
    id: 'gen',
    n: 'Genesis',
    code: 'G',
    mult: 1,
    pts: 1,
    tiers: ['Wanderer', 'Arcane', 'Sovereign'],
    pel: ['grove', 'tide', 'void'],
  },
  {
    id: 'ecl',
    n: 'Eclipse',
    code: 'E',
    mult: 2.5,
    pts: 1.5,
    tiers: ['Dusk', 'Umbral', 'Totality'],
    pel: ['stone', 'storm', 'ember'],
  },
  {
    id: 'req',
    n: 'Requiem',
    code: 'R',
    mult: 6.25,
    pts: 2.25,
    tiers: ['Hollow', 'Gravesong', 'Last Rites'],
    pel: ['grove', 'tide', 'void'],
  },
  // v6.0: 75 cards, a full climb from Common to Mythic for every element, plus 3 Fusion Legendaries
  {
    id: 'zen',
    n: 'Zenith',
    code: 'Z',
    mult: 12.5,
    pts: 3.375,
    tiers: ['Daybreak', 'Halo', 'Apex'],
    pel: ['storm', 'ember', 'void'],
    // Mythic and Legendary cards turn up more often, since there are more of them to find
    odds: {
      basic: [62, 25, 9.5, 2.8, 1.2, 0.3],
      premium: [38, 32, 20, 7.5, 4, 1.5],
      elite: [0, 0, 60, 28, 20, 6],
    },
  },
  // v8.0: 75 deep-sea cards, a climb from Common to Mythic for every element, plus one Fusion Legendary
  {
    id: 'aby',
    n: 'Abyss',
    code: 'A',
    mult: 25,
    pts: 5.0625,
    tiers: ['Shallows', 'Trench', 'Leviathan'],
    pel: ['tide', 'stone', 'void'],
    odds: {
      basic: [62, 25, 9.5, 2.8, 1.2, 0.3],
      premium: [38, 32, 20, 7.5, 4, 1.5],
      elite: [0, 0, 60, 28, 20, 6],
    },
  },
];
// Each Ascension asks for one more full set: the 1st needs Genesis, the 2nd Genesis and Eclipse, and so on
const ascSets = lv => Math.min(lv + 1, SETS.length);
// From Ascension 1 on, the Holo and Alt Art of each set already ascended with count for the next Ascension:
// Genesis at 1, Eclipse at 2, and so on (v8.0: they no longer wait for an Ascension to drop)
const varAsc = si => si + 1;
// Element advantage, for single-element cards and Fusion cards alike (a Fusion card counts as both elements)
const els = x => (typeof x === 'string' ? [x] : [x.el, x.el2].filter(Boolean));
const hits = (a, d) => els(a).some(e => els(d).includes(BEATS[e]));
const elName = c =>
  els(c)
    .map(e => EL[e].n)
    .join(' + ');
// Zenith Mythics: their element skill is 50% stronger in the Arena and the World Boss, under its own name
const MYTH_SK = {
  ember: 'Supernova',
  tide: 'Wellspring',
  grove: 'Overgrowth',
  storm: 'Skyfall',
  stone: 'Bastion',
  void: 'Event Horizon',
};
const isMyth = c => !!c && c.set === 3 && c.ri === 5;
const UNLOCK_AT = 15;

const RAW = [
  `Cinder Pup|ember|C|Its wagging tail starts most campfires.
Ashwing Moth|ember|C|Drawn to flame, and never burned.
Kindle Sprite|ember|C|A spark that learned to giggle.
Tidepool Crab|tide|C|Guards one puddle with its life.
Driftling|tide|C|Goes wherever the current is going.
Brine Eel|tide|C|Slippery in every sense of the word.
Mossback Toad|grove|C|Half the forest grows on its back.
Seedling Scout|grove|C|Small roots, big ambitions.
Thornhare|grove|C|Pet it carefully. Then pet it less.
Static Mite|storm|C|Your hair stands up when it is near.
Gale Finch|storm|C|Sings only in a headwind.
Rumble Beetle|storm|C|Thunder in a very small shell.
Pebble Golem|stone|C|Patient. Very, very patient.
Quarry Mole|stone|C|Has dug more tunnels than it can count.
Shale Tortoise|stone|C|Every layer of its shell is a century.
Gloom Wisp|void|C|A light that makes the dark darker.
Hollow Bat|void|C|Echoes come back from places that are not there.
Murk Slug|void|C|Leaves a trail of quiet behind it.
Blaze Lynx|ember|U|Pounces before the smoke clears.
Forge Salamander|ember|U|Smiths pay it in coal.
Coral Knight|tide|U|Armor grown, never forged.
Reef Siren|tide|U|Its song pulls ships toward safe harbor.
Bramble Stag|grove|U|Its antlers bloom every spring.
Fernwitch|grove|U|Brews tea that remembers you.
Thunder Ram|storm|U|Charges first, thinks during.
Cloudrunner|storm|U|Never touches the ground on purpose.
Geode Sentinel|stone|U|Plain outside. Dazzling within.
Basalt Boar|stone|U|Cooled from lava, still hot-tempered.
Shade Fox|void|U|Steals shadows and returns them worn.
Rift Stalker|void|U|Walks between one step and the next.
Cyclone Hawk|storm|U|Its dive leaves a spiral in the clouds.
Magma Wyrm|ember|R|Swims through stone like water.
Phoenix Hatchling|ember|R|Has already been born three times.
Abyssal Kraken|tide|R|The deep sea's oldest secret.
Frostfin Leviathan|tide|R|Glaciers part where it surfaces.
Elder Treant|grove|R|It remembers when the forest was a seed.
Storm Gryphon|storm|R|Rides lightning like a current.
Obsidian Colossus|stone|R|A mountain that decided to walk.
Crystal Basilisk|stone|R|Its gaze turns light into stone.
Eclipse Wraith|void|R|Arrives when the sun forgets to.
Bloomqueen Dryad|grove|R|Every flower bows as she passes.
Inferno Titan|ember|E|The volcano's heartbeat, given form.
Maelstrom Hydra|tide|E|Each head commands a different tide.
Worldroot Ancient|grove|E|Its roots hold the continents together.
Skyfire Roc|storm|E|Its wingbeat is the thunderclap.
Starless Lich|void|E|Collected every star it could not reach.
Solar Drake|ember|L|Born in the sun's own furnace.
Deepcrown Leviathan|tide|L|Sovereign of every ocean at once.
Mountainheart Behemoth|stone|L|Where it sleeps, ranges rise.
Aether Sovereign|void|M|The first card. The last word.`,
  `Dusk Imp|ember|C|Lights lanterns, then blows them out.
Smolder Newt|ember|C|Never quite on fire. Never quite not.
Lantern Owl|ember|C|Carries its own moonlight.
Moonwake Minnow|tide|C|Swims only in reflected light.
Inkshell Snail|tide|C|Writes poems on the seabed.
Night Jelly|tide|C|A lamp that drifts and stings.
Glowcap Sprout|grove|C|The smallest light in the forest.
Duskmoss Sloth|grove|C|Has slept through three eclipses.
Nightbloom Bud|grove|C|Opens only when no one is looking.
Starspark Wisp|storm|C|A falling star that changed its mind.
Hush Swallow|storm|C|Flies ahead of silent storms.
Ion Gecko|storm|C|Sticks to walls with static.
Moonstone Mite|stone|C|Glows faintly when the moon is full.
Grave Pebble|stone|C|Older than the mountain it fell from.
Cairn Crab|stone|C|Builds towers no one asked for.
Penumbra Kit|void|C|Half there, half purring.
Umbral Moth|void|C|Drawn to darkness instead of light.
Nullmouse|void|C|You only notice it once it has left.
Corona Hound|ember|U|Its mane burns like a ring of sun.
Ashen Duelist|ember|U|Bows once. Strikes once.
Tidecall Oracle|tide|U|Reads the future in low tide.
Lunar Manta|tide|U|Glides through moonlight as if it were water.
Nocturne Elk|grove|U|Its antlers hold small sleeping stars.
Shroom Warden|grove|U|Guards the paths between the trees.
Aurora Lynx|storm|U|Leaves green light in its tracks.
Zenith Kestrel|storm|U|Hovers where the sky is highest.
Obelisk Guard|stone|U|Has stood watch since the first night.
Meteor Tortoise|stone|U|Its shell fell from the sky.
Veil Dancer|void|U|Every step parts a curtain of night.
Gloam Knight|void|U|Sworn to protect the dark.
Starfall Ram|storm|U|Charges as fast as a falling star.
Sunscar Wyvern|ember|R|Flew too close and kept the scars.
Corona Phoenix|ember|R|Reborn at every total eclipse.
Tidal Moonbeast|tide|R|Pulls the sea the way the moon does.
Eventide Serpent|tide|R|Surfaces only at sunset.
Moonroot Elder|grove|R|Its roots drink starlight.
Comet Gryphon|storm|R|Leaves a tail across the night sky.
Meteorite Golem|stone|R|Forged in a fall from orbit.
Starglass Basilisk|stone|R|Its scales are polished night.
Umbra Reaper|void|R|Collects the shadows left behind.
Twilight Dryad|grove|R|Neither day nor night can claim her.
Eclipse Titan|ember|E|Wears the black sun as a crown.
Nightsea Hydra|tide|E|Every head is a different moon.
Starwood Ancient|grove|E|Constellations grow in its branches.
Supernova Roc|storm|E|One wingbeat can light the sky.
Voidcrown Lich|void|E|Rules the hour when stars go out.
Black Sun Drake|ember|L|Its fire burns dark.
Moonfall Leviathan|tide|L|It swallowed a moon and kept the glow.
Comet Behemoth|stone|L|Its arrival is felt before it is seen.
Totality|void|M|For one moment, everything goes still.`,
  `Cinder Rat|ember|C|Gnaws the last embers of funeral pyres.
Pyre Moth|ember|C|Only lands on what is about to burn.
Smoke Wretch|ember|C|Coughs up ash and old prayers.
Drowned Eel|tide|C|Still swimming. Still drowned.
Bog Lantern|tide|C|Lights the way to where you should not go.
Brine Leech|tide|C|Takes a little more with every tide.
Thorn Crow|grove|C|Nests in the hedges of forgotten graves.
Rot Toad|grove|C|Croaks once for every coffin lowered.
Blight Bloom|grove|C|Its scent is the last thing many remember.
Static Ghoul|storm|C|Your hair stands up before it appears.
Hush Bat|storm|C|Flies so quietly the night forgets it.
Gloom Gnat|storm|C|A swarm that whispers your name.
Tomb Beetle|stone|C|Polishes the bones it guards.
Headstone Golem|stone|C|Built from graves no one visits.
Ossuary Crab|stone|C|Wears a skull for a shell.
Shade Hound|void|C|Follows footsteps that are no longer there.
Hollow Doll|void|C|Smiles wider each time you look away.
Mourning Wisp|void|C|Weeps in rooms where no one is left.
Candle Widow|ember|U|Keeps a candle lit for every name she outlived.
Ember Revenant|ember|U|Came back for the warmth and never left.
Sunken Siren|tide|U|Sings to ships that have already sunk.
Mire Witch|tide|U|Stirs the bog until something stirs back.
Briar Warden|grove|U|Lets you in. Never lets you out.
Carrion Stag|grove|U|Its antlers are hung with funeral bells.
Thunder Wraith|storm|U|Strikes the same grave twice.
Raven Herald|storm|U|Arrives one day before bad news.
Gale Banshee|storm|U|Her scream travels with the wind.
Crypt Sentinel|stone|U|Has not blinked in four hundred years.
Gargoyle Sexton|stone|U|Rings the bell at midnight, every midnight.
Veil Stalker|void|U|Walks the thin places between worlds.
Pale Mourner|void|U|Weeps black tears that never dry.
Ashen Lich|ember|R|Burned his heart to keep his mind.
Cinder Reaper|ember|R|Harvests what the fire left behind.
Drowned Bride|tide|R|Still waiting at the bottom of the lake.
Kraken Revenant|tide|R|Rose from the deep with its eyes still closed.
Rotwood Hag|grove|R|Her garden grows from what she buries.
Plague Treant|grove|R|Every leaf that falls makes someone cough.
Storm Harbinger|storm|R|The sky goes quiet before it speaks.
Bone Colossus|stone|R|Assembled from a thousand forgotten battles.
Mausoleum Knight|stone|R|Sworn to a king who never woke.
Whisper Wraith|void|R|Knows the words you never said.
Pyre Queen|ember|E|Crowned on the night the city burned.
Maw of the Deep|tide|E|Every shipwreck ends in its mouth.
Elder Rot|grove|E|The forest's oldest sickness, and its proudest.
Black Tempest Drake|storm|E|Its wings are torn storm clouds.
Soul Collector|void|E|Keeps one of every kind.
Hellforge Wyrm|ember|L|Its breath reforges the dead.
Drowned King|tide|L|Rules everything the sea has taken.
Catacomb Titan|stone|L|The city above sleeps on its back.
Requiem Sovereign|void|M|Every requiem is sung in its name.`,
  `Sunmote|ember|C|A speck of morning that refused to set.
Dawnspark Kit|ember|C|Its first yawn lit the whole den.
Halo Moth|ember|C|Circles the sun, and wins.
Dewdrop Sprite|tide|C|Born again on a leaf every sunrise.
Skyfish Fry|tide|C|Swims in the clouds before it learns the sea.
Glimmer Seal|tide|C|Its coat holds the morning light.
Sunsprout|grove|C|Turns its face to the sky, always.
Lumen Snail|grove|C|Carries a small sunrise on its back.
Petalwing|grove|C|A flower that remembered how to fly.
Spark Wren|storm|C|Chirps in tiny thunderclaps.
Aurora Kit|storm|C|Leaves ribbons of light where it plays.
Breeze Imp|storm|C|Steals hats from mountaintops.
Quartz Pup|stone|C|Shines brighter when it is happy.
Gilded Beetle|stone|C|Its shell is real gold. It knows.
Prism Pebble|stone|C|Throws rainbows at anyone who looks.
Starlit Bat|void|C|Hangs from the stars instead of caves.
Nebula Wisp|void|C|A little piece of the sky, lost and curious.
Twinkle Shade|void|C|A shadow that learned to sparkle.
Solar Cub|ember|U|Already roars like a sunrise.
Pyre Heron|ember|U|Wades through rivers of light.
Dawn Salamander|ember|U|Wakes the volcano every morning.
Moonpool Otter|tide|U|Juggles reflections of the moon.
Skywhale Calf|tide|U|Its song moves the high clouds.
Rainbow Koi|tide|U|Climbed the waterfall and kept going.
Lotus Monk|grove|U|Meditates until the flowers bloom.
Sunbloom Deer|grove|U|Spring follows where it walks.
Canopy Sage|grove|U|Speaks only in birdsong.
Thunder Kite|storm|U|Flies the storm like a ribbon.
Comet Hound|storm|U|Fetches falling stars.
Halo Hawk|storm|U|Its wings ring like bells in the wind.
Crystal Ram|stone|U|Its horns grow in perfect facets.
Amber Sentinel|stone|U|Holds an ancient summer inside.
Opal Armadillo|stone|U|Rolls up into a small, smug jewel.
Starweaver Spider|void|U|Spins the constellations back together.
Eclipse Moth|void|U|Prefers its light borrowed.
Astral Lynx|void|U|Walks between stars on silent paws.
Sunforged Knight|ember|R|Its armour was quenched in daylight.
Phoenix Matriarch|ember|R|Has raised a hundred rebirths.
Celestial Narwhal|tide|R|Its horn points to the north star.
Tidecaller Oracle|tide|R|Reads tomorrow in the pull of the moon.
Worldbloom Druid|grove|R|Plants a forest with every step.
Radiant Treant|grove|R|Its leaves are made of sunlight.
Aurora Gryphon|storm|R|Paints the polar sky as it flies.
Skybreaker Ram|storm|R|Charges through clouds to reach the sun.
Prism Golem|stone|R|Splits the light into an army of colours.
Diamond Basilisk|stone|R|Its gaze turns night into morning.
Constellation Stag|void|R|Its antlers are a map of the heavens.
Starlight Wraith|void|R|Haunts the gap between two stars.
Sunfire Colossus|ember|E|A sunrise that learned to stand.
Solar Seraph|ember|E|Six wings, each a different dawn.
Moontide Leviathan|tide|E|Pulls the oceans with its breath.
Starsea Hydra|tide|E|Each head swims in a different sky.
Evergreen Titan|grove|E|Has outlived every winter.
Sunlotus Empress|grove|E|Her throne blooms anew each dawn.
Tempest Archon|storm|E|Commands the sky's own heartbeat.
Aurora Drake|storm|E|Breathes curtains of living light.
Crystal Cathedral|stone|E|A mountain that sings at sunrise.
Goldheart Behemoth|stone|E|Its heartbeat is a gong of pure gold.
Starborn Lich|void|E|Died a star, and came back brighter.
Nebula Sovereign|void|E|Wears a galaxy as a cloak.
Helios Wyrm|ember|L|The sun's first-born, and its fiercest.
Selene, Tide of Moons|tide|L|Every ocean rises to greet her.
Yggdrasil Warden|grove|L|Guards the tree that holds the worlds.
Zenith Roc|storm|L|Flies so high it never sees night.
Aurum Colossus|stone|L|A golden mountain that remembers every dawn.
Starfall Archlich|void|L|Gathers dying stars and makes them shine again.
Thunderflare Phoenix|ember+storm|L|Born where lightning meets the sun.
Abyssal Moonwyrm|tide+void|L|Swims the deep sea and the starless sky alike.
Verdant Monolith|grove+stone|L|A forest growing from a living mountain.
Solaris, the Reborn Sun|ember|M|Every ending was only a dawn in disguise.
Thalassa, Mother of Tides|tide|M|All water remembers her.
Sylvaris, the First Bloom|grove|M|Life itself began as her seed.
Fulgor, Crown of Storms|storm|M|The thunder is only his footsteps.
Adamant, the Unbroken|stone|M|Nothing has ever moved it. Nothing will.
Zenith, the Last Light|void|M|The highest point. The final word.`,
  `Vent Shrimp|ember|C|Lives where the sea floor boils.
Cinder Snail|ember|C|Its shell is cooled lava, still warm inside.
Ember Puffer|ember|C|Swells up hot when frightened.
Bubble Fry|tide|C|Its first breath was a bubble.
Glassfish|tide|C|You can see its heart beating.
Drift Jelly|tide|C|Goes down, and down, and down.
Kelp Sprite|grove|C|Hides in the swaying forest.
Sea Sponge|grove|C|Has never once moved. Proudly.
Polyp Bud|grove|C|A whole reef, one day.
Spark Plankton|storm|C|A thousand tiny lightning bolts.
Glow Shrimp|storm|C|Lights the way for those behind it.
Static Ray|storm|C|Tickles anything it swims over.
Pearl Clam|stone|C|Guards one pearl and many secrets.
Barnacle Imp|stone|C|Clings to shipwrecks out of habit.
Helm Crab|stone|C|Wears a sunken helmet as its home.
Lantern Fry|void|C|Its tiny light lures nothing yet.
Ink Wisp|void|C|A drop of ink that wandered off.
Gulper Eel|void|C|Its mouth is bigger than its courage.
Vent Crab|ember|U|Cooks its dinner on the sea floor.
Magma Urchin|ember|U|Every spine glows like a coal.
Brimstone Eel|ember|U|Leaves a trail of warm bubbles.
Pressure Seal|tide|U|Dives deeper than its mother dared.
Current Ray|tide|U|Rides the deep rivers of the sea.
Siren Hatchling|tide|U|Its first song cracked a porthole.
Kelp Stalker|grove|U|Moves only when the forest sways.
Coral Hermit|grove|U|Grows a garden on its shell.
Tubeworm Elder|grove|U|Has stood in one spot for a thousand tides.
Volt Jelly|storm|U|Its sting is a small thunderstorm.
Shock Eel|storm|U|Speaks only in sparks.
Lumen Squid|storm|U|Flashes messages nobody can read.
Nautilus Sage|stone|U|Counts the years in its chambers.
Pearl Diver|stone|U|Never comes back up empty-handed.
Wreck Golem|stone|U|Built from three sunken ships.
Anglerfish|void|U|Its light is the last thing you see.
Dread Octopus|void|U|Eight arms, and a plan for each.
Blind Crawler|void|U|Never needed eyes down here.
Vent Wyrm|ember|R|Swims through boiling springs.
Molten Hermit|ember|R|Wears a volcano for a shell.
Trench Shark|tide|R|Never stops, never sleeps.
Abyssal Siren|tide|R|Her song pulls sailors deeper.
Maelstrom Orca|tide|L|Spins whirlpools for fun.
Kelp Shaman|grove|R|Speaks with the forest of the deep.
Bloomshell Turtle|grove|R|A whole reef rides on its back.
Thunder Manta|storm|R|Glides on currents of lightning.
Storm Cuttlefish|storm|R|Paints lightning across its skin.
Pearl Warden|stone|R|Guards the oyster beds of kings.
Pressure Golem|stone|R|Made strong by the weight of the sea.
Gloom Kraken|void|R|Its arms reach up from the dark.
Hollow Diver|void|R|An empty suit that still walks the sea floor.
Eyeless Seer|void|L|Sees everything the light forgot.
Hydrothermal Drake|ember|E|Breathes boiling water.
Forgeheart Crab|ember|E|Its claws are the anvils of the deep.
Tidal Leviathan|tide|E|Its yawn becomes a tidal wave.
Drownsong Queen|tide|E|Leads the choir of the drowned.
Coral Colossus|grove|E|A living reef that walks.
Kelpwood Matriarch|grove|E|Mother of the forest under the sea.
Fulgurite Eel|storm|E|Its body is a bolt of lightning.
Abyssal Stormray|storm|E|Brings thunder to the silent deep.
Sunken Citadel|stone|E|A drowned city that still keeps watch.
Pearlback Behemoth|stone|E|Carries a pearl the size of the moon.
Trench Horror|void|E|Nothing that saw it ever surfaced.
Ink Sovereign|void|E|Rules the dark in a cloak of ink.
Magma Kraken|ember|L|The volcano beneath the sea has arms.
Charybdis Maw|tide|L|Swallows the sea, then breathes it out.
Elder Kelp Titan|grove|L|Its roots hold the ocean floor together.
Tempest Leviathan|storm|L|Its wake is a storm.
Atlantean Colossus|stone|L|The last guardian of the drowned kingdom.
Abyssal Watcher|void|L|An eye as wide as the trench itself.
Reefbound Titan|tide+stone|L|Half ocean, half mountain, wholly ancient.
Vulcara, Heart of the Vent|ember|M|The sea's own fire, burning since the first tide.
Leviathan, the Endless Deep|tide|M|The ocean is only its shadow.
Nerissa, the Drowned Bloom|grove|M|Every reef grew from her seed.
Voltaris, the Living Current|storm|M|Every spark in the sea answers to it.
Nacre, the Pearl Throne|stone|M|Layer by layer, the sea built her for ten thousand years.
Abyss, the Bottomless|void|M|There is no floor. There never was.`,
];
const CARDS = [];
RAW.forEach((txt, si) =>
  txt
    .trim()
    .split('\n')
    .forEach((l, i) => {
      const [name, els, r, fl] = l.split('|'),
        [el, el2] = els.split('+'),
        id = CARDS.length + 1,
        s = mul(id * 131),
        x = RK[r];
      CARDS.push({
        id,
        no: i + 1,
        set: si,
        name,
        el,
        ...(el2 ? { el2 } : {}),
        r,
        ri: x,
        fl,
        atk: Math.round(Math.round((x + 1) * 3 + s() * 4) * 50 * SETS[si].pts),
        hp: Math.round(Math.round((x + 1) * 3 + s() * 4) * 50 * SETS[si].pts),
      });
    }),
);
const setCards = i => CARDS.filter(c => c.set === i);
const tierList = [
  [100, 'Pristine'],
  [95, 'Gem Mint'],
  [90, 'Mint'],
  [80, 'Near Mint'],
  [65, 'Excellent'],
  [45, 'Very Good'],
  [25, 'Good'],
  [0, 'Poor'],
];
const tier = g => tierList.find(t => g >= t[0])[1];
const gmult = g =>
  g >= 100 ? 12 : g >= 95 ? 4 : g >= 90 ? 2.5 : g >= 80 ? 1.6 : g >= 65 ? 1.1 : g >= 45 ? 0.8 : 0.5;
const value = (c, g) => Math.max(1, Math.round(RAR[c.ri].val * gmult(g) * SETS[c.set].mult));
const gcls = g => (g >= 100 ? 'gp' : g >= 95 ? 'gg' : g >= 90 ? 'gm' : '');
const cno = c => SETS[c.set].code + pad(c.no);
// a version's own number: G49 normal, G49H Holo, G49A_A Alt Art
const cnoV = (c, v) => cno(c) + (v === 1 ? 'H' : v === 2 ? 'A_A' : '');
// packs
const TIERS = ['basic', 'premium', 'elite'];
const PK = (si, t) => (si ? SETS[si].id + '_' + t : t);
const TDEF = {
  basic: { d: '5 cards. Everyday pulls.', price: 100, k: 5, odds: [62, 25, 9.5, 2.8, 0.6, 0.1], gem: 0.03 },
  premium: {
    d: '5 cards. One Rare or better guaranteed.',
    price: 300,
    k: 5,
    odds: [38, 32, 20, 7.5, 2, 0.5],
    gem: 0.06,
    guar: 2,
  },
  elite: {
    d: '3 cards. All Rare or better, sharper grades.',
    price: 750,
    k: 3,
    odds: [0, 0, 60, 28, 10, 2],
    gem: 0.14,
  },
};
const PACKS = {};
SETS.forEach((st, si) =>
  TIERS.forEach((t, ti) => {
    PACKS[PK(si, t)] = {
      ...TDEF[t],
      key: PK(si, t),
      set: si,
      tier: t,
      n: st.tiers[ti] + ' Pack',
      price: Math.round(TDEF[t].price * st.mult),
      ...(st.odds ? { odds: st.odds[t] } : {}),
      el: st.pel[ti],
    };
  }),
);
// v6.1 Holo and Alt Art packs, one pair per set: 3 cards, all Epic or better, every card that version.
// A set's pair opens once its variants are unlocked by Ascension and you own every one of its normal cards.
const VTIERS = ['holo', 'alt'];
const VDEF = {
  holo: { d: '3 cards, all Epic or better. Every card is a Holo.', price: 2500, k: 3, var: 1 },
  alt: { d: '3 cards, all Epic or better. Every card is an Alt Art.', price: 3750, k: 3, var: 2 },
};
SETS.forEach((st, si) =>
  VTIERS.forEach(t => {
    PACKS[PK(si, t)] = {
      ...VDEF[t],
      key: PK(si, t),
      set: si,
      tier: t,
      n: `${st.n} ${t === 'holo' ? 'Holo' : 'Alt Art'} Pack`,
      price: Math.round(VDEF[t].price * st.mult),
      odds: st.odds ? [0, 0, 0, 65, 25, 10] : [0, 0, 0, 75, 20, 5],
      gem: 0.1,
      el: st.pel[2],
    };
  }),
);
const FREE_MS = 10 * 60 * 1000;
// v6.2 the free packs: a basic one every 10 minutes, a Premium every 2 hours, an Elite every 8 hours.
// Each timer holds one pack until it's claimed. k is the timer's field in the save / server state.
const FREE = [
  { t: 'basic', ms: FREE_MS, k: 'freeAt', every: '10 minutes' },
  { t: 'premium', ms: 2 * 3600000, k: 'free2At', every: '2 hours' },
  { t: 'elite', ms: 8 * 3600000, k: 'free3At', every: '8 hours' },
];
// The free packs open on the spot, with cards from every unlocked set: their own pack art and names
const FREEP = Object.fromEntries(
  FREE.map(({ t }, i) => [
    'free_' + t,
    {
      ...TDEF[t],
      key: 'free_' + t,
      set: 0,
      tier: t,
      free: true,
      n: ['Free Pack', 'Free Premium Pack', 'Free Elite Pack'][i],
      el: SETS[0].pel[i],
    },
  ]),
);
// Creator's Pack: one card, 5% chance of a creator card (a winning design), otherwise Rare or better
const CRPACK = {
  ...TDEF.elite,
  key: 'creator',
  set: 0,
  tier: 'elite',
  n: "Creator's Pack",
  el: 'void',
  price: 25000,
};
const packDef = k => PACKS[k] || FREEP[k] || (k === 'creator' ? CRPACK : null);
const freeReady = () => FREE.filter(f => Date.now() >= (S[f.k] || 0)).length;
const MS = [
  { n: 5, rw: { c: 50 } },
  { n: 10, rw: { basic: 1 } },
  { n: 20, rw: { c: 150 } },
  { n: 30, rw: { premium: 1 } },
  { n: 40, rw: { c: 400 } },
  { n: 50, rw: { elite: 1, c: 750 } },
  // only for sets with more than 50 cards (Zenith and Abyss)
  { n: 60, rw: { premium: 2 } },
  { n: 75, rw: { elite: 2, c: 1000 } },
];
const msFor = si => MS.filter(m => m.n <= setCards(si).length);
const msRw = (m, si) => {
  const o = {};
  if (m.rw.c) o.c = Math.round(m.rw.c * SETS[si].mult);
  TIERS.forEach(t => {
    if (m.rw[t]) o[PK(si, t)] = m.rw[t];
  });
  return o;
};
const setRw = si => ({ c: Math.round(100 * SETS[si].mult) });
const pre = si => (si ? SETS[si].id + ':' : '');
const RANKS = [
  [0, 'Novice'],
  [200, 'Apprentice'],
  [500, 'Curator'],
  [1000, 'Archivist'],
  [1700, 'Vaultkeeper'],
  [2600, 'Grand Collector'],
  [3800, 'Master of the Set'],
  [5200, 'Aether Legend'],
  [7000, 'Eclipse Warden'],
  [9500, 'Archon'],
  [12000, 'Living Legend'],
  [16000, 'Requiem Bearer'],
  [21000, "Collector's Demise"],
  // Above Collector's Demise: only reachable after ascending
  [60000, 'Ascendant'],
  [90000, 'Eternal'],
  [130000, 'Mythbound'],
  [180000, 'Starforged'],
  [250000, 'Beyond Demise'],
];

// Release notes shown on the Updates page, newest first.
const UPDATES = [
  {
    v: '8.0.3',
    date: '2026-12-30',
    title: 'Coin balance',
    intro: 'Coins mean something again, at every size of binder.',
    groups: [
      [
        'Hourly income',
        [
          'Your binder now earns 250 × the square root of your collection score each hour, in place of 1 coin per score point. Cards found and every bonus count as before.',
          'Small and middle binders earn about the same or a little more. The very biggest binders earn less than before, but still the most, and their income keeps growing as they collect.',
          'Coins you already have stay yours.',
        ],
      ],
      [
        'Also new since v8.0',
        [
          'Cosmetics shop in the Market: card sleeves, Binder backgrounds and titles, for coins at fixed prices.',
          'Missing cards today: 3 cards you are missing, offered every day in the Pack Shop.',
          'Mastered sets retire their packs, and their unopened packs become packs of your newest set.',
          'A shorter menu: Social (Friends and Chat), Guide (How to Play and Lore), and the Grade Forge as a tab of the Binder.',
          "The Creator's Dashboard contest now runs for a month.",
          'Festive theme until 6 January, with a switch in Settings.',
        ],
      ],
    ],
  },
  {
    v: '8.0.2',
    date: '2026-12-29',
    title: 'Grave Six: graphics',
    intro: 'Choose how good the dead look.',
    groups: [
      [
        'Grave Six',
        [
          'A Settings menu with four graphics levels: Low, Medium, High and Ultra. Medium is the look you know.',
          'High brings cracked and mossy stone, wet ground, mist, light through the windows, candles and richer colour.',
          'Ultra adds reflections in the puddles, soft shadows and deeper shading.',
          'You can change the level at any time, and show the frame rate.',
          'Fixed: the yard could turn dark when a bot carried the Void Moth.',
        ],
      ],
    ],
  },
  {
    v: '8.0.1',
    date: '2026-12-29',
    title: 'Grave Six: moths and motion',
    intro: 'A new knife, and new ways to move through the yard.',
    groups: [
      [
        'Grave Six',
        [
          'Walking is slower and quieter. Hold Shift to run.',
          'Ctrl or C crouches: a smaller target, a steadier aim, and low walls hide you. Press it while running to slide.',
          'Bots run, crouch and slide too, and each one carries its own weapon looks.',
          'New weapon: the butterfly knife, free for everyone in the Armory. Press F to show it off.',
          'Loot boxes hold a butterfly knife look for every element: Ember, Tide, Grove, Storm, Stone and Void.',
        ],
      ],
    ],
  },
  {
    v: '8.0',
    date: '2026-12-29',
    title: 'Abyss',
    intro: 'A new set, from the deepest water in the world.',
    groups: [
      [
        'New set: Abyss',
        [
          'Abyss opens once you have found 15 different Zenith cards: drowned, deep-sea cards with light falling from far above, from the Shallows, Trench and Leviathan packs.',
          'A full climb from Common to Mythic for every element, with new symbols: a smoking vent, an anchor, kelp, a jellyfish, a pearl in its shell and a tentacle with a glowing lure.',
          'Six Mythics, one per element: Vulcara, Leviathan, Nerissa, Voltaris, Nacre and Abyss, the Bottomless. Mythics and Legendaries turn up more often in Abyss packs.',
          'One Fusion card: Reefbound Titan, Tide and Stone at once.',
          'Abyss cards are worth the most coins and the most collection score, with milestones up to all 75 cards.',
        ],
      ],
      [
        'Holo and Alt Art',
        [
          'Holo and Alt Art no longer wait for an Ascension: in every set, Epic and better pulls can come out as a Holo or an Alt Art from the start.',
          'Every Abyss Epic, Legendary and Mythic comes as a Holo and an Alt Art too.',
        ],
      ],
      [
        'Ascension',
        [
          'The fifth Ascension, and every one after it, asks for a complete Abyss set too.',
          'Lore: a new chapter, The Drowned Pages, opens at Ascension 5.',
        ],
      ],
      [
        'Badges and rewards',
        [
          'Abyss Complete, Bottomless (every Abyss card at Pristine 100), Abyss Prism and Abyss Sketchbook.',
          'Lords of the Deep for all six Abyss Mythics.',
          'Once Abyss is open, Delve runs, World Boss raids and the Element of the Week pay Abyss Elite packs.',
        ],
      ],
    ],
  },
  {
    v: '7.1.1',
    date: '2026-12-29',
    title: 'Mastered sets',
    intro: 'Finish a set completely and its binder shows it.',
    groups: [
      [
        'Binder',
        [
          'Get every card of a set to Pristine 100, plus every Holo and Alt Art of it, and the set is Mastered: its Binder page gets a gold background, a Mastered tag, and a ✦ next to its name.',
        ],
      ],
    ],
  },
  {
    v: '7.1',
    date: '2026-12-29',
    title: 'Grave Six',
    intro: 'A first-person shooter, in the yard of Requiem.',
    groups: [
      [
        'Grave Six',
        [
          'A new game on the Delve & Minigames page, for computers with a mouse and keyboard.',
          'One revolver and one karambit. Add bots to either side and play to the last soul.',
          'Every reload is a flip: toss the revolver, load it in the air and catch it.',
          'Finished matches pay souls. Souls open loot boxes with new looks for your weapons, and the odds are shown.',
          'Souls and weapon looks are kept in your browser and are separate from your coins and cards.',
        ],
      ],
    ],
  },
  {
    v: '7.0.1',
    date: '2026-12-28',
    title: 'Deeper Delve',
    intro: 'The Delve, tuned after the first runs.',
    groups: [
      [
        'The Delve',
        [
          'Heroes are now Common cards. It is hard from the first floor, and your choices carry you deeper.',
          'Your hero grows stronger on every floor you go down: +1 power per floor.',
          'Monsters grow more slowly, so the middle floors are a fair fight. Past floor 20 they still grow faster and faster.',
          'The bigger you win a clash by, the harder you hit: 1 damage, +1 for every 5 points. Fewer rolls, faster fights.',
          'Monsters have less HP, and the monsters waiting their turn show an HP bar.',
          'The Wandering Merchant opens in its own window.',
        ],
      ],
      [
        'Fixes',
        [
          'Alt Art pack openings no longer flicker.',
          'Holo and Alt Art cards now add to your collection score: the best copy of each version counts, so a Holo or Alt Art upgrade raises your score.',
        ],
      ],
    ],
  },
  {
    v: '7.0',
    date: '2026-12-28',
    title: 'The Delve',
    intro: 'The Dungeon is gone. In its place: the Delve, a descent with no bottom.',
    groups: [
      [
        'The Delve',
        [
          'Choose one Common card as your hero and take it down alone. Its power is your Attack, its element is your skill, and its HP has to last the whole run.',
          'Every floor is a brand-new map, dark until you explore it. Clear the monster rooms to open the stairs, and find a chest and a shrine on the way.',
          'Elite rooms from floor 3, and a boss guarding the stairs on every 5th floor.',
          'Every fight is a d20 throw, shown in its own dice window. Attack or use your skill right from the dice window.',
          'Every 5 floors, choose a boon: Common, Rare or Epic. After every boss, the Wandering Merchant sells upgrades for the coins you found.',
          'Monsters grow stronger on every floor, much faster past floor 20. How deep can you go?',
        ],
      ],
      [
        'Runs and rewards',
        [
          'A run costs 2,000 coins. Coins you find stay in the Delve, for the merchant.',
          'Packs you find are yours when the run ends: all of them if you leave by the stairs, half if you fall.',
          'Every roll happens on the server, so runs can’t be cheated.',
          'Element of the Week: the weekly challenge now counts Delve monsters defeated with a hero of that element.',
        ],
      ],
      [
        'Leaderboards, badges and quests',
        [
          'The Dungeon depth board is now Delve depth: your deepest floor.',
          'New badges: Into the Delve, Delver, Deep Delver, Bossbreaker and the holographic Abyss Walker.',
          'Dungeon quests are now Delve quests.',
          'The Dungeon, its keys, its badges and its board are removed.',
        ],
      ],
      [
        'Also in this update',
        [
          'Holo and Alt Art packs no longer need an Ascension. Pristine badges now ask for every Holo and Alt Art at 100 too.',
          'The Creator’s Pack closes once you own every creator card.',
          'Opening many packs at once no longer plays its animation twice.',
          'Buttons line up better on phones.',
        ],
      ],
    ],
  },
  {
    v: '6.7.1',
    date: '2026-12-26',
    title: 'Bulk Packs',
    intro: 'Rich collectors, rejoice: buy and open packs by the hundred.',
    groups: [
      [
        'Pack Shop',
        [
          'Pick how many packs you want with the − and + buttons, type a number, or tap Max for as many as you can afford.',
          'Buy any number of packs at once, or Buy & Open them straight away.',
          'New Open all button opens every pack of that kind you own (up to 500 at a time).',
          'Big openings show a progress bar, and the summary groups repeated cards with a ×count, so even hundreds of packs open smoothly.',
        ],
      ],
      [
        'Look and feel',
        [
          'Every dropdown and text box now uses the game’s own style, including the Binder filters and the Zoom setting.',
        ],
      ],
    ],
  },
  {
    v: '6.7',
    date: '2026-12-26',
    title: 'Element of the Week',
    intro: 'Every week, one element takes the spotlight.',
    groups: [
      [
        'Element of the Week',
        [
          'Each Monday a new element is featured, rotating through all six. The banner on the Pack Shop and in the Dungeon shows which one and how long is left.',
          'Cards of that element turn up 1.5× as often in every pack, and get +3 power in the Dungeon.',
          'Weekly challenge: defeat the most Dungeon monsters with that element. It has its own board on the Leaderboards page, and when the week ends the top 3 win 5,000, 3,000 and 1,500 coins plus 3, 2 and 1 Elite packs.',
        ],
      ],
    ],
  },
  {
    v: '6.6.2',
    date: '2026-12-26',
    title: 'Forge Your Holos',
    intro: 'Holo and Alt Art cards can now be forged too.',
    groups: [
      [
        'Grade Forge',
        [
          'A new switch at the top of the Grade Forge picks what to forge: Normal cards, or Holo & Alt Art.',
          'A Holo is forged with a spare Holo of the same card, and an Alt Art with a spare Alt Art. Your plain duplicates are never used for them, and the best copy of each version is always kept.',
          'Normal forging now always works on your best normal copy, so it never changes a Holo or Alt Art by accident.',
        ],
      ],
    ],
  },
  {
    v: '6.6.1',
    date: '2026-12-26',
    title: 'Fairer Forge',
    intro: 'Pristine 100 is now reachable through the Grade Forge.',
    groups: [
      [
        'Grade Forge',
        [
          'From grade 95 up, a miss no longer lowers the grade. It used to push cards back down almost as often as they went up, which made 100 nearly impossible to forge.',
        ],
      ],
    ],
  },
  {
    v: '6.6',
    date: '2026-12-25',
    title: 'Roll the Dice',
    intro: 'The Dungeon now runs on a d20, an idea from our player Ali. Thank you, Ali!',
    groups: [
      [
        'Dungeon',
        [
          'Every clash is now decided with a d20 for you and one for the monster, instead of the small 0-6 surge. Underdogs get a real chance, and a strong party can still slip.',
          'A natural 20 is a Critical: an automatic win that deals 2 damage. A natural 1 is a Fumble: an automatic loss. The monster can roll them too.',
          'Element shrines now give +5 power instead of +8, so blessings help without deciding the whole run.',
        ],
      ],
    ],
  },
  {
    v: '6.5',
    date: '2026-12-25',
    title: 'The Boss Strikes Back',
    intro: 'The World Boss is a real fight now: it attacks, it shields itself, and it rages at the end.',
    groups: [
      [
        'World Boss',
        [
          'The boss winds up an attack every minute or so. Tap Brace before the countdown ends to take nothing and earn a 1.5× Riposte strike. Too slow, and one of your cards is stunned.',
          'At 75%, 50% and 25% health it changes element and raises a shield. Only its weak element breaks the shield quickly; shatter it to stagger the boss for 15 seconds of +50% damage.',
          'Below 10% health it becomes enraged: faster, harder attacks, but it takes 25% more damage.',
          'The final blow now gets its moment, with the name of the raider who landed it.',
        ],
      ],
    ],
  },
  {
    v: '6.4',
    date: '2026-12-25',
    title: 'Boss Loot',
    intro: 'Every World Boss raid now drops a piece of animated loot.',
    groups: [
      [
        'World Boss',
        [
          'If the boss falls, every raider wins one random cosmetic. If it survives, only the top 3 by damage do. If you already own it, you get nothing for that item.',
          "9 new animated crests: Ember, Tide, Grove, Storm, Stone and Void Crests, Titan's Halo, Cataclysm Ring and Prismatic Crest.",
          "5 new animated profile pictures: Titan's Eye, Ember Titan, Storm Herald, Void Leviathan and Fallen Raider.",
          'The ones you have not won yet are shown locked in Edit profile.',
        ],
      ],
    ],
  },
  {
    v: '6.3',
    date: '2026-12-25',
    title: 'The Lore',
    intro: "The story behind Collector's Demise, told by the Collector himself.",
    groups: [
      [
        'New page: Lore',
        [
          "The Collector's journal, in the menu under How to Play: how the cards began, why the sun went dark, and what the Collector's Demise really is.",
          'One chapter for each set. Each Ascension opens a new chapter: Ascension 1 opens chapter I, and so on.',
        ],
      ],
    ],
  },
  {
    v: '6.2',
    date: '2026-12-25',
    title: 'More free packs',
    intro: 'The free pack has company.',
    groups: [
      [
        'Free packs',
        [
          'Alongside the free basic pack every 10 minutes, a free Premium pack now arrives every 2 hours and a free Elite pack every 8 hours.',
          'Each one waits until you open it. Free packs open right away, with cards from every set you have unlocked.',
          'All three timers sit side by side at the top of the Pack Shop.',
        ],
      ],
    ],
  },
  {
    v: '6.1.1',
    date: '2026-12-25',
    title: 'Smoother Binder',
    intro: 'A performance fix.',
    groups: [
      [
        'Fixes',
        [
          'Scrolling the Binder is much smoother, especially on Zenith: its golden card glow is now far quicker to draw, and looks the same.',
          'Cards off screen in the Binder are no longer drawn and animated until you scroll to them.',
        ],
      ],
    ],
  },
  {
    v: '6.1',
    date: '2026-12-25',
    title: 'Holo & Alt Art packs',
    intro: 'Every set now has its own Holo Pack and Alt Art Pack.',
    groups: [
      [
        'New packs',
        [
          'A Holo Pack and an Alt Art Pack for every set: 3 cards, all Epic or better, and every single card comes as a Holo (or an Alt Art).',
          'They open for a set once its Holo and Alt Art are unlocked by Ascension (Ascension 1 Genesis, 2 Eclipse, 3 Requiem, 4 Zenith) and you own every normal card of that set.',
          'Find them in the Pack Shop under each set, below its regular packs. A locked pair shows exactly what is still missing.',
        ],
      ],
    ],
  },
  {
    v: '6.0',
    date: '2026-12-24',
    title: 'Zenith',
    intro: 'A fourth set: every element reaches its peak.',
    groups: [
      [
        'New set: Zenith',
        [
          'Zenith opens once you have found 15 different Requiem cards: celestial, sunlit cards with a golden halo, from the Daybreak, Halo and Apex packs.',
          'For the first time, every element has its own Epic, Legendary and Mythic in one set.',
          'Six Mythics, one per element: Solaris, Thalassa, Sylvaris, Fulgor, Adamant and Zenith, the Last Light. Mythics and Legendaries turn up more often in Zenith packs.',
          'Zenith cards are worth the most coins and the most collection score, with new milestones for finding 60 and all 75 cards.',
        ],
      ],
      [
        'Fusion cards',
        [
          'Three Fusion Legendaries with two elements each: Thunderflare Phoenix (Ember and Storm), Abyssal Moonwyrm (Tide and Void) and Verdant Monolith (Grove and Stone).',
          'A Fusion card counts as both elements: strong against what either one beats, and weak to what beats either one. That works in the Dungeon, the Arena and the World Boss.',
        ],
      ],
      [
        'Mythic skills',
        [
          'In the Arena and the World Boss, each Zenith Mythic casts a 50% stronger version of its element skill, with its own name: Supernova, Wellspring, Overgrowth, Skyfall, Bastion and Event Horizon.',
        ],
      ],
      [
        'Holo and Alt Art',
        [
          'Every Ascension now unlocks Holo and Alt Art cards for one more set: Genesis at Ascension 1, Eclipse at 2, Requiem at 3 and Zenith at 4.',
          'Collectors at Ascension 1 and 2 can find variants for the first time. Nobody loses any they already have.',
        ],
      ],
      [
        'Badges',
        [
          'Zenith Complete, Highest Light (every Zenith card at Pristine 100), Zenith Prism and Zenith Sketchbook.',
          'Fusion Master for all three Fusion cards, and Zenith Pantheon for all six Mythics.',
        ],
      ],
      [
        'Ascension',
        [
          'Each Ascension now asks for one more complete set: the first needs only Genesis, the second Genesis and Eclipse, the third adds Requiem and the fourth Zenith.',
          'Sets whose Holo and Alt Art are unlocked count those too: the second Ascension also needs every Genesis Holo and Alt Art.',
          'Collecting more sets before you ascend still pays: every card adds to your score, and 20% of it is banked as Legacy.',
        ],
      ],
    ],
  },
  {
    v: '5.5',
    date: '2026-12-24',
    title: 'World Boss',
    intro: 'Every day, one boss for everyone.',
    groups: [
      [
        'The raid',
        [
          'A new World Boss page in the menu. Every day at 21:00 Türkiye time a giant boss rises, and every collector fights it together for one hour.',
          'The menu shows how long until the next boss, and LIVE while it is up.',
          'Join with any 3 cards, strike with 3 charges that refill every 20 seconds, and use element skills that help the whole raid.',
          'The boss changes element at 75%, 50% and 25% and hardens its armour; Cataclysms exhaust your cards unless the raid is warded.',
          'A live feed of every hit and a damage board for the whole server.',
        ],
      ],
      [
        'Rewards',
        [
          'Chests by damage: coins and Elite packs of your newest set.',
          'Two new badges: Boss Slayer and Final Blow.',
          "A new profile frame, the Raider's Crest, for the top 10 of a slain boss.",
        ],
      ],
    ],
  },
  {
    v: '5.4',
    date: '2026-12-24',
    title: 'Demise Arena',
    intro: 'Fight other collectors, 3 against 3.',
    groups: [
      [
        'The Arena',
        [
          'A new Arena tab on Dungeon & Minigames: a 3v3 team battle against other collectors. Empty seats are filled by bots, so a match never waits more than 15 seconds.',
          'Bring a squad of 3 cards within a 12-point budget. One card fights at a time; when it falls, the next steps in.',
          'Each round you have 10 seconds to attack, guard an ally or use your element skill, and every move plays out at once.',
          'Six element skills, each with its own animation: Inferno, Mending Wave, Bulwark, Chain Lightning, Thornbind and Rift.',
        ],
      ],
      [
        'Rewards',
        [
          'Up to 10 rewarded matches a day: 300 coins for a win, 150 for a draw, 100 for a loss. No entry fee.',
          'An Arena rating with its own leaderboard, and two new badges: Gladiator and Arena Champion.',
        ],
      ],
    ],
  },
  {
    v: '5.3',
    date: '2026-12-24',
    title: 'Profiles',
    intro: 'Make your profile your own.',
    groups: [
      [
        'Your profile',
        [
          'Every collector now has a profile picture and a frame. New players start with The Collector in a Plain Silver frame.',
          'Pick from five pictures and three frames, all drawn in the game: The Collector, Crowned Skull, Ember Wyrm, Void Eye and Tide Moon, framed in Plain Silver, Gilded Thorns or Runic Seal.',
          'Write a short About me, up to 150 characters.',
          'Your friends see your picture, frame and About me on your friend card.',
          'More pictures and frames will be added as rewards in the future.',
        ],
      ],
    ],
  },
  {
    v: '5.2',
    date: '2026-12-24',
    title: 'Holo and Alt Art',
    intro: 'Two new looks for your best cards, for collectors who have ascended three times.',
    groups: [
      [
        'Card variants',
        [
          'From Ascension 3, any Epic, Legendary or Mythic you pull can come out as a Holo (a full rainbow foil) or an Alt Art (a sketchbook drawing).',
          'Holo copies sell for 2× and Alt Art for 3×. Sell-all buttons and the Grade Forge never use them up.',
          'Your binder has its own slot for the regular, Holo and Alt Art version of each Epic, Legendary and Mythic, so a set holds 68 slots. Your best copy of each version is always kept. Set completion still counts the 50 cards.',
          'Each set in your binder counts the Holo and Alt Art versions you have found. Find them all for the Prism and Sketchbook badges.',
        ],
      ],
      [
        'On your phone',
        [
          'The Pack Shop and Dungeon & Minigames now use a dropdown to switch sets and games, instead of a row of buttons.',
        ],
      ],
    ],
  },
  {
    v: '5.1',
    date: '2026-12-23',
    title: 'Guess the Demise',
    intro: 'A new minigame in Dungeon & Minigames. How well do you know your cards?',
    groups: [
      [
        'Guess the Demise',
        [
          'A card appears with its name hidden. You can see its set, element and rarity.',
          'Pick its name from three options before the 10 seconds run out.',
          'Bet first, from 10 to 2,000 coins. Guess right and your bet comes back doubled.',
          'Up to 20 rounds a day.',
          'A new badge for your first round: Seer.',
        ],
      ],
    ],
  },
  {
    v: '5.0',
    date: '2026-12-23',
    title: 'The Dungeon',
    intro: 'Duels are gone. In their place: a dungeon ten floors deep, and a boss waiting at the bottom.',
    groups: [
      [
        'The Dungeon',
        [
          'Take a party of 5 cards from your binder down 10 floors. Your cards are never lost, even if they fall.',
          'On every floor, choose your path: fight monsters, grab treasure, pray at a shrine or risk an event.',
          'Fights are clash by clash: tap a card to attack. Rarity, grade and element advantage decide its power.',
          'Cards have 2 to 4 HP by rarity. Shrines and altars make your party stronger for the rest of the run.',
          'A new boss waits on floor 10 every week, with its own rule: Warded, Rage or Thorns.',
        ],
      ],
      [
        'Tiers and keys',
        [
          'Tiers: Normal, Nightmare and Abyss. Clear one to unlock the next. The deeper you go, the better the loot.',
          'The Abyss never ends. Every clear opens a deeper level: Abyss II, III and beyond, each a little stronger.',
          'Every tier has a party budget. Cards cost points by rarity, and Normal and Nightmare cap the rarity you can bring. Build your party, don’t just bring your rarest cards.',
          'Every run needs a key. You get one free key every day, and can buy more with coins.',
          'Coins and packs you find are yours the moment you get them, even if your party falls.',
        ],
      ],
      [
        'Everything else',
        [
          'Duels & Minigames is now Dungeon & Minigames.',
          'The Duel wins leaderboard is now Dungeon depth, counting how far down the Abyss you have gone. Duel quests are now Dungeon quests.',
          'New badges: Dungeon Conqueror, Nightmare Slayer and the holographic Abyss Sovereign. Duelist is now Delver.',
          'Your duel record from before v5.0 stays on your Profile.',
        ],
      ],
    ],
  },
  {
    v: '4.1',
    date: '2026-12-23',
    title: 'Chat',
    intro: 'Talk to other collectors without leaving the game.',
    groups: [
      [
        'Chat',
        [
          'A new Chat page in the menu, with a public room for every player.',
          'Private chats with each of your friends. Pick a friend from the list to start one.',
          'New messages appear live, and unread private messages show as a count on the menu.',
          'Ascended players show their ✦ level next to their name.',
        ],
      ],
    ],
  },
  {
    v: '4.0',
    date: '2026-12-23',
    title: 'Ascension',
    intro: 'Finished every set? Start over, stronger. Give up your collection for a perk that lasts forever.',
    groups: [
      [
        'Ascension',
        [
          'A new page in the menu. Once you own every card of every set, you can ascend. New sets join the condition when they arrive.',
          'Ascending clears your cards and packs and resets your coins. The hunt starts again from the first pack.',
          'You keep your badges, friends, stats, creator cards and every perk you have earned.',
          'Each Ascension offers three perks to choose from. The offer is fixed until you ascend, so it cannot be re-rolled.',
        ],
      ],
      [
        'Perks',
        [
          'Golden Touch: more coins every hour.',
          "Fortune's Favor: Rare and better cards turn up more often.",
          'Fine Grain: every card you pull comes out with a higher grade.',
          'Gem Hunter: a better chance of gem grades in packs.',
          'Forge Mastery: a higher success chance in the Grade Forge.',
          'Market Sense: duplicates sell for more.',
          'Head Start: begin each Ascension with extra coins and Elite packs.',
          'Perks stack. Pick the same one again to raise its level, up to its maximum.',
        ],
      ],
      [
        'Also new',
        [
          'Ascended badge, with its own holographic spotlight on your profile.',
          'Your Ascension level shows as ✦ next to your name on the leaderboards and on friend cards.',
        ],
      ],
    ],
  },
  {
    v: '3.1',
    date: '2026-12-23',
    title: 'Grade Forge',
    intro: 'Stop waiting for lucky pulls: forge your best copies up to Pristine 100.',
    groups: [
      [
        'Grade Forge',
        [
          'A new page in the menu. Pick a card and pay coins plus one duplicate of it to try to raise its grade.',
          'Low grades climb fast (+1 to +3 a try). The closer you get to 100, the lower the chance.',
          'A miss can also lower the grade, so every try is a risk.',
          'Cards with a duplicate show an Upgrade button in their card details too.',
        ],
      ],
      ['New badge', ['Forgemaster: upgrade a card in the Grade Forge for the first time.']],
    ],
  },
  {
    v: '3.0.2',
    date: '2026-12-23',
    title: 'Perfect-set badges',
    intro: 'Three new holographic badges for collectors who reach perfection.',
    groups: [
      [
        'New badges',
        [
          'Genesis Absolute, Total Eclipse and Requiem Eternal: own every card of a set at Pristine 100 at the same time.',
          'Each one adds a big bonus to your collection score.',
          'The bonus counts for your rank, the leaderboards and your hourly coins, and you keep it once earned.',
          'Earned perfect-set badges get their own spotlight at the top of the Badges panel, next to Gametester.',
        ],
      ],
    ],
  },
  {
    v: '3.0.1',
    date: '2026-12-23',
    title: 'Hotfix: Market pages',
    intro: 'The Market now loads quickly, however many duplicates you have.',
    groups: [
      [
        'Fixes',
        [
          'Duplicates in the Market are split into pages of 50, with Prev and Next buttons above and below the list.',
        ],
      ],
    ],
  },
  {
    v: '3.0',
    date: '2026-12-23',
    title: "Creator's Dashboard",
    intro: 'Design your own card, vote for your favorites, and win the most loved design of the week.',
    groups: [
      [
        "Creator's Dashboard",
        [
          'A new page in the menu, shared by every player. Upload a JPG or PNG and give it a name, and it becomes a card.',
          'Creator cards show ~ for rarity and grade. One design per player each week.',
          'Monday to Saturday, give a thumbs up to every design you like. No thumbs down.',
          'Sunday is results day: no new designs or votes, and the design with the most thumbs up wins.',
          'The winning creator gets the new Weekly Creator badge, and past winners go to the Hall of Fame.',
        ],
      ],
      [
        'Win the creator card',
        [
          "On Sundays, anyone can try to win the winning card with a Card Switcher on the Creator's Dashboard.",
          'Trade in a duplicate plus coins: rarer duplicates and more coins give a better chance.',
          'Won creator cards appear in your collection of creator cards on the dashboard.',
        ],
      ],
      [
        'Keeping it friendly',
        ['Any player can report a design. A design reported by 3 players is hidden and reviewed.'],
      ],
    ],
  },
  {
    v: '2.0.2',
    date: '2026-12-22',
    title: 'Grim Fifty',
    intro:
      'A new minigame in Duels & Minigames: like 21, but played to 50 with the cards from your own binder.',
    groups: [
      [
        'Grim Fifty',
        [
          'Get closer to 50 than the dealer without going over. Hit to draw another card, or stand and let the dealer play.',
          'Your hand is dealt only from cards you own, using the best copy of each.',
          'Rarity and grade both count: a card is worth its grade ÷ 5 (rounded up) plus a rarity bonus, from +0 for Common to +15 for Mythic.',
          'The dealer draws pack-style cards until it has 40 or more.',
          'A win pays 2× your bet, hitting exactly 50 pays 2.5×, and a tie gives your bet back. Bet from 10 to 25,000 coins.',
        ],
      ],
      ['Badges', ['A new Grim Fifty badge for playing your first hand.']],
    ],
  },
  {
    v: '2.0.1',
    date: '2026-12-22',
    title: 'Smoother pages',
    intro: 'Leaderboards and Friends now load once.',
    groups: [
      [
        'Fixes',
        [
          'Opening Leaderboards or Friends no longer draws the page two or three times while it loads.',
          'Refreshing these pages only redraws them when something changed. While loading, just the Refresh button shows it.',
          'Rankings, friends and trade offers no longer replay their slide-in animation every minute when your hourly coins arrive.',
        ],
      ],
    ],
  },
  {
    v: '2.0',
    date: '2026-12-22',
    title: 'Friends & Trading',
    intro:
      "Collector's Demise goes social. Add friends, trade cards with them, and earn far more coins together.",
    groups: [
      [
        'Friends',
        [
          'A new Friends page in the menu. Every collector has a 6-letter friend code to share.',
          'Add a friend by their code, or send them your invite link. They get a request to accept.',
          "See each friend's rank, collection score, most valuable pull, progress in every set and duel record.",
          'The menu shows a red badge when someone sends you a friend request or a trade offer.',
        ],
      ],
      [
        'Trading',
        [
          'Tap Trade on a friend to build an offer: up to 5 of your cards and some coins, for up to 5 of theirs and some coins.',
          "Browse your friend's cards by set, with the ones you're still missing marked New.",
          'Your friend can accept or decline. Nothing moves until they accept, and you can cancel any time.',
          'When a trade is accepted, the cards and coins swap at once. If a card in the offer is gone, the offer closes by itself.',
        ],
      ],
      [
        'Coin income',
        [
          'Every friend adds +10% to your coins an hour, for up to 10 friends: up to double your income.',
          'The bonus works both ways: you and your friend both earn more.',
        ],
      ],
    ],
  },
  {
    v: '1.9',
    date: '2026-12-22',
    title: 'Settings get their own page',
    intro: 'Profile is now just your collection. Sound and account options moved to Settings.',
    groups: [
      [
        'Menu',
        [
          'Settings has its own page in the menu, with sound, your account and the game version.',
          'Profile shows your rank, collection score, stats, coin income and grade spread.',
          "The browser tab and the home screen icon now show the Collector's Demise logo.",
        ],
      ],
    ],
  },
  {
    v: '1.8',
    date: '2026-12-22',
    title: 'Smarter free packs',
    intro: 'Your free pack now helps with the set you are still working on.',
    groups: [
      [
        'Free packs',
        [
          "The free pack every 10 minutes comes from the first set you haven't completed: Genesis, then Eclipse, then Requiem.",
          'Finish Genesis and your free packs become Dusk Packs from Eclipse. Finish Eclipse too and they become Hollow Packs from Requiem.',
          'If every set you have unlocked is complete, the free pack is a Wanderer Pack.',
        ],
      ],
      [
        'Fixes',
        [
          'Claiming a reward (or doing anything else) right as your hourly coins arrived could briefly show an older version of the page. Fixed.',
          'On phones, the menu no longer replays its animation every minute.',
        ],
      ],
    ],
  },
  {
    v: '1.7',
    date: '2026-12-22',
    title: 'Binder Maker',
    intro: 'A third minigame joins Duels & Minigames, and it makes your binder earn more.',
    groups: [
      [
        'Binder Maker',
        [
          'File shuffled cards into a binder in order: by set, then by card number.',
          'Cards come only from the sets you have unlocked.',
          'Each finished binder pays coins and raises your Bindermaker level, up to level 20.',
          'Levels 1 to 9 arrange 10 cards. From level 10, binders hold 20 cards and pay more.',
          'A fresh binder is ready every 2 minutes.',
        ],
      ],
      [
        'Income bonus',
        [
          'Each Bindermaker level above 1 adds 5% to your hourly coin income.',
          'Each level also lets income keep building 15 minutes longer while you are away, up to 12¾ hours at level 20.',
        ],
      ],
    ],
  },
  {
    v: '1.6',
    date: '2026-12-22',
    title: 'Bigger hourly income',
    intro: 'Your binder now earns far more coins every hour.',
    groups: [
      [
        'Coins',
        [
          'Hourly income is now 100 coins, plus 5 for each different card you have found, plus 1 for every 10 collection score.',
          'That is roughly two and a half times more than before.',
          'It still keeps building for up to 8 hours while you are away.',
        ],
      ],
    ],
  },
  {
    v: '1.5',
    date: '2026-12-22',
    title: 'Coinflip',
    intro: 'A second minigame joins Duels & Minigames.',
    groups: [
      [
        'Coinflip',
        [
          'Pick the Eye or the Skull and bet between 10 and 10,000 coins.',
          'A fair 50/50 flip: call it right and your bet comes back doubled, call it wrong and it is gone.',
          "A golden coin in the game's style, tossed and spun end over end.",
          'Your flips, wins and net coins are tracked on the page.',
        ],
      ],
      ['Fixes', ['Milestone rewards that include a pack (10, 30 and 50 cards) can be claimed again.']],
    ],
  },
  {
    v: '1.4',
    date: '2026-12-22',
    title: 'Card Switcher',
    intro: 'The Duel Arena is now Duels & Minigames, with a brand-new minigame.',
    groups: [
      [
        'Card Switcher',
        [
          'Trade in a duplicate and add coins for a chance at a card you are still missing from the same set.',
          'Every coin raises the chance, with less gained the more you add.',
          'Rarer duplicates give a better chance: up to 20% for a Common and up to 45% for a Mythic.',
          'The duplicate and the coins are used up either way, so choose wisely.',
        ],
      ],
    ],
  },
  {
    v: '1.3',
    date: '2026-12-22',
    title: 'More coins',
    intro: 'Coins now come in much faster, so you can open more packs.',
    groups: [
      [
        'Coins',
        [
          'Hourly income roughly doubled: 30 coins, plus 2 for each different card you have found, plus 1 for every 25 collection score.',
          'Quest rewards are 2.5× bigger, including the quests you already have.',
          'Duel wins pay more: 100, 300 and 700 coins (plus an Arcane Pack from the Champion).',
          'New collectors start with 500 coins instead of 300.',
        ],
      ],
    ],
  },
  {
    v: '1.2',
    date: '2026-12-22',
    title: 'Requiem',
    intro: 'A third set rises. Season 1 is now complete with 150 cards.',
    groups: [
      [
        'New set: Requiem',
        [
          '50 new cards from graveyards, drowned cities and the spaces between worlds.',
          'Unlocks after you find 15 Eclipse cards, with a free Hollow Pack waiting.',
          'Three new packs: Hollow, Gravesong and Last Rites. Each costs 2.5× its Eclipse version.',
          'Requiem cards are worth the most coins and the most collection score.',
          'Darker card frames with cracked, blood-red artwork. Can you find the Mythic?',
        ],
      ],
      ['Ranks', ["Two new ranks at the top: Requiem Bearer and Collector's Demise."]],
    ],
  },
  {
    v: '1.1',
    date: '2026-12-22',
    title: 'Coin income',
    intro: 'Your binder now earns coins on its own, so you can keep the game open in the background.',
    groups: [
      [
        'Coin income',
        [
          'Earn coins every hour: 10, plus 1 for each different card you have found, plus 1 for every 50 collection score.',
          'Coins arrive every minute while the game is open.',
          'While you are away, coins keep building for up to 8 hours and are waiting when you come back.',
          'See your rate and how it is worked out on your Profile.',
        ],
      ],
      ['Fixes', ['The bar behind your coins and score now spans the whole screen on wide displays.']],
    ],
  },
  {
    v: '1.0',
    date: '2026-12-22',
    title: 'Launch',
    intro: "The first full release of Collector's Demise. Thanks for playing!",
    groups: [
      [
        'Collecting',
        [
          'Two sets of 50 cards: Genesis and Eclipse. Eclipse unlocks after you find 15 Genesis cards.',
          'Six rarities, from Common to Mythic, and six elements with hand-drawn artwork.',
          'Every copy has its own grade out of 100. Chase Gem Mint and Pristine copies.',
          'Binder milestones and element sets pay out coins and packs.',
        ],
      ],
      [
        'Packs',
        [
          'Three pack tiers for each set, plus a free pack every 10 minutes.',
          'Swipe up to reveal cards one at a time, or reveal them all at once.',
        ],
      ],
      [
        'Play',
        [
          'Duel Arena: face four bots with five random cards from your binder.',
          'Five quests at all times, with rerolls.',
          'Market for selling duplicate copies.',
          'Leaderboards for collection score, cards found and duel wins.',
        ],
      ],
      [
        'Accounts and fairness',
        [
          'Register and log in to keep your collection on every device.',
          'Every pack, sale, reward and duel is checked on the server, so nobody can cheat.',
        ],
      ],
      [
        'Look and sound',
        [
          'Relaxed background music and card sounds, with volume sliders in Settings.',
          'Desktop layout with the menu always open on the left.',
        ],
      ],
    ],
  },
];
