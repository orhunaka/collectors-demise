// Creator's Dashboard: players design their own card (an image and a name), give thumbs up to others'
// designs during the month, and on the month's last day the most liked design wins: its creator gets the Top
// Creator badge (the contest was weekly until v8.0). Global, so it needs an account.
// Creator cards have no rarity or grade ("~") and don't count toward sets or collection score.
'use strict';

let CR = {
  data: null,
  loading: false,
  err: null,
  name: '',
  file: null,
  preview: null,
  busy: false,
};
const CR_MAX = 24;
const crURL = p =>
  /^(https?:|data:)/.test(p) ? p : `${CLOUD_CFG.url}/storage/v1/object/public/creations/${p}`;

// A design shown as a card: name, image, and "~" for rarity and grade
function creatorCardHTML(d, img) {
  return `<div class="card ccard"><div class="ctop"><span class="cn">${esc(clean(d.name || 'Your card'))}</span><span class="cno">C</span></div><div class="cart">${img || d.path ? `<img src="${img || crURL(d.path)}" alt="" loading="lazy">` : '<div class="cempty">Your image</div>'}</div><div class="cbot"><span class="crr">~</span><span class="cg">~</span></div></div>`;
}

async function loadCreators() {
  if (!ONLINE()) return render();
  if (CR.loading) return;
  const had = CR.data ? JSON.stringify(CR.data) : null;
  CR.loading = true;
  CR.err = null;
  try {
    CR.data = await srv('cd_creators');
  } catch (e) {
    CR.err = authErrText(e);
  }
  CR.loading = false;
  if (
    (view === 'create' || (view === 'col' && F.set === 'cr')) &&
    (CR.err || JSON.stringify(CR.data) !== had)
  )
    render(had ? false : 'data');
}
async function crAct(fn, args, done) {
  const res = await act(fn, args);
  if (!res) return null;
  CR.data = res.creators || res;
  render();
  if (done) toast(done(res));
  return res;
}

