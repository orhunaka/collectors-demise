// Small helpers used everywhere: DOM lookups, escaping, random numbers and formatting.
'use strict';

const $ = s => document.querySelector(s),
  $$ = s => [...document.querySelectorAll(s)];
const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
// Player names: rude words inside a name get stars in the middle ("yarrakobayashi" -> "y****kobayashi"), always on,
// wherever other players see the name. Only the rude part is covered, never the whole name. Letters are compared
// after undoing look-alikes (0 for o, 1 for i, 4 for a, $ for s, Turkish ı/ş/ç/ğ/ö/ü), so "Y4rr4k" is caught too.
const NAME_BAD = [
  'fuck',
  'motherf',
  'shit',
  'bitch',
  'cunt',
  'asshole',
  'dickhead',
  'bastard',
  'whore',
  'slut',
  'nigg',
  'faggot',
  'retard',
  'pussy',
  'penis',
  'vagina',
  'porn',
  'hitler',
  'orospu',
  'orosbu',
  'siktir',
  'sikerim',
  'sikeyim',
  'sikis',
  'sikik',
  'siktim',
  'yarrak',
 
  'amcik',
  'aminakoy',
  'aminako',
  
  'pezevenk',
  'kahpe',
  'ibne',
  'gavat',
  'kaltak',
  'yavsak',
  'serefsiz',
  'pust',
  'tasak',
  'tassak',
  'dalyarak',
  'gotveren',
  'oruspu',
];
const NAME_RE = new RegExp(NAME_BAD.sort((x, y) => y.length - x.length).join('|'), 'g');
const NAME_LOOK = {
  0: 'o',
  1: 'i',
  3: 'e',
  4: 'a',
  5: 's',
  7: 't',
  '@': 'a',
  $: 's',
  ı: 'i',
  ş: 's',
  ç: 'c',
  ğ: 'g',
  ö: 'o',
  ü: 'u',
  â: 'a',
  î: 'i',
};
function maskName(n) {
  n = String(n == null ? '' : n);
  const ch = [...n],
    low = ch.map(c => NAME_LOOK[c.toLowerCase()[0]] || NAME_LOOK[c] || c.toLowerCase()[0] || c).join('');
  let out = ch.slice(),
    hit = false;
  for (const m of low.matchAll(NAME_RE)) {
    for (let i = m.index + 1; i < m.index + m[0].length - 1; i++) out[i] = '*';
    hit = true;
  }
  return hit ? out.join('') : n;
}
// a player's name, masked and escaped, ready for HTML
const pn = n => esc(maskName(n));
const mul = a => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const R = Math.random,
  ri = (a, b) => a + Math.floor(R() * (b - a + 1)),
  pick = a => a[Math.floor(R() * a.length)];
const pad = n => String(n).padStart(2, '0'),
  fmt = n => Math.round(n).toLocaleString('en-US');
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
