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
      uv.setY(i, uv.getY(i) * L / Wd);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, matCache);
    m.receiveShadow = true;
    return m;
  }

  function build(group, data, height, lin) {
    const T = TK.fieldTex;
    const roadMat = new THREE.MeshStandardMaterial({ map: T.road(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const walkTex = T.sidewalk();
    const walkMat = new THREE.MeshStandardMaterial({ map: walkTex, color: 0x83807a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    // 歩道: 街区のまわりに幅3.5mの帯（内側は土のまま）
    const band = (cx, cz, hx, hz) => {
      const g = new THREE.PlaneGeometry(hx * 2, hz * 2, Math.max(1, Math.ceil(hx / 4)), Math.max(1, Math.ceil(hz / 4))).rotateX(-Math.PI / 2);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, height(x, z) + 0.06, z); uv.setXY(i, x / 4, z / 4); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, walkMat); m.receiveShadow = true; group.add(m);
    };
    const B = 3.5;
    for (const w of data.walks) {
      band(w.x, w.z - w.hz + B / 2, w.hx, B / 2); band(w.x, w.z + w.hz - B / 2, w.hx, B / 2);
      band(w.x - w.hx + B / 2, w.z, B / 2, w.hz - B); band(w.x + w.hx - B / 2, w.z, B / 2, w.hz - B);
    }
    for (const r of data.roads) group.add(strip(r, height, 0.1, null, roadMat));

    const walls = {}, mats = new Map();
    const mat = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
    const roofMat = mat('roof', () => new THREE.MeshStandardMaterial({ color: lin(0x5e5c58), roughness: 1 }));
    const planks = T.planks(), shackRoof = mat('sroof', () => new THREE.MeshStandardMaterial({ color: lin(0x6a4a38), roughness: 0.9, flatShading: true }));
    const debris = mat('debris', () => new THREE.MeshStandardMaterial({ color: lin(0x77726a), roughness: 1, flatShading: true }));
    for (const o of data.obstacles) {
      let m;
      if (o.kind === 'house') {
        walls[o.style] = walls[o.style] || T.wall(o.style);
        const bg = new THREE.BoxGeometry(o.hx * 2, o.h, o.hz * 2);
        const uv = bg.attributes.uv, nr = bg.attributes.normal;
        for (let i = 0; i < uv.count; i++) {
          const w = Math.abs(nr.getX(i)) > 0.5 ? o.hz * 2 : o.hx * 2;
          if (Math.abs(nr.getY(i)) > 0.5) uv.setXY(i, 0.02, 0.02); else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(w / 3.4)), uv.getY(i) * Math.max(1, Math.round(o.h / 3.2)));
        }
        const wm = new THREE.MeshStandardMaterial({ color: lin(o.ruin ? 0x8c8780 : o.c), map: walls[o.style], roughness: 0.95 });
        m = new THREE.Mesh(bg, [wm, wm, roofMat, roofMat, wm, wm]);
        m.position.set(o.x, o.y + o.h / 2, o.z);
        if (!o.ruin) {                                       // 屋上の縁と設備
          const par = new THREE.Mesh(new THREE.BoxGeometry(o.hx * 2 + 0.3, 0.6, o.hz * 2 + 0.3), wm);
          par.position.y = o.h / 2 + 0.1; m.add(par);
          const ac = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.2), roofMat);
          ac.position.set(o.hx * 0.4, o.h / 2 + 0.6, -o.hz * 0.3); m.add(ac);
        } else {                                             // 崩れた上の階: ぎざぎざの壁の残り
          for (let k = 0; k < 5; k++) {
            const s = 0.8 + Math.random() * 1.6;
            const sh = new THREE.Mesh(new THREE.BoxGeometry(s, 1 + Math.random() * 2.5, 0.5), wm);
            const side = k % 2 ? 1 : -1;
            sh.position.set((Math.random() - 0.5) * o.hx * 1.6, o.h / 2 + 0.6, side * (o.hz - 0.25)); m.add(sh);
          }
        }
      } else if (o.kind === 'shack') {
        const wm = mat('shack' + o.c, () => new THREE.MeshStandardMaterial({ color: lin(o.c), map: planks, roughness: 0.9 }));
        m = new THREE.Mesh(new THREE.BoxGeometry(o.hx * 2, o.h, o.hz * 2), wm);
        m.position.set(o.x, o.y + o.h / 2, o.z);
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1, 1, 4, 1).rotateY(Math.PI / 4), shackRoof);
        roof.scale.set(o.hx * 2 * 0.78, 1.8, o.hz * 2 * 0.78); roof.position.y = o.h / 2 + 0.9; m.add(roof);
      } else if (o.kind === 'wall') {
        m = new THREE.Mesh(new THREE.BoxGeometry(o.hx * 2, o.h, o.hz * 2), mat('wall', () => new THREE.MeshStandardMaterial({ color: lin(o.c), roughness: 1 })));
        m.position.set(o.x, o.y + o.h / 2, o.z);
      } else if (o.kind === 'rubble') {
        m = new THREE.Group(); m.position.set(o.x, o.y, o.z);
        for (let k = 0; k < 9; k++) {
          const s = 0.6 + Math.random() * 1.3;
          const b = new THREE.Mesh(k % 3 ? new THREE.DodecahedronGeometry(s) : new THREE.BoxGeometry(s * 2, s * 0.5, s), debris);
          b.position.set((Math.random() - 0.5) * o.hx * 1.4, s * 0.3 + Math.random() * o.h * 0.5, (Math.random() - 0.5) * o.hz * 1.4);
          b.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); b.castShadow = true; m.add(b);
        }
      } else continue;
      m.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
      o.mesh = m; group.add(m);
    }
    return debris;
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

  return { layout, build, wreck };
})();
