// Profile pictures and frames, all drawn in the game (players can't upload images).
// Everyone owns the starter ones; later ones (e.g. season pass rewards) are unlocked through S.cosOwn ('av5', 'fr3').
'use strict';

const AV_START = 5,
  FR_START = 3;

// [name, SVG inside a 100 × 100 box]
const AVATARS = [
  [
    'The Collector',
    `<rect width="100" height="100" fill="#1c1030"/><circle cx="50" cy="46" r="34" fill="#2c1a4a" opacity=".7"/>
    <path d="M50 14C30 14 20 32 20 52L15 100h70l-5-48C80 32 70 14 50 14z" fill="#0b0614" stroke="#4a3570" stroke-width="2"/>
    <ellipse cx="50" cy="50" rx="15" ry="17" fill="#000"/><circle cx="44" cy="50" r="2.6" fill="#3fe0c0"/><circle cx="56" cy="50" r="2.6" fill="#3fe0c0"/>
    <rect x="40" y="70" width="20" height="27" rx="2.5" fill="#24163d" stroke="#ffcf4a" stroke-width="2"/>
    <path d="M50 77l4 6-4 6-4-6z" fill="#ffcf4a"/>`,
  ],
  [
    'Crowned Skull',
    `<rect width="100" height="100" fill="#2a0d18"/><circle cx="50" cy="52" r="36" fill="#43122a" opacity=".6"/>
    <path d="M50 26c-16 0-25 12-25 25 0 10 5 16 10 19v9h30v-9c5-3 10-9 10-19 0-13-9-25-25-25z" fill="#ece3d0"/>
    <ellipse cx="40" cy="53" rx="7" ry="8" fill="#1a0710"/><ellipse cx="60" cy="53" rx="7" ry="8" fill="#1a0710"/>
    <circle cx="40" cy="54" r="2.2" fill="#ff3b5c"/><circle cx="60" cy="54" r="2.2" fill="#ff3b5c"/>
    <path d="M50 61l-4 7h8z" fill="#1a0710"/>
    <path d="M38 79h24v8H38z" fill="#ece3d0"/><path d="M44 79v8M50 79v8M56 79v8" stroke="#2a0d18" stroke-width="1.6"/>
    <path d="M30 30l5-14 7 10 8-14 8 14 7-10 5 14z" fill="#ffcf4a" stroke="#a87a12" stroke-width="1.2"/>
    <circle cx="50" cy="20" r="2.2" fill="#ff3b5c"/>`,
  ],
  [
    'Ember Wyrm',
    `<rect width="100" height="100" fill="#260b05"/>
    <path d="M8 100Q14 76 25 66 22 84 34 100zM92 100Q86 76 75 66 78 84 66 100z" fill="#ff5a1f" opacity=".75"/>
    <path d="M18 100Q24 84 31 80 30 90 38 100zM82 100Q76 84 69 80 70 90 62 100z" fill="#ffb347" opacity=".8"/>
    <path d="M35 40L17 12l24 21zM65 40l18-28-24 21z" fill="#ffcf4a"/>
    <path d="M50 28l19 11 6 23-14 23-11 5-11-5-14-23 6-23z" fill="#8a2410" stroke="#ff8a3d" stroke-width="2"/>
    <path d="M37 53l10 5-10 3zM63 53l-10 5 10 3z" fill="#ffd84a"/>
    <path d="M42 70q8 5 16 0" stroke="#ff8a3d" stroke-width="2" fill="none"/>
    <circle cx="46" cy="79" r="1.8" fill="#260b05"/><circle cx="54" cy="79" r="1.8" fill="#260b05"/>`,
  ],
  [
    'Void Eye',
    `<rect width="100" height="100" fill="#0d0620"/>
    ${Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      return `<path d="M${50 + c * 31} ${50 + s * 31}L${50 + c * 45} ${50 + s * 45}" stroke="#c18bff" stroke-width="${i % 2 ? 1.2 : 2.4}" opacity=".55"/>`;
    }).join('')}
    <path d="M15 50Q50 18 85 50 50 82 15 50z" fill="#ece2ff" stroke="#c18bff" stroke-width="2"/>
    <circle cx="50" cy="50" r="15" fill="#7b3fe0"/><circle cx="50" cy="50" r="15" fill="none" stroke="#c18bff" stroke-width="1.5"/>
    <ellipse cx="50" cy="50" rx="4" ry="11" fill="#0d0620"/><circle cx="55" cy="44" r="3" fill="#fff"/>`,
  ],
  [
    'Tide Moon',
    `<rect width="100" height="100" fill="#071528"/>
    <path d="M18 22l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5zM80 16l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM84 46l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#cfe6ff"/>
    <circle cx="48" cy="44" r="25" fill="#f3e9c6"/><circle cx="59" cy="36" r="22" fill="#071528"/>
    <path d="M0 74q12-9 25 0t25 0 25 0 25 0v26H0z" fill="#1f5fae"/>
    <path d="M0 84q12-8 25 0t25 0 25 0 25 0v16H0z" fill="#4fa9ff" opacity=".9"/>
    <path d="M0 93q12-6 25 0t25 0 25 0 25 0v7H0z" fill="#bfe3ff" opacity=".8"/>`,
  ],
];

