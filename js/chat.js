// Chat: a public room for every player plus private chats between friends.
// Messages are stored on the server (cd_chat_get / cd_chat_send). New messages arrive live: the sender
// broadcasts a small "something new" ping on a shared Realtime channel, and anyone it concerns fetches it.
// The ping holds no text, so private messages are only ever read through the server, which checks friendship.
'use strict';

// room: '' for the public room, or a friend's code. msgs/last are kept per room key.
let CHAT = {
  room: '',
  msgs: {},
  last: {},
  loading: false,
  admin: false,
  draft: {},
  sending: false,
  ch: null,
};
const chatKey = () => CHAT.room || 'global';
const chatUnread = () => Object.values((S && S.chatUnread) || {}).reduce((a, b) => a + b, 0);
// the menu shows two Chat badges: public room messages (red) and private messages from friends (blue)
const chatPub = () => ((S && S.chatUnread) || {}).global || 0;
const chatPriv = () => chatUnread() - chatPub();

function chatJoin() {
  if (!CLOUD.sb || !CLOUD.user || CHAT.ch) return;
  CHAT.ch = CLOUD.sb.channel('chat-pings', { config: { broadcast: { self: false } } });
  CHAT.ch.on('broadcast', { event: 'msg' }, ({ payload }) => chatPing(payload || {})).subscribe();
}
function chatLeave() {
  if (CHAT.ch && CLOUD.sb) CLOUD.sb.removeChannel(CHAT.ch).catch(() => {});
  CHAT = { room: '', msgs: {}, last: {}, loading: false, admin: false, draft: {}, sending: false, ch: null };
}

function chatPing(p) {
  if (!S) return;
  const here = view === 'chat' && !document.hidden;
  // the public room counts under 'global', a friend's private chat under their friend code
  let key;
  if (p.room === 'global') {
    if (here && !CHAT.room) return chatFetch();
    key = 'global';
  } else {
    if (!p.to || p.to !== S.friendCode) return;
    if (here && CHAT.room === p.from) return chatFetch();
    key = p.from;
  }
  S.chatUnread = S.chatUnread || {};
  S.chatUnread[key] = Math.min(99, (S.chatUnread[key] || 0) + 1);
  if (view === 'chat') chatPaint();
  else render();
}

async function chatFetch() {
  if (!ONLINE() || CHAT.loading) return;
  const key = chatKey(),
    room = CHAT.room;
  CHAT.loading = true;
  try {
    const res = await srv('cd_chat_get', { p_to: room, p_after: CHAT.last[key] || 0 });
    const list = (CHAT.msgs[key] || []).concat(res.msgs || []).slice(-200);
    CHAT.msgs[key] = list;
    if (list.length) CHAT.last[key] = list[list.length - 1].id;
    CHAT.admin = !!res.admin;
    if (res.unread) S.chatUnread = res.unread;
  } catch (e) {
    CHAT.msgs[key] = CHAT.msgs[key] || [];
    if (room) toast(authErrText(e));
  }
  CHAT.loading = false;
  chatPaint();
}

async function chatSend() {
  const box = $('#chatin');
  const body = ((box && box.value) || '').trim();
  if (!body || CHAT.sending) return;
  CHAT.sending = true;
  const key = chatKey(),
    room = CHAT.room;
  try {
    const res = await srv('cd_chat_send', { p_to: room, p_body: body });
    CHAT.draft[key] = '';
    if (box) box.value = '';
    // pull it (and anything sent meanwhile) in order, then tell the others
    await chatFetch();
    if (res.msg && CHAT.ch)
      CHAT.ch
        .send({
          type: 'broadcast',
          event: 'msg',
          payload: room ? { to: room, from: S.friendCode } : { room: 'global' },
        })
        .catch(() => {});
  } catch (e) {
    toast(authErrText(e));
  }
  CHAT.sending = false;
  $('#chatin')?.focus();
}

