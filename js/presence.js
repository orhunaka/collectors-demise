// Live count of players online right now, using Supabase Realtime presence.
// Each signed-in player joins one shared channel; several tabs of the same account count once.
'use strict';

const PRES = { ch: null, key: null, n: 0 };

function presenceJoin() {
  if (!CLOUD.sb || !CLOUD.user || PRES.key === CLOUD.user.id) return;
  presenceLeave();
  PRES.key = CLOUD.user.id;
  const ch = CLOUD.sb.channel('online-players', { config: { presence: { key: PRES.key } } });
  ch.on('presence', { event: 'sync' }, () => {
    PRES.n = Object.keys(ch.presenceState()).length;
    showOnline();
  }).subscribe(st => {
    if (st === 'SUBSCRIBED') ch.track({ at: Date.now() }).catch(() => {});
  });
  PRES.ch = ch;
}

function presenceLeave() {
  if (PRES.ch && CLOUD.sb) CLOUD.sb.removeChannel(PRES.ch).catch(() => {});
  PRES.ch = null;
  PRES.key = null;
  PRES.n = 0;
  showOnline();
}

function showOnline() {
  const e = $('#onl');
  if (!e) return;
  e.classList.toggle('hide', !PRES.n);
  const b = e.querySelector('b'),
    t = fmt(PRES.n);
  if (b.textContent !== t) b.textContent = t;
  e.title = `${t} player${PRES.n === 1 ? '' : 's'} online now`;
}

// Phones can drop the connection while the game is in the background; rejoin when it comes back.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !PRES.ch || !CLOUD.user) return;
  const st = PRES.ch.state;
  if (st === 'closed' || st === 'errored') {
    PRES.key = null;
    presenceJoin();
  }
});