// [name, SVG inside a 120 × 120 box; the picture sits in the middle circle (radius 46)]
const ring = (n, r1, r2, f) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return f(a, Math.cos(a), Math.sin(a), r1, r2, i);
  }).join('');
const FRAMES = [
  [
    'Plain Silver',
    `<circle cx="60" cy="60" r="48.5" fill="none" stroke="#b9aed2" stroke-width="5"/>
    <circle cx="60" cy="60" r="51" fill="none" stroke="#ffffff" stroke-width="1" opacity=".35"/>`,
  ],
  [
    'Gilded Thorns',
    `${ring(
      12,
      49,
      59,
      (a, c, s, r1, r2) =>
        `<path d="M${60 + Math.cos(a - 0.13) * r1} ${60 + Math.sin(a - 0.13) * r1}L${60 + c * r2} ${60 + s * r2}L${60 + Math.cos(a + 0.13) * r1} ${60 + Math.sin(a + 0.13) * r1}z" fill="#ffcf4a" stroke="#8a5f08" stroke-width=".8"/>`,
    )}
    <circle cx="60" cy="60" r="48.5" fill="none" stroke="#ffcf4a" stroke-width="6"/>
    <circle cx="60" cy="60" r="48.5" fill="none" stroke="#8a5f08" stroke-width="1.2" opacity=".7"/>`,
  ],
  [
    'Runic Seal',
    `<circle cx="60" cy="60" r="48.5" fill="none" stroke="#3fe0c0" stroke-width="4"/>
    <circle cx="60" cy="60" r="55.5" fill="none" stroke="#3fe0c0" stroke-width="1.6" opacity=".75"/>
    ${ring(24, 50.5, 55.5, (a, c, s, r1, r2, i) => (i % 6 ? `<path d="M${60 + c * r1} ${60 + s * r1}L${60 + c * r2} ${60 + s * r2}" stroke="#3fe0c0" stroke-width="1.4" opacity=".8"/>` : ''))}
    ${ring(4, 0, 53, (a, c, s, r1, r2) => `<path d="M${60 + c * r2} ${60 + s * r2 - 6}l5 6-5 6-5-6z" fill="#c18bff" stroke="#fff" stroke-width="1"/>`)}`,
  ],
  // unlocked by the top 10 raiders of a slain World Boss
  [
    "Raider's Crest",
    // animated (see .rc-* in screens.css): the dashed ring turns, the outer ring pulses, a spark circles and the skull's eyes glow
    `<circle cx="60" cy="60" r="49" fill="none" stroke="#7a1424" stroke-width="7"/>
    <circle class="rc-spin" cx="60" cy="60" r="49" fill="none" stroke="#ffcf4a" stroke-width="2.2" stroke-dasharray="6 4"/>
    <circle class="rc-pulse" cx="60" cy="60" r="55" fill="none" stroke="#ffcf4a" stroke-width="1.4" opacity=".8"/>
    <g class="rc-orbit"><circle cx="60" cy="5" r="2.6" fill="#fff6c4"/><circle cx="60" cy="5" r="5.5" fill="#ffcf4a" opacity=".35"/></g>
    ${ring(8, 49, 57, (a, c, s, r1, r2, i) => (i % 2 ? `<path d="M${60 + c * r1} ${60 + s * r1}L${60 + c * r2} ${60 + s * r2}" stroke="#ffcf4a" stroke-width="2.4" stroke-linecap="round"/>` : ''))}
    <path d="M44 6l32 0-4 9H48z" fill="#7a1424" stroke="#ffcf4a" stroke-width="1.4"/>
    <path d="M52 3l-6 14M68 3l6 14" stroke="#e9e0cf" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="60" cy="9" r="4.5" fill="#e9e0cf"/><circle class="rc-eye" cx="58.4" cy="8.6" r="1" fill="#2a0d18"/><circle class="rc-eye" cx="61.6" cy="8.6" r="1" fill="#2a0d18"/>
    <path d="M44 114l32 0-4-9H48z" fill="#7a1424" stroke="#ffcf4a" stroke-width="1.4"/>`,
  ],
];

