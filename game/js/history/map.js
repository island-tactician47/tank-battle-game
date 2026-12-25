// 戦車戦 - 史実モードの固定地図（data は history/maps/）。高さ・川・橋・建物・爆破・AI の道筋。表示は history/map_view.js
//  world.js は地図のある戦いのときだけこれを呼ぶ。ほかのモードの地形には何もしない
window.TK = window.TK || {};

TK.hmap = (function () {
  const CELL = 2, EXT = 344;                                   // 高さを焼き込む格子の間隔と端
  const DECK_PAD = 0.8;                                        // 路面の高さにする幅（欄干の内側より外へ少し広げ、車体の傾きの計算が川に落ちないようにする）
  const BANK = 3;                                              // 水際から車両を寄せない幅
  let M = null, grid = null, N = 0, obstacles = [], blown = false;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // 地図データの川・橋・崖は無くてもよい（無ければ、その判定は何もしない）
  const riverZ = x => M.river ? M.river.amp * Math.sin((x - M.bridge.x) / M.river.len) : -1e6;
  // 爆破で落ちる径間の z の範囲
  function gap() { const b = M.bridge, w = b.half * 2 / b.spans; return [-b.half + w * b.blow, -b.half + w * (b.blow + 1)]; }
  const deckY = z => M.bridge.deck + M.bridge.hump * Math.max(0, 1 - (z / M.bridge.half) ** 2);

  // 橋を除いた地面。地図が terrain(x, z) を持てばそれを使う（外側の山はここで足す）
  function terrain(x, z) {
    if (M.terrain) {
      const e = Math.max(Math.abs(x), Math.abs(z)) - M.half;
      // 壕は掘り下げる（中は通れないので車両は入らない）。外の山の高さは地図の rim（既定 40）
      let h = M.terrain(x, z) + (e > 0 ? Math.min(e * e * 0.012, M.rim === undefined ? 40 : M.rim) : 0);
      for (const [dx, dz, hx, hz] of M.ditches || []) h -= 2.2 * smooth(0, 1.6, Math.min(hx - Math.abs(x - dx), hz - Math.abs(z - dz)));
      return h;
    }
    const g = M.ground, r = M.river;
    let h = g.base + Math.max(0, z - g.northFrom) * g.northSlope + Math.max(0, -z - 40) * g.southSlope;
    // 町の外はゆるい起伏
    const far = smooth(70, 180, Math.abs(x - M.bridge.x));
    h += far * (Math.sin(x * 0.037) * Math.cos(z * 0.029) * 2.2 + Math.sin((x + z) * 0.021) * 1.6);
    // 南岸: 一本道の東（x が小さい側）は急な上り、西は落ち込み
    const [z0, z1] = g.cliffZ, k = smooth(z0 - 18, z0, z) * (1 - smooth(z1 - 10, z1 + 2, z));
    if (k > 0) {
      const east = M.bridge.x - g.cliffIn - x, west = x - M.bridge.x - g.cliffIn;
      if (east > 0) h += k * Math.min(east * g.eastRise, g.eastMax) * (1 - 0.4 * smooth(60, 160, east));
      if (west > 0) h -= k * Math.min(west * g.westDrop, g.westMax);
    }
    // 谷の外側の丘（北の丘は町より高い）
    h += smooth(150, 260, z) * 12 + smooth(150, 280, -z) * 9;
    const e = Math.max(Math.abs(x), Math.abs(z)) - M.half;
    if (e > 0) h += Math.min(e * e * 0.012, 40);
    // 川を掘る
    const d = Math.abs(z - riverZ(x));
    if (d < r.half + 3) { const t = smooth(r.half - 1, r.half + 3, d); h = r.bed + (h - r.bed) * t; }
    return h;
  }

  function bake() {
    N = Math.round(EXT * 2 / CELL) + 1;
    grid = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) grid[j * N + i] = terrain(-EXT + i * CELL, -EXT + j * CELL);
  }
  function ground(x, z) {
    const u = clamp((x + EXT) / CELL, 0, N - 1.001), v = clamp((z + EXT) / CELL, 0, N - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
    return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + N] * (1 - a) + grid[k + N + 1] * a) * b;
  }
  // 戦いで使う高さ。橋の上は路面（落ちた径間は川底）
  function height(x, z) {
    const b = M.bridge;
    if (b && Math.abs(x - b.x) <= b.width + DECK_PAD && Math.abs(z) <= b.half) {
      if (blown) { const [g0, g1] = gap(); if (z > g0 && z < g1) return ground(x, z); }
      return deckY(z);
    }
    return ground(x, z);
  }

  // ------------------------------------------------ 通れる所
  const inBridge = (x, z) => !!M.bridge && Math.abs(x - M.bridge.x) < M.bridge.width + 0.7 && Math.abs(z) < M.bridge.half;
  const inWater = (x, z, r) => !!M.river && Math.abs(z - riverZ(x)) < M.river.half + BANK + r;
  // 半径 r の車両を置けないか（建物は world.js が数える）
  function blocked(x, z, r) {
    if (cliffDepth(x, z, r * 0.85) > 0) return true;
    if (!inWater(x, z, r * 0.3)) return false;
    if (Math.abs(x - M.bridge.x) > 2.2 || Math.abs(z) > M.bridge.half + 3) return true;
    if (blown) { const [g0, g1] = gap(); return z > g0 - r - 1 && z < g1 + r + 1; }
    return false;
  }
  // 南岸の崖の中へ入った深さ
  function cliffDepth(x, z, r) {
    const g = M.ground;
    if (!g || !g.cliffZ) return 0;
    const [z0, z1] = g.cliffZ;
    const side = Math.abs(x - M.bridge.x) - (g.cliffIn - r);
    if (side <= 0) return 0;
    return Math.max(0, Math.min(side, z - (z0 - r), (z1 + r) - z));
  }
  // 車両を川・橋の欄干・崖から押し戻す。押したら true
  function push(p, r) {
    const b = M.bridge, g = M.ground;
    let hit = false;
    if (cliffDepth(p.x, p.z, r * 0.7) > 0) {
      const [z0, z1] = g.cliffZ, rr = r * 0.7, side = Math.abs(p.x - b.x) - (g.cliffIn - rr), toZ0 = p.z - (z0 - rr), toZ1 = (z1 + rr) - p.z;
      if (side <= Math.min(toZ0, toZ1)) p.x = b.x + Math.sign(p.x - b.x) * (g.cliffIn - rr);
      else p.z = toZ0 < toZ1 ? z0 - rr : z1 + rr;
      hit = true;
    }
    if (!M.river) return hit;
    const rz = riverZ(p.x), d = p.z - rz, edge = M.river.half + BANK + r * 0.3;
    const dx = p.x - b.x, room = Math.max(0.3, b.width - Math.min(r * 0.75, 2.1));
    // 橋の上（と橋の上で水の外へ出る所まで）: 欄干の内側に収める
    if (Math.abs(dx) < b.width + 0.7 && Math.abs(p.z) < b.half) {
      if (Math.abs(dx) > room) { p.x = b.x + Math.sign(dx) * room; hit = true; }
      if (blown) {
        const [g0, g1] = gap(), m = (g0 + g1) / 2, keep = Math.min(r, 3);
        if (p.z > g0 - keep && p.z < g1 + keep) { p.z = p.z < m ? g0 - keep : g1 + keep; hit = true; }
      }
    } else if (Math.abs(d) < edge) {                            // 川: 近い方の岸へ
      p.z = rz + (d >= 0 ? edge : -edge); hit = true;
    }
    return hit;
  }

  // ------------------------------------------------ 準備と爆破
  function setup(id) {
    M = TK.HMAPS[id]; blown = false; bake();
    obstacles = [];
    const add = o => { o.y = height(o.x, o.z) - (o.dy === undefined ? 0.4 : o.dy); obstacles.push(o); return o; };
    for (const [x, z, hx, hz, h, style] of M.buildings || []) add({ kind: 'house', style, x, z, hx, hz, wall: h, h: h + Math.min(hx, hz) * 0.45 + 0.8, dy: 0.8 });
    // 生け垣（通れず、弾も視線も止める）と壕（通れないが、弾と視線は通る）。どちらも軸に平行な箱
    for (const [x, z, hx, hz] of M.hedges || []) add({ kind: 'hedge', x, z, hx, hz, h: 3.4, dy: 0.5 });
    for (const [x, z, hx, hz] of M.ditches || []) obstacles.push({ kind: 'ditch', moveOnly: 1, x, z, hx, hz, y: -50, h: 0 });
    for (const [x, z, hx, hz] of M.walls || []) add({ kind: 'stonewall', x, z, hx, hz, h: 1.6 });
    for (const [x, z, r] of M.rubble || []) add({ kind: 'rubble', x, z, hx: r, hz: r, h: 1.3 });
    for (const w of M.wrecks || []) add({ kind: 'wreck', x: w.x, z: w.z, hx: 2.3, hz: 2.6, h: 2.8, id: w.id, face: w.h });
    // 欄干: 弾と視線だけを止める（ghost は押し出しと通行の判定に使わない。車両は push が内側に収める）
    const b = M.bridge, len = b ? b.half * 2 / 8 : 0;
    for (let k = 0; b && k < 8; k++) for (const s of [-1, 1]) {
      const z = -b.half + (k + 0.5) * len;
      obstacles.push({ kind: 'parapet', ghost: 1, x: b.x + s * (b.width + 0.25), z, hx: 0.25, hz: len / 2, y: deckY(z) - 0.4, h: 1.4, span: Math.floor((z + b.half) / (b.half * 2 / b.spans)) });
    }
    return obstacles;
  }
  // 林の木（world.js の trees へ）。建物・道・川には生やさない
  function trees(rnd) {
    const out = [];
    for (const [cx, cz, rx, rz, n, pine, other = 2] of M.woods || []) {          // other: 針葉樹でない木（1=広葉樹、2=冬の枯れ木）
      let made = 0, guard = 0;
      while (made < n && guard++ < n * 6) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()), x = cx + Math.cos(a) * d * rx, z = cz + Math.sin(a) * d * rz, k = 0.7 + rnd() * 0.8;
        if (inWater(x, z, 0) || roadDist(x, z) < 3 || obstacles.some(o => Math.abs(o.x - x) < o.hx + 2.5 && Math.abs(o.z - z) < o.hz + 2.5)) continue;
        out.push({ x, z, k, type: rnd() < pine ? 0 : other, down: 0 }); made++;
      }
    }
    return out;
  }
  // 道の端までの距離（中なら負）
  function roadDist(x, z) {
    let best = 1e9;
    for (const r of M.roads || []) for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - r.w / 2);
    }
    for (const q of M.squares || []) best = Math.min(best, Math.max(Math.abs(x - q.x) - q.hx, Math.abs(z - q.z) - q.hz));
    return best;
  }
  const onRoad = (x, z) => roadDist(x, z) < 0 || inBridge(x, z);

  // 戦場の物を置き終わったあとに呼ぶ（経路探索の格子を作る）
  function navBuild() {
    TK.nav.build(...(M.nav || [5, 3]));
  }
  // 鉄条網（ピアノ線）の中は遅くなる
  const slow = (x, z) => (M.wire || []).some(([wx, wz, hx, hz]) => Math.abs(x - wx) < hx && Math.abs(z - wz) < hz) ? 0.3 : 1;
  // 橋の径間を落とす。欄干を消し、経路を作り直す
  function demolish() {
    blown = true;
    for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].kind === 'parapet' && obstacles[i].span === M.bridge.blow) obstacles.splice(i, 1);
    navBuild();
  }

  // ------------------------------------------------ AI の道筋: 川の向こうへは橋を通る
  const side = z => z >= 0 ? 1 : -1;
  // t が goal へ行くときに、いま目指す点。direct は橋の上（よけたり下がったりしない）、wait は順番待ち
  function route(t, goal, B) {
    const p = t.pos;
    let gx = goal.x, gz = goal.z;
    const goalOnBridge = inBridge(gx, gz);
    if (!goalOnBridge && inWater(gx, gz, t.radius * 0.5)) gz = riverZ(gx) + side(gz - riverZ(gx)) * (M.river.half + BANK + t.radius + 1);
    // 行き先が建物の中なら、近くの空いた所へずらす
    if (!goalOnBridge && TK.world.blocked(gx, gz, t.radius)) {
      search: for (let d = 3; d <= 15; d += 3) for (let k = 0; k < 8; k++) {
        const x = gx + Math.sin(k * Math.PI / 4) * d, z = gz + Math.cos(k * Math.PI / 4) * d;
        if (!TK.world.blocked(x, z, t.radius)) { gx = x; gz = z; break search; }
      }
    }
    if (!M.bridge) return { x: gx, z: gz, last: true };          // 橋の無い地図は、まっすぐか経路探索だけ
    const b = M.bridge, dx = p.x - b.x;
    const on = Math.abs(dx) < b.width + 0.7 && Math.abs(p.z) < b.half + 3;
    const gs = side(gz - riverZ(gx));
    let ps = side(p.z - riverZ(p.x));
    if (blown) {
      t.crossing = 0;
      const [g0, g1] = gap(), here = p.z > (g0 + g1) / 2 ? 1 : -1;
      if (on) return { x: b.x, z: here * (b.half + 6), direct: here !== (p.z > 0 ? 1 : -1) ? false : true, last: false };
      if (gs !== ps) { gz = riverZ(p.x) + ps * (M.river.half + BANK + t.radius + 1); gx = clamp(p.x, b.x - 60, b.x + 60); }
      return { x: gx, z: gz, last: true };
    }
    if (goalOnBridge && on) return { x: gx, z: gz, direct: true, last: true };
    // 渡り始めたら、向こう岸に出るまで続ける
    if (t.crossing && (p.z * t.crossing > b.half + 2 || (!on && Math.abs(p.z) > b.half + 8))) t.crossing = 0;
    if (!t.crossing) {
      if (on && Math.abs(p.z) < b.half && ps !== gs) t.crossing = gs;
      else if (ps === gs && !(on && goalOnBridge)) return { x: gx, z: gz, last: true };
      else {
        const entry = ps;
        const ez = entry * (b.half + 7);
        if (Math.hypot(dx, p.z - ez) > 6 || (Math.abs(dx) > 2.2 && !on)) return { x: b.x, z: ez, last: false };
        // 向こうから渡っている車両がいる間は、出てくる車両をよけて入口の脇で待つ
        if (B.tanks.some(o => o !== t && !o.dead && !o.gone && o.crossing === entry)) {
          const wx = b.x + (dx >= 0 ? 9 : -9), wz = entry * (b.half + 11);
          return { x: wx, z: wz, wait: Math.hypot(p.x - wx, p.z - wz) < 4, last: false };
        }
        t.crossing = -entry;
      }
    }
    const dir = t.crossing;
    // すぐ前の車両に追いついたら待つ。向かい合ったら、後から入った方は下がる
    let wait = false, back = false;
    for (const o of B.tanks) {
      if (o === t || o.gone) continue;
      const ahead = (o.pos.z - p.z) * dir;
      if (ahead <= 0 || ahead > t.spec.L / 2 + o.spec.L / 2 + 3 || Math.abs(o.pos.x - b.x) > b.width + 0.5 || Math.abs(o.pos.z) > b.half + 6) continue;
      wait = true;
      if (!o.dead && o.crossing === -dir && p.z * dir < 0) back = true;
    }
    return { x: b.x, z: dir * (b.half + 10), direct: on && Math.abs(dx) < 2.4, wait, back, last: false };
  }

  return {
    setup, trees, slow, height, ground, deckY, riverZ, gap, blocked, push, onRoad, roadDist, inBridge, inWater, route, navBuild, demolish,
    reset() { M = null; grid = null; obstacles = []; blown = false; },
    get on() { return !!M; }, get data() { return M; }, get blown() { return blown; }
  };
})();
