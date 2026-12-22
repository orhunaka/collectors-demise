// Coinflip minigame: bet coins on the Eye or the Skull. A fair 50/50: win doubles the bet, lose and it is gone.
// When signed in, the server flips the coin; offline play uses the same rules locally.
'use strict';

const FLIP = { min: 10, max: 10000 };
let CF = { bet: 100, side: 'eye', face: 'eye', busy: false, msg: '' };

const cfFace = (kind, id) => {
  const rim = `<defs><radialGradient id="${id}g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#ffcf4a"/><stop offset="1" stop-color="#9a6508"/></radialGradient>
    <radialGradient id="${id}c" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="${kind === 'eye' ? '#4a2670' : '#4a0b19'}"/><stop offset="1" stop-color="${kind === 'eye' ? '#120a1f' : '#0b0204'}"/></radialGradient></defs>
    <circle cx="100" cy="100" r="97" fill="url(#${id}g)"/><circle cx="100" cy="100" r="86" fill="none" stroke="#8a5a0a" stroke-width="3"/>
    <circle cx="100" cy="100" r="80" fill="url(#${id}c)" stroke="#ffe9a3" stroke-opacity=".5" stroke-width="1.5"/>
    <g stroke="#7a4e06" stroke-width="3" stroke-linecap="round">${Array.from({ length: 24 }, (_, i) => {
      const a = (i * Math.PI) / 12;
      return `<line x1="${(100 + Math.cos(a) * 89).toFixed(1)}" y1="${(100 + Math.sin(a) * 89).toFixed(1)}" x2="${(100 + Math.cos(a) * 94).toFixed(1)}" y2="${(100 + Math.sin(a) * 94).toFixed(1)}"/>`;
    }).join('')}</g>`;
  const art =
    kind === 'eye'
      ? `<path d="M48 100C72 62 128 62 152 100C128 138 72 138 48 100Z" fill="#c18bff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="100" r="22" fill="#150f20" stroke="#fff" stroke-width="3"/><ellipse cx="100" cy="100" rx="5.5" ry="16" fill="#e0233f"/><circle cx="108" cy="91" r="3.5" fill="#fff"/>`
      : `<g transform="translate(100 102) scale(1.45) translate(-50 -49)"><path d="M50 18C68 18 78 30 78 46C78 57 71 62 66 64L66 80L34 80L34 64C29 62 22 57 22 46C22 30 32 18 50 18ZM39 38A8 8 0 1 0 39.1 38ZM61 38A8 8 0 1 0 61.1 38ZM50 56L45 64L55 64Z" fill="#ffcf4a" fill-rule="evenodd" stroke="#fff3c4" stroke-width="1.2"/><path d="M42 80L42 72M50 80L50 72M58 80L58 72" stroke="#4a0b19" stroke-width="2.4"/></g>`;
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${rim}${art}</svg>`;
};

function flipHTML() {
  const st = S.stats,
    net = st.cfNet || 0,
    maxBet = Math.min(FLIP.max, S.coins);
  CF.bet = Math.max(FLIP.min, Math.min(CF.bet, Math.max(FLIP.min, maxBet)));
  const can = S.coins >= FLIP.min;
  const side = (k, label) =>
    `<button class="cfside ${CF.side === k ? 'on' : ''}" data-a="cfside" data-v="${k}" aria-pressed="${CF.side === k}">${cfFace(k, 'm' + k)}<span>${label}</span></button>`;
  return `<div class="panel swhow"><h3>Coinflip</h3><p style="margin:0">Pick the Eye or the Skull and bet some coins. Call it right and your bet comes back doubled. Call it wrong and it's gone. A fair 50/50 every time.</p></div>
  <div class="panel cfwrap">
    <div class="cfstage"><div class="cfshadow"></div><div class="cfcoin" id="cfcoin" style="transform: rotateX(${CF.face === 'eye' ? 0 : 180}deg)"><div class="cfface">${cfFace('eye', 'fe')}</div><div class="cfface cfback">${cfFace('skull', 'fs')}</div></div></div>
    <div class="cfctl">
      <div class="mute" style="font-size:14px;margin-bottom:8px">Call it</div>
      <div class="cfsides">${side('eye', 'Eye')}${side('skull', 'Skull')}</div>
      <label class="swlab" for="cfbet"><span>Your bet</span><span class="mute" style="font-size:13px">10 to ${fmt(FLIP.max)}</span></label>
      <input type="number" id="cfbet" data-cf="bet" inputmode="numeric" min="${FLIP.min}" max="${Math.max(FLIP.min, maxBet)}" step="1" value="${CF.bet}" ${can ? '' : 'disabled'}>
      <div class="cfquick">${[
        ['100', '100'],
        ['half', '½'],
        ['max', 'Max'],
      ]
        .map(([k, l]) => `<button data-a="cfquick" data-v="${k}" ${can ? '' : 'disabled'}>${l}</button>`)
        .join('')}</div>
      <button class="gold cfgo" id="cfgo" data-a="cfgo" ${can && !CF.busy ? '' : 'disabled'}>Flip for ${fmt(CF.bet)} coins</button>
      <p class="cfres ${CF.msg.startsWith('+') ? 'win' : CF.msg ? 'loss' : ''}" id="cfres" aria-live="polite">${CF.msg ? esc(CF.msg) : can ? '' : 'You need at least 10 coins to flip.'}</p>
      <div class="kv" style="font-size:14px"><span>Flips</span><span>${fmt(st.cf || 0)}</span><span>Won</span><span>${fmt(st.cfWon || 0)}</span><span>Net coins</span><span style="color:${net >= 0 ? 'var(--acc)' : 'var(--bad)'}">${net >= 0 ? '+' : '−'}${fmt(Math.abs(net))}</span></div>
    </div>
  </div>`;
}

// keeps the flip button in step with the typed bet without redrawing the page
function cfBet(v) {
  const n = Math.floor(+v || 0);
  CF.bet = n;
  const b = $('#cfgo');
  if (b) {
    const ok = n >= FLIP.min && n <= Math.min(FLIP.max, S.coins);
    b.textContent = `Flip for ${fmt(Math.max(0, n))} coins`;
    b.disabled = !ok || CF.busy;
  }
}

function cfQuick(k) {
  const mx = Math.min(FLIP.max, S.coins);
  CF.bet = Math.max(FLIP.min, Math.min(mx, k === 'max' ? mx : k === 'half' ? Math.floor(S.coins / 2) : 100));
  render();
}

function flipLocal(bet, side) {
  const result = Math.random() < 0.5 ? 'eye' : 'skull',
    win = result === side;
  S.coins += win ? bet : -bet;
  S.stats.cf = (S.stats.cf || 0) + 1;
  if (win) S.stats.cfWon = (S.stats.cfWon || 0) + 1;
  S.stats.cfNet = (S.stats.cfNet || 0) + (win ? bet : -bet);
  save();
  return { result, win, bet };
}

async function flipGo() {
  if (CF.busy) return;
  const bet = Math.floor(CF.bet);
  if (!(bet >= FLIP.min && bet <= FLIP.max)) return toast('Bet between 10 and 10,000 coins');
  if (bet > S.coins) return toast('Not enough coins');
  CF.busy = true;
  $('#cfgo').disabled = true;
  $('#cfres').textContent = '';
  let res;
  if (ONLINE()) {
    res = await act('cd_coinflip', { p_bet: bet, p_side: CF.side }, true);
    if (!res) {
      CF.busy = false;
      return render();
    }
  } else res = flipLocal(bet, CF.side);
  // toss: up and down while spinning end over end, landing on the result's face
  const coin = $('#cfcoin'),
    sh = $('.cfshadow'),
    start = CF.face === 'eye' ? 0 : 180,
    end = start + 360 * 5 + (res.result === CF.face ? 0 : 180);
  sfx.swipe();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && coin.animate) {
    coin.animate(
      [
        { transform: `translateY(0) rotateX(${start}deg)`, easing: 'cubic-bezier(.2,.7,.4,1)' },
        {
          transform: `translateY(-170px) rotateX(${(start + end) / 2}deg)`,
          offset: 0.5,
          easing: 'cubic-bezier(.6,0,.8,.4)',
        },
        { transform: `translateY(0) rotateX(${end}deg)` },
      ],
      { duration: 1600 },
    );
    sh.animate(
      [
        { transform: 'scale(1)', opacity: 0.6 },
        { transform: 'scale(.45)', opacity: 0.25, offset: 0.5 },
        { transform: 'scale(1)', opacity: 0.6 },
      ],
      {
        duration: 1600,
      },
    );
    await new Promise(r => setTimeout(r, 1600));
  }
  coin.style.transform = `rotateX(${res.result === 'eye' ? 0 : 180}deg)`;
  CF.face = res.result;
  if (ONLINE() && res.state) setState(res.state);
  CF.busy = false;
  const name = res.result === 'eye' ? 'Eye' : 'Skull';
  CF.msg = res.win
    ? `+${fmt(res.bet)} coins! It landed on the ${name}.`
    : `−${fmt(res.bet)} coins. It landed on the ${name}.`;
  render();
  if (res.win) {
    sfx.chime(3);
    burst($('#cfcoin'), '#ffcf4a', 18);
  } else sfx.tear();
}
