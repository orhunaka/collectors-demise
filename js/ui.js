// Shared interface pieces: toasts, the modal window and small visual effects.
'use strict';

let tt;
function toast(m) {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('on'), 2400);
}
function modal(h) {
  $('#mbox').classList.remove('revealing', 'bulkbox');
  $('#mbox').innerHTML = `<button class="x" data-a="close" aria-label="Close">✕</button>` + h;
  $('#modal').classList.remove('hide');
}
function closeModal() {
  RV = null;
  $('#modal').classList.add('hide');
  // a d20 throw is waiting to be closed: the fight shows its result itself (one redraw, one animation)
  if (closeModal.hook) {
    const h = closeModal.hook;
    closeModal.hook = null;
    return h();
  }
  if (!ONLINE()) checkUnlock();
  render();
}
function burst(el, col, n = 16) {
  const b = document.createElement('div');
  b.className = 'burst';
  b.style.setProperty('--bc', col);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2,
      r = 60 + R() * 90,
      s = document.createElement('i');
    s.style.setProperty('--dx', Math.cos(a) * r + 'px');
    s.style.setProperty('--dy', Math.sin(a) * r + 'px');
    s.style.animationDelay = R() * 0.12 + 's';
    b.appendChild(s);
  }
  el.appendChild(b);
  setTimeout(() => b.remove(), 1200);
}
function flash(col) {
  const f = document.createElement('div');
  f.className = 'flash';
  f.style.setProperty('--fc', col);
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1200);
}
function countUp(el, to, delay = 0, ms = 700) {
  const from = +(el.dataset.from || 0);
  setTimeout(() => {
    const t0 = performance.now();
    const step = t => {
      const k = Math.min(1, (t - t0) / ms),
        e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, delay);
}