const avOwned = i => i < AV_START || ((S && S.cosOwn) || []).includes('av' + i);
const frOwned = i => i < FR_START || ((S && S.cosOwn) || []).includes('fr' + i);
const myAv = () => (S && AVATARS[S.avatar] ? S.avatar : 0);
const myFr = () => (S && FRAMES[S.frame] ? S.frame : 0);

// A framed profile picture, `px` wide
function avatarHTML(av = 0, fr = 0, px = 56, label = '') {
  const a = AVATARS[av] || AVATARS[0],
    f = FRAMES[fr] || FRAMES[0];
  return `<span class="av" style="--s:${px}px" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><span class="avpic"><svg viewBox="0 0 100 100">${a[1]}</svg></span><svg class="avfr" viewBox="0 0 120 120">${f[1]}</svg></span>`;
}

// ---------- Profile editor ----------
const PF = { av: 0, fr: 0, bio: '' };
const BIO_MAX = 150;
function pfHTML() {
  const pick = (list, owned, cur, act, draw) =>
    list
      .map((x, i) =>
        owned(i)
          ? `<button class="pfopt ${i === cur ? 'on' : ''}" data-a="${act}" data-v="${i}" aria-pressed="${i === cur}" title="${esc(x[0])}">${draw(i)}<small>${esc(x[0])}</small></button>`
          : '',
      )
      .join('');
  return `<div class="pfed"><h2>Edit profile</h2>
    <div class="pfprev">${avatarHTML(PF.av, PF.fr, 112)}<div><b>${esc(S.name)}</b><span class="mute">${esc(AVATARS[PF.av][0])} · ${esc(FRAMES[PF.fr][0])}</span></div></div>
    <h4>Picture</h4><div class="pfgrid">${pick(AVATARS, avOwned, PF.av, 'pfav', i => avatarHTML(i, PF.fr, 64))}</div>
    <h4>Frame</h4><div class="pfgrid">${pick(FRAMES, frOwned, PF.fr, 'pffr', i => avatarHTML(PF.av, i, 64))}</div>
    <h4><label for="pfbio">About me</label> <span class="mute" id="pfcnt">${PF.bio.length} / ${BIO_MAX}</span></h4>
    <textarea id="pfbio" maxlength="${BIO_MAX}" rows="3" placeholder="A few words about you as a collector. Your friends can see this.">${esc(PF.bio)}</textarea>
    <div class="ract"><button data-a="close">Cancel</button><button class="pri" data-a="pfsave">Save profile</button></div></div>`;
}
function pfOpen() {
  PF.av = myAv();
  PF.fr = myFr();
  PF.bio = (S && S.bio) || '';
  modal(pfHTML());
}
function pfPick(k, v) {
  const t = $('#pfbio');
  if (t) PF.bio = t.value;
  PF[k] = +v;
  modal(pfHTML());
}
async function pfSave() {
  const t = $('#pfbio');
  if (t) PF.bio = t.value;
  const bio = PF.bio.replace(/\s+/g, ' ').trim();
  if (bio.length > BIO_MAX) return toast(`About me can be up to ${BIO_MAX} characters`);
  if (ONLINE()) {
    const res = await act('cd_set_profile', { p_avatar: PF.av, p_frame: PF.fr, p_bio: bio });
    if (!res) return;
  } else {
    Object.assign(S, { avatar: PF.av, frame: PF.fr, bio });
    save();
  }
  closeModal();
  render();
  toast('Profile saved');
}
// keep the character count up to date while typing
document.addEventListener('input', e => {
  if (e.target.id !== 'pfbio') return;
  const c = $('#pfcnt');
  if (c) c.textContent = `${e.target.value.length} / ${BIO_MAX}`;
});

// The header panel on the Profile page
function profileHead() {
  const rk = rank(score()),
    bio = (S.bio || '').trim();
  return `<div class="panel phead">${avatarHTML(myAv(), myFr(), 104, 'Your profile picture')}<div class="phinfo"><div class="phname">${esc(S.name)}${ascLevel() ? ` <span class="ascmk">✦${ascLevel()}</span>` : ''}</div><div class="mute">${rk.n}${S.friendCode ? ` · <span class="frc">${S.friendCode}</span>` : ''}</div><p class="phbio ${bio ? '' : 'mute'}">${bio ? esc(clean(bio)) : 'No About me yet. Tell other collectors something about yourself.'}</p></div><button data-a="pfedit">Edit profile</button></div>`;
}
