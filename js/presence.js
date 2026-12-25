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
    // keep the open list current as players come and go
    if (onlOpen()) {
      clearTimeout(PRES.t);
      PRES.t = setTimeout(onlineList, 1500);
    }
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

// The pop-up list behind the online counter. Presence only has player ids; the server turns them into names.
// open = the pop-up is showing the list (closing only hides the pop-up, so check that too)
const onlOpen = () => !$('#modal').classList.contains('hide') && !!$('#mbox .onlbox');
async function onlineList() {
  if (!PRES.ch || !CLOUD.sb) return;
  if (!onlOpen()) modal(`<div class="onlbox"><h3>Online now</h3><p class="mute">Loading…</p></div>`);
  const ids = Object.keys(PRES.ch.presenceState());
  const { data, error } = await CLOUD.sb.rpc('cd_online_players', { p_ids: ids });
  if (!onlOpen()) return; // closed meanwhile
  const el = $('#mbox .onlbox');
  if (error)
    return (el.innerHTML = `<h3>Online now</h3><p class="mute">Couldn't load the list. Try again in a moment.</p>`);
  const list = data || [];
  el.innerHTML = `<h3>Online now <span class="mute">· ${fmt(list.length)}</span></h3><div class="onll">${list
    .map(
      (p, i) =>
        `<div class="onlr" style="--i:${Math.min(i, 15)}">${avatarHTML(p.avatar || 0, p.frame || 0, 40)}<b>${esc(p.name)}${p.asc ? ` <span class="ascmk">✦${p.asc}</span>` : ''}</b><span class="onlt">${p.gm ? '<span class="gmtag">GM</span>' : ''}${p.me ? '<span class="chip">You</span>' : p.friend ? '<span class="chip fr">Friend</span>' : ''}</span></div>`,
    )
    .join('')}</div>`;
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
