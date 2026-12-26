// Accounts and server sync. When signed in, every game action runs on the server (Supabase).
'use strict';

// Online accounts (Supabase). Settings live in js/config.js; tests may override them.
const CLOUD_CFG = Object.assign(
  { url: CONFIG.supabaseUrl, anonKey: CONFIG.supabaseKey },
  window.CD_CONFIG || {},
);
const SB_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js';
const CLOUD = { on: !!(CLOUD_CFG.url && CLOUD_CFG.anonKey), sb: null, user: null, status: '' };
const RECOVERY = /type=recovery/.test(location.hash);
let AUTHMODE = 'login';
function loadSB() {
  return new Promise((res, rej) => {
    if (window.supabase && window.supabase.createClient) return res(window.supabase);
    const sc = document.createElement('script');
    sc.src = SB_LIB;
    sc.onload = () => res(window.supabase);
    sc.onerror = () => rej(new Error('load'));
    document.head.appendChild(sc);
  });
}
const aMsg = (err, ok = '') => {
  $('#aerr').textContent = err || '';
  $('#aok').textContent = ok;
};
function authErrText(e) {
  const m = (e && e.message) || String(e);
  if (/invalid login/i.test(m)) return 'Wrong email or password.';
  if (/not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already registered/i.test(m)) return 'That email already has an account. Try logging in.';
  if (/rate limit/i.test(m)) return 'Too many attempts. Please wait a bit and try again.';
  if (/password/i.test(m) && /least|short|weak/i.test(m))
    return 'Password is too weak. Use at least 8 characters.';
  if (/fetch|network/i.test(m)) return "Can't reach the server. Check your connection.";
  return m;
}
function setSync(t) {
  CLOUD.status = t;
  const e = $('#sync');
  if (e) e.textContent = t;
}
async function cloudInit() {
  aMsg('', 'Connecting…');
  try {
    const lib = await loadSB();
    CLOUD.sb = lib.createClient(CLOUD_CFG.url, CLOUD_CFG.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  } catch (e) {
    aMsg('Could not load the login service. Check your connection and refresh.');
    return;
  }
  CLOUD.sb.auth.onAuthStateChange(ev => {
    if (ev === 'PASSWORD_RECOVERY') showNewPass();
    // the login ended somewhere else (renewal refused, or logged out in another tab): back to the login screen
    if (ev === 'SIGNED_OUT' && CLOUD.user && !sessionLost.self) sessionLost();
  });
  const { data } = await CLOUD.sb.auth.getSession();
  aMsg('');
  if (RECOVERY) {
    showNewPass();
    return;
  }
  if (data && data.session) await signedIn(data.session.user);
}
async function signedIn(user) {
  CLOUD.user = user;
  aMsg('', 'Loading your collection…');
  try {
    let res = await srv('cd_get_state'),
      fresh = false;
    if (!res.state) {
      const name = String(
        (user.user_metadata && user.user_metadata.name) || (user.email || 'Collector').split('@')[0],
      ).slice(0, 16);
      res = await srv('cd_init_player', { p_name: name });
      fresh = true;
    }
    aMsg('');
    view = fresh ? 'packs' : 'col';
    // an invite link (?friend=CODE) opens Friends with the code filled in, once
    const link = FRIEND_LINK && !signedIn.linkUsed ? FRIEND_LINK : '';
    FR = { data: null, loading: false, err: null, code: link, rm: null, tr: null };
    CR.data = null;
    if (link) {
      signedIn.linkUsed = true;
      view = 'friends';
    }
    enter();
    presenceJoin();
    chatLeave();
    chatJoin();
    setSync('Stored safely on the server');
    toast(
      fresh
        ? `Welcome, ${S.name}. Your first packs are waiting.`
        : res.gained
          ? `Welcome back, ${S.name}. Your binder earned ${fmt(res.gained)} coins while you were away.`
          : `Welcome back, ${S.name}`,
    );
  } catch (e) {
    aMsg('Could not load your collection: ' + authErrText(e));
    CLOUD.user = null;
  }
}
function showNewPass() {
  $('#start').classList.remove('hide');
  $('#game').classList.add('hide');
  $('#auth').classList.add('hide');
  $('#npf').classList.remove('hide');
  $('#serr').textContent = '';
}
function setAuthMode(m) {
  AUTHMODE = m;
  $('#tab-login').classList.toggle('on', m === 'login');
  $('#tab-reg').classList.toggle('on', m === 'reg');
  $('#aname').classList.toggle('hide', m !== 'reg');
  $('#agree').classList.toggle('hide', m !== 'reg');
  $('#asub').textContent = m === 'reg' ? 'Create account' : 'Log in';
  $('#apass').setAttribute('autocomplete', m === 'reg' ? 'new-password' : 'current-password');
  $('#apass').placeholder = m === 'reg' ? 'Password (8+ characters)' : 'Password';
  $('#forgot').classList.toggle('hide', m === 'reg');
  aMsg('');
}
// ---- server actions (online mode): the server decides every change ----
const ONLINE = () => !!(CLOUD.user && CLOUD.sb);
let BUSY = false;
// Server replies can arrive out of order (for example, an income check sent just before a Claim click).
// Each state carries the moment the server made it; an older one never replaces a newer one.
function setState(st) {
  if (!st) return false;
  if (S && S.rev && st.rev && st.rev < S.rev) return false;
  if (S) newBadges(S.badges, st.badges);
  S = st;
  S.badges = S.badges || {};
  S.perks = S.perks || {};
  S.legacy = S.legacy || 0;
  S.cards = S.cards || {};
  S.claimed = S.claimed || [];
  S.quests = S.quests || [];
  S.stats = Object.assign({ packs: 0, pulled: 0, sold: 0, earned: 0, best: null }, S.stats || {});
  S.packs = S.packs || {};
  for (const k in PACKS) S.packs[k] = S.packs[k] || 0;
  return true;
}
// The login has ended (its renewal was refused): the server now sees a guest and refuses every action.
// Instead of a stream of server errors, go back to the login screen once and say why.
function sessionLost() {
  if (!CLOUD.user) return;
  presenceLeave();
  chatLeave();
  CLOUD.user = null;
  showStart(); // also closes any open pop-up
  S = null;
  setAuthMode('login');
  aMsg('Your login has ended. Please log in again. Your collection is safe on the server.');
  sessionLost.self = true;
  CLOUD.sb.auth
    .signOut({ scope: 'local' })
    .catch(() => {})
    .finally(() => (sessionLost.self = false));
}
const isLoggedOutErr = e => /permission denied for function/i.test((e && e.message) || '');
async function srv(fn, args = {}, defer = false) {
  const { data, error } = await CLOUD.sb.rpc(fn, args);
  if (error && CLOUD.user && isLoggedOutErr(error)) {
    sessionLost();
    throw new Error('Your login has ended. Please log in again.');
  }
  if (error) throw error;
  if (data && data.state && !defer) setState(data.state);
  return data || {};
}
async function act(fn, args = {}, defer = false) {
  if (BUSY) return null;
  BUSY = true;
  try {
    return await srv(fn, args, defer);
  } catch (e) {
    toast(authErrText(e));
    refresh();
    return null;
  } finally {
    BUSY = false;
  }
}
async function refresh() {
  if (!ONLINE() || BUSY || !S) return;
  if (!$('#modal').classList.contains('hide') || DGU.busy) return;
  try {
    const res = await srv('cd_get_state');
    render();
    showIncome(res.gained || 0, true);
  } catch (e) {}
}
