// Native touches: a subtle haptic tick in the iOS app, an offline screen, and deleting your account.
'use strict';

// ---- haptics ----
// Only inside the iOS app (Capacitor's Haptics plugin). It uses the lightest feedback iOS has, the same
// "selection" tick as the keyboard click, and can be turned off in Settings.
const IN_APP = () =>
  !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const HAPTIC = {
  on: (() => {
    try {
      return localStorage.getItem('cd-haptics') !== 'off';
    } catch (e) {
      return true;
    }
  })(),
  started: false,
  last: 0,
};
function tick() {
  if (!HAPTIC.on || !IN_APP()) return;
  const H = window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
  if (!H) return;
  const now = Date.now();
  if (now - HAPTIC.last < 40) return; // never buzz in a burst
  HAPTIC.last = now;
  try {
    if (!HAPTIC.started) {
      H.selectionStart();
      HAPTIC.started = true;
    }
    H.selectionChanged();
  } catch (e) {}
}
function setHaptics(on) {
  HAPTIC.on = on;
  try {
    localStorage.setItem('cd-haptics', on ? 'on' : 'off');
  } catch (e) {}
  if (on) tick();
}
// a tick on every button press
document.addEventListener(
  'pointerdown',
  e => {
    const b = e.target.closest && e.target.closest('button:not(:disabled), .croom, .perk:not(.owned)');
    if (b) tick();
  },
  { passive: true },
);

// ---- offline screen ----
function showOffline(off) {
  let el = $('#offline');
  if (!el) {
    el = document.createElement('div');
    el.id = 'offline';
    el.className = 'offline hide';
    el.setAttribute('role', 'alert');
    el.innerHTML = `<div class="offbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 4.2-2.6M9.9 5.2A15 15 0 0 1 22 8.8M5 12.5a10 10 0 0 1 3.4-2M12 10a10 10 0 0 1 7 2.5M8.5 16a5 5 0 0 1 7 0M12 20h.01M3 3l18 18"/></svg><h3>You're offline</h3><p class="mute">Collector's Demise needs an internet connection to keep your collection safe. It will pick up again as soon as you're back online.</p><button data-a="retryonline">Try again</button></div>`;
    document.body.appendChild(el);
  }
  el.classList.toggle('hide', !off);
}
addEventListener('offline', () => showOffline(true));
addEventListener('online', () => {
  showOffline(false);
  if (ONLINE() && typeof refresh === 'function') refresh();
});
if (navigator.onLine === false) addEventListener('DOMContentLoaded', () => showOffline(true));

// ---- delete account ----
function deleteAccountModal() {
  modal(`<div class="delacc"><h2>Delete your account</h2>
  <p>This permanently deletes your account <b>${esc((CLOUD.user && CLOUD.user.email) || '')}</b> and everything in it:</p>
  <ul class="mute"><li>your login</li><li>every card, coin, pack, badge and perk</li><li>your friends, trades and chat messages</li><li>your Creator's Dashboard designs and images</li></ul>
  <p><b>This cannot be undone.</b> Type <b>DELETE</b> to confirm.</p>
  <input id="delconf" type="text" autocomplete="off" autocapitalize="characters" placeholder="DELETE" aria-label="Type DELETE to confirm">
  <div class="prow" style="margin-top:14px"><button data-a="close">Cancel</button><button class="danger" data-a="delacc">Delete my account</button></div></div>`);
  setTimeout(() => $('#delconf')?.focus(), 50);
}
async function deleteAccount() {
  const v = (($('#delconf') && $('#delconf').value) || '').trim().toUpperCase();
  if (v !== 'DELETE') return toast('Type DELETE to confirm.');
  const btn = $('[data-a=delacc]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Deleting…';
  }
  try {
    // uploaded designs first (Storage only lets the owner remove their own files)
    try {
      const uid = CLOUD.user.id,
        st = CLOUD.sb.storage.from('creations');
      const { data: files } = await st.list(uid, { limit: 100 });
      if (files && files.length) await st.remove(files.map(f => `${uid}/${f.name}`));
    } catch (e) {}
    await srv('cd_delete_account', { p_confirm: 'DELETE' });
  } catch (e) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Delete my account';
    }
    return toast(authErrText(e));
  }
  try {
    presenceLeave();
    chatLeave();
    await CLOUD.sb.auth.signOut();
  } catch (e) {}
  closeModal();
  CLOUD.user = null;
  S = null;
  D = null;
  showStart();
  setAuthMode('login');
  aMsg('', 'Your account and all of its data have been deleted.');
}