// Turns any jpg or png into a square card image (center crop, 480 px, JPEG)
function crPrepare(file) {
  return new Promise((ok, no) => {
    if (!/^image\/(jpeg|png)$/.test(file.type)) return no(new Error('Use a JPG or PNG image.'));
    if (file.size > 15 * 1024 * 1024) return no(new Error('That image is too large (15 MB max).'));
    const img = new Image(),
      url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height),
        c = document.createElement('canvas');
      c.width = c.height = 480;
      const g = c.getContext('2d');
      g.fillStyle = '#0c0714';
      g.fillRect(0, 0, 480, 480);
      g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 480, 480);
      URL.revokeObjectURL(url);
      c.toBlob(
        b =>
          b
            ? ok({ blob: b, preview: c.toDataURL('image/jpeg', 0.8) })
            : no(new Error('Could not read that image.')),
        'image/jpeg',
        0.85,
      );
    };
    img.onerror = () => no(new Error('Could not read that image.'));
    img.src = url;
  });
}
async function crPickFile(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  try {
    const r = await crPrepare(f);
    CR.file = r.blob;
    CR.preview = r.preview;
  } catch (e) {
    toast(e.message);
  }
  render();
}
async function crSubmit() {
  const name = (CR.name || '').trim();
  if (!CR.file) return toast('Choose an image first');
  if (!name) return toast('Give your card a name');
  if (CR.busy) return;
  CR.busy = true;
  render();
  try {
    const path = `${CLOUD.user.id}/${CR.data.week}-${Date.now()}.jpg`;
    const { error } = await CLOUD.sb.storage
      .from('creations')
      .upload(path, CR.file, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    CR.busy = false;
    const res = await crAct(
      'cd_creator_submit',
      { p_name: name, p_path: path },
      () => 'Your card is in this month’s gallery!',
    );
    if (res) ((CR.file = CR.preview = null), (CR.name = ''));
    // the server said no (e.g. one design a month): take the uploaded image back out of storage
    else crRemoveImage(path);
  } catch (e) {
    toast(authErrText(e));
  }
  CR.busy = false;
  render();
}
function crVote(id) {
  crAct('cd_creator_vote', { p_id: +id });
}
function crReport(id) {
  if (CR.rep !== +id) {
    CR.rep = +id;
    return render();
  }
  CR.rep = null;
  crAct('cd_creator_report', { p_id: +id }, () => 'Thanks. The design was reported.');
}
function crDelete(id) {
  if (CR.del !== +id) {
    CR.del = +id;
    return render();
  }
  CR.del = null;
  const d = ((CR.data && CR.data.designs) || []).find(x => x.id === +id);
  crAct('cd_creator_delete', { p_id: +id }, () => 'Design deleted').then(res => {
    // the picture goes too: players may remove files in their own folder, admins any design's picture
    if (res && d && d.path && (d.mine || CR.data.admin)) crRemoveImage(d.path);
  });
}
function crRemoveImage(path) {
  CLOUD.sb.storage
    .from('creations')
    .remove([path])
    .catch(() => {});
}
function crRestore(id) {
  crAct('cd_creator_restore', { p_id: +id }, () => 'Design restored');
}

function crCountdown(ms) {
  const s = Math.max(0, Math.floor((ms - Date.now()) / 1000)),
    d = Math.floor(s / 86400),
    h = Math.floor((s % 86400) / 3600),
    m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

function designHTML(d, i, opts = {}) {
  const tools = opts.review
    ? `<div class="prow"><button class="pri" data-a="crrestore" data-v="${d.id}">Restore</button><button class="frrm ${CR.del === d.id ? 'arm' : ''}" data-a="crdel" data-v="${d.id}">${CR.del === d.id ? 'Tap again' : 'Delete'}</button></div><div class="mute" style="font-size:12px">${d.reports || 0} reports</div>`
    : opts.static
      ? ''
      : `<div class="crtools">${
          d.mine
            ? `<span class="mute">Your design${d.hidden ? ' · hidden after reports' : ''}</span>${!CR.data.sunday ? `<button class="frrm ${CR.del === d.id ? 'arm' : ''}" data-a="crdel" data-v="${d.id}">${CR.del === d.id ? 'Tap again' : 'Delete'}</button>` : ''}`
            : `<button class="crup ${d.voted ? 'on' : ''}" data-a="crvote" data-v="${d.id}" ${CR.data.sunday ? 'disabled' : ''} aria-label="Thumbs up">👍 <b>${d.votes}</b></button>${
                d.reported
                  ? '<span class="mute" style="font-size:12px">Reported</span>'
                  : `<button class="crrep ${CR.rep === d.id ? 'arm' : ''}" data-a="crrep" data-v="${d.id}">${CR.rep === d.id ? 'Report?' : '⚑'}</button>`
              }`
        }${CR.data.admin && !d.mine ? `<button class="frrm ${CR.del === d.id ? 'arm' : ''}" data-a="crdel" data-v="${d.id}" title="Admin: delete">${CR.del === d.id ? 'Tap again' : '🗑'}</button>` : ''}</div>`;
  return `<div class="crd" style="--i:${i}">${creatorCardHTML(d)}<div class="crby"><span>by <b>${esc(d.by)}</b></span>${opts.static || d.mine ? `<span class="mute">👍 ${d.votes}</span>` : ''}</div>${tools}</div>`;
}

function vCreate() {
  const head = `<div class="vh"><h2>Creator's Dashboard</h2>${ONLINE() ? `<span class="mute"><button data-a="crload">${CR.loading ? 'Loading…' : 'Refresh'}</button></span>` : ''}</div>`;
  if (!ONLINE())
    return (
      head +
      `<div class="panel lock"><h3>Design your own card</h3><p class="mute" style="max-width:32em;margin:0 auto">The Creator's Dashboard is shared by every player, so it needs an account. Sign in at collectorsdemise.com to submit a design and vote.</p></div>`
    );
  const d = CR.data;
  if (!d) {
    if (!CR.loading && !CR.err) setTimeout(loadCreators, 0);
    return (
      head +
      `<div class="panel lock"><p class="mute">${CR.err ? esc(CR.err) : 'Loading this month’s designs…'}</p></div>`
    );
  }
  const how = `<div class="panel crhow"><div><b>${d.sunday ? 'Results day' : 'This month'}</b><span class="mute">${d.sunday ? `New month starts in ${crCountdown(d.endsAt)}` : `Voting closes in ${crCountdown(d.endsAt)}`}</span></div></div>`;
  let top = '';
  if (d.sunday) {
    const w = d.winner;
    if (!w)
      top = `<div class="panel lock"><p class="mute">No designs were submitted this month. Submissions open again on the 1st.</p></div>`;
    else {
      top = `<div class="panel crwin"><div class="crwincard">${creatorCardHTML(w)}</div><div class="crwininfo"><div class="crcrown">🏆 This month's winner</div><h3>${esc(w.name)}</h3><p class="mute" style="margin:2px 0 12px">by <b>${esc(w.by)}</b> · 👍 ${w.votes}</p>${
        d.won
          ? `<div class="crwon"><b>It's yours!</b><span>You won this month's creator card.</span></div>`
          : `<p class="mute" style="margin:0">Congratulations to this month's creator!</p>`
      }</div></div>`;
    }
  } else if (!d.submitted) {
    top = `<div class="panel crnew"><div class="crprev">${creatorCardHTML({ name: CR.name }, CR.preview)}</div><div class="crform"><h3>Submit your design</h3>
      <label class="crfile"><input type="file" accept="image/png,image/jpeg" data-crfile hidden><span class="pri">${CR.preview ? 'Change image' : 'Choose image'}</span><span class="mute">JPG or PNG. It's cropped to a square to fit the card.</span></label>
      <label class="swlab" for="crname"><span>Card name</span><span class="mute" style="font-size:13px">up to ${CR_MAX} characters</span></label>
      <input id="crname" data-cr="name" maxlength="${CR_MAX}" placeholder="Name your card" value="${esc(CR.name)}" autocomplete="off">
      <p class="mute" style="font-size:13px">Only upload art you made or have the right to use; designs reported by 3 players are hidden.</p>
      <button class="gold cfgo" data-a="crsubmit" ${CR.busy ? 'disabled' : ''}>${CR.busy ? 'Uploading…' : 'Submit design'}</button></div></div>`;
  }
  const mine = d.designs.find(x => x.mine);
  const gallery = d.designs.length
    ? `<h3 class="frh">${d.sunday ? 'Final results' : 'This month’s designs'} <span class="mute" style="font:600 14px 'Nunito Sans'">${d.designs.length}</span></h3><div class="crgrid">${d.designs.map((x, i) => designHTML(x, i)).join('')}</div>`
    : d.sunday
      ? ''
      : `<div class="panel lock" style="padding:24px"><p class="mute">No designs yet this month. ${mine ? '' : 'Be the first!'}</p></div>`;
  // your creator cards live in the Binder now (the Creators Binder)
  const owned = d.owned.length
    ? `<p class="mute crown">${tf(d.owned.length === 1 ? 'You own {#} creator card.' : 'You own {#} creator cards.', d.owned.length)} <button class="lnk" data-a="crbinder">See them in your Binder</button></p>`
    : '';
  const hall = d.hall.length
    ? `<h3 class="frh">Hall of fame</h3><div class="crgrid crhall">${d.hall.map((x, i) => designHTML(x, i, { static: true }).replace('<div class="crby">', `<div class="crweek">${x.week.slice(8, 10) === '01' ? new Date(x.week).toLocaleDateString(LOCALE(), { month: 'long', year: 'numeric' }) : tf('Week of {@}', new Date(x.week).toLocaleDateString(LOCALE()))}</div><div class="crby">`)).join('')}</div>`
    : '';
  const review =
    d.admin && d.review && d.review.length
      ? `<h3 class="frh">Hidden after reports <span class="bd">${d.review.length}</span></h3><div class="crgrid">${d.review.map((x, i) => designHTML(x, i, { review: true })).join('')}</div>`
      : '';
  return head + how + top + review + gallery + owned + hall;
}
