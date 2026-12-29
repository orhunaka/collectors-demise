// Language: English (as written in the game) or Turkish.
// The game is written in English; in Turkish, every text it shows is looked up in TR_DICT (js/tr.js) as it
// appears on screen. Numbers, and the names of elements, sets and rarities, are cut out of the text before the
// lookup and put back afterwards, so one entry covers "Open all (3)" and "Open all (120)" alike.
// Player-made text (chat, names, card names) is never translated.
'use strict';

const LANGS = [
  ['en', 'English'],
  ['tr', 'Türkçe'],
];
let LANG = (() => {
  try {
    const s = localStorage.getItem('cd_lang');
    if (s === 'en' || s === 'tr') return s;
  } catch (e) {}
  // first visit: follow the browser
  return /^tr\b/i.test(navigator.language || '') ? 'tr' : 'en';
})();
document.documentElement.lang = LANG;
// dates and times in the chosen language (Turkish uses the 24-hour clock)
const LOCALE = () => (LANG === 'tr' ? 'tr-TR' : undefined);

// Proper names stay as they are inside a sentence (rarities are words, so they are translated on their own)
const I18N_NAMES = [
  'Ember',
  'Tide',
  'Grove',
  'Storm',
  'Stone',
  'Void',
  'Genesis',
  'Eclipse',
  'Requiem',
  'Zenith',
  'Abyss',
  'Uncommon',
  'Common',
  'Rare',
  'Epic',
  'Legendary',
  'Mythic',
];
// Card names (and your own name) are cut out too, so a sentence around them is found whatever the card.
let i18nRx = null,
  i18nRxFor = null,
  i18nCards = null;
const i18nEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function i18nRe() {
  const me = typeof S !== 'undefined' && S && S.name && S.name.length > 2 ? S.name : '';
  const ready = typeof CARDS !== 'undefined';
  const k = (ready ? 'c' : '') + '|' + me;
  if (i18nRx && i18nRxFor === k) return i18nRx;
  if (ready && !i18nCards) i18nCards = new Set(CARDS.map(c => c.name));
  const names = [...(i18nCards || []), ...(me ? [me] : [])].sort((a, b) => b.length - a.length).map(i18nEsc);
  i18nRx = new RegExp(
    `${names.length ? `(?<![\\w'])(?:${names.join('|')})(?![\\w'])|` : ''}\\b(?:${I18N_NAMES.join('|')})\\b|\\d(?:[\\d,.]*\\d)?`,
    'g',
  );
  i18nRxFor = k;
  return i18nRx;
}
// never translated: card names, chat messages and the names written by players
const I18N_SKIP = '.cn, .mbody, .mhead b, .crname, .crby b, .bio, [data-nt], script, style, textarea, input';
const I18N_INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'BR', 'SMALL']);
const I18N_ATTR = ['title', 'placeholder', 'aria-label'];
const I18N_MISS = new Set(); // texts with no Turkish yet (for checking)
let i18nQuiet = false; // parts of a sentence that is missing as a whole are not listed on their own

