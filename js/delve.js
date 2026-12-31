// The Delve (v7.0): one Common hero goes down alone, and every floor is made fresh from a seed.
// Rooms and corridors are carved on a tile grid, the map stays dark until you explore it, and the
// stairs to the next floor open once every monster room on the floor is cleared.
// Online, every roll happens on the server (cd_dv_*) and the map is drawn here from the server's seed and
// floor plan; offline, the same rules run here and the run is kept in S.dvo.
const DV = {
  floor: 1,
  map: null,
  path: [],
  step: 0,
  msg: '',
  cam: null,
  layer: null,
  loop: 0,
  party: null,
  pick: [],
  turn: 0,
  busy: false,
};
// a run costs coins to start (the server uses the same number)
const DV_COST = 2000;
const DV_W = 46,
  DV_H = 32,
  DV_LIGHT = 8; // the party's torch, in tiles

// a small seeded random generator, so a floor can be made again from its seed
function dvRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const dvIdx = (x, y) => y * DV_W + x;
const dvIn = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

// ---- making a floor ----
function dvGen(seed, floor, plan) {
  const R = dvRng(seed),
    ri = (a, b) => a + Math.floor(R() * (b - a + 1)),
    grid = new Uint8Array(DV_W * DV_H), // 0 rock, 1 room floor, 2 corridor
    rooms = [];
  // rooms: random rectangles that keep a gap between them. At least 7, so every floor has room for the start,
  // the stairs, 3 monster rooms, a chest and a shrine (if a layout comes out with fewer, it is drawn again)
  const want = ri(7, 10);
  while (rooms.length < 7) {
    rooms.length = 0;
    for (let tries = 0; tries < 400 && rooms.length < want; tries++) {
      const w = ri(5, 9),
        h = ri(4, 7),
        x = ri(2, DV_W - w - 3),
        y = ri(2, DV_H - h - 3);
      if (rooms.some(r => x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y))
        continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1), type: 'empty', done: false });
    }
  }
  for (const r of rooms)
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) grid[dvIdx(x, y)] = 1;
  // corridors: join every room into one tree (shortest links first), then add a loop or two
  const dist = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy),
    links = [],
    joined = new Set([0]);
  while (joined.size < rooms.length) {
    let best = null;
    for (const i of joined)
      rooms.forEach((b, j) => {
        if (!joined.has(j) && (!best || dist(rooms[i], b) < best.d)) best = { i, j, d: dist(rooms[i], b) };
      });
    joined.add(best.j);
    links.push([best.i, best.j]);
  }
  for (let k = 0, extra = ri(1, 2); k < 30 && extra > 0; k++) {
    const i = ri(0, rooms.length - 1),
      j = ri(0, rooms.length - 1);
    if (i !== j && !links.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) {
      links.push([i, j]);
      extra--;
    }
  }
  const dig = (x, y) => {
    if (!grid[dvIdx(x, y)]) grid[dvIdx(x, y)] = 2;
  };
  for (const [i, j] of links) {
    const a = rooms[i],
      b = rooms[j],
      horizFirst = R() < 0.5;
    let x = a.cx,
      y = a.cy;
    const goX = () => {
        while (x !== b.cx) {
          x += Math.sign(b.cx - x);
          dig(x, y);
        }
      },
      goY = () => {
        while (y !== b.cy) {
          y += Math.sign(b.cy - y);
          dig(x, y);
        }
      };
    if (horizFirst) {
      goX();
      goY();
    } else {
      goY();
      goX();
    }
  }
  // what each room holds: the start, the stairs (the room furthest away), 2-3 monster rooms you must clear,
  // a treasure and a shrine
  const start = ri(0, rooms.length - 1),
    far = dvBfs(grid, rooms[start].cx, rooms[start].cy);
  let stairs = 0;
  rooms.forEach((r, i) => {
    if (far[dvIdx(r.cx, r.cy)] > far[dvIdx(rooms[stairs].cx, rooms[stairs].cy)]) stairs = i;
  });
  rooms[start].type = 'start';
  rooms[stairs].type = 'stairs';
  const rest = rooms.map((_, i) => i).filter(i => i !== start && i !== stairs);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  // online the server's plan says how many monster rooms there are and what is in them
  const nFight = plan ? plan.fights.length : Math.min(rest.length, ri(2, 3));
  rest.forEach((ri2, k) => {
    const r = rooms[ri2];
    if (k < nFight) {
      r.type = 'fight';
      r.id = 'f' + k;
      // 1-3 monsters: one fewer before floor 5, one more from floor 10 (the map and the fight use this same number)
      r.foes = plan
        ? plan.fights[k]
        : Math.max(1, Math.min(3, 1 + Math.floor(R() * 3) + (floor >= 10 ? 1 : 0) - (floor < 5 ? 1 : 0)));
    } else if (k === nFight) r.type = r.id = 'chest';
    else if (k === nFight + 1) r.type = r.id = 'shrine';
  });
  // from floor 3, one monster room is an elite room (tougher, better loot); every 5th floor a boss guards the stairs
  const fr = rooms.filter(r => r.type === 'fight');
  if (plan) {
    if (plan.elite >= 0 && fr[plan.elite]) fr[plan.elite].elite = true;
  } else if (floor >= 3 && floor % 5 && fr.length) fr[Math.floor(R() * fr.length)].elite = true;
  if (plan ? plan.boss : floor % 5 === 0) {
    rooms[stairs].boss = true;
    rooms[stairs].id = 'boss';
  }
  // torches on room walls (only where the wall faces the room)
  const torches = [];
  for (const r of rooms)
    for (let k = 0; k < 2; k++) {
      const x = r.x + 1 + Math.floor(R() * Math.max(1, r.w - 2));
      if (!grid[dvIdx(x, r.y - 1)]) torches.push({ x, y: r.y - 1, f: R() * 6 });
    }
  // a few loose stones and bones for the look of it
  const deco = [];
  for (let k = 0; k < 40; k++) {
    const x = ri(1, DV_W - 2),
      y = ri(1, DV_H - 2);
    if (grid[dvIdx(x, y)])
      deco.push({ x: x + R() * 0.7 + 0.15, y: y + R() * 0.7 + 0.15, k: ri(0, 2), r: R() });
  }
  const s = rooms[start];
  return {
    seed,
    floor,
    grid,
    rooms,
    torches,
    deco,
    tone: Array.from({ length: DV_W * DV_H }, () => R()),
    seen: new Uint8Array(DV_W * DV_H),
    px: s.cx,
    py: s.cy,
    fx: s.cx, // drawn position, eased toward px/py
    fy: s.cy,
    stair: { x: rooms[stairs].cx, y: rooms[stairs].cy },
  };
}
// distances from (x, y) over walkable tiles (-1 = unreachable)
function dvBfs(grid, x, y) {
  const d = new Int32Array(DV_W * DV_H).fill(-1),
    q = [dvIdx(x, y)];
  d[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h],
      cx = i % DV_W,
      cy = (i / DV_W) | 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx,
        ny = cy + dy,
        n = dvIdx(nx, ny);
      if (nx < 0 || ny < 0 || nx >= DV_W || ny >= DV_H || !grid[n] || d[n] >= 0) continue;
      d[n] = d[i] + 1;
      q.push(n);
    }
  }
  return d;
}
// the walk from the party to (tx, ty): a list of tiles, or null
function dvPath(m, tx, ty) {
  const d = dvBfs(m.grid, tx, ty);
  if (d[dvIdx(m.px, m.py)] < 0) return null;
  const out = [];
  let x = m.px,
    y = m.py;
  while (x !== tx || y !== ty) {
    let best = null;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = dvIdx(x + dx, y + dy);
      if (d[n] >= 0 && d[n] < d[dvIdx(x, y)] && (!best || d[n] < best.d))
        best = { x: x + dx, y: y + dy, d: d[n] };
    }
    if (!best) return null;
    x = best.x;
    y = best.y;
    out.push([x, y]);
  }
  return out;
}

// ---- playing a floor ----
function dvNew(floor, seed, plan) {
  DV.floor = floor;
  DV.map = dvGen(seed == null ? (Math.random() * 2 ** 31) | 0 : seed, floor, plan);
  DV.path = [];
  DV.msg = '';
  DV.layer = null;
  dvReveal(true);
}
const dvRoomAt = (m, x, y) => m.rooms.find(r => dvIn(r, x, y));
const dvLeft = m => m.rooms.filter(r => (r.type === 'fight' || r.boss) && !r.done).length;
// light up what the party can see: everything near it, and the whole room it stands in
function dvReveal(snap) {
  const m = DV.map;
  m.seen.fill(1); // the whole floor is known; only the party's torch lights it up
  for (let y = m.py - 6; y <= m.py + 6; y++)
    for (let x = m.px - 6; x <= m.px + 6; x++)
      if (x >= 0 && y >= 0 && x < DV_W && y < DV_H && Math.hypot(x - m.px, y - m.py) <= DV_LIGHT)
        m.seen[dvIdx(x, y)] = 1;
  const r = dvRoomAt(m, m.px, m.py);
  if (r)
    for (let y = r.y - 1; y <= r.y + r.h; y++)
      for (let x = r.x - 1; x <= r.x + r.w; x++) m.seen[dvIdx(x, y)] = 1;
  if (snap) {
    m.fx = m.px;
    m.fy = m.py;
  }
}
// a tap on the map: walk there along the corridors
function dvTap(tx, ty) {
  const m = DV.map;
  if (!m || DV.fight || DV.over || DV.shop || DV.busy) return;
  if (DV.offer) return dvOfferShow();
  if (tx < 0 || ty < 0 || tx >= DV_W || ty >= DV_H || !m.grid[dvIdx(tx, ty)] || !m.seen[dvIdx(tx, ty)])
    return;
  const p = dvPath(m, tx, ty);
  if (!p || !p.length) return dvArrive();
  DV.path = p;
  DV.msg = '';
  dvHud();
}
// one step along the path (the draw loop calls this)
function dvStep() {
  const m = DV.map,
    nx = DV.path.shift();
  if (!nx) return;
  // face the way you're walking (kept when you stop)
  if (nx[0] !== m.px || nx[1] !== m.py) m.face = Math.atan2(nx[1] - m.py, nx[0] - m.px);
  m.px = nx[0];
  m.py = nx[1];
  dvReveal();
  // walking into a monster room stops you until the room is cleared
  const r = dvRoomAt(m, m.px, m.py);
  if (r && (r.type === 'fight' || r.boss) && !r.done) {
    DV.path = [];
    dvFightStart(r);
    return;
  }
  if (!DV.path.length) dvArrive();
}
function dvArrive() {
  const m = DV.map,
    r = dvRoomAt(m, m.px, m.py);
  DV.msg = '';
  if (r && (r.type === 'chest' || r.type === 'shrine') && !r.done && m.px === r.cx && m.py === r.cy) {
    r.done = true;
    if (ONLINE()) {
      dvCall('cd_dv_open', { p_room: r.type }).then(res => {
        if (!res) {
          r.done = false;
          return dvHud();
        }
        dvApply(res);
        DV.msg = dvOpenMsg(res.res);
        sfx.chime && sfx.chime(2);
        dvHud();
      });
      return;
    }
    DV.msg = dvOpenMsg(r.type === 'chest' ? dvOpenChest() : dvUseShrine());
    sfx.chime && sfx.chime(2);
  }
  if (m.px === m.stair.x && m.py === m.stair.y)
    DV.msg = dvLeft(m)
      ? `🔒 The stairs are sealed. Clear ${dvLeft(m)} more monster room${dvLeft(m) === 1 ? '' : 's'} first.`
      : 'stairs';
  dvHud();
}
function dvClear() {
  const r = DV.fight && DV.fight.room;
  if (!r) return;
  r.done = true;
  DV.fight = null;
  DV.clash = null;
  DV.msg = dvLeft(DV.map) ? '⚔ Room cleared' : '⚔ Room cleared. The stairs are open!';
  sfx.chime && sfx.chime(dvLeft(DV.map) ? 1 : 3);
  // a beaten boss leaves a merchant behind
  if (r.boss) DV.shop = true;
  dvHud();
}
async function dvDown() {
  const m = DV.map;
  if (dvLeft(m) || m.px !== m.stair.x || m.py !== m.stair.y || DV.busy) return;
  if (ONLINE()) {
    const res = await dvCall('cd_dv_down');
    if (!res) return dvHud();
    sfx.swipe && sfx.swipe();
    dvApply(res);
    render();
    if (DV.offer) dvOfferShow();
    return;
  }
  sfx.swipe && sfx.swipe();
  if (dvHero()) dvHero().stood = false; // Last Stand comes back on every floor
  DV.might = 0; // a shrine's Might lasts one floor
  dvNew(DV.floor + 1);
  render();
  // every 5 floors: a boon
  if (DV.floor % 5 === 0) dvOffer();
}

