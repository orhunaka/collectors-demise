// Souls, loot boxes and what is in them. No rendering here, so a server can own this later.
export const PRICE = 120;
export const REWARD = {
  kill: 10,
  skull: 5,
  claw: 5,
  win: 60,
  loss: 25,
  skill: { easy: 0.75, normal: 1, hard: 1.5 },
};
export const ODDS = { rare: 0.42, epic: 0.22, legendary: 0.08, souls: 0.28 }; // must add up to 1
export const SKINS = [
  {
    id: 'hell',
    kind: 'gun',
    name: 'Hellmouth',
    tier: 'starter',
    color: '#ff6a1f',
    about: 'Dark steel, ember engraving, a skull in your palm.',
  },
  {
    id: 'spine',
    kind: 'gun',
    name: 'Backbone',
    tier: 'rare',
    color: '#5fe39a',
    about: 'A beast’s spine that still bites. It fires through its own jaws.',
  },
  {
    id: 'drowned',
    kind: 'gun',
    name: 'Drowned Bell',
    tier: 'rare',
    color: '#38d6d0',
    about: 'A wide bronze mouth, hauled up with something wrapped around it.',
  },
  {
    id: 'vesper',
    kind: 'gun',
    name: 'Last Vesper',
    tier: 'epic',
    color: '#ffcf5a',
    about: 'A cathedral in the hand, stained glass and all.',
  },
  {
    id: 'void',
    kind: 'gun',
    name: 'Unmade',
    tier: 'legendary',
    color: '#c25cff',
    about: 'Broken long ago. The pieces have not noticed.',
  },
  {
    id: 'claw',
    kind: 'knife',
    name: 'Reaper’s Claw',
    tier: 'starter',
    color: '#ff6a1f',
    about: 'Bone handle, ember edge.',
  },
  {
    id: 'rib',
    kind: 'knife',
    name: 'Rib Hook',
    tier: 'rare',
    color: '#5fe39a',
    about: 'Barbed bone, bound in sinew.',
  },
  {
    id: 'glass',
    kind: 'knife',
    name: 'Nightglass',
    tier: 'epic',
    color: '#c25cff',
    about: 'Five cuts of violet glass, and it only needs one.',
  },
];
export const skin = id => SKINS.find(s => s.id === id);
export const missing = owned => SKINS.filter(s => s.tier !== 'starter' && !owned.includes(s.id));
// Skins never repeat. A tier you have finished pays out souls instead.
export function roll(owned, rng = Math.random) {
  let r = rng(),
    tier = 'souls';
  for (const t of ['rare', 'epic', 'legendary']) {
    if (r < ODDS[t]) {
      tier = t;
      break;
    }
    r -= ODDS[t];
  }
  const left = missing(owned).filter(s => s.tier === tier);
  if (left.length) return { skin: left[Math.floor(rng() * left.length)] };
  return { souls: 60 + Math.floor(rng() * 13) * 10 };
}
export function spoils({ kills, skulls, claws, won, level }) {
  const rows = [
    [`${kills} reaped`, kills * REWARD.kill],
    [`${skulls} skull shot${skulls === 1 ? '' : 's'}`, skulls * REWARD.skull],
    [`${claws} with the claw`, claws * REWARD.claw],
    [won ? 'Your side won' : 'You stood to the end', won ? REWARD.win : REWARD.loss],
  ].filter(r => r[1]);
  const k = REWARD.skill[level] || 1,
    sum = rows.reduce((a, r) => a + r[1], 0),
    total = Math.round(sum * k);
  if (k !== 1) rows.push([`${level === 'hard' ? 'Hard' : 'Easy'} bots ×${k}`, total - sum]);
  return { rows, total };
}
