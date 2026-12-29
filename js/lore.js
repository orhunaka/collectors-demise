// Lore: the journal of the Collector, one chapter per set. A chapter opens with each Ascension (Ascension 1 opens chapter I),
// so the story unfolds as you play. The Collector is the one who made this world (and this game).
'use strict';

const LORE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 8h7M9 11.5h5"/></svg>';

const LORE = [
  {
    t: 'The First Binding',
    p: [
      'Before there were cards, there was only the wild world and its six forces. Ember burned in the mountains, Tide moved the oceans, Grove grew the forests, Storm ruled the sky, Stone held up the earth, and the Void waited quietly between the stars.',
      'I was a wanderer then, nothing more. One night, by a dying fire, a small creature of flame crept close to warm itself, and I held out a blank card. Its spark slipped inside. When I turned the card over, the creature looked back at me, alive and unharmed, bound in ink and light.',
      'I called it a binding, and I could not stop. Every creature I met, I wanted to keep. Every copy came out a little different: some bright and perfect, some faded. I learned to read them, and gave each one a grade.',
      'This was Genesis, the first age. I built a binder to hold them all, and I began to look for others who would collect with me.',
    ],
  },
  {
    t: 'The Swallowed Sun',
    p: [
      'I should have left the Void alone. But a collector cannot stand an empty page, so I bound its creatures too: shadows with eyes, things that should not have had names.',
      'The Void noticed. It grew hungry, and one morning the sun did not rise. It had been swallowed. In that long dark the creatures changed. Some fled into the deep. Some turned wild. Some made pacts with the shadow and came back wearing new faces.',
      'I kept collecting in the dark, because that is what I do. But I noticed something then: every binding took a little warmth from my hands. A card does not hold a soul for free.',
      'This was the Eclipse. I filled a second binder with the creatures of the long night, and my apprentices filled theirs beside me.',
    ],
  },
  {
    t: 'The Song for the Dead',
    p: [
      'When the light finally came back, much of the old world had not survived it. Kings had drowned. Titans had fallen. Whole forests stood grey and silent.',
      'But the dead do not rest quietly in a world full of magic. Liches walked the cold places, ghosts sang in the ruins, and every one of them wanted to be remembered. So I remembered them the only way I knew. I bound them into cards.',
      'This was Requiem, a funeral song for the world that was. It was also when I understood the price. Each card I made held a piece of me. My hands had gone cold for good, my reflection was fading, and I knew how this would end.',
      'So I started writing this journal, for whoever comes after.',
    ],
  },
  {
    t: 'The Highest Light',
    p: [
      'Out of the ruin came the brightest age of all. The elements had learned from the dark years, and they began to merge. Fire married storm, tide married void, and new creatures were born that belonged to two forces at once.',
      'Above them all rose the Mythics, beings so powerful that binding them nearly took everything I had left. I bound them anyway. This was Zenith, and I poured the last of myself into it.',
      "That is the Collector's Demise. I did not die. I became the binder: the pages, the ink, the packs you tear open. Every card you pull is a creature I once found, and a small piece of me.",
      'The titans I never managed to bind still wake each night, so stand together against them. And when your binder is full, give it back to the world and begin again. That is Ascension, and it is how my work goes on. The binder is open. Collect.',
    ],
  },
  {
    t: 'The Drowned Pages',
    p: [
      'A light that bright throws a long shadow. Everything Zenith outshone sank: down past the reefs, past the wrecks, into water so deep the sun had never touched it.',
      'Down there it all kept living. Fire burned from cracks in the sea floor, forests of kelp swayed with no wind, and things with glowing lures waited in the dark for anything that came close.',
      'I am the binder now, so I could not dive. But a binder has a back cover, and pages no one has turned yet. One night the ink on them came up wet and salty, and the deep began to bind itself into me.',
      'This is the Abyss, the pages beneath all the others. Something very old sleeps at the bottom of them. Read carefully, collector. There is no floor. There never was.',
    ],
  },
];

function vLore() {
  const chapters = LORE.map((ch, si) => {
    const st = SETS[si];
    if (!st) return '';
    const open = ascLevel() >= si + 1,
      myth = CARDS.find(c => c.set === si && c.ri === 5) || CARDS.find(c => c.set === si);
    const head = `<div class="lchh"><span class="lnum">Chapter ${ROMAN(si + 1)}</span><h3>${ch.t}</h3><span class="mute">${st.n}</span></div>`;
    if (!open)
      return `<article class="panel lch locked" style="--i:${si}">${head}<p class="mute lockt">🔒 Reach Ascension ${si + 1} to read this chapter.</p></article>`;
    return `<article class="panel lch s${si}" style="--i:${si}"><div class="lart">${cardHTML(myth, null, si ? 1 : 0)}</div><div class="ltxt">${head}${ch.p.map(t => `<p>${t}</p>`).join('')}</div></article>`;
  }).join('');
  return `<div class="vh"><h2>Lore</h2></div>
  <p class="lintro">The journal of the Collector, the one who made this world. Each Ascension opens a new chapter.</p>
  <div class="lore listin">${chapters}</div>`;
}
