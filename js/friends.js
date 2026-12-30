// Friends: add other collectors by friend code, see their collections, trade (js/trade.js) and earn +10% coins an hour
// per friend (up to 10). Friends need an account; the server keeps the list.
'use strict';

const FRIENDS = { pct: 10, max: 10 };
let FR = { data: null, loading: false, err: null, code: '', rm: null, tr: null };
// A shared link like collectorsdemise.com/?friend=ABC234 opens Friends with the code filled in.
const FRIEND_LINK = (() => {
  try {
    const c = new URLSearchParams(location.search).get('friend');
    if (c && history.replaceState) history.replaceState(null, '', location.pathname + location.hash);
    return c
      ? c
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 6)
      : '';
  } catch (e) {
    return '';
  }
})();
// invite links always point to the real site, also when the game runs inside itch.io
const friendLink = code =>
  /collectorsdemise\.com$/.test(location.hostname)
    ? `${location.origin}${location.pathname}?friend=${code}`
    : `https://collectorsdemise.com/?friend=${code}`;

// Loads the list in the background. The page is only redrawn when something changed.
async function loadFriends() {
  if (!ONLINE()) return render();
  if (FR.loading) return;
  const had = FR.data ? JSON.stringify(FR.data) : null;
  FR.loading = true;
  FR.err = null;
  busyBtn('#view .vh [data-a=frload]', true);
  try {
    FR.data = (await srv('cd_friends')).friends;
  } catch (e) {
    FR.err = authErrText(e);
  }
  FR.loading = false;
  // the Chat page lists friends as private rooms: show them as soon as they arrive (it is drawn in place)
  if (view === 'chat') return chatPaint();
  if (view !== 'friends' || FR.tr) return;
  if (FR.err || JSON.stringify(FR.data) !== had) render(had ? false : 'data');
  else busyBtn('#view .vh [data-a=frload]', false);
}

// Runs a friends action on the server and shows the new list.
async function friendAct(fn, args, done) {
  const res = await act(fn, args);
  if (!res) return;
  if (res.friends) FR.data = res.friends;
  FR.rm = null;
  render();
  if (done) toast(done(res));
}

function addFriend() {
  const inp = $('#frcode');
  const code = ((inp && inp.value) || FR.code).toUpperCase().replace(/[^A-Z0-9]/g, '');
  FR.code = code;
  if (code.length !== 6) return toast('Friend codes have 6 letters and numbers.');
  friendAct('cd_friend_add', { p_code: code }, r => {
    FR.code = '';
    return r.result === 'accepted'
      ? tf('You and {@} are now friends. +{#}% coins an hour', maskName(r.name), FRIENDS.pct)
      : tf('Friend request sent to {@}', maskName(r.name));
  });
}
function acceptFriend(id) {
  const who = FR.data && FR.data.incoming.find(x => x.id === +id);
  friendAct('cd_friend_accept', { p_id: +id }, () =>
    who ? tf('You and {@} are now friends', maskName(who.name)) : 'Friend added',
  );
}
function removeFriend(id, what) {
  if (what === 'friend' && FR.rm !== +id) {
    FR.rm = +id;
    return render();
  }
  friendAct('cd_friend_remove', { p_id: +id }, () =>
    what === 'friend' ? 'Friend removed' : what === 'decline' ? 'Request declined' : 'Request cancelled',
  );
}
async function copyFriend(kind) {
  const code = (FR.data && FR.data.code) || S.friendCode || '';
  const txt = kind === 'link' ? friendLink(code) : code;
  try {
    if (kind === 'link' && navigator.share) {
      await navigator.share({
        title: "Collector's Demise",
        text: tf("Add me as a friend in Collector's Demise. My friend code is {@}.", code),
        url: txt,
      });
      return;
    }
    await navigator.clipboard.writeText(txt);
    toast(kind === 'link' ? 'Invite link copied' : tf('Friend code {@} copied', code));
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    toast(tf('Your friend code is {@}', code));
  }
}