// ---- the page (a tab of Delve & Minigames) ----
// is a run going on? (it takes the whole page)
function dvInRun() {
  dvLoad();
  return !!DV.party;
}
function delveHTML() {
  dvLoad();
  if (!DV.party) return dvPickHTML();
  if (!DV.map) dvNew(1);
  setTimeout(dvStart, 0);
  return `<div class="vh"><h2>Delve</h2></div><div class="dvwrap"><div id="dvhud"></div><canvas id="dvmap" aria-label="Delve map: tap a tile to walk there"></canvas><div id="dvact"></div></div>`;
}
function dvHud() {
  const m = DV.map,
    hud = document.getElementById('dvhud'),
    act = document.getElementById('dvact');
  if (!m || !hud) return;
  if (!DV.on) dvSave();
  const fights = m.rooms.filter(r => r.type === 'fight' || r.boss),
    left = dvLeft(m);
  hud.innerHTML = `<div class="dvbar"><b>Floor ${DV.floor}</b><span class="dvchip lock" title="Monster power on this floor">👹 ⚔ ${dvFoePow(DV.floor)}+</span><span class="dvchip ${left ? '' : 'ok'}">⚔ Monster rooms ${fights.length - left} / ${fights.length}</span><span class="dvchip ${left ? 'lock' : 'ok'}">${left ? '🔒 Stairs sealed' : '⬇ Stairs open'}</span><span class="dvchip ok" title="${t('Coins for the merchant, and packs you take home')}">💰 ${fmt(DV.loot || 0)}${DV.lpk ? ` · 🎴 ${DV.lpk}` : ''}</span>${DV.floor % 5 === 0 ? '<span class="dvchip boss">👑 Boss floor</span>' : ''}${DV.over ? '' : '<button class="ghost dvnew" data-a="dvquit">Give up</button>'}</div>${dvBoonsHTML()}${DV.offer ? '<button class="gold dvpend" data-a="dvoffer">✦ Choose your boon</button>' : ''}`;
  act.innerHTML = DV.over
    ? dvOverHTML()
    : DV.fight
      ? dvFightHTML()
      : dvPartyHTML() +
        (DV.msg === 'stairs'
          ? `<div class="dvpanel"><b>${tf('⬇ Stairs to floor {#}', DV.floor + 1)}</b><span class="mute">${DV.lpk ? tf('Go deeper, or leave now with your packs ({@}).', `🎴 ${DV.lpk}`) : 'Go deeper, or leave the Delve now.'}</span><button data-a="dvleave">Leave the Delve</button><button class="gold" data-a="dvdown">Descend</button></div>`
          : DV.shop
            ? `<div class="dvpanel"><b>🧙 The Wandering Merchant is waiting.</b><button class="gold" data-a="dvshop">Open the merchant</button></div>`
            : DV.msg
              ? `<div class="dvpanel"><b>${DV.msg}</b></div>`
              : `<div class="dvpanel"><span class="mute">Tap the map to walk. Clear every monster room (red), then take the stairs.</span></div>`);
  // while fighting, the map shrinks so the fight fits on the screen
  const wrap = hud.closest('.dvwrap');
  if (wrap) wrap.classList.toggle('fighting', !!DV.fight);
  if (DV.fight) $$('#dvact .dgclash .pw').forEach(el => countUp(el, +el.dataset.to, 450, 300));
  // the merchant opens as a window once, when it appears (closed, it waits behind the button)
  if (!DV.shop) DV.shopSeen = false;
  else if (!DV.shopSeen && !DV.over && $('#modal').classList.contains('hide')) dvShopShow();
}
// the draw loop runs while the Delve page is open
function dvStart() {
  const cv = document.getElementById('dvmap');
  if (!cv) return;
  dvHud();
  if (!cv.dvBound) {
    cv.dvBound = true;
    cv.addEventListener('pointerup', e => {
      const b = cv.getBoundingClientRect(),
        c = DV.cam;
      if (!c) return;
      const tx = Math.floor((e.clientX - b.left) / c.t + c.x),
        ty = Math.floor((e.clientY - b.top) / c.t + c.y);
      // a tap on the minimap jumps the walk target there too
      const mm = dvMini(b.width, b.height);
      const lx = e.clientX - b.left,
        ly = e.clientY - b.top;
      if (lx >= mm.x && ly >= mm.y && lx <= mm.x + mm.w && ly <= mm.y + mm.h)
        return dvTap(Math.floor((lx - mm.x) / mm.s), Math.floor((ly - mm.y) / mm.s));
      dvTap(tx, ty);
    });
  }
  if (DV.loop) return;
  let last = performance.now(),
    acc = 0;
  const frame = now => {
    const c = document.getElementById('dvmap');
    if (!c) {
      DV.loop = 0;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    if (DV.path.length && acc > 0.085) {
      acc = 0;
      dvStep();
    }
    if (!DV.path.length) acc = 0.085;
    dvDraw(c, now / 1000, dt);
    DV.loop = requestAnimationFrame(frame);
  };
  DV.loop = requestAnimationFrame(frame);
}
const dvMini = (w, h) => {
  const s = Math.max(2, Math.min(4, Math.floor(Math.min(w * 0.3, 190) / DV_W)));
  return { s, w: DV_W * s, h: DV_H * s, x: w - DV_W * s - 10, y: 10 };
};
// the stone floor and walls, drawn once per floor at the current tile size
function dvLayer(m, t) {
  const c = document.createElement('canvas');
  c.width = DV_W * t;
  c.height = DV_H * t;
  const g = c.getContext('2d'),
    floorAt = (x, y) => x >= 0 && y >= 0 && x < DV_W && y < DV_H && m.grid[dvIdx(x, y)];
  g.fillStyle = '#07060b';
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < DV_H; y++)
    for (let x = 0; x < DV_W; x++) {
      const k = m.tone[dvIdx(x, y)],
        X = x * t,
        Y = y * t;
      if (floorAt(x, y)) {
        const corr = m.grid[dvIdx(x, y)] === 2,
          l = (corr ? 15 : 19) + k * 7;
        g.fillStyle = `hsl(${corr ? 250 : 262}, 12%, ${l}%)`;
        g.fillRect(X, Y, t, t);
        // flagstones: a thin grout line and a lighter top edge
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(X, Y + t - 1, t, 1);
        g.fillRect(X + t - 1, Y, 1, t);
        g.fillStyle = 'rgba(255,255,255,.05)';
        g.fillRect(X + 1, Y + 1, t - 3, 1);
        // the wall above casts a shadow on the floor
        if (!floorAt(x, y - 1)) {
          const sh = g.createLinearGradient(0, Y, 0, Y + t * 0.5);
          sh.addColorStop(0, 'rgba(0,0,0,.55)');
          sh.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = sh;
          g.fillRect(X, Y, t, t * 0.5);
        }
        if (!floorAt(x - 1, y)) {
          g.fillStyle = 'rgba(0,0,0,.3)';
          g.fillRect(X, Y, 3, t);
        }
        if (k > 0.86) {
          // a crack
          g.strokeStyle = 'rgba(0,0,0,.45)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(X + t * 0.2, Y + t * (0.3 + k * 0.3));
          g.lineTo(X + t * 0.55, Y + t * 0.5);
          g.lineTo(X + t * 0.8, Y + t * (0.2 + k * 0.2));
          g.stroke();
        }
      } else if (
        floorAt(x, y + 1) ||
        floorAt(x, y - 1) ||
        floorAt(x + 1, y) ||
        floorAt(x - 1, y) ||
        floorAt(x + 1, y + 1) ||
        floorAt(x - 1, y - 1) ||
        floorAt(x + 1, y - 1) ||
        floorAt(x - 1, y + 1)
      ) {
        // a wall block: dark stone with a lit face toward the room below it
        g.fillStyle = `hsl(258, 16%, ${12 + k * 5}%)`;
        g.fillRect(X, Y, t, t);
        g.fillStyle = 'rgba(255,255,255,.04)';
        g.fillRect(X + 2, Y + 2, t - 4, t * 0.4);
        if (floorAt(x, y + 1)) {
          g.fillStyle = `hsl(258, 14%, ${28 + k * 8}%)`;
          g.fillRect(X, Y + t * 0.55, t, t * 0.45);
          g.fillStyle = 'rgba(0,0,0,.4)';
          g.fillRect(X, Y + t * 0.55, t, 1);
          g.fillRect(X + (((k * 10) | 0) % 2 ? t / 2 : 0), Y + t * 0.55, 1, t * 0.45);
        }
        g.fillStyle = 'rgba(255,255,255,.06)';
        g.fillRect(X, Y, t, 1);
      }
    }
  // loose stones and bones
  for (const d of m.deco) {
    g.fillStyle = d.k === 2 ? 'rgba(220,210,190,.35)' : 'rgba(0,0,0,.35)';
    g.beginPath();
    if (d.k === 2) g.ellipse(d.x * t, d.y * t, t * 0.16, t * 0.05, d.r * 3, 0, 7);
    else g.arc(d.x * t, d.y * t, t * (0.05 + d.r * 0.06), 0, 7);
    g.fill();
  }
  return c;
}
function dvDraw(cv, time, dt) {
  const m = DV.map,
    dpr = Math.min(2, window.devicePixelRatio || 1),
    W = cv.clientWidth,
    H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const t = W < 560 ? 24 : 30;
  if (!DV.layer || DV.layer.t !== t || DV.layer.m !== m) DV.layer = { t, m, c: dvLayer(m, t) };
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // the party glides between tiles; the camera follows it
  const ease = 1 - Math.pow(0.0005, dt);
  m.fx += (m.px - m.fx) * ease;
  m.fy += (m.py - m.fy) * ease;
  const cx = Math.max(0, Math.min(DV_W - W / t, m.fx + 0.5 - W / t / 2)),
    cy = Math.max(-0.5, Math.min(DV_H - H / t + 0.5, m.fy + 0.5 - H / t / 2));
  DV.cam = { x: cx, y: cy, t };
  g.fillStyle = '#050409';
  g.fillRect(0, 0, W, H);
  g.drawImage(DV.layer.c, -cx * t, -cy * t);
  const sx = x => (x - cx) * t,
    sy = y => (y - cy) * t;
  // what lies in each room
  for (const r of m.rooms) {
    if (!m.seen[dvIdx(r.cx, r.cy)]) continue;
    const X = sx(r.cx + 0.5),
      Y = sy(r.cy + 0.5);
    if (r.type === 'fight') {
      // the room glows red until it is cleared
      g.fillStyle = r.done
        ? 'rgba(63,224,192,.06)'
        : r.elite
          ? `rgba(255,200,60,${0.1 + 0.05 * Math.sin(time * 3)})`
          : `rgba(255,60,60,${0.08 + 0.04 * Math.sin(time * 3)})`;
      g.fillRect(sx(r.x), sy(r.y), r.w * t, r.h * t);
      if (!r.done)
        for (let k = 0, n = DV.fight && DV.fight.room === r ? DV.fight.foes.length : r.foes; k < n; k++)
          dvFoe(g, X + (k - (n - 1) / 2) * t * 1.1, Y, t, time + k);
      else dvMark(g, X, Y, t, '#3fe0c0');
    } else if (r.type === 'chest') dvChest(g, X, Y, t, r.done, time);
    else if (r.type === 'shrine') dvShrine(g, X, Y, t, r.done, time);
    else if (r.type === 'start') dvPortal(g, X, Y, t, time);
  }
  if (m.seen[dvIdx(m.stair.x, m.stair.y)]) dvStairs(g, sx(m.stair.x), sy(m.stair.y), t, !dvLeft(m), time);
  // the boss stands guard in front of the stairs
  const br = m.rooms.find(r => r.boss && !r.done);
  if (br && m.seen[dvIdx(br.cx, br.cy)] && !(DV.fight && DV.fight.room === br)) {
    g.fillStyle = `rgba(255,60,60,${0.1 + 0.05 * Math.sin(time * 3)})`;
    g.fillRect(sx(br.x), sy(br.y), br.w * t, br.h * t);
    g.save();
    g.translate(sx(br.cx - 1.2 + 0.5), sy(br.cy + 0.5));
    g.scale(1.6, 1.6);
    dvFoe(g, 0, 0, t, time);
    g.fillStyle = '#ffd76a';
    g.font = `${Math.round(t * 0.45)}px sans-serif`;
    g.textAlign = 'center';
    g.fillText('👑', 0, -t * 0.42);
    g.restore();
  }
  // the planned walk
  if (DV.path.length) {
    g.fillStyle = 'rgba(255,215,106,.35)';
    for (const [x, y] of DV.path) g.fillRect(sx(x + 0.42), sy(y + 0.42), t * 0.16, t * 0.16);
  }
  // the party
  const PX = sx(m.fx + 0.5),
    PY = sy(m.fy + 0.5) - Math.abs(Math.sin(time * 6)) * (DV.path.length ? 3 : 0);
  const pg = g.createRadialGradient(PX, PY, 0, PX, PY, t * 0.9);
  pg.addColorStop(0, 'rgba(255,215,106,.6)');
  pg.addColorStop(1, 'rgba(255,215,106,0)');
  g.fillStyle = pg;
  g.beginPath();
  g.arc(PX, PY, t * 0.9, 0, 7);
  g.fill();
  // the hero's token wears its element's colour
  const hk = dvHero() && EL[dgCard(dvHero()).el];
  g.fillStyle = hk ? hk.c1 : '#ffd76a';
  g.strokeStyle = '#fff6d0';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(PX, PY, t * 0.3, 0, 7);
  g.fill();
  g.stroke();
  // the arrow turns smoothly toward the way you're facing
  const want = m.face == null ? -Math.PI / 2 : m.face;
  if (m.fa == null) m.fa = want;
  let dA = ((want - m.fa + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  m.fa += dA * Math.min(1, dt * 14);
  g.save();
  g.translate(PX, PY);
  g.rotate(m.fa + Math.PI / 2);
  g.fillStyle = '#5a3a00';
  g.beginPath();
  g.moveTo(0, -t * 0.16);
  g.lineTo(t * 0.13, t * 0.1);
  g.lineTo(-t * 0.13, t * 0.1);
  g.closePath();
  g.fill();
  g.restore();
  // darkness: torchlight around the party and on the walls, dim where you have been, black where you haven't
  dvDark(g, m, W, H, t, cx, cy, PX, PY, time);
  // torch flames sit on top of the dark
  for (const tc of m.torches) {
    if (!m.seen[dvIdx(tc.x, tc.y + 1)]) continue;
    const X = sx(tc.x + 0.5),
      Y = sy(tc.y + 0.6),
      f = 0.8 + 0.2 * Math.sin(time * 9 + tc.f) + 0.1 * Math.sin(time * 23 + tc.f * 2);
    g.fillStyle = '#3a2a1a';
    g.fillRect(X - 2, Y, 4, t * 0.3);
    g.fillStyle = `rgba(255,${150 + 60 * f},60,.95)`;
    g.beginPath();
    g.ellipse(X, Y - t * 0.05, t * 0.1 * f, t * 0.18 * f, 0, 0, 7);
    g.fill();
  }
  dvMiniDraw(g, m, W, H, time);
}
function dvDark(g, m, W, H, t, cx, cy, PX, PY, time) {
  if (!DV.dark) DV.dark = document.createElement('canvas');
  const d = DV.dark;
  if (d.width !== Math.ceil(W) || d.height !== Math.ceil(H)) {
    d.width = Math.ceil(W);
    d.height = Math.ceil(H);
  }
  const k = d.getContext('2d');
  k.globalCompositeOperation = 'source-over';
  k.clearRect(0, 0, d.width, d.height);
  k.fillStyle = 'rgba(4,3,10,.88)';
  k.fillRect(0, 0, d.width, d.height);
  // never-seen tiles are fully black
  k.fillStyle = '#040309';
  const x0 = Math.floor(cx),
    y0 = Math.floor(cy);
  for (let y = y0; y < y0 + H / t + 2; y++)
    for (let x = x0; x < x0 + W / t + 2; x++)
      if (x < 0 || y < 0 || x >= DV_W || y >= DV_H || !m.seen[dvIdx(x, y)])
        k.fillRect((x - cx) * t - 0.5, (y - cy) * t - 0.5, t + 1, t + 1);
  // cut the light out of the dark
  k.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => {
    const gr = k.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${a})`);
    gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.9})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = gr;
    k.beginPath();
    k.arc(x, y, r, 0, 7);
    k.fill();
  };
  const fl = 1 + 0.03 * Math.sin(time * 7) + 0.02 * Math.sin(time * 17);
  hole(PX, PY, DV_LIGHT * t * fl, 1);
  for (const tc of m.torches)
    if (m.seen[dvIdx(tc.x, tc.y + 1)])
      hole((tc.x + 0.5 - cx) * t, (tc.y + 0.9 - cy) * t, t * (2.6 + 0.15 * Math.sin(time * 8 + tc.f)), 0.75);
  g.drawImage(d, 0, 0, W, H);
  // a warm tint where torches burn
  g.globalCompositeOperation = 'lighter';
  for (const tc of m.torches) {
    if (!m.seen[dvIdx(tc.x, tc.y + 1)]) continue;
    const X = (tc.x + 0.5 - cx) * t,
      Y = (tc.y + 0.9 - cy) * t,
      gr = g.createRadialGradient(X, Y, 0, X, Y, t * 2.4);
    gr.addColorStop(0, 'rgba(255,140,40,.16)');
    gr.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = gr;
    g.fillRect(X - t * 2.4, Y - t * 2.4, t * 4.8, t * 4.8);
  }
  g.globalCompositeOperation = 'source-over';
}
function dvMiniDraw(g, m, W, H, time) {
  const mm = dvMini(W, H);
  g.fillStyle = 'rgba(5,4,10,.75)';
  g.fillRect(mm.x - 4, mm.y - 4, mm.w + 8, mm.h + 8);
  g.strokeStyle = 'rgba(255,255,255,.15)';
  g.strokeRect(mm.x - 4.5, mm.y - 4.5, mm.w + 9, mm.h + 9);
  for (let y = 0; y < DV_H; y++)
    for (let x = 0; x < DV_W; x++) {
      const i = dvIdx(x, y);
      if (!m.seen[i] || !m.grid[i]) continue;
      g.fillStyle = m.grid[i] === 2 ? '#3b3750' : '#5a5474';
      g.fillRect(mm.x + x * mm.s, mm.y + y * mm.s, mm.s, mm.s);
    }
  for (const r of m.rooms) {
    if (!m.seen[dvIdx(r.cx, r.cy)]) continue;
    const c =
      r.type === 'fight'
        ? r.done
          ? '#3fe0c0'
          : '#ff4d4d'
        : r.type === 'chest'
          ? '#ffd76a'
          : r.type === 'shrine'
            ? '#4fd6ff'
            : r.type === 'stairs'
              ? dvLeft(m)
                ? '#8a7fb0'
                : '#b48cff'
              : null;
    if (!c) continue;
    g.fillStyle = c;
    g.fillRect(mm.x + r.cx * mm.s - 1, mm.y + r.cy * mm.s - 1, mm.s + 2, mm.s + 2);
  }
  g.fillStyle = `rgba(255,215,106,${0.7 + 0.3 * Math.sin(time * 6)})`;
  g.beginPath();
  g.arc(mm.x + (m.fx + 0.5) * mm.s, mm.y + (m.fy + 0.5) * mm.s, mm.s * 1.2, 0, 7);
  g.fill();
}
// ---- what sits in the rooms ----
function dvFoe(g, X, Y, t, time) {
  const b = Math.sin(time * 3) * t * 0.04;
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.beginPath();
  g.ellipse(X, Y + t * 0.32, t * 0.3, t * 0.09, 0, 0, 7);
  g.fill();
  g.fillStyle = '#5a1420';
  g.strokeStyle = '#ff4d4d';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X - t * 0.3, Y + t * 0.28 + b);
  g.quadraticCurveTo(X - t * 0.34, Y - t * 0.36 + b, X, Y - t * 0.38 + b);
  g.quadraticCurveTo(X + t * 0.34, Y - t * 0.36 + b, X + t * 0.3, Y + t * 0.28 + b);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#ffd0d0';
  g.shadowColor = '#ff3030';
  g.shadowBlur = 8;
  g.fillRect(X - t * 0.15, Y - t * 0.08 + b, t * 0.09, t * 0.06);
  g.fillRect(X + t * 0.06, Y - t * 0.08 + b, t * 0.09, t * 0.06);
  g.shadowBlur = 0;
}
function dvChest(g, X, Y, t, open, time) {
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fillRect(X - t * 0.36, Y + t * 0.22, t * 0.72, t * 0.1);
  g.fillStyle = open ? '#5a4220' : '#8a5a20';
  g.strokeStyle = '#ffd76a';
  g.lineWidth = 1.5;
  g.fillRect(X - t * 0.34, Y - t * 0.12, t * 0.68, t * 0.36);
  g.strokeRect(X - t * 0.34, Y - t * 0.12, t * 0.68, t * 0.36);
  g.fillStyle = open ? '#3a2a10' : '#a06a28';
  g.fillRect(X - t * 0.34, Y - t * (open ? 0.42 : 0.3), t * 0.68, t * 0.18);
  g.strokeRect(X - t * 0.34, Y - t * (open ? 0.42 : 0.3), t * 0.68, t * 0.18);
  if (!open) {
    g.fillStyle = `rgba(255,215,106,${0.5 + 0.5 * Math.sin(time * 4)})`;
    g.fillRect(X - 2, Y - t * 0.1, 4, 5);
  }
}
function dvShrine(g, X, Y, t, used, time) {
  const c = used ? '#4a5a6a' : '#4fd6ff';
  if (!used) {
    const gr = g.createRadialGradient(X, Y, 0, X, Y, t);
    gr.addColorStop(0, 'rgba(79,214,255,.35)');
    gr.addColorStop(1, 'rgba(79,214,255,0)');
    g.fillStyle = gr;
    g.fillRect(X - t, Y - t, t * 2, t * 2);
  }
  g.fillStyle = '#2a3040';
  g.fillRect(X - t * 0.3, Y + t * 0.1, t * 0.6, t * 0.2);
  g.fillStyle = c;
  g.beginPath();
  const b = used ? 0 : Math.sin(time * 2.5) * t * 0.06;
  g.moveTo(X, Y - t * 0.42 + b);
  g.lineTo(X + t * 0.18, Y - t * 0.12 + b);
  g.lineTo(X, Y + t * 0.08 + b);
  g.lineTo(X - t * 0.18, Y - t * 0.12 + b);
  g.closePath();
  g.fill();
}
function dvPortal(g, X, Y, t, time) {
  g.strokeStyle = 'rgba(180,140,255,.5)';
  g.lineWidth = 2;
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    g.ellipse(X, Y, t * (0.35 + k * 0.12), t * (0.16 + k * 0.06), 0, time + k, time + k + 4.5);
    g.stroke();
  }
}
function dvStairs(g, X, Y, t, open, time) {
  // steps going down into the dark
  for (let k = 0; k < 4; k++) {
    g.fillStyle = `hsl(260, 10%, ${30 - k * 7}%)`;
    g.fillRect(X + k * t * 0.08, Y + k * t * 0.22, t - k * t * 0.16, t * 0.22);
  }
  if (open) {
    const gr = g.createRadialGradient(X + t / 2, Y + t / 2, 0, X + t / 2, Y + t / 2, t * 1.2);
    gr.addColorStop(0, `rgba(180,140,255,${0.45 + 0.15 * Math.sin(time * 3)})`);
    gr.addColorStop(1, 'rgba(180,140,255,0)');
    g.fillStyle = gr;
    g.fillRect(X - t * 0.7, Y - t * 0.7, t * 2.4, t * 2.4);
  } else {
    g.strokeStyle = '#8a7fb0';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(X + t * 0.15, Y + t * 0.15);
    g.lineTo(X + t * 0.85, Y + t * 0.85);
    g.moveTo(X + t * 0.85, Y + t * 0.15);
    g.lineTo(X + t * 0.15, Y + t * 0.85);
    g.stroke();
  }
}
function dvMark(g, X, Y, t, c) {
  g.strokeStyle = c;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(X - t * 0.2, Y);
  g.lineTo(X - t * 0.05, Y + t * 0.16);
  g.lineTo(X + t * 0.22, Y - t * 0.16);
  g.stroke();
}

// ---- the hero: one card from your binder, like choosing a character ----
// HP comes from the grade: 25 at grade 50, 30 at grade 100.
const dvHeroHP = x => 20 + Math.floor(x.g / 10);
const dvHero = () => DV.party && DV.party[0];
// a hero's power: the card's power, plus 1 for every 10 grades above 50 (better copies go deeper)
const dvPow = x => dgPow(x) + Math.floor(Math.max(0, x.g - 50) / 10);
// only Common cards can go down into the Delve: it is hard from the first floor, and your choices carry you deeper
const DV_RAR_OK = 0;
const dvPool = () => pickPool().filter(x => dgCard(x).ri === DV_RAR_OK);
function dvPickHTML() {
  const pool = dvPool();
  if (DV.pick.length && !pool.some(x => x.u === DV.pick[0])) DV.pick = [];
  const sel = pool.find(x => x.u === DV.pick[0]);
  const hero = sel
    ? (() => {
        const k = dgCard(sel);
        return `<div class="dvhero" style="--c1:${EL[k.el].c1};--c2:${EL[k.el].c2}"><div class="dvcard">${cardHTML(k, sel.g)}</div><div><span class="mute">Your hero</span><b>${k.name}</b><small>${EL[k.el].n} · ${t(RAR[k.ri].n)} · ${tf('grade {#}', sel.g)}</small><div class="dvstats"><span>⚔ ${dvPow(sel)}</span><span>♥ ${dvHeroHP(sel)}</span><span>✦ ${DG_SK[k.el]}</span></div><small class="mute">${dvSkTxt(k.el)}</small></div></div>`;
      })()
    : '<div class="dvhero empty"><span class="mute">Tap a card below to make it your hero.</span></div>';
  const list = pool
    .map(x => {
      const c = dgCard(x),
        on = DV.pick[0] === x.u;
      return `<button class="dgc ${on ? 'on' : ''}" data-a="dvpick" data-v="${x.u}" aria-pressed="${on}">${cardHTML(c, x.g)}<small>⚔ ${dvPow(x)} · ♥ ${dvHeroHP(x)}</small></button>`;
    })
    .join('');
  const best = dvBestFloor(),
    poor = S.coins < DV_COST;
  return `<div class="dgwrap">${weekHTML('dv')}<div class="panel"><h3 style="margin:0 0 6px">Choose your hero</h3><p class="mute" style="margin:0 0 12px">One Common card goes down alone. Its power is your Attack, its element gives you a skill, and its HP has to last the whole run.</p><p class="mute" style="margin:0 0 12px">${tf('A run costs {@}. Coins you find are for the Wandering Merchant inside the Delve. Packs you find are yours when the run ends: all of them if you leave by the stairs, half if you fall.', `💰 ${fmt(DV_COST)}`)}</p>${hero}<div class="dvgo">${best ? `<span class="mute">${tf('Your deepest floor: {#}', best)}</span>` : ''}<button data-a="dvbest">Strongest</button><button class="gold" data-a="dvgo" ${sel && !poor && !DV.busy ? '' : 'disabled'}>Enter the Delve <small>💰 ${fmt(DV_COST)}</small></button></div>${poor ? `<p class="mute">${tf('You need {#} coins to enter.', DV_COST)}</p>` : ''}</div><p class="mute" style="font-size:14px;margin:14px 0 8px">Your Common cards, strongest first.</p><div class="dglist">${list || '<p class="mute">You have no Common cards yet. Only Common cards can enter the Delve.</p>'}</div></div>`;
}
function dvPick(u) {
  DV.pick = [+u];
  render();
}
function dvBest() {
  DV.pick = dvPool()
    .slice(0, 1)
    .map(x => x.u);
  render();
}
async function dvGo() {
  const x = dvPool().find(y => y.u === DV.pick[0]);
  if (!x || DV.busy) return;
  if (ONLINE()) {
    const res = await dvCall('cd_dv_start', { p_card: x.id });
    if (!res) return render();
    DV.over = null;
    DV.map = null;
    DV.clash = null;
    dvApply(res);
    sfx.riser && sfx.riser();
    return render();
  }
  if (S.coins < DV_COST) return toast(tf('A Delve run costs {#} coins.', DV_COST));
  S.coins -= DV_COST;
  const hp = dvHeroHP(x);
  DV.party = [{ id: x.id, g: x.g, hp, mx: hp }];
  DV.turn = 0;
  DV.sk = {};
  DV.bulwark = 0;
  DV.b = {};
  DV.boons = [];
  DV.offer = null;
  DV.dead = false;
  DV.over = null;
  DV.loot = 0;
  DV.lpk = 0;
  DV.kills = 0;
  DV.might = 0;
  DV.mk = {};
  DV.shop = false;
  DV.clash = null;
  dvNew(1);
  dvSave();
  render();
}
function dvReset() {
  DV.over = null;
  DV.party = null;
  DV.map = null;
  DV.fight = null;
  DV.clash = null;
  DV.dead = false;
  DV.offer = null;
  render();
}
const dvBar = (hp, mx) =>
  `<span class="dvhp"><i style="width:${Math.max(0, (hp / mx) * 100)}%"></i><b>♥ ${hp} / ${mx}</b></span>`;
const dvPartyHTML = () => {
  const x = dvHero(),
    k = dgCard(x);
  return `<div class="dvparty"><div class="dvpm" style="--c1:${EL[k.el].c1}"><b>${k.name}</b>${dvBar(x.hp, x.mx)}<span class="mute">⚔ ${dvPow(x) + dvDepthPow()}</span></div></div>`;
};

// ---- fights: the room's monsters against your hero, with Attack, one skill and the d20 ----
// Monsters depend only on the floor: weak on floor 1, a little stronger on every floor after it.
// monster power: 15 on floor 1, +1.3 a floor (Common heroes start at about 18-25 power); monster HP 1-6, bosses 5+
const DV_FP = { lv: 1, a: 14, b: 1.3, c: 0.15, h0: 1, hd: 6, hm: 6, b0: 4, bf: 1 },
  // past floor 20 monsters grow faster and faster, so no run lasts forever
  dvFoePow = f => Math.round(DV_FP.a + DV_FP.b * f + DV_FP.c * Math.max(0, f - 20) ** 2);
// how hard a monster hits: 1 HP, 2 from floor 10, 3 from floor 20, ... (a big loss or a natural 20 adds 1)
const dvFoeDmg = f => 1 + Math.floor(f / 10);
// the hero grows as it goes down: +1 power on every floor after the first
const dvDepthPow = () => Math.floor(DV_FP.lv * ((DV.floor || 1) - 1));
// the skills, tuned for one hero: they grow every 5 floors
const dvSkHit = () => Math.floor(DV.floor / 5);
const dvUp = () => (dvHas('empower') ? 1 : 0) + dvMk('tome');
// Bulwark's shield: 2 damage, +1 per 10 floors, +1 per Empower or Skill Tome, +2 with Iron Wall
const dvShield = () => 2 + Math.floor(DV.floor / 10) + dvUp() + (dvHas('wall') ? 2 : 0);
const dvSkTxt = el =>
  ({
    ember: `Inferno: ${3 + dvSkHit()} damage, +1 if Ember beats the monster.`,
    tide: `Mending Wave: heal ${3 + dvSkHit()} HP.`,
    grove: `Thornbind: 1 damage, and the monster loses ${6 + 2 * dvSkHit()} power.`,
    storm: `Chain Lightning: ${2 + dvSkHit()} damage to the first two monsters.`,
    stone: `Bulwark: ${1 + dvUp()} damage, and a shield that soaks up ${dvShield()} damage this fight.`,
    void: `Rift: ${3 + dvSkHit()} damage.`,
  })[el];
function dvFightStart(room) {
  if (ONLINE()) {
    DV.path = [];
    dvCall('cd_dv_fight', { p_room: room.id }).then(res => {
      if (!res) return dvHud();
      dvApply(res);
      DV.clash = null;
      sfx.riser && sfx.riser();
      dvHud();
    });
    return;
  }
  const f = DV.floor,
    n = room.foes,
    foes = [];
  if (room.boss) {
    // the boss: one big monster that gets angrier (+1 power) after every clash
    const el = DG_ELS[ri(0, 5)],
      hp = DV_FP.b0 + DV_FP.bf * Math.floor(f / 5);
    foes.push({ i: 0, el, boss: true, rule: 'rage', p: dvFoePow(f) + 4, hp, mx: hp });
  } else
    for (let k = 0; k < n; k++) {
      const el = DG_ELS[ri(0, 5)],
        hp = Math.min(DV_FP.hm, DV_FP.h0 + Math.floor(f / DV_FP.hd) + ri(0, 1)) + (room.elite ? 2 : 0);
      foes.push({
        i: k,
        el,
        ni: ri(0, FOE_N[el].length - 1),
        p: dvFoePow(f) + ri(0, 4) + (room.elite ? 4 : 0),
        hp,
        mx: hp,
        elite: room.elite,
      });
    }
  DV.fight = { room, foes, all: foes.map(m => ({ ...m })), free: dvHas('free'), turns: 0 };
  DV.clash = null;
  sfx.riser && sfx.riser();
  dvHud();
}
// the hero's power against the first monster, plus the run's boons
function dvSums(f) {
  const x = dvHero(),
    k = dgCard(x),
    wk = isWeekCard(k) ? 3 : 0,
    adv = hits(k, f.el);
  return {
    base: dvPow(x),
    adv: adv ? 8 : 0,
    bf:
      wk +
      3 * dvHas('sharp') +
      10 * dvHas('berserk') +
      (adv ? 5 * dvHas('hunter') : 0) +
      (DV.might || 0) +
      dvDepthPow() +
      3 * dvMk('whet'),
    wk,
    fadv: hits(f.el, k) ? 8 : 0,
  };
}
// both d20s: Steady Hand and Lucky Die raise the lowest your die can land on
function dvRoll(f, s) {
  const sg = Math.max(dvHas('lucky') ? 6 : dvHas('steady') ? 3 : 1, 1 + 3 * dvMk('charm'), ri(1, 20)),
    fsg = ri(1, 20),
    pp = s.base + s.adv + s.bf + sg,
    fp = f.p + s.fadv + fsg;
  return { sg, fsg, pp, fp, d: pp - fp };
}
const dvCritAt = () => (dvHas('weighted') ? 19 : 20);
// a hit on the hero: the Bulwark shield soaks up damage first; Last Stand (once a floor) and Phoenix (once a run)
// keep you standing
function dvHurt(n, c) {
  if (n <= 0) return 0;
  // an enraged monster smashes straight through Bulwark
  const F = DV.fight;
  if (DV.bulwark > 0 && !(F && F.foes[0] && F.foes[0].enraged)) {
    const a = Math.min(DV.bulwark, n);
    DV.bulwark -= a;
    n -= a;
    c.abs = a;
    if (!n) {
      c.blk = true;
      return 0;
    }
  }
  const x = dvHero();
  if (x.hp - n <= 0 && dvHas('stand') && !x.stood) {
    x.stood = true;
    x.hp = 1;
    c.stand = 'Last Stand! You hold on at 1 HP';
    return n;
  }
  if (x.hp - n <= 0 && dvHas('phoenix') && !x.risen) {
    x.risen = true;
    x.hp = x.mx;
    c.stand = 'Phoenix! You rise again at full HP';
    return n;
  }
  x.hp = Math.max(0, x.hp - n);
  return n;
}
// ---- a skill: no dice. The skill's own animation (the Arena's) plays from the hero to the monster in its window,
// then what it did, and the monster's strike back as numbers. HP changes wait until the window closes.
let DvFx = null;
function dvFxClass() {
  if (DvFx) return DvFx;
  DvFx = class extends ArFx {
    constructor(board) {
      super(board);
      this.st = { seats: [0, 1].map(() => ({ cur: 0, cards: [{ hp: 0, mx: 1 }] })) };
    }
    seat(i) {
      return this.board.querySelector(`.dvcs[data-s="${i}"]`);
    }
    card(i) {
      return this.board.querySelector(`.dvcs[data-s="${i}"] .dvcc`);
    }
    setHp() {}
    tag(i, txt, col) {
      const keep = { Mended: 'Mended', Bulwark: 'Bulwark', Poisoned: 'Weakened' }[txt];
      if (keep) super.tag(i, t(keep), col);
    }
    async land(e, d, h, cls) {
      this.num(d, h.dmg ? `−${h.dmg}` : t('Blocked'), cls);
      await this.shake(d, 1);
    }
  };
  return DvFx;
}
function dvCast(c, foe, two, next) {
  return new Promise(done => {
    const x = dvHero(),
      k = dgCard(x),
      el = c.el || k.el,
      counter = c.counter
        ? `<p class="dgcres ${c.dc ? 'bad' : 'good'} dlate2">${tf('The monster strikes back: 🎲 {#} against 🎲 {#}', c.fsg, c.sg)} · ${
            c.blk
              ? t('Bulwark blocked the hit')
              : c.dc
                ? tf('{@} takes {#} damage', k.name, c.dc) + soakTxt(c)
                : t('it misses')
          }</p>`
        : '';
    modal(
      `<div class="dice dvcast" style="--c1:${EL[el].c1};--c2:${EL[el].c2}"><h2>✦ ${c.skill}</h2><p class="mute">${tf('{@} against {@}', k.name, foeName(foe))}</p><div class="dvcb"><div class="arfx"></div><div class="dvcs" data-s="0"><div class="dvcc">${cardHTML(k, x.g)}</div><b>${k.name}</b></div><span class="vs">VS</span><div class="dvcs" data-s="1"><div class="dvcc mon" style="--c1:${EL[foe.el].c1};--c2:${EL[foe.el].c2}">${foeArt(foe.el, true)}</div><b>${foeName(foe)}</b></div></div><p class="dgcres good dlate">${t(skillRes(c))}</p>${counter}${next ? `<div class="dnext dlate2">${next}<button class="ghost" data-a="close">Continue</button></div>` : '<button class="pri dlate2" data-a="close">Continue</button>'}</div>`,
    );
    closeModal.hook = done;
    const box = $('#mbox .dvcb');
    const fx = new (dvFxClass())(box);
    const ev = { a: 0, d: 1, dmg: c.df, ko: c.kill, v: c.heal, el, hp: 0 };
    if (el === 'tide') ev.d = 0;
    if (el === 'stone') Object.assign(ev, { d: 0, v: dvHas('wall') ? 3 : 2 });
    if (el === 'storm' && two) ev.h2 = { dmg: c.df };
    sfx.riser && sfx.riser();
    (fx[el] ? fx[el](ev) : Promise.resolve())
      .catch(() => {})
      .then(() => {
        const b = $('#mbox .dvcast');
        if (b) b.classList.add('landed');
        sfx.chime && sfx.chime(3);
      });
  });
}
// the next move, offered in the dice window while the fight goes on
const dvNextBtns = (k, wait) =>
  `<button class="gold" data-a="dvnext" data-v="atk">⚔ Attack</button><button class="arskbtn dgsk" style="--c1:${EL[k.el].c1};--c2:${EL[k.el].c2}" data-a="dvnext" data-v="sk" ${wait ? 'disabled' : ''}>✦ ${DG_SK[k.el]}${wait ? ` · ${tf('ready in {#}', wait)}` : ''}</button>`;
const DV_STAND = { stand: 'Last Stand! You hold on at 1 HP', phoenix: 'Phoenix! You rise again at full HP' };
async function dvActOnline(skill) {
  const F = DV.fight,
    hk = dgCard(dvHero()),
    foe = foeName(F.foes[0]);
  const res = await dvCall('cd_dv_act', { p_skill: skill != null });
  if (!res) return dvHud();
  const c = { ...res.clash, foe, me: hk.name },
    run = res.state && res.state.dv && res.state.dv.run,
    goesOn = !res.over && run && run.fight;
  DV.busy = true;
  DV.next = null;
  // the dice first: the HP bars, the result and the hit animation wait until the throw is closed
  const nx0 = goesOn ? dvNextBtns(hk, Math.max(0, run.sk - run.turn)) : '';
  if (c.skill) await dvCast(c, F.foes[0], F.foes.length > 1, nx0);
  else if (c.sg) await diceRoll(c, DV.party, nx0);
  DV.busy = false;
  if (c.stand) toast(DV_STAND[c.stand] || c.stand);
  const room = F.room;
  // a finished run keeps the hero and the map on screen for the summary
  if (res.over) DV.over = res.over;
  dvApply(res);
  if (res.over) {
    DV.fight = null;
    sfx.swipe && sfx.swipe();
  } else if (!DV.fight) {
    DV.clash = null;
    DV.msg = dvLeft(DV.map) ? '⚔ Room cleared' : '⚔ Room cleared. The stairs are open!';
    sfx.chime && sfx.chime(dvLeft(DV.map) ? 1 : 3);
    if (room && room.boss) DV.shop = true;
  } else DV.clash = c;
  dvHud();
  const nx = DV.next;
  DV.next = null;
  if (nx && DV.fight) dvAct(nx === 'sk' ? 0 : null);
}
async function dvAct(skill) {
  const F = DV.fight;
  if (!F || DV.busy) return;
  if (ONLINE()) return dvActOnline(skill);
  const f = F.foes[0],
    two = F.foes.length > 1,
    s = dvSums(f),
    ca = dvCritAt(),
    hit = dvFoeDmg(DV.floor);
  let c;
  if (skill == null) {
    const { sg, fsg, pp, fp, d } = dvRoll(f, s);
    // you: 1 damage for a win, 2 for a big win. The monster: its floor's hit, +1 for a big win
    // the bigger the win, the harder the hit: 1 damage, +1 for every 5 points you win by
    const hitBy = d > 0 ? 1 + Math.floor(d / 5) : 1;
    let df = d >= 0 ? hitBy : 0,
      dc = d < 0 ? hit + (d <= -15 ? 1 : 0) : d === 0 ? hit : 0,
      crit = null;
    if (sg >= ca && fsg !== 20) [crit, df, dc] = ['crit', Math.max(2, hitBy + 1), 0];
    else if (fsg === 20 && sg < ca) [crit, df, dc] = ['fcrit', 0, hit + 1];
    else if (sg === 1 && fsg !== 1) [crit, df, dc] = ['fumble', 0, Math.max(dc, hit)];
    else if (fsg === 1 && sg !== 1) [crit, df, dc] = ['ffumble', Math.max(df, 1), 0];
    c = { squad: true, slot: 0, ...s, sg, pp, fbase: f.p, fsg, fp, df, crit, blk: false };
    c.dc = dvHurt(dc, c);
    f.hp = Math.max(0, f.hp - df);
  } else {
    const x = dvHero();
    if ((DV.sk[0] || 0) > DV.turn) return;
    const k = dgCard(x),
      el = k.el,
      up = (dvHas('empower') ? 1 : 0) + dvMk('tome');
    let df = 0,
      heal = 0,
      kills2 = 0;
    const lv = dvSkHit();
    if (el === 'ember') df = (hits(k, f.el) ? 4 : 3) + lv + up;
    else if (el === 'void') df = 3 + lv + up;
    else if (el === 'storm') {
      df = 2 + lv + up;
      const f2 = F.foes[1];
      if (f2) {
        f2.hp = Math.max(0, f2.hp - df);
        if (!f2.hp) {
          F.foes.splice(1, 1);
          kills2 = 1;
        }
      }
    } else if (el === 'grove') {
      df = 1;
      f.p = Math.max(1, f.p - (6 + 2 * lv + 3 * up));
    } else if (el === 'tide') {
      heal = 3 + dvSkHit() + 2 * up;
      x.hp = Math.min(x.mx, x.hp + heal);
    } else {
      DV.bulwark = dvShield();
      df = 1 + up; // Bulwark: a shield bash as well
    }
    f.hp = Math.max(0, f.hp - df);
    // the skill rests 3 turns (2 with Quick Hands)
    DV.sk[0] = DV.turn + 1 + (dvHas('quick') ? 2 : 3) + 0;
    c = { skill: DG_SK[el], el, slot: 0, df, dc: 0, heal, kills2 };
    // the monster still takes its turn (Free Cast skips it once per fight)
    if (f.hp > 0 && F.free) F.free = false;
    else if (f.hp > 0) {
      const { sg, fsg, pp, fp, d } = dvRoll(f, s);
      let dc = d < 0 ? hit + (d <= -15 ? 1 : 0) : 0,
        crit = null;
      if (fsg === 20 && sg < ca) [crit, dc] = ['fcrit', hit + 1];
      else if (sg >= ca && fsg !== 20) [crit, dc] = ['crit', 0];
      else if (sg === 1 && fsg !== 1) [crit, dc] = ['fumble', Math.max(dc, hit)];
      else if (fsg === 1 && sg !== 1) [crit, dc] = ['ffumble', 0];
      Object.assign(c, { counter: true, hit: 0, ...s, sg, pp, fbase: f.p, fsg, fp, crit, blk: false });
      c.dc = dvHurt(dc, c);
    }
  }
  DV.turn++;
  c.foe = foeName(f);
  c.me = dgCard(dvHero()).name;
  c.kill = f.hp <= 0;
  if (f.rule === 'rage' && !c.kill) f.p++;
  // a fight that drags on: after 20 turns the monster is enraged and grows +3 power every turn
  F.turns = (F.turns || 0) + 1;
  if (F.turns > 20 && !c.kill) {
    f.p += 3;
    f.enraged = true;
  }
  // the dice first: the HP bars, the result and the hit animation wait until the throw is closed
  DV.busy = true;
  // if the fight goes on, the dice window offers the next move straight away
  const goesOn = dvHero().hp > 0 && !(c.kill && F.foes.length === 1),
    wait = Math.max(0, (DV.sk[0] || 0) - DV.turn),
    hk = dgCard(dvHero());
  DV.next = null;
  if (c.skill) await dvCast(c, f, two, goesOn ? dvNextBtns(hk, wait) : '');
  else if (c.sg) await diceRoll(c, DV.party, goesOn ? dvNextBtns(hk, wait) : '');
  DV.busy = false;
  DV.clash = c;
  if (c.stand) toast(c.stand);
  // a defeated monster leaves once the dice have landed, and drops its loot
  if (c.kill) {
    F.foes.shift();
    dvKill(f);
  }
  if (c.kills2) dvKill({});
  if (dvHero().hp <= 0) {
    dvEnd(false);
    sfx.swipe && sfx.swipe();
  } else if (!F.foes.length) {
    // Regeneration: heal after every cleared room
    if (dvHas('regen')) dvHero().hp = Math.min(dvHero().mx, dvHero().hp + 2 * dvHas('regen'));
    DV.bulwark = 0; // the shield fades when the fight ends
    dvClear();
  }
  dvHud();
  // a move picked in the dice window: play it now
  const nx = DV.next;
  DV.next = null;
  if (nx && DV.fight) dvAct(nx === 'sk' ? 0 : null);
}
function dvFightHTML() {
  const F = DV.fight,
    f = F.foes[0],
    c = DV.clash,
    s = dvSums(f),
    pw = s.base + s.adv + s.bf,
    x = dvHero(),
    k = dgCard(x),
    adv = hits(k, f.el),
    weak = hits(f.el, k),
    wait = Math.max(0, (DV.sk[0] || 0) - DV.turn),
    hurt = c && c.dc > 0;
  // your hero on the left
  const me = `<div class="dvside me ${hurt ? 'hit' : ''}" style="--c1:${EL[k.el].c1};--c2:${EL[k.el].c2}"><div class="dvcard">${cardHTML(k, x.g)}</div><b>${k.name}</b>${dvBar(x.hp, x.mx)}<small class="dgpw ${adv ? 'adv' : ''} ${weak ? 'weak' : ''}">⚔ ${pw}+${adv ? ' ▲' : ''}${weak ? ' ▼' : ''}</small></div>`;
  // the monster you face on the right, the rest of the room waiting smaller beside it
  const them = `<div class="dvside mon ${c && c.df > 0 ? 'hit' : ''}" style="--c1:${EL[f.el].c1};--c2:${EL[f.el].c2}"><div class="dvfoe">${foeArt(f.el, true)}</div>${f.boss ? '<span class="dvtag boss">👑 Boss</span>' : f.elite ? '<span class="dvtag elite">★ Elite</span>' : ''}<b>${foeName(f)}</b>${dvBar(f.hp, f.mx)}<small>${EL[f.el].n} · ⚔ ${f.p}+ · hits ${dvFoeDmg(DV.floor)}</small>${f.boss ? '<small class="mute">Rage: +1 power after every clash</small>' : ''}${f.enraged ? '<small class="dvenr">🔥 Enraged: +3 power every turn</small>' : ''}${
    F.foes.length > 1
      ? `<div class="dvq">${F.foes
          .slice(1)
          .map(
            m =>
              `<div class="dvqm" style="--c1:${EL[m.el].c1};--c2:${EL[m.el].c2}" title="${foeName(m)} · ${EL[m.el].n} · ⚔ ${m.p}+">${foeArt(m.el)}<small class="dvqhp">${dvBar(m.hp, m.mx)}</small></div>`,
          )
          .join('')}<span class="mute">${tf('{#} more waiting', F.foes.length - 1)}</span></div>`
      : ''
  }</div>`;
  const notes = [
    DV.bulwark ? `⬡ ${tf('Bulwark: soaks up the next {#} damage', DV.bulwark)}` : '',
    F.free ? '✦ Free Cast: your next skill gets no strike back' : '',
  ]
    .filter(Boolean)
    .map(t => `<span class="mute">${t}</span>`)
    .join('');
  const mid = `<div class="dvmid"><span class="vs">VS</span>${c ? clashHTML({ party: DV.party }, c, true) : `<p class="mute dghint">${tf('Attack {@}, or use your skill. ▲ element advantage · ▼ it has the advantage over you.', foeName(f))}</p>`}<button class="gold dvatk" data-a="dvatk" ${DV.busy ? 'disabled' : ''}>⚔ Attack <small>⚔ ${pw}+</small></button><button class="arskbtn dgsk dvskb" style="--c1:${EL[k.el].c1};--c2:${EL[k.el].c2}" data-a="dvsk" data-v="0" ${DV.busy || wait ? 'disabled' : ''} title="${dvSkTxt(k.el)}">✦ ${DG_SK[k.el]}${wait ? ` · ${tf('ready in {#}', wait)}` : ''}</button><small class="mute dvskt">${dvSkTxt(k.el)}</small>${notes}</div>`;
  // every monster in the room: beaten ones crossed out, the one you face lit up
  const all = F.all || F.foes,
    alive = m => F.foes.some(x => x.i === m.i && x.hp > 0),
    left = all.filter(alive).length,
    track = `<div class="dvtrack"><span class="mute">${tf('Monsters left: {#} of {#}', left, all.length)}</span>${all
      .map(
        m =>
          `<span class="dvtm ${!alive(m) ? 'gone' : m.i === f.i ? 'now' : ''}" style="--c1:${EL[m.el].c1};--c2:${EL[m.el].c2}" title="${foeName(m)}">${foeArt(m.el)}${!alive(m) ? '<i>✕</i>' : ''}</span>`,
      )
      .join('')}</div>`;
  return `<div class="panel dvarena">${track}${me}${mid}${them}</div>`;
}

// ---- boons: every 5 floors, pick 1 of 3. Common, Rare and Epic; deeper floors give better odds ----
// [id, rarity (0 Common, 1 Rare, 2 Epic), icon, name, what it does, most times it can be taken (0 = any)]
const DV_BOONS = [
  ['sharp', 0, '⚔', 'Sharpened', '+3 power.', 5],
  ['hunter', 0, '🏹', 'Hunter', '+5 power against monsters your element beats.', 2],
  ['skin', 0, '♥', 'Thick Skin', '+2 max HP, and heal 2.', 3],
  ['patch', 0, '✚', 'Patch Up', 'Heal 4 HP.', 0],
  ['steady', 0, '🎲', 'Steady Hand', 'Your d20 never rolls below 3.', 1],
  ['wind', 1, '🌬', 'Second Wind', 'Heal to full.', 0],
  ['regen', 1, '❦', 'Regeneration', 'Heal 2 HP after every room you clear.', 2],
  ['lucky', 1, '🍀', 'Lucky Die', 'Your d20 never rolls below 6.', 1],
  ['quick', 1, '⏱', 'Quick Hands', 'Your skill rests 2 turns instead of 3.', 1],
  [
    'empower',
    1,
    '✸',
    'Empowered Skill',
    'Your skill is stronger: +1 damage, +2 healing, or 3 more power taken.',
    1,
  ],
  ['wall', 1, '⬡', 'Iron Wall', 'Your Bulwark shield soaks up 2 more damage.', 1],
  ['stand', 2, '⛨', 'Last Stand', 'Once on every floor, a hit that would end you leaves you at 1 HP.', 1],
  ['phoenix', 2, '🔥', 'Phoenix', 'Once this run, rise again at full HP when you fall.', 1],
  ['weighted', 2, '🎯', 'Weighted Die', 'A natural 19 is a Critical too.', 1],
  ['free', 2, '✧', 'Free Cast', 'Your first skill in each fight gets no strike back.', 1],
  ['berserk', 2, '💢', 'Berserk', '+10 power.', 2],
];
const DV_RAR = ['Common', 'Rare', 'Epic'];
// how many times a boon has been taken this run
const dvHas = id => (DV.b && DV.b[id]) || 0;
function dvOffer() {
  const k = Math.floor(DV.floor / 5), // 1 on the first offer
    epic = Math.min(25, 8 + 3 * (k - 1)),
    rare = Math.min(40, 30 + 2 * (k - 1)),
    el = dgCard(dvHero()).el,
    out = [];
  const ok = b => {
    const [id, , , , , max] = b;
    if (out.some(o => o.id === id)) return false;
    if (id === 'steady' && dvHas('lucky')) return false;
    if (id === 'wall' && el !== 'stone') return false;
    return !max || dvHas(id) < max;
  };
  for (let n = 0; n < 3; n++) {
    const roll = ri(1, 100);
    let r = roll <= epic ? 2 : roll <= epic + rare ? 1 : 0,
      pool = [];
    // if nothing of that rarity is left, fall back to the next lower one
    for (; r >= 0 && !pool.length; r--) pool = DV_BOONS.filter(b => b[1] === r && ok(b));
    if (!pool.length) break;
    const b = pool[ri(0, pool.length - 1)];
    out.push({ id: b[0], r: b[1], ic: b[2], n: b[3], t: b[4] });
  }
  DV.offer = out;
  dvOfferShow();
}
function dvOfferShow() {
  if (!DV.offer) return;
  modal(
    `<div class="dvoffer"><h2>Choose a boon</h2><p class="mute">${tf('You reached floor {#}. Pick one: it lasts for the rest of the run.', DV.floor)}</p><div class="dvbc">${DV.offer
      .map(
        (o, i) =>
          `<button class="dvb r${o.r}" data-a="dvboon" data-v="${i}"><span class="dvbr">${DV_RAR[o.r]}</span><span class="dvbi">${o.ic}</span><b>${o.n}</b><span>${o.t}</span>${dvHas(o.id) ? `<small class="mute">${tf('You have it ×{#}', dvHas(o.id))}</small>` : ''}</button>`,
      )
      .join('')}</div></div>`,
  );
  sfx.chime && sfx.chime(3);
}
async function dvBoon(i) {
  const o = DV.offer && DV.offer[+i];
  if (!o || DV.busy) return;
  if (ONLINE()) {
    const res = await dvCall('cd_dv_boon', { p_i: +i });
    if (!res) return;
    $('#modal').classList.add('hide');
    dvApply(res);
    sfx.chime && sfx.chime(o.r + 2);
    toast(`${o.ic} ${t(o.n)}`);
    return render();
  }
  const x = dvHero();
  DV.b[o.id] = (DV.b[o.id] || 0) + 1;
  DV.boons.push(o);
  if (o.id === 'skin') {
    x.mx += 2;
    x.hp = Math.min(x.mx, x.hp + 2);
  } else if (o.id === 'patch') x.hp = Math.min(x.mx, x.hp + 4);
  else if (o.id === 'wind') x.hp = x.mx;
  DV.offer = null;
  $('#modal').classList.add('hide');
  sfx.chime && sfx.chime(o.r + 2);
  toast(`${o.ic} ${t(o.n)}`);
  dvSave();
  render();
}
const dvBoonsHTML = () =>
  DV.boons && DV.boons.length
    ? `<div class="dvboons">${Object.values(
        DV.boons.reduce((a, o) => {
          (a[o.id] = a[o.id] || { ...o, x: 0 }).x++;
          return a;
        }, {}),
      )
        .map(
          o =>
            `<span class="dvbn r${o.r}" title="${o.t}">${o.ic} ${t(o.n)}${o.x > 1 ? ` ×${o.x}` : ''}</span>`,
        )
        .join('')}</div>`
    : '';

// ---- loot and the end of a run (offline; the server does the same online) ----
// a monster's coins: more on deeper floors, double from an elite, five times from a boss (who also leaves a pack)
function dvKill(f) {
  DV.kills = (DV.kills || 0) + 1;
  DV.loot = (DV.loot || 0) + Math.round((10 + 3 * DV.floor) * (f.boss ? 5 : f.elite ? 2 : 1));
  S.stats.dvk = (S.stats.dvk || 0) + 1;
  qev('dg', {});
  if (f.boss) {
    DV.lpk = (DV.lpk || 0) + 1;
    S.stats.dvbs = (S.stats.dvbs || 0) + 1;
  }
}
function dvOpenChest() {
  const c = 40 + 15 * DV.floor + ri(0, 10 * DV.floor),
    pack = ri(1, 100) <= 15;
  DV.loot = (DV.loot || 0) + c;
  if (pack) DV.lpk = (DV.lpk || 0) + 1;
  return { kind: 'chest', coins: c, pack };
}
// a shrine: a big heal, power for this floor, or your skill ready at once
function dvUseShrine() {
  const x = dvHero(),
    k = ri(0, 2);
  if (k === 0 || x.hp <= x.mx / 2) {
    const h = Math.max(2, Math.round(x.mx / 2));
    x.hp = Math.min(x.mx, x.hp + h);
    return { kind: 'heal', heal: h };
  }
  if (k === 1) {
    DV.might = 6;
    return { kind: 'might' };
  }
  DV.sk = {};
  return { kind: 'focus' };
}
const dvOpenMsg = r =>
  !r
    ? ''
    : r.kind === 'chest'
      ? r.pack
        ? tf('💰 The chest holds {#} coins and a pack!', r.coins)
        : tf('💰 The chest holds {#} coins.', r.coins)
      : r.kind === 'heal'
        ? tf('✨ Shrine of Mending: you heal {#} HP.', r.heal)
        : r.kind === 'might'
          ? '✨ Shrine of Might: +6 power until you leave this floor.'
          : '✨ Shrine of Focus: your skill is ready now.';
// the Elite pack of your newest set that isn't mastered
const DV_PACKS = ['elite', 'ecl_elite', 'req_elite', 'zen_elite', 'aby_elite'];
const dvPackKey = () => DV_PACKS[Math.min(DV_PACKS.length - 1, Math.max(...liveSets()))];
// a run ends when you leave by the stairs (every pack) or fall (half of them). Coins found stay in the Delve.
function dvEnd(left) {
  const pk = left ? DV.lpk || 0 : Math.floor((DV.lpk || 0) / 2),
    key = dvPackKey(),
    o = (S.dvo = S.dvo || { best: 0 });
  if (pk) S.packs[key] = (S.packs[key] || 0) + pk;
  o.best = Math.max(o.best || 0, DV.floor);
  o.run = null;
  S.stats.dvr = (S.stats.dvr || 0) + 1;
  DV.fight = null;
  DV.over = {
    left,
    floor: DV.floor,
    kills: DV.kills || 0,
    packs: pk,
    lost: (DV.lpk || 0) - pk,
    pack: key,
    best: o.best,
  };
  if (typeof awardLocal === 'function') awardLocal();
  save();
  dvHud();
}
async function dvLeave(giveUp) {
  if (DV.busy || DV.over) return;
  if (ONLINE()) {
    const res = await dvCall('cd_dv_leave', { p_give_up: !!giveUp });
    if (!res) return dvHud();
    $('#modal').classList.add('hide');
    DV.over = res.over;
    dvApply(res);
    DV.fight = null;
    sfx.swipe && sfx.swipe();
    return dvHud();
  }
  $('#modal').classList.add('hide');
  dvEnd(!giveUp);
}
function dvQuit() {
  modal(
    `<h2>Give up this run?</h2><p class="mute">${DV.lpk ? tf('It counts as a fall: you keep half your packs ({#} of {#}).', Math.floor(DV.lpk / 2), DV.lpk) : 'It counts as a fall.'}</p><div class="ract"><button data-a="close">Keep going</button><button class="pri" data-a="dvgiveup">Give up</button></div>`,
  );
}
function dvOverHTML() {
  const o = DV.over,
    k = dgCard(dvHero()),
    pn = PACKS[o.pack] ? PACKS[o.pack].n : 'Elite';
  return `<div class="panel dvover ${o.left ? 'won' : 'fell'}"><h3>${o.left ? '🏆 You left the Delve' : '☠ You fell'}</h3><p class="mute">${k.name} · ${o.left ? tf('made it out from floor {#}', o.floor) : tf('fell on floor {#}', o.floor)}</p><div class="dvsum"><div><b>${o.floor}</b><span class="mute">Floor reached</span></div><div><b>${o.kills}</b><span class="mute">Monsters defeated</span></div><div><b>🎴 ${o.packs}</b><span class="mute">${tf('{@} packs', t(pn))}</span></div></div>${o.lost ? `<p class="mute">${tf('Falling cost half your packs: {#} lost.', o.lost)}</p>` : ''}<p class="mute">${tf('Your deepest floor: {#}', o.best || o.floor)}</p><button class="gold" data-a="dvreset">New run</button></div>`;
}

// ---- keeping the run: from the server (online) or S.dvo (offline), in the same shape ----
const dvBoonObj = id => {
  const b = DV_BOONS.find(x => x[0] === id) || [id, 0, '✦', id, ''];
  return { id: b[0], r: b[1], ic: b[2], n: b[3], t: b[4] };
};
// a best depth for boards and profiles
const dvDepth = b => (b ? tf('Floor {#}', b) : t('Not yet'));
const dvBestFloor = () => (ONLINE() ? (S.dv && S.dv.best) || 0 : (S.dvo && S.dvo.best) || 0);
function dvSync(run) {
  DV.on = ONLINE();
  if (!run) {
    if (!DV.over)
      Object.assign(DV, { party: null, map: null, fight: null, clash: null, offer: null, shop: false });
    return;
  }
  DV.party = [{ id: run.card, g: run.g, hp: run.hp, mx: run.mx, stood: !!run.stood, risen: !!run.risen }];
  for (const k of ['turn', 'bulwark', 'b', 'mk', 'shop', 'might', 'loot', 'lpk', 'kills']) DV[k] = run[k];
  DV.sk = { 0: run.sk || 0 };
  DV.boons = (run.boons || []).map(dvBoonObj);
  DV.offer = run.offer ? run.offer.map(dvBoonObj) : null;
  DV.over = null;
  if (!DV.map || DV.map.seed !== run.seed || DV.floor !== run.floor) dvNew(run.floor, run.seed, run.plan);
  const m = DV.map;
  for (const r of m.rooms) if (r.id) r.done = !!(run.done && run.done[r.id]);
  if (run.fight) {
    const room = m.rooms.find(r => r.id === run.fight.room);
    DV.fight = {
      room,
      foes: run.fight.foes,
      all: run.fight.all || run.fight.foes,
      free: run.fight.free,
      turns: run.fight.turns || 0,
    };
    // after a reload, stand in the room you are fighting in
    if (room && !dvIn(room, m.px, m.py)) {
      m.px = room.cx;
      m.py = room.cy;
      DV.path = [];
      dvReveal(true);
    }
  } else DV.fight = null;
}
function dvSnap() {
  const x = dvHero(),
    m = DV.map;
  if (!x || !m || DV.over) return null;
  const done = {};
  for (const r of m.rooms) if (r.id && r.done) done[r.id] = true;
  const F = DV.fight;
  return {
    card: x.id,
    g: x.g,
    hp: x.hp,
    mx: x.mx,
    stood: !!x.stood,
    risen: !!x.risen,
    floor: DV.floor,
    seed: m.seed,
    done,
    fight:
      F && F.room ? { room: F.room.id, foes: F.foes, all: F.all, free: F.free, turns: F.turns || 0 } : null,
    turn: DV.turn,
    sk: (DV.sk && DV.sk[0]) || 0,
    bulwark: DV.bulwark || 0,
    b: DV.b,
    boons: (DV.boons || []).map(o => o.id),
    mk: DV.mk,
    offer: DV.offer ? DV.offer.map(o => o.id) : null,
    shop: !!DV.shop,
    might: DV.might || 0,
    loot: DV.loot || 0,
    lpk: DV.lpk || 0,
    kills: DV.kills || 0,
  };
}
// offline: the run is saved with the game after every change
function dvSave() {
  if (ONLINE() || !S) return;
  S.dvo = S.dvo || { best: 0 };
  if (!DV.over) S.dvo.run = dvSnap();
  save();
}
// when the page opens: pick up the run from where it is kept
function dvLoad() {
  if (DV.busy) return;
  if (ONLINE()) return dvSync(S.dv && S.dv.run);
  if (DV.on) {
    DV.on = false;
    Object.assign(DV, { party: null, map: null, fight: null, over: null, offer: null, shop: false });
  }
  if (!DV.party && !DV.over && S.dvo && S.dvo.run) dvSync(S.dvo.run);
  DV.on = false;
}
// one Delve action on the server: the reply's state is applied by dvApply, after any dice
async function dvCall(fn, args = {}) {
  if (DV.busy) return null;
  DV.busy = true;
  const res = await act(fn, args, true);
  DV.busy = false;
  return res;
}
function dvApply(res) {
  if (res && res.state) setState(res.state);
  dvSync(S.dv && S.dv.run);
}

// ---- the merchant: after every boss, spend the run's loot on upgrades (or walk on) ----
// [id, icon, name, what it does, base price, most you can buy (0 = any)]. Each purchase of the same thing costs 50% more,
// (Heart Tonic doubles), and prices grow quickly with depth. Coins spent here are gone from the loot you would take home.
const DV_SHOP = [
  ['whet', '⚔', 'Whetstone', '+3 power for the rest of the run.', 120, 0],
  ['heart', '♥', 'Heart Tonic', '+4 max HP, and heal 4.', 140, 0],
  ['draught', '✚', 'Healing Draught', 'Heal to full.', 90, 0],
  ['ward', '⬡', 'Ward Charm', 'A shield that soaks up 2 damage in your next fight.', 100, 0],
  [
    'tome',
    '✸',
    'Skill Tome',
    'Your skill gets stronger: +1 damage, +2 healing or 3 more power taken.',
    180,
    3,
  ],
  ['charm', '🎲', 'Lucky Charm', 'Your d20 never rolls below 4 (below 7 with a second charm).', 200, 2],
];
const dvMk = id => (DV.mk && DV.mk[id]) || 0;
const dvPrice = it =>
  Math.round((it[4] * (1 + DV.floor / 5) * Math.pow(it[0] === 'heart' ? 2 : 1.5, dvMk(it[0]))) / 5) * 5;
function dvShopShow() {
  if (!DV.shop) return;
  DV.shopSeen = true;
  modal(`<div class="dvshopm">${dvShopHTML()}</div>`);
}
// after a purchase: redraw the merchant window if it is open
const dvShopRedraw = () => {
  if (!$('#modal').classList.contains('hide') && $('#mbox .dvshopm')) dvShopShow();
};
function dvShopHTML() {
  const x = dvHero(),
    loot = DV.loot || 0;
  return `<div class="panel dvshop"><div class="dvshh"><span class="dvshi">🧙</span><div><h3>The Wandering Merchant</h3><p class="mute">${tf('The boss is down. Spend your loot on the run, or keep it and move on. You have {@}.', `💰 ${fmt(loot)}`)}</p></div></div><div class="dvshl">${DV_SHOP.map(
    it => {
      const [id, ic, n, t, , max] = it,
        p = dvPrice(it),
        maxed = max && dvMk(id) >= max,
        useless = id === 'draught' && x.hp >= x.mx,
        can = !maxed && !useless && loot >= p;
      return `<button class="dvit" data-a="dvbuy" data-v="${id}" ${can ? '' : 'disabled'}><span class="dvbi">${ic}</span><b>${n}</b><span>${t}</span><span class="dvpr">${maxed ? 'Sold out' : useless ? (id === 'draught' ? 'Already at full HP' : 'No effect on Bulwark') : `💰 ${fmt(p)}`}</span>${dvMk(id) ? `<small class="mute">${tf('Bought ×{#}', dvMk(id))}</small>` : ''}</button>`;
    },
  ).join(
    '',
  )}</div><div class="dvgo"><span>${dvBar(x.hp, x.mx)}</span><button class="gold" data-a="dvshopx">Leave the merchant</button></div></div>`;
}
async function dvBuy(id) {
  const it = DV_SHOP.find(i => i[0] === id),
    x = dvHero();
  if (!it || !DV.shop || DV.busy) return;
  if (ONLINE()) {
    const res = await dvCall('cd_dv_buy', { p_item: id });
    if (!res) return dvHud();
    dvApply(res);
    sfx.chime && sfx.chime(2);
    toast(`${it[1]} ${t(it[2])}`);
    dvHud();
    return dvShopRedraw();
  }
  const p = dvPrice(it);
  if ((DV.loot || 0) < p || (it[5] && dvMk(id) >= it[5])) return;
  DV.loot -= p;
  DV.mk[id] = dvMk(id) + 1;
  if (id === 'heart') {
    x.mx += 4;
    x.hp = Math.min(x.mx, x.hp + 4);
  } else if (id === 'draught') x.hp = x.mx;
  else if (id === 'ward') DV.bulwark = (DV.bulwark || 0) + 2;
  sfx.chime && sfx.chime(2);
  toast(`${it[1]} ${t(it[2])}`);
  dvHud();
  dvShopRedraw();
}
async function dvShopLeave() {
  $('#modal').classList.add('hide');
  if (ONLINE()) {
    const res = await dvCall('cd_dv_shop_done');
    if (!res) return dvHud();
    dvApply(res);
  }
  DV.shop = false;
  dvHud();
}
