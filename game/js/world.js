// 戦車戦 - 戦場（地形・建物・岩・木・水たまり）。高さは height(x,z) の1本だけを全部の処理で使う
window.TK = window.TK || {};

// 戦場の種類は js/field/stages.js、地面などの模様は js/field/textures.js、市街地は js/field/city.js

TK.world = (function () {
  let WIDE = 0;                                                // 縦長の戦場の半分の横幅（0 なら正方形で HALF）
  let HALF = 200;                                              // 戦場の半分の幅。任務によって広げる（generate で決める）
  let stage = TK.STAGES.plain, obstacles = [], trees = [], seed = 1, amp = 6, ph = [0, 0, 0, 0], city = null, clearings = [];
  const WATER = -0.55;                                          // 湿地の水面の高さ

  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  const hm = () => TK.hmap && TK.hmap.on;                      // 史実の固定地図（history/map.js）
  function height(x, z) {
    if (hm()) return TK.hmap.height(x, z);
    let h = Math.sin(x * 0.031 + ph[0]) * Math.cos(z * 0.027 + ph[1]) * amp * 0.62
      + Math.sin((x + z) * 0.017 + ph[2]) * amp * 0.45
      + Math.sin(x * 0.083 - z * 0.061 + ph[3]) * amp * 0.09;
    if (stage.dunes) {                                          // 砂丘: 風下に長く伸びる尾根
      const r = 1 - Math.abs(Math.sin(x * 0.034 + Math.sin(z * 0.016 + ph[1]) * 1.8 + ph[2]));
      h += r * r * amp * 0.75 - amp * 0.25;
    }
    if (stage.marsh) {                                          // 湿地: 平らで、低い所に水がたまる
      h += Math.sin(x * 0.06 + ph[2]) * Math.sin(z * 0.05 + ph[3]) * 1.3 - 0.35;
      if (Math.abs(z) > HALF - 72 && Math.abs(x) < 70) h = Math.max(h, WATER + 0.5);   // 出撃の場所は乾いた地面
      const road = Math.abs(x - (Math.sin(z * 0.011 + ph[0]) * 60 + Math.sin(z * 0.031) * 12));
      if (road < 6) h = Math.max(h, WATER + 0.45 - Math.max(0, road - 3.5) * 0.25);      // 道は水の上に盛る
    }
    if (stage.valley) { const d = Math.abs(x) - valleyHalf(z) - 3; if (d > 0) h += Math.min(d * 1.4, 32); }
    // 丘（8対8の高低差のある戦場）: [x, z, 半径, 高さ]（m）。中心について点対称に、反対側にも同じ丘
    if (stage.hills) for (const [hx, hz, r, top] of stage.hills) for (const s of [1, -1]) { const d = Math.hypot(x - s * hx, z - s * hz); if (d < r) h += top * 0.5 * (1 + Math.cos(Math.PI * d / r)); if (!hx && !hz) break; }
    // 尾根（峡谷の戦場）: [x0, z0, x1, z1, 半幅, 高さ]（m）。線に沿った丘。中心について点対称に、反対側にも同じ尾根（中央をまたぐ線は書かない）
    if (stage.ridges) for (const [x0, z0, x1, z1, r, top] of stage.ridges) for (const s of [1, -1]) {
      const ax = s * x0, az = s * z0, bx = s * (x1 - x0), bz = s * (z1 - z0), u = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))), d = Math.hypot(x - ax - bx * u, z - az - bz * u);
      if (d < r) h += top * 0.5 * (1 + Math.cos(Math.PI * d / r));
    }
    // 沼（泥沼の戦場）: [x, z, 半径, 深さ]（m）。点対称。水につかる所は遅い
    if (stage.bogs) for (const [bx, bz, r, deep] of stage.bogs) for (const s of [1, -1]) { const d = Math.hypot(x - s * bx, z - s * bz); if (d < r) h -= deep * Math.min(1, (r - d) / 7); }
    // 川（橋のある戦場）: 中央を東西に掘る。橋の所は地面のまま
    if (stage.river) { const R = stage.river, d = R.half - Math.abs(z); if (d > 0 && !R.bridges.some(bx => Math.abs(x - bx) < R.bw)) h -= R.depth * Math.min(1, d / 4); }
    const e = Math.max(Math.abs(x), Math.abs(z)) - HALF;        // 戦場の外は山
    if (e > 0) h += Math.min(e * e * 0.012, 45);
    return h;
  }

  // 谷の半分の幅（奥ほど狭い）
  const valleyHalf = z => { const v = stage.valley, k = Math.max(0, Math.min(1, (z - v.z0) / (v.z1 - v.z0))); return v.w0 + (v.w1 - v.w0) * k; };

  // 湿地の水の中は遅くなる（戦車の速さに掛ける）。雪原・砂漠・湿地では、装輪車は道を外れるとさらに遅い
  const slow = (x, z, wheels) => hm() ? TK.hmap.slow(x, z) : ((stage.marsh || stage.bogs) && height(x, z) < WATER + 0.12 ? 0.55 : 1) * (wheels && stage.soft && !onRoad(x, z) ? 0.55 : 1);
  // 道路の上（市街の道・草原と森の土の道）。戦車は路上の速さを出せる
  const onRoad = (x, z) => hm() ? TK.hmap.onRoad(x, z) : pathAt(x, z) || (!!city && city.roads.some(q => Math.abs(q.x - x) < q.hx && Math.abs(q.z - z) < q.hz));
  // 平原・森の土の道（南北にうねる1本）
  const pathAt = (x, z) => stage.paths && Math.abs(x - (Math.sin(z * 0.011 + ph[0]) * 60 + Math.sin(z * 0.031) * 12)) < 3.2;
  // 南北の道の x（車列護衛の道筋）。草原・森は土の道、市街地は大通り、ほかはゆるい曲線
  const pathX = z => stage.paths ? Math.sin(z * 0.011 + ph[0]) * 60 + Math.sin(z * 0.031) * 12 : stage.town ? 0 : Math.sin(z * 0.012 + ph[0]) * 25;

  // 戦場を決める。表示は作らないので、画面なしの試験でも使える
  function generate(key, s, half, map) {
    WIDE = 0;
    if (TK.hmap) TK.hmap.reset();
    stage = TK.STAGES[key]; HALF = stage.town ? 200 : half || 200;      // 市街地は道路が決まっているので広げない
    const area = (HALF / 200) ** 2; seed = (s % 2147483646) + 1; rnd(); rnd();
    amp = stage.amp; ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6];
    obstacles = []; trees = []; city = null; clearings = [];
    if (map) { obstacles = TK.hmap.setup(map); trees = TK.hmap.trees(rnd); HALF = TK.hmap.data.half; return; }
    const spawnClear = (x, z) => Math.abs(z) < HALF - 72 || Math.abs(x) > 70;
    function free(x, z, r) { return obstacles.every(o => Math.abs(o.x - x) > o.hx + r || Math.abs(o.z - z) > o.hz + r); }
    if (stage.town) { city = (stage.cityMap ? TK.cityMaps[stage.cityMap] : TK.city).layout(rnd, HALF); obstacles = city.obstacles; }
    if (stage.clearings) for (let i = 0; i < Math.round(7 * area); i++) clearings.push({ x: (rnd() - 0.5) * 1.5 * HALF, z: (rnd() - 0.5) * 1.1 * HALF, r: 18 + rnd() * 22 });
    clearings.push({ x: 0, z: 50 - HALF, r: 40 }, { x: 0, z: HALF - 50, r: 40 });       // 出撃の場所は木を少なく
    if (stage.longTown) { city = TK.city[stage.longTown.mixed ? 'mixedLayout' : 'longLayout'](rnd, stage.longTown.x, HALF, stage.longTown.cut); obstacles = city.obstacles; }      // 8対8の市街地
    let n = 0, guard = 0;
    while (n < Math.round(stage.rocks * area) && guard++ < 2000 * area) {
      const x = (rnd() - 0.5) * HALF * 1.9, z = (rnd() - 0.5) * HALF * 1.9, r = 1.2 + rnd() * rnd() * 5;
      if (!spawnClear(x, z) || !free(x, z, r + 6)) continue;
      if (stage.soft && Math.abs(x - pathX(z)) < r + 5) continue;              // 雪原・砂漠・湿地の道は岩で塞がない
      obstacles.push({ kind: 'rock', x, z, hx: r, hz: r, h: r * (0.8 + rnd() * 0.5) }); n++;
    }
    const inClearing = (x, z) => clearings.some(c => Math.hypot(x - c.x, z - c.z) < c.r * (stage.clearings ? 1 : 0.4));
    const onRoad = (x, z, r) => city && city.roads.some(q => Math.abs(q.x - x) < q.hx + r && Math.abs(q.z - z) < q.hz + r);
    for (let i = 0; i < Math.round(stage.trees * area); i++) {
      let x = (rnd() - 0.5) * HALF * 2.5, z = (rnd() - 0.5) * HALF * 2.5;
      if (city && city.parks.length && rnd() < 0.7) { const p = city.parks[Math.floor(rnd() * city.parks.length)]; x = p.x + (rnd() - 0.5) * p.hx * 1.6; z = p.z + (rnd() - 0.5) * p.hz * 1.6; }
      const k = 0.7 + rnd() * 0.8;
      // 種類: 0 針葉樹、1 広葉樹（森・市街の公園）、2 枯れ木（湿地）
      const type = stage.dead && rnd() < 0.6 ? 2 : (stage.leaf2 || stage.town) && rnd() < 0.45 ? 1 : 0;
      if (stage.river && Math.abs(z) < stage.river.half + 2) continue;      // 川の中と橋には木を生やさない
      // 8対8の森: 戦場の幅の外（横の壁の向こう）と、司令部の場所には植えない
      if (stage.treeX && (Math.abs(x) > stage.treeX || Math.abs(z) > HALF || Math.hypot(x, Math.abs(z) - 110) < 22)) continue;
      if (stage.bogs && height(x, z) < WATER + 0.2) continue;
      if (free(x, z, 2) && !inClearing(x, z) && !pathAt(x, z) && !onRoad(x, z, 2) && !(stage.marsh && height(x, z) < WATER + 0.2)) trees.push({ x, z, k, type, down: 0 });
    }
    for (const o of obstacles) o.y = height(o.x, o.z) - (o.kind === 'house' ? 1.0 : o.kind === 'shack' || o.kind === 'wall' ? 0.3 : 0.4);
  }

  // 線分が建物・岩に当たる位置（0〜1）。当たらなければ 2
  // hard: 砲弾用（木の家・塀は抜けるので数えない）
  function rayObstacles(a, b, hard) {
    let best = 2;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (const o of obstacles) {
      let t0 = 0, t1 = 1;
      const slab = (p, d, lo, hi) => {
        if (Math.abs(d) < 1e-9) return p >= lo && p <= hi;
        let u = (lo - p) / d, v = (hi - p) / d; if (u > v) { const w = u; u = v; v = w; }
        t0 = Math.max(t0, u); t1 = Math.min(t1, v); return t0 <= t1;
      };
      if (o.moveOnly || (hard && o.soft)) continue;               // moveOnly: 史実の壕（通れないだけ）
      if (o.kind === 'rock' || o.kind === 'rubble') {          // 岩と瓦礫は、押し出し（pushOut）と同じ丸で遮る
        const ex = o.hx * 0.85, ez = o.hz * 0.85, px = (a.x - o.x) / ex, pz = (a.z - o.z) / ez, qx = dx / ex, qz = dz / ez;
        const A = qx * qx + qz * qz, b2 = px * qx + pz * qz, C = px * px + pz * pz - 1;
        if (A > 1e-12) { const D = b2 * b2 - A * C; if (D < 0) continue; t0 = Math.max(0, (-b2 - Math.sqrt(D)) / A); t1 = Math.min(1, (-b2 + Math.sqrt(D)) / A); if (t0 > t1) continue; }
        else if (C > 0) continue;
        if (slab(a.y, dy, o.y, o.y + o.h) && t0 < best) best = t0;
        continue;
      }
      const k = 1;
      if (slab(a.x, dx, o.x - o.hx * k, o.x + o.hx * k) && slab(a.z, dz, o.z - o.hz * k, o.z + o.hz * k) && slab(a.y, dy, o.y, o.y + o.h) && t0 < best) best = t0;
    }
    return best;
  }
  // 地面に当たる位置（0〜1）。当たらなければ 2
  //  near: 撃った車両の位置。そこから 40m 以内は、地面のかすり（0.5m まで）を当てない（見えているのに手前の起伏に当たるのを防ぐ）
  const GRAZE = 0.5, GRAZE_R = 40;
  function rayGround(a, b, near) {
    const len = a.distanceTo(b), n = Math.max(1, Math.ceil(len / 2.5));
    const under = t => { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; return a.y + (b.y - a.y) * t < height(x, z) - (near && Math.hypot(x - near.x, z - near.z) < GRAZE_R ? GRAZE : 0); };
    let prev = 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (under(t)) {
        let lo = prev, hi = t;
        for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (under(m)) hi = m; else lo = m; }
        return hi;
      }
      prev = t;
    }
    return 2;
  }
  // 深い森では立っている木も視線をさえぎる（砲弾は抜ける）
  function rayTrees(a, b) {
    if (!stage.dense) return 2;
    let best = 2;
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
    const mnx = Math.min(a.x, b.x) - 2, mxx = Math.max(a.x, b.x) + 2, mnz = Math.min(a.z, b.z) - 2, mxz = Math.max(a.z, b.z) + 2;
    for (const t of trees) {
      if (t.down || t.type === 2 || t.x < mnx || t.x > mxx || t.z < mnz || t.z > mxz) continue;
      const u = ((t.x - a.x) * dx + (t.z - a.z) * dz) / L2;
      if (u <= 0 || u >= best) continue;
      const px = a.x + dx * u - t.x, pz = a.z + dz * u - t.z, r = 1.1 * t.k;
      if (px * px + pz * pz > r * r) continue;
      const y = a.y + (b.y - a.y) * u, g = height(t.x, t.z);
      if (y > g + 0.8 && y < g + 6 * t.k) best = u;
    }
    return best;
  }
  const rayWorld = (a, b, near) => Math.min(rayObstacles(a, b), rayGround(a, b, near), rayTrees(a, b));
  const rayShell = (a, b, near) => Math.min(rayObstacles(a, b, true), rayGround(a, b, near));
  // 砲弾が通り抜けた木の家・塀を傷める（upto まで）。崩れたら瓦礫にして、通れるようにする。崩れた物を返す
  function pierce(a, b, upto) {
    const out = [];
    for (const o of obstacles.slice()) {
      if (!o.soft) continue;
      const t = rayOne(o, a, b);
      if (t > Math.min(1, upto)) continue;
      if (--o.hp <= 0) { breakIt(o); out.push({ o, t }); }
      else out.push({ o, t, hurt: 1 });
    }
    return out;
  }
  function rayOne(o, a, b) {
    let t0 = 0, t1 = 1;
    const slab = (p, d, lo, hi) => {
      if (Math.abs(d) < 1e-9) return p >= lo && p <= hi;
      let u = (lo - p) / d, v = (hi - p) / d; if (u > v) { const w = u; u = v; v = w; }
      t0 = Math.max(t0, u); t1 = Math.min(t1, v); return t0 <= t1;
    };
    return slab(a.x, b.x - a.x, o.x - o.hx, o.x + o.hx) && slab(a.z, b.z - a.z, o.z - o.hz, o.z + o.hz) && slab(a.y, b.y - a.y, o.y, o.y + o.h) ? t0 : 2;
  }
  function breakIt(o) {
    const i = obstacles.indexOf(o);
    if (i >= 0) obstacles.splice(i, 1);
    o.broken = true;
    if (group) TK.city.wreck(group, o, height, debrisMat);
  }

  // 壊れる遮蔽物を置く・壊す（任務用。見た目は任務の側で作る）
  function addCover(o) { Object.assign(o, { kind: 'cover', y: height(o.x, o.z) - 0.4 }); obstacles.push(o); return o; }
  function removeCover(o) { const i = obstacles.indexOf(o); if (i >= 0) obstacles.splice(i, 1); o.broken = true; }

  // 円が建物・岩にめり込んでいたら押し出す。押したら true
  function pushOut(p, r, giant) {
    let hit = false;
    for (const o of obstacles) {
      if (o.low || o.ghost || giant && GIANT[o.kind]) continue;    // 塀は踏み倒す（crush）。欄干は hmap.push が見る
      if (o.kind === 'rock' || o.kind === 'rubble') {             // 岩と瓦礫は見た目が丸いので、楕円で押し出す（四角の角に引っかからない）
        const ax = o.hx * 0.85 + r, az = o.hz * 0.85 + r, dx = p.x - o.x || 1e-3, dz = p.z - o.z, q = Math.hypot(dx / ax, dz / az);
        if (q < 1) { p.x = o.x + dx / q; p.z = o.z + dz / q; hit = true; }
        continue;
      }
      const k = 1;
      const cx = Math.max(o.x - o.hx * k, Math.min(p.x, o.x + o.hx * k)), cz = Math.max(o.z - o.hz * k, Math.min(p.z, o.z + o.hz * k));
      let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      hit = true;
      if (d < 1e-4) { dx = p.x - o.x; dz = p.z - o.z; d = Math.hypot(dx, dz) || 1; p.x += dx / d * (r + o.hx); p.z += dz / d * (r + o.hz); continue; }
      p.x += dx / d * (r - d); p.z += dz / d * (r - d);
    }
    if (stage.valley) {
      const w = valleyHalf(p.z) - r;
      if (Math.abs(p.x) > w) { p.x = Math.sign(p.x) * w; hit = true; }
      if (p.z > stage.valley.z1 + 5) { p.z = stage.valley.z1 + 5; hit = true; }
    }
    if (hm() && TK.hmap.push(p, r)) hit = true;
    const lim = HALF - 3;
    if (Math.abs(p.x) > lim) { p.x = Math.sign(p.x) * lim; hit = true; }
    if (Math.abs(p.z) > lim) { p.z = Math.sign(p.z) * lim; hit = true; }
    return hit;
  }
  function blocked(x, z, r) {
    if (Math.abs(x) > (WIDE || HALF) - 4 || Math.abs(z) > HALF - 4 || (stage.valley && Math.abs(x) > valleyHalf(z) - r)) return true;
    if (hm() && TK.hmap.blocked(x, z, r)) return true;
    return obstacles.some(o => !o.low && !o.ghost && Math.abs(o.x - x) < o.hx + r && Math.abs(o.z - z) < o.hz + r);
  }
  // (x, z) にいちばん近い、戦車を置ける場所（近い順に輪を広げて探す）。車両を出すときの最後の手段
  //  ok: 追加の条件。合う場所が無ければ、建物に当たらないことを優先する
  function freeSpot(x, z, r, ok) {
    const lim = HALF - 4 - r, fit = v => Math.max(-lim, Math.min(lim, v)), side = (WIDE || HALF) - 4 - r, fitX = v => Math.max(-side, Math.min(side, v));
    let any = null;
    for (let d = 0; d < HALF * 2; d += 4) for (let a = 0; a < 32; a++) {
      const px = fitX(x + Math.sin(a / 16 * Math.PI) * d), pz = fit(z + Math.cos(a / 16 * Math.PI) * d);
      if (blocked(px, pz, r)) continue;
      if (!ok || ok(px, pz)) return [px, pz];
      if (!any) any = [px, pz];
    }
    return any || [fitX(x), fit(z)];
  }

  // 実在の駅前: 狙った場所にいちばん近い広い道（幅8m以上）の上。置けなければ null（ほかの戦場も null）
  function roadSpot(x, z, r, ok) {
    if (!city || !stage.cityMap) return null;
    let best = null, near = 1e9;
    for (const q of city.roads) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (q.hx >= 3.9 && d < near && Math.abs(q.x) < HALF - 4 - r && Math.abs(q.z) < HALF - 4 - r && !blocked(q.x, q.z, r) && (!ok || ok(q.x, q.z))) { near = d; best = [q.x, q.z]; }
    }
    return best;
  }

  // ------------------------------------------------ 表示
  let group = null, treeMesh = null, debrisMat = null;
  // なめらかな乱れ（0〜1）。地面のまだら・草の色むらに使う。戦場ごとに ph でずらす
  const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + ph[0] * 17.3) * 43758.5453; return v - Math.floor(v); };
  function vnoise(x, z) {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }
  const fbm = (x, z) => vnoise(x / 42, z / 42) * 0.55 + vnoise(x / 17 + 31, z / 17 - 7) * 0.3 + vnoise(x / 7 - 13, z / 7 + 5) * 0.15;
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  // 戦場の端の線: これより外へは出られない（keepIn の限り）。地面と水面の起伏に沿わせる
  function borderLine() {
    const lim = HALF - 3, w = 1.2, n = Math.ceil(lim * 2 / 5), pos = [], idx = [];
    for (const [ax, az, dx, dz] of [[-1, -1, 1, 0], [1, -1, 0, 1], [1, 1, -1, 0], [-1, 1, 0, -1]]) {
      const base = pos.length / 3;
      for (let i = 0; i <= n; i++) for (const o of [0, w]) {
        // o: 外側へのずれ。角は外側どうしがつながる
        const t = i / n * 2 * (lim + o) - o, x = ax * (lim + o) + dx * t, z = az * (lim + o) + dz * t;
        pos.push(x, Math.max(height(x, z), WATER) + 0.25, z);
      }
      for (let i = 0; i < n; i++) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: lin(0xffd34d), transparent: true, opacity: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })));
  }
  function build(scene) {
    if (group) {
      scene.remove(group);
      group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
        if (o.isInstancedMesh) o.dispose();
      });
    }
    group = new THREE.Group(); scene.add(group); debrisMat = null;
    borderLine();
    scene.background = new THREE.Color(stage.sky);
    scene.fog = new THREE.Fog(stage.sky, stage.fog[0], stage.fog[1]);
    const size = HALF * 3.4, seg = hm() ? 270 : Math.round(190 * HALF / 200);
    const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
    const p = g.attributes.position, cols = [];
    const lo = lin(stage.low), hi = lin(stage.high), c = new THREE.Color(), dirt = lin(stage.rock), track = lin(stage.track || 0x8a7552), wet = lin(0x3b3f2e), dryCol = lin(stage.marsh ? 0x6e6a48 : stage.ground === 'forest' ? 0x5f5234 : 0x8a8150);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = height(x, z);
      p.setY(i, hm() ? TK.hmap.ground(x, z) : y);                               // 固定地図の地面は橋を含めない（橋は別の形）
      // 大きなまだら（明るい所・暗い所）と、高さによる色の移り変わり
      const n = Math.sin(x * 0.19 + Math.sin(z * 0.13) * 2) * Math.cos(z * 0.23) * 0.5 + 0.5;
      const m = Math.sin(x * 0.043 + ph[1]) * Math.sin(z * 0.037 + ph[2]) * 0.5 + 0.5;
      c.copy(lo).lerp(hi, Math.max(0, Math.min(1, y / (amp * 2 + 1) + 0.35 + (n - 0.5) * 0.6)));
      c.multiplyScalar(0.86 + m * 0.24);
      // 2026-12-25 地面の質感: 数m〜数十mのまだら（濃い所・枯れた所・土が出た所）。市街地は控えめ
      const f = fbm(x, z), dry = vnoise(x / 26 + 50, z / 26 - 30), bare = vnoise(x / 11 + 7, z / 11 + 3), soft = stage.town ? 0.4 : 1;
      c.multiplyScalar(1 + (f - 0.5) * 0.5 * soft);
      if (!stage.snowy && !stage.dunes) c.lerp(dryCol, Math.max(0, dry - 0.5) * 1.1 * soft);
      if (stage.snowy) c.lerp(lin(0xb8c0c8), Math.max(0, dry - 0.62) * 1.4);
      if (stage.dunes) c.multiplyScalar(1 + (dry - 0.5) * 0.18);
      if (!stage.snowy && !stage.dunes && !stage.town && bare > 0.74) c.lerp(track, Math.min(0.55, (bare - 0.74) * 3.5));
      if (pathAt(x, z) && !hm()) c.lerp(track, 0.75);                                     // 土の道
      if (hm()) TK.hmapView.paint(c, x, z, y);
      if (stage.marsh) { const d = height(x, z) - WATER; if (d < 0.6) c.lerp(wet, Math.max(0, Math.min(0.8, (0.6 - d) * 1.3))); }   // 水辺のぬかるみ
      if (stage.snowy && n > 0.82) c.lerp(lin(0x9aa2a8), 0.25);                  // 雪の薄い所
      if (stage.dunes && y > amp * 0.35) c.lerp(lin(0xe2c994), 0.35);           // 砂丘の尾根は明るく
      if (Math.max(Math.abs(x), Math.abs(z)) > HALF + 12) c.lerp(dirt, 0.35);
      const k = 0.94 + Math.random() * 0.12;
      cols.push(c.r * k, c.g * k, c.b * k);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const detail = TK.fieldTex.ground(stage.ground || 'grass');
    detail.repeat.set(size / 8, size / 8);                                         // 地面の細かい模様（約8m四方を繰り返す）
    const gmat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 1 });
    // 模様の繰り返しが見えないよう、約60m四方の大きさでもう1回重ねる
    gmat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec4 sampledDiffuseColor = texture2D( map, vUv );', 'vec4 sampledDiffuseColor = texture2D( map, vUv ) * ( 0.62 + 0.5 * texture2D( map, vUv * 0.137 + 0.31 ).g );'); };
    const ground = new THREE.Mesh(g, gmat);
    ground.receiveShadow = true; group.add(ground);
    if ((stage.marsh || stage.bogs)) {                                             // 湿地の水面
      const w = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2.2, HALF * 2.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: lin(0x46564c), roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.82 }));
      w.position.y = WATER; w.receiveShadow = true; group.add(w);
    }
    if (city) debrisMat = (stage.cityMap ? TK.cityMaps[stage.cityMap] : TK.city).build(group, city, height, lin);
    if (hm()) TK.hmapView.build(group, height, lin);

    const rockMat = new THREE.MeshStandardMaterial({ color: lin(stage.rock), roughness: 1, flatShading: true });
    for (const o of obstacles) {
      if (o.kind !== 'rock') continue;
      const rg = new THREE.DodecahedronGeometry(1, 1);
      const q = rg.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const k = 0.82 + 0.36 * Math.abs(Math.sin(q.getX(i) * 12.9 + q.getY(i) * 78.2 + q.getZ(i) * 37.7));
        q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k);
      }
      rg.computeVertexNormals();
      const mesh = new THREE.Mesh(rg, rockMat);
      mesh.scale.set(o.hx, o.h, o.hz); mesh.position.set(o.x, o.y + 0.2, o.z);
      o.mesh = mesh;
      if (stage.snowy) {                                             // 岩に積もった雪
        const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshStandardMaterial({ color: lin(0xf2f5f8), roughness: 1 }));
        cap.scale.set(0.9, 0.5, 0.9); cap.position.y = 0.55; mesh.add(cap);
      }
      mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
    }
    plants();
    trees3d();
  }

  // 草むら・葦（当たり判定なし）。葉の絵を描いた板を3枚交差させた株を並べる（2026-12-25 三角の板から変更）
  function plants() {
    const tuft = (h, w) => {
      const pos = [], uv = [], nor = [];
      for (let k = 0; k < 3; k++) {
        const a = k * Math.PI / 3, cx = Math.cos(a) * w, cz = Math.sin(a) * w;
        pos.push(-cx, 0, -cz, cx, 0, cz, cx, h, cz, -cx, 0, -cz, cx, h, cz, -cx, h, -cz);
        uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
        for (let i = 0; i < 6; i++) nor.push(0, 1, 0);                // 上向きの法線: 裏表で明るさが変わらない
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      return g;
    };
    const blade = TK.fieldTex.blades();
    const place = (count, geo, color, near) => {
      if (!count) return;
      const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: lin(color).multiplyScalar(1.35), map: blade, alphaTest: 0.45, roughness: 1, side: THREE.DoubleSide }), count);
      let n = 0, guard = 0;
      while (n < count && guard++ < count * 6) {
        const x = (Math.random() - 0.5) * HALF * 2, z = (Math.random() - 0.5) * HALF * 2;
        if (near && !near(x, z)) continue;
        if (stage.marsh && !near && height(x, z) < WATER + 0.05) continue;
        if (city && city.roads.some(q => Math.abs(q.x - x) < q.hx + 1 && Math.abs(q.z - z) < q.hz + 1)) continue;
        if (obstacles.some(o => Math.abs(o.x - x) < o.hx && Math.abs(o.z - z) < o.hz)) continue;
        if (hm() && (TK.hmap.inWater(x, z, -2) || TK.hmap.roadDist(x, z) < 0.5)) continue;
        const k = 0.6 + Math.random() * 0.8;
        _m.compose(_p.set(x, height(x, z) - 0.05, z), _q.setFromAxisAngle(_ax.set(0, 1, 0), Math.random() * 6), _s.set(k, k * (0.8 + Math.random() * 0.5), k));
        m.setColorAt(n, _c.setScalar(1.0 + fbm(x, z) * 0.5 + Math.random() * 0.15));
        m.setMatrixAt(n++, _m);
      }
      m.count = n; m.frustumCulled = false; group.add(m);
    };
    place(Math.round((stage.grass || 0) * (HALF / 200) ** 2), tuft(0.85, 0.55), stage.snowy ? 0x8f9478 : stage.marsh ? 0x6f7a3e : stage.town ? 0x55603a : 0x4c6030);
    if (stage.reeds) place(Math.round(stage.reeds * (HALF / 200) ** 2), tuft(2.2, 0.45), 0x9a9a58, (x, z) => { const d = height(x, z) - WATER; return d > -0.3 && d < 0.5; });
  }

  // 木: 種類ごとに幹と葉を1つの形にまとめ、色は頂点に持たせる（2026-12-25 作り直し: 針葉樹は段になった枝、広葉樹は葉の塊を重ねる）
  function treeGeo(list) {               // list: [形, 色(THREE.Color), 色の付け方(任意)] をつなげて1つの形にする
    const pos = [], nor = [], col = [];
    for (const [g0, color, paint] of list) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
        const c = paint ? paint(color.clone(), p.getX(i), p.getY(i), p.getZ(i), n.getY(i)) : color; col.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  function lumpy(g, k, seedN) {          // 頂点を少しずつずらして、きれいすぎる形を崩す
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + k * Math.sin(x * 12.9 + y * 7.3 + z * 9.1 + seedN * 3.7);
      p.setXYZ(i, x * r, y * (1 + (r - 1) * 0.5), z * r);
    }
    return g;
  }
  function trees3d() {
    treeMesh = null;
    if (!trees.length) return;
    const leaf = lin(stage.leaf || 0x3d5a26), leaf2 = lin(stage.leaf2 || 0x4f6a30), bark = lin(0x4a3526), deadC = lin(0x5a5048), snowC = lin(0xf2f5f8);
    const shade = (lo, hi) => (c, x, y, z, ny) => c.multiplyScalar(lo + (hi - lo) * Math.max(0, Math.min(1, ny * 0.5 + 0.5)));   // 下向きの面は暗く
    // 針葉樹: 幹と4段の枝（上ほど小さく明るい）。雪原では上向きの面に雪
    const conifer = [[new THREE.CylinderGeometry(0.12, 0.3, 3.2, 7).translate(0, 1.6, 0), bark, shade(0.6, 1.1)]];
    for (let k = 0; k < 4; k++) {
      const r = 2.0 - k * 0.42, h = 2.3 - k * 0.2, y = 2.0 + k * 1.05 + h / 2;
      const g = lumpy(new THREE.ConeGeometry(r, h, 10, 2).rotateY(k * 0.7), 0.1, k).translate(0, y, 0);
      conifer.push([g, leaf.clone().multiplyScalar(0.78 + k * 0.1), (c, x, yy, z, ny) => {
        c.multiplyScalar(0.55 + 0.6 * Math.max(0, Math.min(1, (yy - (y - h / 2)) / h + 0.2)));      // 枝の段の下側は影で暗く
        return stage.snowy && ny > 0.3 && (yy - (y - h / 2)) / h > 0.35 ? c.lerp(snowC, 0.6) : c;      // 段の上側だけ雪
      }]);
    }
    // 広葉樹: 幹・太い枝と、ゆがんだ葉の塊を5つ
    const broad = [[new THREE.CylinderGeometry(0.17, 0.36, 3.0, 7).translate(0, 1.5, 0), bark, shade(0.6, 1.1)],
      [new THREE.CylinderGeometry(0.06, 0.13, 1.8, 5).rotateZ(0.8).translate(0.6, 2.9, 0), bark],
      [new THREE.CylinderGeometry(0.06, 0.13, 1.6, 5).rotateZ(-0.7).rotateY(1.9).translate(-0.3, 2.9, 0.5), bark]];
    [[0, 4.3, 0, 1.75], [1.2, 3.7, 0.4, 1.25], [-1.1, 3.8, -0.3, 1.35], [0.2, 3.6, -1.2, 1.2], [-0.3, 5.1, 0.5, 1.15]].forEach(([x, y, z, r], k) => {
      broad.push([lumpy(new THREE.IcosahedronGeometry(r, 1), 0.16, k).scale(1, 0.82, 1).translate(x, y, z), leaf2.clone().multiplyScalar(0.85 + (k % 3) * 0.1), (c, px, py, pz, ny) => c.multiplyScalar(0.55 + 0.6 * Math.max(0, Math.min(1, (py - y) / r * 0.5 + 0.6)))]);
    });
    // 枯れ木: 幹と枝3本
    const dead = [[new THREE.CylinderGeometry(0.08, 0.3, 4.2, 6).translate(0, 2.1, 0), deadC, shade(0.65, 1.05)],
      [new THREE.CylinderGeometry(0.04, 0.1, 1.8, 4).rotateZ(0.9).translate(0.6, 3, 0), deadC],
      [new THREE.CylinderGeometry(0.03, 0.08, 1.4, 4).rotateZ(-0.8).rotateY(2.2).translate(-0.3, 2.4, -0.4), deadC],
      [new THREE.CylinderGeometry(0.03, 0.07, 1.1, 4).rotateZ(0.6).rotateY(4.1).translate(-0.2, 3.6, 0.3), deadC]];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
    const geos = [conifer, broad, dead].map(treeGeo);
    const count = [0, 0, 0];
    for (const t of trees) t.idx = count[t.type || 0]++;
    treeMesh = geos.map((geo, type) => {
      if (!count[type]) return [];
      const m = new THREE.InstancedMesh(geo, mat, count[type]); m.castShadow = true; m.frustumCulled = false; group.add(m);
      for (let i = 0; i < count[type]; i++) { const k = 0.82 + Math.random() * 0.3; m.setColorAt(i, _c.setRGB(k * (0.96 + Math.random() * 0.08), k, k * 0.94)); }   // 1本ずつ色むら
      return [m];
    });
    for (let i = 0; i < trees.length; i++) placeTree(i);
  }
  const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _ax = new THREE.Vector3();
  function placeTree(i) {
    if (!treeMesh) return;
    const t = trees[i];
    _q.setFromAxisAngle(_ax.set(Math.cos(t.dir || 0), 0, -Math.sin(t.dir || 0)), t.down * 1.45);
    _m.compose(_p.set(t.x, height(t.x, t.z) - 0.1, t.z), _q, _s.set(t.k, t.k, t.k));
    for (const m of treeMesh[t.type || 0]) { m.setMatrixAt(t.idx, _m); m.instanceMatrix.needsUpdate = true; }
  }
  // 戦車が当たった木は倒れ、塀は崩れる
  //  heavy（超重戦車）: 建物・生け垣・石垣のほかの、岩・瓦礫・木の小屋・塀も潰す（見た目を消せるものだけ）
  const HEAVY = { rock: 1, rubble: 1, shack: 1, wall: 1 };
  // 自分で乗るラーテが乗り越える物（史実の固定地図の家・生け垣・塀・残骸・壕。弾と視線はそのまま止める）
  const GIANT = { house: 1, hedge: 1, stonewall: 1, wreck: 1, ditch: 1 };
  function crush(x, z, r, dir, heavy) {
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      if (!t.down && Math.abs(t.x - x) < r && Math.abs(t.z - z) < r) { t.down = 1; t.dir = dir; placeTree(i); }
    }
    for (const o of obstacles.slice()) {
      const big = heavy && HEAVY[o.kind] && o.mesh, reach = big ? r + 0.3 : r * 0.8;       // 押し出しより少し手前で潰す
      if ((o.low || big) && Math.abs(o.x - x) < o.hx + reach && Math.abs(o.z - z) < o.hz + reach) breakIt(o);
    }
  }

  // 線路を敷く帯（z の前後 w）から岩や木を取り除く。generate のあと、build の前に呼ぶ（乱数は使わないので他の配置は変わらない）
  function clearBand(z, w) {
    obstacles = obstacles.filter(o => Math.abs(o.z - z) > o.hz + w);
    trees = trees.filter(t => Math.abs(t.z - z) > w + 1);
  }

  return { freeSpot, addCover, removeCover, breakIt, clearBand, get HALF() { return HALF; }, get WIDE() { return WIDE || HALF; }, setWide: v => { WIDE = v || 0; }, WATER, generate, build, height, slow, onRoad, pathX, roadSpot, rayObstacles, rayGround, rayWorld, rayShell, rayTrees, pierce, pushOut, blocked, freeSpot, crush, get stage() { return stage; }, get obstacles() { return obstacles; } };
})();