const FRIEND_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.6.1 4.4 1.8 5 4.9"/></svg>';

function friendCardHTML(f, i) {
  const rk = rank(f.score),
    best = f.best && CARDS[f.best.id - 1],
    arm = FR.rm === f.id;
  const sets = SETS.map(
    (s, si) =>
      `<div class="frset"><span>${s.n}</span><div class="bar"><i style="width:${((f.sets[si] || 0) / setCards(si).length) * 100}%"></i></div><b>${f.sets[si] || 0}/${setCards(si).length}</b></div>`,
  ).join('');
  return `<article class="panel frcard" style="--i:${i}">
    <div class="frtop">${avatarHTML(f.avatar || 0, f.frame || 0, 60, tf("{@}'s profile picture", maskName(f.name)))}<div><b class="frname">${pn(f.name)}${f.asc ? ` <span class="ascmk">✦${f.asc}</span>` : ''}</b>${titleHTML(f.title)}<div class="mute">${rk.n} · <span class="frc">${f.code}</span></div>${f.bio ? `<p class="frbio">${esc(clean(f.bio))}</p>` : ''}</div><div class="frsc">★ ${fmt(f.score)}</div></div>${f.badges && Object.keys(f.badges).length ? `<div class="frbadges">${badgeRow(f.badges)}</div>` : ''}
    <div class="frbody">${best ? `<div class="frbest ${slvCls(f.sleeve)}">${cardHTML(best, f.best.g)}</div>` : ''}<div class="frinfo">
      ${best ? `<div class="mute" style="font-size:13px">Most valuable pull</div><div class="frbn">${best.name}</div>` : ''}
      <div class="kv"><span>Coins an hour</span><span>${fmt(f.rate)}</span><span>Bindermaker level</span><span>${f.bm}</span><span>Packs opened</span><span>${fmt(f.packs)}</span><span>Deepest Delve floor</span><span>${dvDepth(f.dvb)}</span><span>Monsters defeated</span><span>${fmt(f.dvk || 0)}</span></div>
    </div></div>
    <div class="frsets">${sets}</div>
    <div class="frfoot"><span class="mute">Friends since ${new Date(f.at).toLocaleDateString(LOCALE())}</span><span class="prow"><button class="pri frtr" data-a="trade" data-v="${f.code}">Trade</button><button class="frrm ${arm ? 'arm' : ''}" data-a="frrm" data-v="${f.id}">${arm ? 'Tap again to remove' : 'Remove'}</button></span></div>
  </article>`;
}

