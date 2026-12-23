// Rewarded ads on the website, through Google's H5 Games Ads (Ad Placement API, part of AdSense).
// Players choose to watch one to double a quest, milestone or element-set reward, a Dungeon key, or to get the free
// pack now. The server allows 10 a day (game.use_ad). Ads stay off until CONFIG.adsClient holds an AdSense
// publisher ID, and they never show inside the iOS app (that will use AdMob in a later app update).
'use strict';

const ADS = { ready: false, busy: false };
const adsOn = () => !!(CONFIG.adsClient && ONLINE() && !IN_APP() && ADS.ready);
const adsLeft = () => (S && typeof S.adsLeft === 'number' ? S.adsLeft : 0);
const canAd = () => adsOn() && adsLeft() > 0;

(function loadAds() {
  if (!CONFIG.adsClient || IN_APP()) return;
  window.adsbygoogle = window.adsbygoogle || [];
  window.adBreak = window.adConfig = o => window.adsbygoogle.push(o);
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CONFIG.adsClient}`;
  s.dataset.adClient = CONFIG.adsClient;
  if (CONFIG.adsTest) s.dataset.adbreakTest = 'on';
  document.head.appendChild(s);
  window.adConfig({
    preloadAdBreaks: 'on',
    sound: 'on',
    onReady: () => {
      ADS.ready = true;
      if (S) render();
    },
  });
})();

// Shows a rewarded ad. Resolves true only when the player watched it to the end.
function showRewardAd(name) {
  return new Promise(resolve => {
    if (!adsOn() || ADS.busy) return resolve(false);
    ADS.busy = true;
    let viewed = false,
      offered = false;
    window.adBreak({
      type: 'reward',
      name,
      beforeAd: () => music.stop(),
      afterAd: () => {
        if (SND.ctx) music.start();
      },
      // the player already chose to watch by pressing the ad button, so start it straight away
      beforeReward: showAdFn => {
        offered = true;
        showAdFn();
      },
      adViewed: () => (viewed = true),
      adDismissed: () => (viewed = false),
      adBreakDone: () => {
        ADS.busy = false;
        if (!offered) toast('No ad is available right now. Try again in a minute.');
        else if (!viewed) toast('The ad was closed early, so there is no reward this time.');
        resolve(viewed);
      },
    });
  });
}

// "Claim" or "Watch an ad · Claim ×2". go(ad) does the claim; it gets true when the ad was watched.
function claimChoice(title, rw, go) {
  if (!canAd()) return go(false);
  modal(`<div class="delacc adch"><h2>${title}</h2><p class="mute" style="margin-top:0">Reward: <b>${rwTxt(rw)}</b></p>
  <div class="cmenu"><button class="pri adbtn" data-a="adclaim" data-v="1"><span class="adplay">▶</span> Watch an ad · Claim ×2</button><button data-a="adclaim" data-v="0">Claim</button></div>
  <p class="mute" style="font-size:13px;margin:12px 0 0">${adsLeft()} reward ad${adsLeft() === 1 ? '' : 's'} left today.</p></div>`);
  ADS.pending = go;
}
async function adClaim(v) {
  const go = ADS.pending;
  ADS.pending = null;
  closeModal();
  if (!go) return;
  if (v !== '1') return go(false);
  const ok = await showRewardAd('double_reward');
  go(ok);
}

async function adFreePack() {
  if (!canAd()) return;
  const ok = await showRewardAd('free_pack');
  if (!ok) return;
  const res = await act('cd_ad_free_pack');
  if (res) {
    render();
    toast('Your free pack is ready!');
  }
}
