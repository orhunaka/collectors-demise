// Coin income: the binder earns coins every hour: 1,000, plus 50 per card found, plus 250 × the square root of the
// collection score (v8.0.3; it was 1 per point, which let the biggest binders earn far more than anything costs),
// then +5% per Bindermaker level above 1 and +10% per friend (up to 10, online only). While away it builds for 8 hours plus 15 minutes per level above 1.
// When signed in, the server keeps the clock and pays out; offline play uses the same rules locally.
'use strict';

const INCOME = { base: 1000, perCard: 50, scoreK: 250, capH: 8, tickMs: 60 * 1000 };
const HOUR = 3600 * 1000;
// "12.75" hours reads as "12¾"
const hrs = h => {
  const w = Math.floor(h),
    f = h - w;
  return w + (f === 0.25 ? '¼' : f === 0.5 ? '½' : f === 0.75 ? '¾' : '');
};

// Rate and its parts. Online, the server sends these with every state update.
function incomeInfo() {
  if (ONLINE() && S.income) return S.income;
  const cards = uniq(),
    sc = score(),
    fromCards = INCOME.perCard * cards,
    fromScore = Math.floor(INCOME.scoreK * Math.sqrt(Math.max(0, sc))),
    l = bmLevel();
  return {
    base: INCOME.base,
    cards,
    fromCards,
    score: sc,
    fromScore,
    bmLevel: l,
    bmPct: 5 * (l - 1),
    friends: 0,
    friendPct: 0,
    ascPct: 25 * perkLv('gold'),
    rate: Math.floor((INCOME.base + fromCards + fromScore) * (1 + 0.05 * (l - 1) + 0.25 * perkLv('gold'))),
    capH: INCOME.capH + 0.25 * (l - 1),
  };
}

// Offline payout. Keeps any fraction of a coin for next time, and caps time away (8 hours and up).
function collectLocal() {
  const now = Date.now(),
    { rate, capH } = incomeInfo();
  if (!S.incomeAt) {
    S.incomeAt = now;
    return 0;
  }
  const from = Math.min(now, Math.max(S.incomeAt, now - capH * HOUR));
  const got = Math.floor((rate * (now - from)) / HOUR);
  S.incomeAt = got > 0 ? Math.min(now, from + (got * HOUR) / rate) : from;
  if (got > 0) {
    S.coins += got;
    S.stats.inc = (S.stats.inc || 0) + got;
    save();
  }
  return got;
}

// Runs once a minute while the game is visible, and when the player comes back.
async function collectIncome(away = false) {
  if (!S || $('#game').classList.contains('hide')) return;
  let got = 0;
  if (ONLINE()) {
    if (BUSY || DV.busy) return;
    try {
      got = (await srv('cd_collect_income')).gained || 0;
    } catch (e) {
      return;
    }
  } else got = collectLocal();
  showIncome(got, away);
}

function showIncome(got, away) {
  if (!got) return;
  header();
  if (away) {
    toast(`While you were away, your binder earned ${fmt(got)} coins`);
    sfx.chime(2);
    return;
  }
  const pill = $('#coinp'),
    f = document.createElement('span');
  f.className = 'cfloat';
  f.textContent = '+' + fmt(got);
  pill.appendChild(f);
  setTimeout(() => f.remove(), 1600);
}

setInterval(() => {
  if (!document.hidden) collectIncome(false);
}, INCOME.tickMs);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && S && !CLOUD.user) collectIncome(true);
});
