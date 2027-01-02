// 戦車戦 - 架空の市街地。道路の碁盤目と街区、ビル（砲弾を止める）・木の家（砲弾が抜け、2発で崩れる）・塀（戦車で踏み倒せる）・瓦礫の山
//  layout は形だけ（画面なしの試験でも使う）、build は表示
window.TK = window.TK || {};

TK.city = (function () {
  // 道路: x が一定の通り（南北）と、z が一定の通り（東西）。真ん中の2本は大通り
  const NS = [[-120, 12], [-60, 12], [0, 18], [60, 12], [120, 12]];
  const EW = [[-100, 12], [-50, 12], [0, 16], [50, 12], [100, 12]];
  const ZMAX = 128;                         // これより外（|z|>128）の中央は出撃の広場なので空ける
  const COLORS = { office: [0xa6a5a0, 0x989ca0, 0xaaa496], flat: [0xb6aea0, 0xaaa49a, 0xa29c92], brick: [0xd8d2cc, 0xc6beb6] };   // くすんだ色（2026-12-23 暗めに）

  function layout(rnd, HALF) {
    const obstacles = [], roads = [], parks = [], walks = [];
    for (const [x, w] of NS) roads.push({ x, z: 0, hx: w / 2, hz: HALF - 4, dir: 'z' });
    for (const [z, w] of EW) roads.push({ x: 0, z, hx: HALF - 4, hz: w / 2, dir: 'x' });
    // 街区の境目
    const xs = [-HALF + 4].concat(...NS.map(([x, w]) => [x - w / 2, x + w / 2]), [HALF - 4]);
    const zs = [-ZMAX].concat(...EW.map(([z, w]) => [z - w / 2, z + w / 2]), [ZMAX]);
    for (let i = 0; i < xs.length; i += 2) for (let j = 0; j < zs.length; j += 2) {
      const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1];
      walks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 });
      block(rnd, x0 + 3, x1 - 3, z0 + 3, z1 - 3, obstacles, parks);
    }
    // 出撃の広場の外側（|z|>128 で |x|>70）にも低い建物と瓦礫を少し
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
      const x = sx * (90 + rnd() * 95), z = sz * (140 + rnd() * 50);
      if (rnd() < 0.5) obstacles.push(shack(rnd, x, z)); else obstacles.push(rubble(rnd, x, z));
    }
    return { obstacles, roads, parks, walks };
  }

  // 8対8の縦長の市街地（半分の幅 X、半分の長さ H）。ビルと瓦礫と道路だけ（木の家と塀は無し）。点対称
  function longLayout(rnd, X, H) {
    const obstacles = [], roads = [], walks = [], ns = [[-112, 18], [-56, 16], [0, 20], [56, 16], [112, 18]], ew = [-225, -168, -112, -56, 0, 56, 112, 168, 225], EW_W = 16;
    for (const [x, w] of ns) roads.push({ x, z: 0, hx: w / 2, hz: H - 4, dir: 'z' });
    for (const z of ew) roads.push({ x: 0, z, hx: X - 2, hz: EW_W / 2, dir: 'x' });
    const xs = [-X + 2].concat(...ns.map(([x, w]) => [x - w / 2, x + w / 2]), [X - 2]);
    for (let i = 0; i < xs.length; i += 2) for (let j = 0; j + 1 < ew.length; j++) {
      const x0 = xs[i], x1 = xs[i + 1], z0 = ew[j] + EW_W / 2, z1 = ew[j + 1] - EW_W / 2;
      walks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 });
      if (z0 >= 0) continue;                                      // 北半分は南の写し
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2 - 3, hz = (z1 - z0) / 2 - 3;
      if (hx < 3 || hz < 3) continue;
      const add = o => obstacles.push(o, Object.assign({}, o, { x: -o.x, z: -o.z }));
      const kind = ['office', 'flat', 'brick'][Math.floor(rnd() * 3)], ruin = rnd() < 0.2, floors = ruin ? 2 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * (kind === 'office' ? 6 : 4));
      add({ kind: 'house', style: kind, ruin, x: cx, z: cz, hx, hz, h: floors * 3.2 + 0.6, c: COLORS[kind][Math.floor(rnd() * COLORS[kind].length)] });
      if (ruin) add(rubble(rnd, cx + (rnd() - 0.5) * hx, cz + (rnd() < 0.5 ? -1 : 1) * (hz + 1.5)));
    }
    return { obstacles, roads, parks: [], walks };
  }

  // 8対8の街その2: 中央の大通り（34m）と広い東西の通り（28・30m）＝遠くから撃てる道。その間は食い違う路地（11m）と中央の広場＝出会い頭の道
  function mixedLayout(rnd, X, H, cut) {
    const obstacles = [], roads = [], walks = [];
    const EW = [[-232, 16], [-180, 11], [-128, 28], [-68, 11], [0, 30]];                 // 南半分の東西の通り
    const LANES = [[-112, -62, 70, 118], [-130, -82, -45, 100], [-104, -56, 52, 128], [-125, -75, 62, 105]];      // 列ごとの路地の位置（食い違い）
    const both = (list, o) => list.push(o, Object.assign({}, o, { x: -o.x, z: -o.z }));
    roads.push({ x: 0, z: 0, hx: 17, hz: H - 4, dir: 'z' });
    for (const [z, w] of EW) { const r = { x: 0, z, hx: X - 2, hz: w / 2, dir: 'x' }; if (z) both(roads, r); else roads.push(r); }
    LANES.forEach((lanes, j) => {
      const [za, wa] = EW[j], [zb, wb] = EW[j + 1], z0 = za + wa / 2, z1 = zb - wb / 2;
      for (const x of lanes) both(roads, { x, z: (za + zb) / 2, hx: 5.5, hz: (zb - za) / 2, dir: 'z' });
      const edges = [-X + 2, -17, 17, X - 2].concat(...lanes.map(x => [x - 5.5, x + 5.5])).sort((a, b) => a - b);
      for (let i = 0; i < edges.length; i += 2) {
        let x0 = edges[i], x1 = edges[i + 1];
        if (j === LANES.length - 1) { if (x0 >= 17) x0 = Math.max(x0, 42); if (x1 <= -17) x1 = Math.min(x1, -42); }      // 中央の広場
        if (x1 - x0 < 8) continue;
        both(walks, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 });
        const n = x1 - x0 > 40 ? 2 : 1, w = (x1 - x0 - 3) / n;
        for (let k = 0; k < n; k++) {
          const kind = ['office', 'flat', 'brick'][Math.floor(rnd() * 3)], ruin = rnd() < 0.15, floors = ruin ? 2 : 2 + Math.floor(rnd() * (kind === 'office' ? 6 : 3));
          both(obstacles, { kind: 'house', style: kind, ruin, x: x0 + 1.5 + w * (k + 0.5), z: (z0 + z1) / 2, hx: w / 2, hz: (z1 - z0) / 2 - 1.5, h: floors * 3.2 + 0.6, c: COLORS[kind][Math.floor(rnd() * COLORS[kind].length)] });
        }
      }
    });
    if (cut) both(obstacles, { kind: 'house', style: 'brick', x: 0, z: -158, hx: 17, hz: 14, h: 10.2, c: COLORS.brick[0] });      // 大通りを区切る（脇の路地を使わせる）
    // 広場には瓦礫の遮蔽物
    both(obstacles, rubble(rnd, 27, -38)); both(obstacles, rubble(rnd, -30, -22));
    return { obstacles, roads, parks: [], walks };
  }

  // 1つの街区を 2×2 の区画に分け、路地（4m）を残して埋める。4割ほどの区画は空き地・公園・木の家
  function block(rnd, x0, x1, z0, z1, out, parks) {
    const w = x1 - x0, d = z1 - z0;
    if (w < 8 || d < 8) return;
    const nx = w > 34 ? 2 : 1, nz = d > 30 ? 2 : 1, gap = 4;
    const lw = (w - gap * (nx - 1)) / nx, ld = (d - gap * (nz - 1)) / nz;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const cx = x0 + lw / 2 + a * (lw + gap), cz = z0 + ld / 2 + b * (ld + gap), r = rnd();
      if (r < 0.52) {                                        // ビル
        const kind = ['office', 'flat', 'brick'][Math.floor(rnd() * 3)];
        const hx = lw / 2 * (0.75 + rnd() * 0.25), hz = ld / 2 * (0.75 + rnd() * 0.25);
        const ruin = rnd() < 0.3;
        const floors = ruin ? 1 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * (kind === 'office' ? 7 : 4));
        const col = COLORS[kind][Math.floor(rnd() * COLORS[kind].length)];
        out.push({ kind: 'house', style: kind, ruin, x: cx, z: cz, hx, hz, h: floors * 3.2 + (ruin ? rnd() * 1.5 : 0.6), c: col });
        if (ruin) out.push(rubble(rnd, cx + (rnd() < 0.5 ? -1 : 1) * (hx + 2.5), cz + (rnd() - 0.5) * hz));
      } else if (r < 0.72) {                                 // 木の家が2〜3軒と塀
        const n = 2 + Math.floor(rnd() * 2);
        for (let k = 0; k < n; k++) out.push(shack(rnd, cx + (rnd() - 0.5) * (lw - 9), cz + (rnd() - 0.5) * (ld - 9)));
        out.push(wall(rnd, cx, cz + (rnd() < 0.5 ? -1 : 1) * (ld / 2 - 0.5), lw * 0.8, 'x'));
      } else if (r < 0.86) {                                 // 空き地と瓦礫
        const n = 1 + Math.floor(rnd() * 3);
        for (let k = 0; k < n; k++) out.push(rubble(rnd, cx + (rnd() - 0.5) * (lw - 6), cz + (rnd() - 0.5) * (ld - 6)));
        if (rnd() < 0.6) out.push(wall(rnd, cx + (rnd() < 0.5 ? -1 : 1) * (lw / 2 - 0.5), cz, ld * 0.7, 'z'));
      } else parks.push({ x: cx, z: cz, hx: lw / 2, hz: ld / 2 });   // 公園（木を植える）
    }
  }
  function shack(rnd, x, z) {
    const hx = 3 + rnd() * 1.6, hz = 2.8 + rnd() * 1.6;
    return { kind: 'shack', soft: 1, hp: 2, x, z, hx, hz, h: 3.4 + rnd() * 0.8, c: [0xc8c0b4, 0xb8ae9e, 0xa89e90][Math.floor(rnd() * 3)] };
  }
  function wall(rnd, x, z, len, dir) {
    return { kind: 'wall', soft: 1, hp: 1, low: 1, x, z, hx: dir === 'x' ? len / 2 : 0.25, hz: dir === 'x' ? 0.25 : len / 2, h: 1.7, c: 0x8e8a82 };
  }
  function rubble(rnd, x, z) {
    const r = 2.2 + rnd() * 2.2;
    return { kind: 'rubble', x, z, hx: r, hz: r * (0.7 + rnd() * 0.5), h: 1.4 + rnd() * 1.4 };
  }

  // ------------------------------------------------ 表示
  function strip(r, height, lift, tex, matCache) {
    // 地面に沿う薄い板（道路・歩道）。長い方向に4mごとに区切る
    const L = r.dir === 'x' ? r.hx * 2 : r.hz * 2, Wd = r.dir === 'x' ? r.hz * 2 : r.hx * 2;
    const n = Math.max(1, Math.round(L / 4));
    const g = new THREE.PlaneGeometry(Wd, L, 2, n).rotateX(-Math.PI / 2);
    if (r.dir === 'x') g.rotateY(Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + r.x, z = p.getZ(i) + r.z;
      p.setXYZ(i, x, height(x, z) + lift, z);
      uv.setY(i, uv.getY(i) * L / Wd / (tex || 1));                   // tex: 模様の縦が横の何倍か
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, matCache);
    m.receiveShadow = true;
    return m;
  }

  function build(group, data, height, lin) {
    const T = TK.fieldTex;
    const roadMat = new THREE.MeshStandardMaterial({ map: T.roadLong(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const walkTex = T.sidewalk();
    const walkMat = new THREE.MeshStandardMaterial({ map: walkTex, color: 0x83807a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const G = TK.fieldGround, batch = new Map();                  // 道路と歩道は材質ごとに1つの形にまとめる
    G.grounded(roadMat); G.grounded(walkMat);
    const flats = (m, g) => { if (!batch.has(m)) batch.set(m, []); batch.get(m).push({ g }); };
    const put = (m, mesh) => flats(m, mesh.geometry);
    // 歩道: 街区のまわりに幅3.5mの帯（内側は土のまま）
    const band = (cx, cz, hx, hz) => {
      const g = new THREE.PlaneGeometry(hx * 2, hz * 2, Math.max(1, Math.ceil(hx / 4)), Math.max(1, Math.ceil(hz / 4))).rotateX(-Math.PI / 2);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, height(x, z) + 0.02, z); uv.setXY(i, x / 4, z / 4); }
      g.computeVertexNormals();
      flats(walkMat, g);
    };
    const B = 3.5;
    for (const w of data.walks) {
      band(w.x, w.z - w.hz + B / 2, w.hx, B / 2); band(w.x, w.z + w.hz - B / 2, w.hx, B / 2);
      band(w.x - w.hx + B / 2, w.z, B / 2, w.hz - B); band(w.x + w.hx - B / 2, w.z, B / 2, w.hz - B);
    }
    // 縁石: 歩道の道路側の端に、少し高い石の帯
    for (const w of data.walks) for (const [cx, cz, hx, hz] of [[w.x, w.z - w.hz, w.hx, 0.16], [w.x, w.z + w.hz, w.hx, 0.16], [w.x - w.hx, w.z, 0.16, w.hz], [w.x + w.hx, w.z, 0.16, w.hz]]) {
      const g = new THREE.BoxGeometry(hx * 2, 0.22, hz * 2, Math.max(1, Math.ceil(hx / 3)), 1, Math.max(1, Math.ceil(hz / 3))), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, y = p.getY(i), z = p.getZ(i) + cz; p.setXYZ(i, x, height(x, z) + 0.03 + y, z); uv.setXY(i, x / 4 + y, z / 4 + y); }
      flats(walkMat, g);
    }
    const up = data.lift || 0;
    for (const r of data.roads) put(roadMat, strip(r, height, 0.025 + up, 4, roadMat));
    // 交差点は専用の模様: 中は線なし、手前の4方向に横断歩道
    const plate = (map, units) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: units, polygonOffsetUnits: units });
    const crossMat = G.grounded(plate(T.crossing(), -4)), zebraMat = G.grounded(plate(T.zebra(), -5)), CW = 3;
    for (const a of data.roads.filter(r => r.dir === 'z')) for (const b of data.roads.filter(r => r.dir === 'x')) {
      if (Math.abs(a.x - b.x) > b.hx || Math.abs(b.z - a.z) > a.hz) continue;
      put(crossMat, strip({ dir: 'z', x: a.x, z: b.z, hx: a.hx, hz: b.hz }, height, 0.035 + up, null, crossMat));
      for (const s of [-1, 1]) {
        const z = b.z + s * (b.hz + CW / 2 + 0.4), x = a.x + s * (a.hx + CW / 2 + 0.4);
        if (Math.abs(z - a.z) < a.hz) put(zebraMat, strip({ dir: 'z', x: a.x, z, hx: a.hx, hz: CW / 2 }, height, 0.045 + up, null, zebraMat));
        if (Math.abs(x - b.x) < b.hx) put(zebraMat, strip({ dir: 'x', x, z: b.z, hx: CW / 2, hz: b.hz }, height, 0.045 + up, null, zebraMat));
      }
    }

    for (const [m, list] of batch) { const mesh = new THREE.Mesh(G.merge(list), m); mesh.receiveShadow = true; group.add(mesh); }

    // 建物・小屋・塀・瓦礫は、1つにつき1つの形（描画1回）。壊せるように物ごとに分ける
    const mats = new Map();
    const mat = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
    const std = (map, more) => G.shaded(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, map, roughness: 0.95 }, more)));
    const debris = mat('debris', () => new THREE.MeshStandardMaterial({ color: lin(0x77726a), roughness: 1, flatShading: true }));   // 壊れたあとの破片（wreck）
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
    const at = (x, y, z, rx, ry, rz) => M4.clone().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), S);
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const BASE = { office: 0xc4c4c0, flat: 0xccc6ba, brick: 0x96705e }, PLANK = 0x80664e;
    // 模様の無い所に色を出すときは、模様の地の色で割っておく
    const over = (c, base) => { const t = lin(c), b = lin(base); return t.setRGB(t.r / b.r, t.g / b.g, t.b / b.b); };
    const H = (o, k) => G.hash(Math.round(o.x * 7), Math.round(o.z * 7), k);
    for (const o of data.obstacles) {
      const parts = []; let m = null;
      const W2 = o.hx * 2, D2 = o.hz * 2, hh = o.h / 2;
      if (o.kind === 'house') {
        const base = BASE[o.style] || 0xcccccc, wall = lin(o.ruin ? 0x8c8780 : o.c);
        const plain = (g, c, x, y, z, rx, ry, rz) => parts.push({ g, c: over(c, base), m: at(x, y, z, rx, ry, rz), uv: [0.02, 0.985] });
        const bg = box(W2, o.h, D2), uv = bg.attributes.uv, nr = bg.attributes.normal;
        for (let i = 0; i < uv.count; i++) {
          const w = Math.abs(nr.getX(i)) > 0.5 ? D2 : W2;
          if (Math.abs(nr.getY(i)) > 0.5) uv.setXY(i, 0.02, 0.985); else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(w / 3.4)), uv.getY(i) * Math.max(1, Math.round(o.h / 3.2)));
        }
        parts.push({ g: bg, c: wall, eave: o.ruin ? undefined : hh });
        plain(box(W2 - 0.2, 0.06, D2 - 0.2), 0x55534e, 0, hh + 0.02, 0);
        plain(box(W2 + 0.3, 1.1, D2 + 0.3), 0x6c675e, 0, -hh + 0.95, 0);                    // 腰の石積み
        const floors = Math.max(1, Math.round(o.h / 3.2)), step = o.h / floors;
        for (let f = 1; f < floors; f++) plain(box(W2 + 0.24, 0.2, D2 + 0.24), 0xb4afa2, 0, -hh + step * f, 0);       // 階ごとの帯
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) plain(box(0.5, o.h, 0.5), 0x97928a, sx * (o.hx - 0.16), 0, sz * (o.hz - 0.16));    // 角の柱
        for (const sz of [-1, 1]) {                                                       // 出入口
          const x = (H(o, sz + 3) - 0.5) * o.hx;
          plain(box(1.9, 2.5, 0.12), 0x2a241e, x, -hh + 2.2, sz * (o.hz + 0.12)); plain(box(2.4, 0.18, 0.5), 0x8a857a, x, -hh + 3.55, sz * (o.hz + 0.15));
        }
        plain(box(0.14, o.h - 0.4, 0.14), 0x3e3c38, o.hx - 0.7, 0, o.hz + 0.1);            // 雨どい
        if (!o.ruin) {                                       // 屋上の縁と設備
          for (const s of [-1, 1]) { plain(box(W2 + 0.4, 0.6, 0.3), 0xa49e92, 0, hh + 0.3, s * (o.hz - 0.02)); plain(box(0.3, 0.6, D2 - 0.2), 0xa49e92, s * (o.hx - 0.02), hh + 0.3, 0); }
          plain(box(1.6, 1.1, 1.2), 0x6e6c68, o.hx * 0.4, hh + 0.6, -o.hz * 0.3);
          if (W2 > 9 && D2 > 9) { plain(box(3, 2.2, 3), 0x807a70, -o.hx * 0.45, hh + 1.1, o.hz * 0.35); plain(box(3.3, 0.15, 3.3), 0x4e4c48, -o.hx * 0.45, hh + 2.27, o.hz * 0.35); }
          if (H(o, 9) < 0.45) { plain(new THREE.CylinderGeometry(0.8, 0.8, 1.5, 10), 0x8a7a62, o.hx * 0.25, hh + 1.3, o.hz * 0.4); plain(new THREE.ConeGeometry(0.9, 0.5, 10), 0x55504a, o.hx * 0.25, hh + 2.3, o.hz * 0.4); }
        } else {                                             // 崩れた上の階: ぎざぎざの壁の残りと、突き出た鉄骨
          for (let k = 0; k < 9; k++) {
            const s = 0.8 + H(o, k + 20) * 1.8, side = k % 2 ? 1 : -1, t = 1 + H(o, k + 40) * 2.5, along = H(o, k + 60) - 0.5;
            const g = box(k < 6 ? s : 0.4, t, k < 6 ? 0.4 : s);
            parts.push({ g, c: wall, m: at(k < 6 ? along * (W2 - s) : side * (o.hx - 0.2), hh + t / 2 - 0.1, k < 6 ? side * (o.hz - 0.2) : along * (D2 - s)), uv: [0.02, 0.985] });
            if (k < 5) plain(box(0.07, 1.6 + H(o, k), 0.07), 0x3a2e26, along * W2 * 0.8, hh + 0.6, side * (o.hz - 0.7), 0.5 * along, 0, along);
          }
        }
        // 窓台（模様の窓の下端に合わせる）。壁の凹凸になる
        const cols = w => Math.max(1, Math.round(w / 3.4)), office = o.style === 'office', sillY = office ? 86 : 84, span = office ? 110 / 128 : 70 / 128;
        const face = (side, along, y, out, w, h, d, c) => {          // side: 0=+z 1=-z 2=+x 3=-x。along は面の中央からの横、out は壁から出る量
          const sg = side % 2 ? -1 : 1;
          if (side < 2) plain(box(w, h, d), c, along, y, sg * (o.hz + out)); else plain(box(d, h, w), c, sg * (o.hx + out), y, along);
        };
        for (let side = 0; side < 4 && !data.plain; side++) {        // data.plain: 建物が多い地図は飾りを省く
          const w = side < 2 ? W2 : D2, n = cols(w), cell = w / n;
          for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
            const along = -w / 2 + (i + 0.5) * cell, y = -hh + f * step + step * (1 - sillY / 128);
            if (o.ruin && f === floors - 1) continue;
            if (f) face(side, along, y - 0.05, 0.08, cell * span, 0.1, 0.16, 0xb6b0a0);
            const k = H(o, side * 97 + f * 13 + i + 100);
            if (f && o.style === 'flat' && side < 2) {                // 集合住宅のベランダ（2階から上）
              face(side, along, y - 0.55, 0.28, cell * 0.82, 0.14, 0.56, 0xa8a296);
              face(side, along, y + 0.22, 0.52, cell * 0.82, 0.07, 0.07, 0x5a5650);
              for (let q = -2; q <= 2; q++) face(side, along + q * cell * 0.19, y - 0.14, 0.52, 0.05, 0.72, 0.05, 0x5a5650);
              if (k < 0.3) face(side, along + cell * 0.2, y - 0.2, 0.3, 0.7, 0.55, 0.3, 0xc8c6be);
            } else if (f && k < 0.16) { face(side, along + cell * 0.3, y - 0.45, 0.19, 0.75, 0.55, 0.36, 0xcac8c0); face(side, along + cell * 0.3, y - 0.45, 0.39, 0.34, 0.34, 0.04, 0x55534e); }      // 室外機
          }
        }
        for (const sz of data.plain ? [] : [-1, 1]) {                 // 出入口の枠・ひさし・看板
          const x = (H(o, sz + 3) - 0.5) * o.hx, side = sz > 0 ? 0 : 1;
          for (const s of [-1, 1]) face(side, x + s * 1.05, -hh + 2.2, 0.14, 0.14, 2.6, 0.14, 0x6a645a);
          face(side, x, -hh + 1.1, 0.14, 0.08, 0.5, 0.1, 0xb0a070);
          const tint = [0x8a3a30, 0x2e5a6a, 0x5a6a34, 0x7a6030][Math.floor(H(o, sz + 7) * 4)];
          if (H(o, sz + 11) < 0.45) face(side, x, -hh + 3.0, 0.4, 2.8, 0.1, 0.8, tint);                      // 布のひさし
          else if (H(o, sz + 13) < 0.6) { face(side, x, -hh + 4.05, 0.16, 3.2, 0.66, 0.1, tint); face(side, x, -hh + 4.05, 0.23, 2.6, 0.18, 0.04, 0xd8d2c0); }      // 看板
        }
        if (!o.ruin && !data.plain) {                                // 屋上の配管と柱
          plain(box(W2 * 0.5, 0.16, 0.16), 0x55585a, -o.hx * 0.1, hh + 0.14, -o.hz * 0.62);
          plain(box(0.07, 2.4, 0.07), 0x44443f, o.hx * 0.62, hh + 1.2, o.hz * 0.6); plain(box(0.9, 0.05, 0.05), 0x44443f, o.hx * 0.62, hh + 2.2, o.hz * 0.6); plain(box(0.6, 0.05, 0.05), 0x44443f, o.hx * 0.62, hh + 1.8, o.hz * 0.6);
        }
        for (const q of parts) q.ao = [-hh + 1, 2.2];                  // 根元の暗がり
        m = new THREE.Mesh(G.merge(parts), mat('h_' + o.style, () => std(T.wall(o.style))));
        m.position.set(o.x, o.y + hh, o.z);
      } else if (o.kind === 'shack') {
        const plain = (g, c, x, y, z, rx, ry, rz) => parts.push({ g, c: over(c, PLANK), m: at(x, y, z, rx, ry, rz), uv: [0.02, 0.985] });
        parts.push({ g: box(W2, o.h, D2), c: lin(o.c), eave: hh });
        const roof = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(W2 * 0.78, 1.8, D2 * 0.78).translate(0, hh + 0.9, 0);
        parts.push({ g: roof, c: over(0x6a4a38, PLANK), flat: true, uv: [0.02, 0.985] });
        plain(box(W2 * 1.1, 0.12, D2 * 1.1), 0x3e2e22, 0, hh + 0.02, 0);                                      // 軒
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) plain(box(0.26, o.h, 0.26), 0x4e3c2a, sx * o.hx, 0, sz * o.hz);
        plain(box(W2 + 0.16, 0.5, D2 + 0.16), 0x6a655c, 0, -hh + 0.4, 0);
        plain(box(1.1, 2.1, 0.1), 0x34261a, o.hx * 0.4, -hh + 1.5, o.hz + 0.06);
        plain(box(0.45, 1.3, 0.45), 0x6e4a3a, -o.hx * 0.35, hh + 1.3, -o.hz * 0.2);                          // 煙突
        for (const q of parts) q.ao = [-hh + 0.3, 1.2];
        m = new THREE.Mesh(G.merge(parts), mat('shack', () => std(T.planks(), { roughness: 0.9 })));
        m.position.set(o.x, o.y + hh, o.z);
      } else if (o.kind === 'wall') {
        const c = lin(o.c), long = W2 > D2, L = long ? W2 : D2, n = Math.max(2, Math.round(L / 1.1));
        parts.push({ g: box(W2 - 0.06, o.h - 0.16, D2 - 0.06), c: c.clone().multiplyScalar(0.8), m: at(0, -0.08, 0) });
        for (let i = 0; i < n; i++) {                                      // 笠石（少しずつ色と高さが違う）
          const t = (i + 0.5) / n * L - L / 2, k = 0.85 + H(o, i) * 0.35;
          parts.push({ g: box(long ? L / n - 0.05 : W2 + 0.14, 0.17 + H(o, i + 30) * 0.08, long ? D2 + 0.14 : L / n - 0.05), c: c.clone().multiplyScalar(k), m: at(long ? t : 0, hh - 0.06, long ? 0 : t) });
        }
        for (const s of [-1, 1]) { parts.push({ g: box(0.7, o.h + 0.2, 0.7), c, m: at(long ? s * (o.hx - 0.3) : 0, 0.1, long ? 0 : s * (o.hz - 0.3)) }); parts.push({ g: box(0.86, 0.16, 0.86), c: c.clone().multiplyScalar(1.15), m: at(long ? s * (o.hx - 0.3) : 0, hh + 0.28, long ? 0 : s * (o.hz - 0.3)) }); }
        const thick = long ? D2 : W2, strip2 = (t, y, len, h, extra, k) => parts.push({ g: box(long ? len : thick + extra, h, long ? thick + extra : len), c: c.clone().multiplyScalar(k), m: at(long ? t : 0, y, long ? 0 : t) });
        strip2(0, -hh + 0.16, L, 0.32, 0.22, 0.55);                                                       // 根元の土台
        for (let t = -L / 2 + 2.6; t < L / 2 - 1.6; t += 2.6) strip2(t, -0.14, 0.3, o.h - 0.28, 0.26, 0.92);      // 控え柱
        for (let t = -L / 2 + 1.3, i = 0; t < L / 2 - 1; t += 1.3, i++) strip2(t, -hh + 0.55, 0.14, 0.1, 0.02, 0.28);      // 水抜き穴
        for (let i = 0; i < 3; i++) strip2((H(o, i + 60) - 0.5) * (L - 1.4), (H(o, i + 70) - 0.5) * o.h * 0.5, 0.2 + H(o, i + 80) * 0.5, 0.12 + H(o, i + 90) * 0.3, 0.015, 0.6);      // 欠け
        for (const q of parts) q.ao = [-hh + 0.3, 0.9];
        m = new THREE.Mesh(G.merge(parts), mat('wall', () => std(T.concrete())));
        m.position.set(o.x, o.y + hh, o.z);
      } else if (o.kind === 'rubble') {
        const tone = [0x77726a, 0x8a5e48, 0x66625c, 0x8c867a];
        for (let k = 0; k < 26; k++) {
          const big = k < 9, s = big ? 0.6 + Math.random() * 1.3 : 0.18 + Math.random() * 0.35;
          const g = k % 3 ? new THREE.DodecahedronGeometry(s) : box(s * 2, s * 0.5, s);
          const spread = big ? 1.4 : 2.3, x = (Math.random() - 0.5) * o.hx * spread, z = (Math.random() - 0.5) * o.hz * spread;
          const y = big ? s * 0.3 + Math.random() * o.h * 0.5 : height(o.x + x, o.z + z) - o.y + s * 0.3;
          parts.push({ g, c: lin(tone[k % 4]), flat: true, m: at(x, y, z, Math.random() * 3, Math.random() * 3, Math.random() * 3) });
        }
        for (let k = 0; k < 4; k++) parts.push({ g: box(0.09, 2.2, 0.09), c: lin(0x46342a), m: at((Math.random() - 0.5) * o.hx, o.h * 0.5, (Math.random() - 0.5) * o.hz, Math.random() - 0.5, 0, Math.random() - 0.5) });
        m = new THREE.Mesh(G.merge(parts), mat('pile', () => std(T.concrete(), { roughness: 1 })));
        m.position.set(o.x, o.y, o.z);
      } else continue;
      m.castShadow = true; m.receiveShadow = true;
      o.mesh = m; group.add(m);
    }
    if (TK.weather.now === 'night') lights(group, data, height, H);
    return debris;
  }

  // ---- 夜の明かり: 窓と街灯（夜の市街は看板も）。本物の光源は使わず、光って見える板だけ（描画を増やしすぎない）
  //  窓の位置は textures.js の wall の模様（128の座標）に合わせる
  function lights(group, data, height, H) {
    const G = TK.fieldGround, neon = TK.world.stage.night;
    const lin = h => new THREE.Color(h).convertSRGBToLinear();
    const winMat = new THREE.MeshBasicMaterial({ vertexColors: true }), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
    const at = (x, y, z, yaw) => M4.clone().compose(P.set(x, y, z), Q.setFromAxisAngle(UP, yaw || 0), S);
    const tint = [0xffd48a, 0xffc066, 0xffe6b8, 0xbfdcff], SIGN = [0xff4f7a, 0x3fd8ff, 0xffd23a, 0x6dff8a, 0xc27bff];
    for (const o of data.obstacles) {
      if (o.kind !== 'house' || !o.mesh) continue;
      const parts = [], floors = Math.max(1, Math.round(o.h / 3.2)), step = o.h / floors, win = o.style === 'office' ? [14, 22, 100, 64] : [34, 26, 60, 58];
      const faces = [[0, o.hx, o.hz], [Math.PI, o.hx, o.hz], [Math.PI / 2, o.hz, o.hx], [-Math.PI / 2, o.hz, o.hx]];     // 向き・面の半分の幅・中心からの距離
      faces.forEach(([yaw, half, out], k) => {
        const n = Math.max(1, Math.round(half * 2 / 3.4)), w = half * 2 / n, sin = Math.sin(yaw), cos = Math.cos(yaw);
        const put = (s, y, d, bw, bh, c) => parts.push({ g: new THREE.PlaneGeometry(bw, bh), c: lin(c), m: at(sin * d + cos * s, y, cos * d - sin * s, yaw) });
        for (let i = 0; i < n; i++) for (let j = 0; j < floors; j++) {
          if (H(o, k * 997 + i * 31 + j * 7 + 100) > (o.ruin ? 0.04 : 0.27)) continue;
          put(-half + (i + (win[0] + win[2] / 2) / 128) * w, -o.h / 2 + (j + 1 - (win[1] + win[3] / 2) / 128) * step, out + 0.07,
            win[2] / 128 * w * 0.9, win[3] / 128 * step * 0.86, tint[Math.floor(H(o, k + i * 5 + j * 11 + 200) * tint.length)]);
        }
        if (neon && !o.ruin && H(o, k + 300) < 0.4) {       // 看板: 2階の高さに横長の色の板
          const c = SIGN[Math.floor(H(o, k + 320) * SIGN.length)], bw = Math.min(half * 1.5, 2.5 + H(o, k + 340) * 3), y = -o.h / 2 + Math.min(o.h - 0.7, 3.6 + H(o, k + 360) * 1.6);
          put((H(o, k + 380) - 0.5) * (half * 2 - bw), y, out + 0.3, bw, 0.9, c); put((H(o, k + 380) - 0.5) * (half * 2 - bw), y, out + 0.32, bw * 0.8, 0.22, 0xffffff);
        }
      });
      if (parts.length) o.mesh.add(new THREE.Mesh(G.merge(parts), winMat));
    }
    // 街灯: 道の端に28mおき。足元の明かりは地面に重ねる丸
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x2 = c.getContext('2d'), grad = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,196,110,0.55)'); grad.addColorStop(1, 'rgba(255,196,110,0)'); x2.fillStyle = grad; x2.fillRect(0, 0, 64, 64);
    const poles = [], bulbs = [], pools = [];
    for (const r of data.roads) {
      const along = r.dir === 'z', len = along ? r.hz : r.hx, side = (along ? r.hx : r.hz) + 0.6;
      for (let s = -len + 9, i = 0; s < len; s += 28, i++) {
        const e = i % 2 ? 1 : -1, x = along ? r.x + e * side : r.x + s, z = along ? r.z + s : r.z + e * side, y = height(x, z);
        const lx = along ? x - e * 1.1 : x, lz = along ? z : z - e * 1.1;
        poles.push({ g: new THREE.BoxGeometry(0.16, 5.4, 0.16), c: new THREE.Color(0x30343a), m: at(x, y + 2.7, z) });
        poles.push({ g: new THREE.BoxGeometry(along ? 1.2 : 0.1, 0.1, along ? 0.1 : 1.2), c: new THREE.Color(0x30343a), m: at((x + lx) / 2, y + 5.4, (z + lz) / 2) });
        bulbs.push({ g: new THREE.BoxGeometry(0.5, 0.22, 0.5), c: new THREE.Color(0xfff0c8), m: at(lx, y + 5.3, lz) });
        const pool = new THREE.PlaneGeometry(11, 11, 4, 4).rotateX(-Math.PI / 2), q = pool.attributes.position;
        for (let v = 0; v < q.count; v++) q.setXYZ(v, q.getX(v) + lx, height(q.getX(v) + lx, q.getZ(v) + lz) + 0.17, q.getZ(v) + lz);
        pools.push({ g: pool });
      }
    }
    if (!poles.length) return;
    group.add(new THREE.Mesh(G.merge(poles), winMat), new THREE.Mesh(G.merge(bulbs), winMat));
    const tex = new THREE.CanvasTexture(c);
    group.add(new THREE.Mesh(G.merge(pools), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })));
  }

  // 壊れた木の家・塀を瓦礫に置き換える
  function wreck(group, o, height, debris) {
    if (o.mesh) { group.remove(o.mesh); o.mesh.traverse(q => { if (q.geometry) q.geometry.dispose(); }); o.mesh = null; }
    if (!group || !debris) return;
    const n = o.kind === 'wall' ? 4 : 8;
    for (let k = 0; k < n; k++) {
      const s = 0.3 + Math.random() * 0.7;
      const b = new THREE.Mesh(new THREE.BoxGeometry(s * 2.4, s * 0.3, s), debris);
      const x = o.x + (Math.random() - 0.5) * o.hx * 2, z = o.z + (Math.random() - 0.5) * o.hz * 2;
      b.position.set(x, height(x, z) + 0.12, z); b.rotation.set(0, Math.random() * 3, (Math.random() - 0.5) * 0.4);
      b.receiveShadow = true; group.add(b);
    }
  }

  return { mixedLayout, longLayout, layout, block, build, wreck };
})();
