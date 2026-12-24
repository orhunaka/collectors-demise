// Keeps the game up to date. Every deploy has a build id (see tools/stamp.py). When a newer one is out,
// the game reloads itself at a calm moment, so phones never keep running an old version.
'use strict';

const BUILD = document.querySelector('meta[name="cd-build"]')?.content || '';

async function checkUpdate() {
  if (!BUILD || document.hidden) return;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const { build } = await r.json();
    if (build && build !== BUILD) updateWhenCalm(build);
  } catch (e) {}
}

// Waits until nothing is in progress (a server call, an open window, a Dungeon clash, an Arena match)
function updateWhenCalm(build) {
  const busy = () =>
    (typeof BUSY !== 'undefined' && BUSY) ||
    (typeof DGU !== 'undefined' && DGU.busy) ||
    (typeof AR !== 'undefined' && (AR.anim || (AR.v && AR.v.status === 'match' && AR.v.match.live))) ||
    !$('#modal').classList.contains('hide');
  if (busy()) return setTimeout(() => updateWhenCalm(build), 3000);
  try {
    if (typeof S !== 'undefined' && S && !ONLINE()) save();
  } catch (e) {}
  // a new address skips any cached copy of the page itself
  location.replace(location.pathname + '?b=' + build);
}

setTimeout(checkUpdate, 4000);
setInterval(checkUpdate, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkUpdate();
});