function vFriends() {
  const head = `<div class="vh"><h2>Friends</h2>${ONLINE() ? `<span class="mute"><button data-a="frload" ${FR.loading ? 'disabled' : ''}>${FR.loading ? 'Loading…' : 'Refresh'}</button></span>` : ''}</div>`;
  if (!ONLINE())
    return (
      head +
      `<div class="panel lock">${FRIEND_ICON.replace('stroke="currentColor"', 'stroke="#3fe0c0" stroke-width="1.6"')}<h3>Friends need an account</h3><p class="mute" style="max-width:32em;margin:0 auto">Play at collectorsdemise.com with an account to add friends. Every friend adds +${FRIENDS.pct}% to your coins an hour, for up to ${FRIENDS.max} friends.</p></div>`
    );
  const d = FR.data;
  if (d && FR.tr) return tradeHTML();
  if (!d) {
    if (!FR.loading && !FR.err) setTimeout(loadFriends, 0);
    return (
      head +
      `<div class="panel lock"><p class="mute">${FR.err ? esc(FR.err) : 'Loading your friends…'}</p></div>`
    );
  }
  const n = d.friends.length,
    counted = Math.min(n, FRIENDS.max);
  const me = `<div class="panel frme">
    <div><div class="mute">Your friend code</div><div class="frcode">${d.code}</div>
      <div class="prow"><button data-a="frcopy" data-v="code">Copy code</button><button data-a="frcopy" data-v="link">Share invite link</button></div></div>
    <div><div class="mute">Add a friend</div>
      <form class="fradd" onsubmit="return false"><input id="frcode" data-fr="code" placeholder="Their code" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(FR.code)}"><button class="pri" data-a="fradd">Add</button></form>
      <p class="mute frhelp">Ask your friend for their code. They'll get a request to accept.</p></div>
  </div>
  <div class="panel frbonus"><span class="coin"></span><div><b>+${counted * FRIENDS.pct}% coins an hour</b> from ${counted} friend${counted === 1 ? '' : 's'}<div class="mute">Each friend adds +${FRIENDS.pct}%, for up to ${FRIENDS.max} friends.${n > FRIENDS.max ? ` You have ${n}, so the bonus is maxed.` : ''}</div></div><div class="frpips">${Array.from({ length: FRIENDS.max }, (_, i) => `<i class="${i < counted ? 'on' : ''}"></i>`).join('')}</div></div>`;
  const inc = d.incoming.length
    ? `<h3 class="frh">Requests for you <span class="bd">${d.incoming.length}</span></h3><div class="lrows">${d.incoming
        .map(
          (r, i) =>
            `<div class="lrow frrow" style="--i:${i}"><span class="frav">${esc(r.name[0] || '?')}</span><div><b>${pn(r.name)}</b><div class="mute" style="font-size:13px">★ ${fmt(r.score)} · ${r.code}</div></div><div class="prow"><button class="pri" data-a="frok" data-v="${r.id}">Accept</button><button data-a="frno" data-v="${r.id}">Decline</button></div></div>`,
        )
        .join('')}</div>`
    : '';
  const out = d.outgoing.length
    ? `<h3 class="frh">Waiting for them</h3><div class="lrows">${d.outgoing
        .map(
          (r, i) =>
            `<div class="lrow frrow" style="--i:${i}"><span class="frav">${esc(r.name[0] || '?')}</span><div><b>${pn(r.name)}</b><div class="mute" style="font-size:13px">${r.code} · request sent</div></div><button data-a="frcancel" data-v="${r.id}">Cancel</button></div>`,
        )
        .join('')}</div>`
    : '';
  // one friend per row, 5 to a page
  const per = 5,
    pages = Math.max(1, Math.ceil(n / per));
  FR.pg = Math.min(FR.pg || 0, pages - 1);
  const from = FR.pg * per,
    to = Math.min(n, from + per),
    pager =
      pages > 1
        ? `<div class="pager frpager"><button data-a="frpg" data-v="${FR.pg - 1}" ${FR.pg ? '' : 'disabled'}>‹ Prev</button><span class="mute">Page ${FR.pg + 1} of ${pages} · ${from + 1}–${to} of ${n}</span><button data-a="frpg" data-v="${FR.pg + 1}" ${FR.pg < pages - 1 ? '' : 'disabled'}>Next ›</button></div>`
        : '';
  const list = n
    ? `<h3 class="frh">Your friends (${n})</h3>${pager}<div class="frgrid">${d.friends.slice(from, to).map(friendCardHTML).join('')}</div>${pager}`
    : `<div class="panel lock" style="padding:28px 18px">${FRIEND_ICON.replace('stroke="currentColor"', 'stroke="#3fe0c0" stroke-width="1.6"')}<h3>No friends yet</h3><p class="mute" style="max-width:30em;margin:0 auto">Share your code or invite link. Once a friend accepts, you both earn +${FRIENDS.pct}% coins an hour, and you can trade cards.</p></div>`;
  const trades = d.trades || [],
    tin = trades.filter(o => !o.mine),
    tout = trades.filter(o => o.mine);
  const offers =
    (tin.length
      ? `<h3 class="frh">Trade offers for you <span class="bd">${tin.length}</span></h3><div class="trlist">${tin.map(offerHTML).join('')}</div>`
      : '') +
    (tout.length
      ? `<h3 class="frh">Your trade offers</h3><div class="trlist">${tout.map(offerHTML).join('')}</div>`
      : '');
  return head + me + inc + offers + out + list;
}