async function chatDelete(id) {
  try {
    await srv('cd_chat_delete', { p_id: +id });
    const key = chatKey();
    CHAT.msgs[key] = (CHAT.msgs[key] || []).filter(m => m.id !== +id);
    chatPaint();
  } catch (e) {
    toast(authErrText(e));
  }
}

function chatOpen(code) {
  CHAT.room = code || '';
  if (S.chatUnread) delete S.chatUnread[code || 'global'];
  render();
  chatFetch();
}

const chatTime = at => {
  const d = new Date(at),
    t = d.toLocaleTimeString(LOCALE(), { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString()
    ? t
    : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${t}`;
};

// Messages from the game itself, drawn from their key so they can later follow the player's language
const SYS_LINKS = {
  ig: ['https://www.instagram.com/collectorsdemise/', 'Instagram · @collectorsdemise'],
  yt: ['https://www.youtube.com/@CollectorsDemise', "YouTube · Collector's Demise"],
  dc: ['https://discord.gg/H4VERdRb4Y', 'Discord · Join the server'],
};
function sysMsgHTML(m) {
  const txt =
    m.sys === 'promo'
      ? 'Enjoying the game? Join our Discord and follow us for sneak peeks of new cards, update news and giveaways!'
      : esc(m.body);
  const links =
    m.sys === 'promo'
      ? `<div class="slinks">${['dc', 'ig', 'yt'].map(k => `<a class="${k}" href="${SYS_LINKS[k][0]}" target="_blank" rel="noopener noreferrer">${SYS_LINKS[k][1]}</a>`).join('')}</div>`
      : '';
  return `<div class="msg sys"><div class="mhead"><b><span class="sysic">✦</span>Collector's Demise</b><span class="mute">${chatTime(m.at)}</span>${CHAT.admin ? `<button class="mdel" data-a="chatdel" data-v="${m.id}" title="Delete message" aria-label="Delete message">×</button>` : ''}</div><div class="mbody">${txt}</div>${links}</div>`;
}

// messages slide in when they first appear: the last few when a room opens, then each new one as it arrives
const chatSeen = {};
function chatLogHTML() {
  const list = CHAT.msgs[chatKey()];
  if (!list) return '<div class="chatempty mute">Loading messages…</div>';
  if (!list.length)
    return `<div class="chatempty mute">${CHAT.room ? 'No messages yet. Say hello!' : 'No messages yet. Be the first to say something!'}</div>`;
  const key = chatKey(),
    first = !chatSeen[key],
    seen = (chatSeen[key] = chatSeen[key] || new Set());
  let k = 0;
  const fresh = (m, i) => {
    const isNew = first ? i >= list.length - 6 : !seen.has(m.id);
    seen.add(m.id);
    return isNew ? ` mnew" style="--k:${k++}` : '';
  };
  return list
    .map((m, i) =>
      m.sys
        ? sysMsgHTML(m)
        : `<div class="msg ${m.me ? 'mine' : ''} ${m.hidden ? 'hiddenmsg' : ''}${fresh(m, i)}"><div class="mhead"><b>${pn(clean(m.name))}</b>${m.gm ? ' <span class="gmtag" title="Game Master">GM</span>' : ''}${m.asc ? ` <span class="ascmk">✦${m.asc}</span>` : ''}${titleHTML(m.title)}<span class="mute">${chatTime(m.at)}${m.hidden ? ' · hidden by reports' : ''}</span>${m.me ? '' : `<button class="mdel" data-a="chatmenu" data-v="${m.id}" title="Report or block" aria-label="Report or block">⋯</button>`}${CHAT.admin ? `<button class="mdel" data-a="chatdel" data-v="${m.id}" title="Delete message" aria-label="Delete message">×</button>` : ''}</div><div class="mbody">${esc(clean(m.body))}</div></div>`,
    )
    .join('');
}

function chatRoomsHTML() {
  const fr = (FR.data && FR.data.friends) || [],
    un = (S && S.chatUnread) || {};
  return `<button class="croom ${CHAT.room ? '' : 'on'}" data-a="chatroom" data-v=""><span class="crdot glob"></span>Everyone${un.global ? `<span class="crbd">${un.global}</span>` : ''}</button>${fr
    .map(
      f =>
        `<button class="croom ${CHAT.room === f.code ? 'on' : ''}" data-a="chatroom" data-v="${f.code}"><span class="crdot"></span>${pn(clean(f.name))}${un[f.code] ? `<span class="crbd pm">${un[f.code]}</span>` : ''}</button>`,
    )
    .join('')}${fr.length ? '' : '<span class="mute crhint">Add friends to chat privately.</span>'}`;
}

// Update the chat in place, so typing isn't interrupted
function chatPaint() {
  if (view !== 'chat') return;
  const log = $('#chatlog'),
    rooms = $('#chatrooms');
  if (!log) return;
  const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  log.innerHTML = chatLogHTML();
  if (rooms) rooms.innerHTML = chatRoomsHTML();
  header(); // the menu's Chat badge follows the unread counts
  chatFit();
  if (atEnd || !chatPaint.seen || chatPaint.seen !== chatKey()) log.scrollTop = log.scrollHeight;
  chatPaint.seen = chatKey();
}

// The chat is one screen: the box takes exactly the room the window has left, so the page itself never scrolls
// (the fixed CSS heights guessed the space above it, and the Social tabs, the iPhone bars and zoom threw them off).
// It measures how much one pixel of box height moves the page, so it works at any zoom.
function chatFit() {
  const box = $('.chatbox'),
    de = document.documentElement;
  if (view !== 'chat' || !box) return;
  box.style.height = '';
  const h0 = box.offsetHeight,
    s0 = de.scrollHeight;
  box.style.height = h0 - 40 + 'px';
  const k = (s0 - de.scrollHeight) / 40 || 1,
    over = s0 - innerHeight;
  box.style.height = Math.max(200, Math.floor(h0 - over / k) - 1) + 'px';
}
addEventListener('resize', () => chatFit());

function vChat() {
  if (!ONLINE())
    return `<div class="vh"><h2>Chat</h2></div><div class="panel mute">Sign in to chat with other players.</div>`;
  if (!FR.data && !FR.loading) setTimeout(() => loadFriends(), 0);
  // fetch when the room isn't loaded yet, or has unread messages (that also marks them read)
  if ((!CHAT.msgs[chatKey()] || (S.chatUnread || {})[CHAT.room || 'global']) && !CHAT.loading)
    setTimeout(() => chatFetch(), 0);
  setTimeout(() => {
    const log = $('#chatlog');
    if (log) log.scrollTop = log.scrollHeight;
    chatPaint.seen = chatKey();
  }, 0);
  const fr = CHAT.room && FR.data && FR.data.friends.find(f => f.code === CHAT.room);
  return `<div class="vh"><h2>Chat</h2>${CHAT.room ? `<span class="mute">${tf('Private chat with {@}', esc(fr ? maskName(fr.name) : t('a friend')))}</span>` : ''}</div>
  <div class="chatwrap">
    <div class="chatrooms" id="chatrooms">${chatRoomsHTML()}</div>
    <div class="panel chatbox">
      <div class="chatlog" id="chatlog">${chatLogHTML()}</div>
      <div class="chatbar"><input id="chatin" type="text" maxlength="300" autocomplete="off" placeholder="${CHAT.room ? 'Message your friend…' : 'Message everyone…'}" value="${esc(CHAT.draft[chatKey()] || '')}" aria-label="Message"><button class="gold" data-a="chatsend">Send</button></div>
    </div>
  </div>
  <p class="mute chatnote">Be kind. Tap ⋯ on a message to report it or block its writer. Chat follows the <a href="terms.html" target="_blank" rel="noopener">Terms of Use</a>.</p>`;
}

// Keep the message being typed when the page redraws
document.addEventListener('input', e => {
  if (e.target.id === 'chatin') CHAT.draft[chatKey()] = e.target.value;
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'chatin' && e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    chatSend();
  }
});
// A safety net in case a live ping was missed
setInterval(() => {
  if (view === 'chat' && ONLINE() && !document.hidden) chatFetch();
}, 20000);
