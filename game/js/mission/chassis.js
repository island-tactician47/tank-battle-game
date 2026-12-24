// 戦車戦 - 40面の陸上大和の車台（履帯・骨組み）の形
//  大和の模型と同じ材質（塗装の色・汚れ・さび: ship.js の material）を使い、部品を1つの形にまとめて描く
//  座標は艦と同じ（前方 +X、上 +Y、右舷 +Z、y=0 が喫水線）。単位は倍率を掛けた後の m
window.TK = window.TK || {};

TK.chassis = (function () {
  const V3 = THREE.Vector3;
  // 材質: [名前, 色 r,g,b（大和の高品質版と同じ）, 粗さ, 金属, 汚れ, さび]
  const MATS = [
    ['grey', 0.125, 0.135, 0.148, 0.5, 0.15, 0.75, 0.35], ['grey_dark', 0.09, 0.1, 0.115, 0.55, 0.2, 0.6, 0.3],
    ['deck_steel', 0.07, 0.075, 0.085, 0.75, 0.1, 0.8, 0.5], ['dark', 0.014, 0.014, 0.016, 0.5, 0.4, 0.3, 0.3],
    ['steel', 0.16, 0.17, 0.18, 0.35, 0.8, 0.5, 0.25], ['track', 0.035, 0.032, 0.03, 0.6, 0.5, 0.8, 0.8],
    ['weak', 0.17, 0.07, 0.028, 0.6, 0.2, 0.7, 0.45]
  ];
  const M = {}; MATS.forEach((m, i) => { M[m[0]] = i; });

  // ---- 部品を集めて1つの形にする
  function builder() {
    const pos = [], nor = [], mat = [], ao = [];
    const q = new THREE.Quaternion(), mm = new THREE.Matrix4(), one = new V3(1, 1, 1), e = new THREE.Euler(), n = new V3(), p = new V3();
    const cache = {};
    const geo = (key, make) => cache[key] || (cache[key] = (g => (g.index ? g.toNonIndexed() : g))(make()));
    let low = -6;                                                   // 地面の高さ（下ほど暗くする）
    function put(g, m, x, y, z, rx, ry, rz, sx, sy, sz) {
      mm.compose(p.set(x, y, z), q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)), one.set(sx || 1, sy || 1, sz || 1));
      const nm = new THREE.Matrix3().getNormalMatrix(mm), P = g.attributes.position, N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i).applyMatrix4(mm); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        pos.push(p.x * 100, p.y * 100, p.z * 100); nor.push(n.x, n.y, n.z); mat.push(M[m]);
        const h = Math.max(0, Math.min(1, (p.y - low) / 5));
        ao.push(Math.max(0.2, (0.45 + 0.55 * h) * (n.y < -0.5 ? 0.6 : 1)));
      }
    }
    const api = {
      set low(v) { low = v; },
      box(m, x, y, z, w, h, d, rx, ry, rz) { put(geo('box', () => new THREE.BoxGeometry(1, 1, 1)), m, x, y, z, rx, ry, rz, w, h, d); },
      // 軸が z（車輪の向き）の円柱
      disc(m, x, y, z, r, d, seg) { seg = seg || 20; put(geo('c' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg)), m, x, y, z, Math.PI / 2, 0, 0, r, d, r); },
      // 2点を結ぶ丸棒（配管・手すり・支柱）
      rod(m, a, b, r, seg) {
        seg = seg || 6;
        const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
        e.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
        put(geo('c' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg)), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, e.x, e.y, e.z, r, len, r);
      },
      ring(m, x, y, z, r, tube) { put(geo('t' + (tube / r).toFixed(2), () => new THREE.TorusGeometry(1, tube / r, 6, 24)), m, x, y, z, 0, 0, 0, r, r, r); },
      bolt(m, x, y, z, r) { put(geo('bolt', () => new THREE.CylinderGeometry(1, 1, 1, 6)), m, x, y, z, Math.PI / 2, 0, 0, r, r * 0.9, r); },
      // 手すり: 点の列に沿って支柱と2段の横棒
      rail(points, h) {
        for (let i = 0; i + 1 < points.length; i++) {
          const a = points[i], b = points[i + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), k = Math.max(1, Math.round(len / 1.6));
          for (let j = 0; j <= k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, z = a[2] + (b[2] - a[2]) * j / k; api.rod('grey_dark', [x, a[1], z], [x, a[1] + h, z], 0.045, 5); }
          for (const f of [1, 0.55]) api.rod('grey_dark', [a[0], a[1] + h * f, a[2]], [b[0], b[1] + h * f, b[2]], 0.035, 5);
        }
      },
      ladder(x, y0, y1, z, w) {
        for (const s of [-w / 2, w / 2]) api.rod('grey_dark', [x + s, y0, z], [x + s, y1, z], 0.06, 5);
        for (let y = y0 + 0.2; y < y1; y += 0.34) api.rod('steel', [x - w / 2, y, z], [x + w / 2, y, z], 0.03, 4);
      },
      finish() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 1));
        g.setAttribute('aAo', new THREE.Float32BufferAttribute(ao, 1));
        g.computeBoundingSphere();
        return g;
      }
    };
    return api;
  }

  // ---- 履帯の車台1組。中心が原点、y は地面が 0、+Z が外側
  function crawler(len, w, h, dead) {
    const b = builder(); b.low = 0;
    const r = h * 0.3, R = r + 0.42, straight = len - 2 * R, outer = w / 2;
    // 履板: 板・2本の滑り止め・中央の案内歯・両端の連結ピン
    const step = 0.92, links = [];
    for (let x = step / 2; x < straight; x += step) { links.push([-straight / 2 + x, 0.24, 0]); links.push([straight / 2 - x, 2 * R - 0.24, Math.PI]); }
    const na = Math.round(Math.PI * R / step);
    for (let i = 0; i < na; i++) {
      const a = Math.PI * (i + 0.5) / na, rr = R - 0.24;
      links.push([straight / 2 + Math.sin(a) * rr, R - Math.cos(a) * rr, a]); links.push([-straight / 2 - Math.sin(a) * rr, R + Math.cos(a) * rr, a + Math.PI]);
    }
    for (const [x, y, a] of links) {
      if (dead && y > R * 0.6) continue;                            // 壊れた履帯は上側が外れている
      const c = Math.cos(a), s = Math.sin(a), at = (dx, dy) => [x + c * dx - s * dy, y + s * dx + c * dy];
      b.box('track', x, y, 0, step * 0.84, 0.22, w, 0, 0, a);
      for (const dx of [-0.2, 0.2]) { const [px, py] = at(dx, -0.17); b.box('track', px, py, 0, 0.14, 0.14, w * 0.96, 0, 0, a); }
      const [gx, gy] = at(0, 0.26); b.box('dark', gx, gy, 0, 0.3, 0.3, 0.34, 0, 0, a);
      const [px, py] = at(step / 2, 0); for (const z of [-outer - 0.06, outer + 0.06]) b.disc('steel', px, py, z, 0.13, 0.16, 8);
    }
    // 両端の起動輪（歯・輪・腕・ボルト）
    for (const sx of [-1, 1]) {
      const cx = sx * straight / 2;
      for (const z of [-w * 0.3, w * 0.3]) {
        b.ring('grey_dark', cx, R, z, r * 0.94, 0.2);
        for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; b.box('steel', cx + Math.cos(a) * r, R + Math.sin(a) * r, z, 0.42, 0.24, 0.36, 0, 0, a); }
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.box('grey_dark', cx + Math.cos(a) * r * 0.5, R + Math.sin(a) * r * 0.5, z, r, 0.28, 0.24, 0, 0, a); }
        b.disc('grey', cx, R, z, r * 0.3, 0.6, 18);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.bolt('steel', cx + Math.cos(a) * r * 0.22, R + Math.sin(a) * r * 0.22, z + Math.sign(z) * 0.34, 0.08); }
      }
      b.disc('steel', cx, R, 0, r * 0.14, w * 0.9, 12);
      // 端の泥よけ
      for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.3; b.box('grey', cx + sx * Math.sin(a) * (R + 0.35), R + Math.cos(a) * (R + 0.35), 0, 0.14, 0.72, w * 1.04, 0, 0, sx * -(a - Math.PI / 2)); }
    }
    // 転輪（2輪ずつ天秤で支え、油圧の筒で枠につなぐ）
    const wr = r * 0.62, n = Math.max(2, Math.floor((straight - 2 * r - 1) / (wr * 2.15)) & ~1), span = straight - 2 * r - 2 * wr - 0.3;
    for (let i = 0; i < n; i++) {
      const x = -span / 2 + span * i / (n - 1), y = wr + 0.42;
      for (const z of [-w * 0.3, w * 0.3]) {
        b.disc('dark', x, y, z, wr, 0.5, 24); b.ring('steel', x, y, z + Math.sign(z) * 0.27, wr * 0.86, 0.09);
        b.disc('grey_dark', x, y, z + Math.sign(z) * 0.3, wr * 0.55, 0.14, 20); b.disc('grey', x, y, z + Math.sign(z) * 0.42, wr * 0.24, 0.16, 12);
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; b.bolt('steel', x + Math.cos(a) * wr * 0.4, y + Math.sin(a) * wr * 0.4, z + Math.sign(z) * 0.4, 0.07); }
      }
      b.disc('steel', x, y, 0, 0.18, w * 0.8, 10);
    }
    for (let i = 0; i + 1 < n; i += 2) {
      const x0 = -span / 2 + span * i / (n - 1), x1 = -span / 2 + span * (i + 1) / (n - 1), mid = (x0 + x1) / 2;
      for (const z of [-w * 0.44, w * 0.44]) {
        b.rod('grey_dark', [x0, wr + 0.42, z], [mid, wr + 1.15, z], 0.17, 8); b.rod('grey_dark', [x1, wr + 0.42, z], [mid, wr + 1.15, z], 0.17, 8);
        b.disc('steel', mid, wr + 1.15, z, 0.27, 0.3, 12);
        b.rod('grey', [mid, wr + 1.15, z], [mid, h * 0.56, z], 0.3, 12); b.rod('steel', [mid, h * 0.56, z], [mid, h * 0.74, z], 0.18, 10);
      }
    }
    for (let i = -2; i <= 2; i++) for (const z of [-w * 0.3, w * 0.3]) b.disc('steel', i * straight / 6, 2 * R - 0.75, z, 0.32, 0.4, 14);
    // 側枠: 上下の縁、縦の補強、肉抜きの穴、鋲の列
    const fl = straight * 0.94, fy = h * 0.74, fh = h * 0.24;
    for (const s of [-1, 1]) {
      const z = s * w * 0.5;
      b.box('grey', 0, fy, z, fl, fh, 0.16);
      for (const dy of [-fh / 2, fh / 2]) {
        b.box('grey', 0, fy + dy, z + s * 0.14, fl + 0.3, 0.14, 0.42);
        for (let x = -fl / 2 + 0.2; x < fl / 2; x += 0.45) b.bolt('steel', x, fy + dy - Math.sign(dy) * 0.2, z + s * 0.11, 0.055);
      }
      for (let x = -fl / 2; x <= fl / 2 + 0.01; x += fl / 9) b.box('grey_dark', x, fy, z + s * 0.17, 0.18, fh, 0.2);
      for (let k = 0; k < 9; k += 2) { const x = -fl / 2 + fl * (k + 0.5) / 9; b.disc('dark', x, fy, z + s * 0.09, fh * 0.27, 0.04, 20); b.ring('grey_dark', x, fy, z + s * 0.12, fh * 0.29, 0.07); }
      b.rod('steel', [-fl / 2, fy - fh * 0.75, z + s * 0.2], [fl / 2, fy - fh * 0.75, z + s * 0.2], 0.08, 8);
      for (let x = -fl / 2 + 1; x < fl / 2; x += 3.2) b.box('dark', x, fy - fh * 0.62, z + s * 0.16, 0.14, 0.36, 0.12);
    }
    // 上の足場・道具箱・手すり・はしご
    const top = fy + fh / 2 + 0.12;
    b.box('deck_steel', 0, top, 0, fl, 0.14, w + 0.9);
    b.rail([[-fl / 2, top, w / 2 + 0.4], [fl / 2, top, w / 2 + 0.4]], 1.05);
    for (const [x, lx, ly] of [[-fl * 0.36, 2.2, 0.7], [-fl * 0.08, 1.2, 0.95], [fl * 0.34, 2.8, 0.6]]) {
      b.box('grey', x, top + ly / 2, w * 0.1, lx, ly, w * 0.34); b.box('grey_dark', x, top + ly + 0.04, w * 0.1, lx + 0.1, 0.08, w * 0.36);
      for (const dx of [-lx / 4, lx / 4]) b.box('dark', x + dx, top + ly * 0.55, w * 0.275, 0.12, 0.08, 0.05);
    }
    b.ladder(fl * 0.46, 0.7, top + 1.05, w / 2 + 0.55, 0.6); b.ladder(-fl * 0.2, 0.7, top, w / 2 + 0.55, 0.6);
    // 艦を支える旋回台
    for (const x of [-len * 0.24, len * 0.24]) {
      b.rod('grey_dark', [x, fy, 0], [x, h * 1.05, 0], w * 0.2, 20);
      b.rod('grey', [x, top, 0], [x, top + 0.2, 0], w * 0.3, 24); b.rod('steel', [x, h * 0.92, 0], [x, h * 1.02, 0], w * 0.24, 24);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.rod('steel', [x + Math.cos(a) * w * 0.26, top + 0.2, Math.sin(a) * w * 0.26], [x + Math.cos(a) * w * 0.26, top + 0.34, Math.sin(a) * w * 0.26], 0.09, 6); }
      for (const s of [-1, 1]) b.rod('grey', [x + s * 1.9, top, w * 0.3], [x + s * 0.4, h * 0.98, w * 0.12], 0.16, 8);
    }
    if (dead) {                                                     // 外れた履帯が地面に伸びる
      for (let i = 0; i < 24; i++) { const x = len * 0.1 + i * 0.95, z = outer + 0.6 + Math.sin(i * 0.5) * 0.7; b.box('track', x, 0.14, z, 0.8, 0.22, w * 0.8, 0, -Math.cos(i * 0.5) * 0.35, Math.sin(i * 2.3) * 0.06); }
    }
    return b.finish();
  }

  // ---- 艦の下の骨組みと、切り口の縁の回廊
  function frame(S, TH) {
    const b = builder(); b.low = -TH;
    const k = v => v * S;
    // 喫水線の輪郭（x, 半幅）
    const line = [[-130, 10], [-110, 13.5], [-70, 18.2], [-20, 19], [40, 18.6], [60, 16], [80, 11.5], [100, 7.5], [122, 3]].map(([x, z]) => [k(x), k(z)]);
    for (const s of [-1, 1]) {
      for (let i = 0; i + 1 < line.length; i++) {
        const [x0, z0] = line[i], [x1, z1] = line[i + 1], dx = x1 - x0, dz = (z1 - z0) * s, len = Math.hypot(dx, dz), a = -Math.atan2(dz, dx);
        const mx = (x0 + x1) / 2, mz = s * (z0 + z1) / 2;
        // 切り口を覆う装甲の帯と、その上の回廊
        b.box('grey', mx, -0.25, mz, len + 0.15, 1.35, 0.55, 0, a, 0);
        b.box('grey_dark', mx, -0.95, mz, len + 0.2, 0.16, 0.85, 0, a, 0);
        b.box('deck_steel', mx, 0.5, mz + s * 0.45, len + 0.15, 0.12, 1.1, 0, a, 0);
        b.rail([[x0, 0.55, s * z0 + s * 0.9], [x1, 0.55, s * z1 + s * 0.9]], 0.95);
        const n = Math.round(len / 1.1);
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n, x = x0 + dx * t, z = s * (z0 + (z1 - z0) * t) + s * 0.3;
          for (const y of [0.18, -0.68]) b.bolt('steel', x, y, z, 0.07);
          if (j % 3 === 0) { b.box('grey_dark', x, -0.25, z, 0.14, 1.3, 0.1); b.rod('grey_dark', [x, -1.0, z - s * 0.2], [x, -1.9, z - s * 1.5], 0.11, 6); }
        }
      }
      // 縦の大きなトラス桁
      const z = s * k(10), y0 = -TH * 0.62, y1 = -0.9;
      for (const y of [y0, y1]) b.box('grey_dark', k(-8), y, z, k(212), 0.42, 0.55);
      for (let x = k(-112); x < k(96); x += 3.4) {
        b.rod('grey_dark', [x, y0, z], [x, y1, z], 0.17, 8);
        b.rod('grey_dark', [x, y0, z], [x + 1.7, y1, z], 0.12, 6); b.rod('grey_dark', [x + 1.7, y1, z], [x + 3.4, y0, z], 0.12, 6);
        for (const y of [y0, y1]) { b.box('grey', x, y, z + s * 0.3, 0.75, 0.62, 0.08); for (const dx of [-0.22, 0.22]) b.bolt('steel', x + dx, y, z + s * 0.36, 0.07); }
      }
      // 桁に沿う太い配管
      b.rod('steel', [k(-108), y0 + 0.75, z + s * 0.75], [k(90), y0 + 0.75, z + s * 0.75], 0.3, 12);
      b.rod('grey', [k(-100), y0 + 1.5, z + s * 0.6], [k(80), y0 + 1.5, z + s * 0.6], 0.18, 10);
      for (let x = k(-104); x < k(88); x += 5.6) { b.rod('dark', [x, y0 + 0.75, z + s * 0.75], [x + 0.35, y0 + 0.75, z + s * 0.75], 0.4, 12); b.box('grey_dark', x + 1.6, y0 + 0.4, z + s * 0.5, 0.16, 0.45, 0.7); }
    }
    // 左右をつなぐ梁と筋交い
    for (const xx of [-105, -70, -35, 0, 35, 70, 92]) {
      const x = k(xx);
      b.box('grey_dark', x, -1.15, 0, 0.8, 0.5, k(24)); b.box('grey_dark', x, -TH * 0.6, 0, 0.5, 0.4, k(21));
      b.rod('grey', [x, -TH * 0.6, -k(10)], [x, -1.15, k(10)], 0.16, 8); b.rod('grey', [x, -TH * 0.6, k(10)], [x, -1.15, -k(10)], 0.16, 8);
    }
    b.box('dark', k(-12), -0.55, 0, k(196), 0.3, k(17));            // 艦底の板

    return b.finish();
  }

  function build(d, S, TH) {
    const g = new THREE.Group(), mat = TK.ship.material({ mats: MATS }), units = new Map(), made = {};
    const mesh = geo => { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(0.01); m.castShadow = m.receiveShadow = true; return m; };
    for (const q of d.parts.filter(p => p.kind === 'track')) {
      const [a, c] = q.box, len = c[0] - a[0], w = (c[2] - a[2]) * 0.72;
      const ok = made.ok || (made.ok = crawler(len, w, TH, false)), broken = made.broken || (made.broken = crawler(len, w, TH, true));
      const pair = [mesh(ok), mesh(broken)];
      for (const u of pair) { u.position.set(q.x, -TH, q.side * Math.abs(a[2] + c[2]) / 2); if (q.side < 0) u.scale.z = -0.01; g.add(u); }
      pair[1].visible = false; units.set(q, { ok: pair[0], broken: pair[1] });
    }
    g.add(mesh(frame(S, TH)));
    return { g, units };
  }

  return { build };
})();
