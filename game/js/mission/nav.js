// 戦車戦 - 経路探索（壁のある面だけ）。格子の上を A* でたどり、まっすぐ行ける一番先の点を返す
window.TK = window.TK || {};

TK.nav = (function () {
  let CELL = 8, R = 3.5;
  let n = 0, half = 0, wall = null;                              // wall が null なら使わない
  const clear = () => { wall = null; };
  // 戦場に壁を置き終わってから呼ぶ
  // cell・r は格子の細かさと車両の太さ（省略時は要塞の値。史実の固定地図は町の道に合わせて細かくする）
  function build(cell, r) {
    CELL = cell || 8; R = r || 3.5;
    const W = TK.world;
    half = W.HALF; n = Math.ceil(half * 2 / CELL);
    wall = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) wall[j * n + i] = W.blocked(at(i), at(j), R) ? 1 : 0;
  }
  const at = i => -half + (i + 0.5) * CELL;
  const cell = v => Math.max(0, Math.min(n - 1, Math.floor((v + half) / CELL)));
  function straight(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), k = Math.ceil(d / 3);
    for (let i = 1; i < k; i++) if (TK.world.blocked(ax + (bx - ax) * i / k, az + (bz - az) * i / k, R - 0.5)) return false;
    return true;
  }
  // 塞がったマスは、近くの空いたマスに寄せる
  function free(c) {
    if (!wall[c]) return c;
    const x = c % n, z = (c / n) | 0;
    for (let r = 1; r < 6; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const i = x + dx, j = z + dz;
      if (i >= 0 && j >= 0 && i < n && j < n && !wall[j * n + i]) return j * n + i;
    }
    return c;
  }
  function search(from, to) {
    const g = new Float32Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), heap = [];
    const h = c => Math.hypot(c % n - to % n, ((c / n) | 0) - ((to / n) | 0));
    const push = (c, f) => { let i = heap.push([f, c]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
      return top[1];
    };
    g[from] = 0; push(from, h(from));
    while (heap.length) {
      const c = pop(); if (c === to) break;
      const x = c % n, z = (c / n) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const i = x + dx, j = z + dz, d = j * n + i;
        if ((!dx && !dz) || i < 0 || j < 0 || i >= n || j >= n || wall[d]) continue;
        if (dx && dz && (wall[z * n + i] || wall[j * n + x])) continue;       // 角はすり抜けない
        const cost = g[c] + (dx && dz ? 1.414 : 1);
        if (cost < g[d]) { g[d] = cost; prev[d] = c; push(d, cost + h(d)); }
      }
    }
    if (from !== to && prev[to] < 0) return null;
    const path = [];
    for (let c = to; c >= 0 && c !== from; c = prev[c]) path.unshift([at(c % n), at((c / n) | 0)]);
    return path;
  }
  // t が goal へ行くときに、いま目指す点。まっすぐ行けるなら null
  function way(t, goal, time) {
    if (!wall || straight(t.pos.x, t.pos.z, goal.x, goal.z)) return null;
    let m = t.navMem;
    if (!m || time > m.until || Math.hypot(goal.x - m.gx, goal.z - m.gz) > 16) {
      const path = search(free(cell(t.pos.z) * n + cell(t.pos.x)), free(cell(goal.z) * n + cell(goal.x)));
      m = t.navMem = { gx: goal.x, gz: goal.z, path: path || [], until: time + 2 };
    }
    while (m.path.length > 1 && (Math.hypot(m.path[0][0] - t.pos.x, m.path[0][1] - t.pos.z) < CELL || straight(t.pos.x, t.pos.z, m.path[1][0], m.path[1][1]))) m.path.shift();
    return m.path[0] || null;
  }
  return { build, clear, way, get on() { return !!wall; } };
})();