// "Open all (120)" -> key "Open all ({#})" and the cut-out parts ["120"]
function i18nKey(s) {
  const parts = [];
  const key = s.replace(/\s+/g, ' ').replace(i18nRe(), m => (parts.push(m), /\d/.test(m[0]) ? '{#}' : '{@}'));
  return [key, parts];
}
// Turkish case endings after a number follow how the number is said: 3'e, 2'ye, 10'da, 95'in, 100'den.
// "{#:e}" adds the dative ending, ":de" locative, ":den" ablative, ":in" genitive, ":i" accusative, ":si" possessive.
const TR_NUMW = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TR_TENW = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
function trLastWord(n) {
  if (n === 0) return 'sıfır';
  if (n % 10) return TR_NUMW[n % 10];
  if (n % 100) return TR_TENW[(n % 100) / 10];
  if (n % 1000) return 'yüz';
  if (n % 1e6) return 'bin';
  return n % 1e9 ? 'milyon' : 'milyar';
}
function trSuffix(num, kind) {
  const n = +String(num).replace(/\D/g, '') || 0,
    w = trLastWord(n),
    v = [...w].reverse().find(c => 'aeıioöuü'.includes(c)),
    back = 'aıou'.includes(v),
    round = 'oöuü'.includes(v),
    endV = 'aeıioöuü'.includes(w.at(-1)),
    hard = 'fstkçşhp'.includes(w.at(-1)),
    a = back ? 'a' : 'e',
    i4 = back ? (round ? 'u' : 'ı') : round ? 'ü' : 'i',
    d = hard ? 't' : 'd';
  const end = {
    e: (endV ? 'y' : '') + a,
    de: d + a,
    den: d + a + 'n',
    in: (endV ? 'n' : '') + i4 + 'n',
    i: (endV ? 'y' : '') + i4,
    si: (endV ? 's' : '') + i4,
  }[kind];
  return end ? "'" + end : '';
}
// Put the cut-out parts back. "{#}" takes the next number and "{@}" the next name; "{#2}" or "{@2}" takes a
// given one (the second number, the second name), for Turkish word order.
// Numbers are written the Turkish way: 1,000 -> 1.000 and 1.5 -> 1,5.
function i18nFill(tr, parts) {
  return i18nFillT(
    tr,
    parts.filter(p => /\d/.test(p[0])),
    parts.filter(p => !/\d/.test(p[0])),
  );
}
function i18nFillT(tr, nums, names) {
  const at = { '#': 0, '@': 0 };
  return tr.replace(/\{([#@])(\d)?(?::([a-z]+))?\}/g, (m, k, n, suf) => {
    const list = k === '#' ? nums : names,
      p = n ? list[+n - 1] : list[at[k]++];
    if (p == null) return m;
    if (k === '@') return TR_DICT[p] ?? p;
    // only English-style numbers are rewritten (1,000 or 1.5); dates such as 26.12.2026 stay as they are
    const v = String(p),
      en = /^\d{1,3}(,\d{3})+(\.\d+)?$|^\d+\.\d+$/.test(v);
    return (en ? v.replace(/[.,]/g, c => (c === '.' ? ',' : '.')) : v) + (suf ? trSuffix(p, suf) : '');
  });
}
// Texts already shown in Turkish are not looked up again
const I18N_DONE = new Set();
// A sentence with values that can't be found in the text (player names, monster names, rewards), written in the
// code as a template: tf('Trade offer sent to {@}', name). {#} is a number, {@} anything else.
function tf(tpl, ...vals) {
  const types = [...tpl.matchAll(/\{([#@])\}/g)].map(m => m[1]);
  if (LANG === 'en' || TR_DICT[tpl] == null) {
    let i = 0;
    return tpl.replace(/\{([#@])\}/g, () => vals[i++] ?? '');
  }
  const nums = [],
    names = [];
  types.forEach((k, i) => (k === '#' ? nums : names).push(vals[i]));
  const out = i18nFillT(TR_DICT[tpl], nums, names);
  I18N_DONE.add(out.replace(/\s+/g, ' ').trim());
  return out;
}
// Translate one string (also used directly in code, for texts that never reach the page as they are)
function t(s) {
  if (LANG === 'en' || !s) return s;
  const lead = s.match(/^\s*/)[0],
    tail = s.match(/\s*$/)[0],
    core = s.trim();
  // codes and labels with no lowercase letters (G12, CD, friend codes), emails and card names stay
  if (!core || !/[a-z]/.test(core) || /\S@\S/.test(core) || /^v[\d.]+$/.test(core)) return s;
  i18nRe();
  if ((i18nCards && i18nCards.has(core)) || I18N_DONE.has(core.replace(/\s+/g, ' '))) return s;
  const [key, parts] = i18nKey(core);
  // a name on its own: rarities are translated, elements and sets stay
  if (key === '{@}') return lead + (TR_DICT[core] ?? core) + tail;
  const tr = TR_DICT[key];
  if (tr == null) {
    if (!i18nQuiet) I18N_MISS.add(key);
    return s;
  }
  const out = i18nFill(tr, parts);
  I18N_DONE.add(out.replace(/\s+/g, ' ').trim());
  return lead + out + tail;
}

// An element whose content is text with only plain <b>, <i>, <small> or <br> inside is translated as one
// sentence, so the bold words can move to where Turkish needs them.
function i18nBlock(el) {
  if (!el.firstChild || el.childNodes.length < 2) return false;
  for (const n of el.childNodes) {
    if (n.nodeType === 3) continue;
    if (n.nodeType !== 1 || !I18N_INLINE.has(n.tagName) || n.attributes.length) return false;
    for (const m of n.childNodes) if (m.nodeType !== 3) return false;
  }
  const html = el.innerHTML.trim();
  const [key, parts] = i18nKey(html);
  const tr = TR_DICT[key];
  if (tr == null) {
    I18N_MISS.add(key);
    return 'miss';
  }
  el.innerHTML = i18nFill(tr, parts);
  return true;
}
function i18nRun(root) {
  if (LANG === 'en' || !root) return;
  if (root.nodeType === 3) {
    const p = root.parentElement;
    if (p && !p.closest(I18N_SKIP)) {
      const v = t(root.nodeValue);
      if (v !== root.nodeValue) root.nodeValue = v;
    }
    return;
  }
  if (root.nodeType !== 1 || root.closest(I18N_SKIP)) return;
  const walk = el => {
    if (el.matches(I18N_SKIP)) return;
    for (const a of I18N_ATTR) {
      const v = el.getAttribute(a);
      if (v) {
        const tv = t(v);
        if (tv !== v) el.setAttribute(a, tv);
      }
    }
    const b = i18nBlock(el);
    if (b === true) return;
    const q = i18nQuiet;
    if (b === 'miss') i18nQuiet = true;
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 1) walk(n);
      else if (n.nodeType === 3 && /[A-Za-z]/.test(n.nodeValue)) {
        const v = t(n.nodeValue);
        if (v !== n.nodeValue) n.nodeValue = v;
      }
    }
    i18nQuiet = q;
  };
  walk(root);
}

// Everything the game draws passes through here: the whole page at start, then every change as it happens.
let i18nObs = null;
function i18nWatch() {
  if (LANG === 'en' || i18nObs) return;
  i18nRun(document.body);
  i18nObs = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') i18nRun(m.target);
      else if (m.type === 'attributes') {
        const el = m.target,
          v = el.getAttribute(m.attributeName);
        if (v && !el.closest(I18N_SKIP)) {
          const tv = t(v);
          if (tv !== v) el.setAttribute(m.attributeName, tv);
        }
      } else for (const n of m.addedNodes) i18nRun(n);
    }
    // drop the changes the translation itself just made
    i18nObs.takeRecords();
  });
  i18nObs.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: I18N_ATTR,
  });
}
function i18nStart() {
  const sl = document.getElementById('slang');
  if (sl) sl.innerHTML = langHTML();
  i18nWatch();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', i18nStart);
else i18nStart();

// The switch in the menu: saves the choice and reloads, so every page is drawn in the new language
function setLang(l) {
  if (l === LANG || !LANGS.some(x => x[0] === l)) return;
  try {
    if (typeof S !== 'undefined' && S && !ONLINE()) save();
  } catch (e) {}
  try {
    localStorage.setItem('cd_lang', l);
  } catch (e) {}
  location.reload();
}
const langHTML = () =>
  `<div class="langsw" role="group" aria-label="Language" data-nt>${LANGS.map(
    ([k, n]) =>
      `<button class="${k === LANG ? 'on' : ''}" data-a="lang" data-v="${k}" aria-pressed="${k === LANG}">${n}</button>`,
  ).join('')}</div>`;
