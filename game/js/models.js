// 戦車戦 - 戦車の3Dモデルを寸法表から組み立てる。+z が前、+x が左
window.TK = window.TK || {};

TK.models = (function () {
  const V3 = THREE.Vector3;
  const cache = {};
  const DARK = 0x23241f, RUBBER = 0x2b2b28, STEEL = 0x3b3a34, BLACK = 0x121210, GLASS = 0x26343c;

  // 部品を1つの形にまとめる器。paint=true の頂点だけ迷彩がかかる
  function Bag() { return { pos: [], nor: [], col: [], camo: [] }; }
  const _c = new THREE.Color();
  function add(bag, geo, color, paint) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    _c.setHex(color).convertSRGBToLinear();
    for (let i = 0; i < p.length; i += 3) {
      bag.pos.push(p[i], p[i + 1], p[i + 2]); bag.nor.push(n[i], n[i + 1], n[i + 2]);
      bag.col.push(_c.r, _c.g, _c.b); bag.camo.push(paint ? 1 : 0);
    }
  }
  function finish(bag) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bag.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(bag.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(bag.col, 3));
    g.setAttribute('camo', new THREE.Float32BufferAttribute(bag.camo, 1));
    return g;
  }

  // 同じ頂点数の2つの輪郭を面でつなぐ（平らな面の立体）。凸でも凹でもよい
  function solid(a, b) {
    const n = a.length, pos = [];
    const cen = new V3(); a.concat(b).forEach(p => cen.add(p)); cen.multiplyScalar(1 / (2 * n));
    const e1 = new V3(), e2 = new V3(), m = new V3();
    function tri(p, q, r) { pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z); }
    // 面の向きは立体の中心から外向きにそろえる
    function face(pts) {
      m.set(0, 0, 0); pts.forEach(p => m.add(p)); m.multiplyScalar(1 / pts.length);
      const nrm = new V3();
      for (let i = 0; i < pts.length; i++) nrm.add(e1.copy(pts[i]).sub(m).cross(e2.copy(pts[(i + 1) % pts.length]).sub(m)));
      const flip = nrm.dot(e1.copy(m).sub(cen)) < 0;
      const list = flip ? pts.slice().reverse() : pts;
      const axis = nrm.normalize();
      const u = new V3(1, 0, 0); if (Math.abs(axis.x) > 0.9) u.set(0, 1, 0);
      u.cross(axis).normalize(); const w = new V3().crossVectors(axis, u);
      const flat = list.map(p => new THREE.Vector2(p.dot(u), p.dot(w)));
      for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
        const [i, j, k] = t;
        const c = e1.copy(list[j]).sub(list[i]).cross(e2.copy(list[k]).sub(list[i])).dot(flip ? e2.copy(axis).negate() : axis);
        if (c >= 0) tri(list[i], list[j], list[k]); else tri(list[i], list[k], list[j]);
      }
    }
    face(a.slice()); face(b.slice());
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([a[i], a[j], b[j], b[i]]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }
  // 上から見た輪郭 [x,z] を y0→y1 に立ち上げる。top は上面の輪郭（省略時は縮めたもの）
  function loftY(plan, y0, y1, sx, sz, dz) {
    sx = sx === undefined ? 1 : sx; sz = sz === undefined ? sx : sz; dz = dz || 0;
    return solid(plan.map(p => new V3(p[0], y0, p[1])), plan.map(p => new V3(p[0] * sx, y1, p[1] * sz + dz)));
  }
  // 横から見た輪郭 [z,y] を幅 x0→x1 に押し出す
  function sideX(prof, x0, x1) {
    return solid(prof.map(p => new V3(x0, p[1], p[0])), prof.map(p => new V3(x1, p[1], p[0])));
  }
  function box(w, h, d, x, y, z, rx, ry, rz) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)));
    return g.translate(x, y, z);
  }
  // axis: 'x' 'y' 'z'
  function cyl(r0, r1, len, axis, x, y, z, seg) {
    const g = new THREE.CylinderGeometry(r1, r0, len, seg || 12);
    if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    return g.translate(x, y, z);
  }
  // 丸い砲塔：回転体を前後左右に引き伸ばす
  function dome(prof, rx, rz, y, z, seg) {
    const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg || 20);
    g.scale(rx, 1, rz); g.computeVertexNormals();
    return g.translate(0, y, z);
  }
  const mirror = half => half.concat(half.slice().reverse().filter(p => p[0] !== 0).map(p => [-p[0], p[1]]));

  // ------------------------------------------------ 走行装置と車体
  function dims(t) {
    const m = t.m, th = m.ts[2];
    const trackW = Math.min(0.66, t.W * 0.17);
    const low = m.tt === 'oscil' ? 0.95 : 1;
    let deck = t.H - th - 0.28;                            // 砲塔の下の面の高さ
    deck = Math.max(1.12, Math.min(deck, m.high ? 1.9 : 1.72)) * low;
    return { trackW, deck, th, clear: 0.42 };
  }

  function running(bag, t, d, side) {
    const m = t.m, L = t.L, wr = m.wr, col = m.color;
    const tw = d.trackW, x = side * (t.W / 2 - tw / 2);
    const top = m.allround ? d.deck + 0.02 : Math.max(wr * 2 + 0.22 + (m.rr ? 0.1 : 0), 0.95);
    const ew = m.allround ? 0.42 : Math.min(wr * 0.85, 0.3);                  // 前後の端の輪の半径
    const zf = L / 2 - ew - 0.04, zr = -L / 2 + ew + 0.04;
    const cy = top - ew - 0.06;

    // 履帯：外側の輪郭と内側の輪郭の間を埋める
    function ring(k) {
      const r = ew + 0.09 - k, pts = [], w0 = Math.max(wr + 0.09 - k, 0.05);
      const zg0 = zr + 0.45, zg1 = zf - 0.45;
      pts.push([zg0, wr + 0.09 - w0], [zg1, wr + 0.09 - w0]);
      for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + Math.PI * i / 6; pts.push([zf + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + Math.PI * i / 6; pts.push([zr + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      return pts;
    }
    const o = ring(0), inn = ring(0.09);
    for (let i = 0; i < o.length; i++) {
      const j = (i + 1) % o.length;
      add(bag, sideX([o[i], o[j], inn[j], inn[i]], x - tw / 2, x + tw / 2), i % 2 ? DARK : 0x2e2d28);
    }
    // 履板の凸凹
    for (let z = zr; z <= zf; z += 0.22) {
      add(bag, box(tw, 0.035, 0.07, x, cy + ew + 0.1, z), STEEL);
      if (z > zr + 0.4 && z < zf - 0.4) add(bag, box(tw, 0.035, 0.07, x, 0.015, z), STEEL);
    }
    // 端の輪（後ろか前が歯車）
    for (const z of [zf, zr]) {
      add(bag, cyl(ew, ew, tw * 0.55, 'x', x, cy, z, 14), col, true);
      add(bag, cyl(ew * 0.45, ew * 0.3, tw * 0.75, 'x', x, cy, z, 8), STEEL);
    }
    // 転輪
    const a = zr + ew + wr * 0.75, b = zf - ew - wr * 0.75, n = m.n;
    for (let i = 0; i < n; i++) {
      let z = a + (b - a) * (n === 1 ? 0.5 : i / (n - 1));
      if (m.gap && i === n - 1) z += 0.14;
      else if (m.gap) z -= 0.05;
      if (m.bogie) z += (i % 2 ? -0.12 : 0.12);
      const off = m.il ? (i % 2 ? -0.12 : 0.1) : 0;
      const wx = x + side * off;
      add(bag, cyl(wr, wr, tw * (m.il ? 0.36 : 0.6), 'x', wx, wr + 0.09, z, 16), RUBBER);
      add(bag, cyl(wr * 0.8, wr * 0.8, tw * (m.il ? 0.4 : 0.66), 'x', wx, wr + 0.09, z, 14), col, true);
      add(bag, cyl(wr * 0.28, wr * 0.2, tw * (m.il ? 0.5 : 0.78), 'x', wx, wr + 0.09, z, 8), STEEL);
      if (m.bogie && i % 2 === 0) add(bag, box(tw * 0.3, 0.2, 0.55, x + side * tw * 0.3, wr * 2 + 0.05, z - 0.18), col, true);
    }
    for (let i = 0; i < (m.rr || 0); i++) {
      const z = a + (b - a) * (i + 0.5) / m.rr;
      add(bag, cyl(0.11, 0.11, tw * 0.5, 'x', x, cy + ew - 0.11, z, 8), STEEL);
    }
    return { top: cy + ew + 0.12, zf, zr };
  }

  function hull(bag, t, d) {
    const m = t.m, L = t.L, col = m.color, W = t.W, deck = d.deck;
    let rs;
    for (const s of [1, -1]) rs = running(bag, t, d, s);
    const fender = m.allround ? deck : Math.min(rs.top, deck - 0.14);
    const inner = W / 2 - d.trackW - 0.02;
    const zF = L / 2, zR = -L / 2;
    // 車体下部
    add(bag, sideX([[zR + 0.25, d.clear], [zF - 0.55, d.clear], [zF - 0.08, fender - 0.12], [zF - 0.08, fender], [zR, fender], [zR, d.clear + 0.3]], -inner, inner), col, true);
    // 車体上部（正面の傾きが車種の顔になる）
    const half = m.allround ? inner : W / 2 - 0.03;
    let prof;
    const run = m.gl !== undefined ? (deck - fender) * m.gl : 0;
    if (m.nose === 'step') prof = [[zF, fender], [zF - 0.18, fender + 0.16], [zF - 0.9, fender + 0.24], [zF - 1.25, deck], [zR + 0.3, deck], [zR, deck - 0.16], [zR, fender]];
    else if (m.gl !== undefined) prof = [[zF + 0.02, fender], [zF - run - 0.1, deck], [zR + 0.35, deck], [zR, deck - 0.2], [zR, fender]];
    else if (m.square) prof = [[zF - 0.15, fender], [zF - 0.35, fender + 0.1], [zF - 1.0, fender + 0.2], [zF - 1.05, deck], [zR + 0.1, deck], [zR, fender]];
    else if (m.sloped) prof = [[zF, fender], [zF - (deck - fender) * 1.45 - 0.15, deck], [zR + 0.45, deck], [zR, fender]];
    else if (m.high) prof = [[zF - 0.1, fender], [zF - 0.75, deck], [zR + 0.2, deck], [zR, fender]];
    else prof = [[zF + 0.02, fender], [zF - Math.max(0.5, (deck - fender) * 2.4) - 0.3, deck], [zR + 0.12, deck], [zR, fender]];
    const sl = m.side || 0, xAt = (s, y) => s * (half - Math.max(0, y - fender) * sl);
    add(bag, solid(prof.map(p => new V3(xAt(-1, p[1]), p[1], p[0])), prof.map(p => new V3(xAt(1, p[1]), p[1], p[0]))), col, true);
    const topFront = prof.reduce((z, p) => p[1] === deck ? Math.max(z, p[0]) : z, -9);

    // フェンダー
    for (const s of [1, -1]) {
      const fy = m.allround ? deck + 0.08 : rs.top + 0.03;
      add(bag, box(d.trackW + 0.04, 0.045, L * 0.97, s * (W / 2 - d.trackW / 2), fy, -0.02), col, true);
      add(bag, box(d.trackW, 0.04, 0.3, s * (W / 2 - d.trackW / 2), fy - 0.09, zF - 0.05, 0.65), col, true);
    }
    // サイドスカート
    if (m.skirt === 1) for (const s of [1, -1]) {
      const h = rs.top - 0.5, n = 6, len = L * 0.9 / n;
      for (let i = 0; i < n; i++) add(bag, box(0.05, h, len - 0.04, s * (W / 2 + 0.02), rs.top - h / 2 + 0.03, -L * 0.45 + len * (i + 0.5)), col, true);
    }
    if (m.skirt === 2) for (const s of [1, -1]) for (let i = 0; i < 7; i++) add(bag, box(0.03, 0.32, L * 0.12, s * (W / 2 + 0.03), rs.top - 0.1, -L * 0.42 + L * 0.14 * i), col, true);
    if (m.skirt === 3) for (const s of [1, -1]) add(bag, sideX([[rs.zr, 0.45], [rs.zf, 0.45], [rs.zf + 0.25, rs.top], [rs.zr - 0.25, rs.top]], s * (W / 2), s * (W / 2 + 0.04)), col, true);
    // 前照灯・ハッチ・のぞき窓
    for (const s of [1, -1]) {
      add(bag, cyl(0.09, 0.09, 0.12, 'z', s * (half - 0.28), fender + 0.17, zF - 0.32, 10), STEEL);
      add(bag, cyl(0.065, 0.065, 0.02, 'z', s * (half - 0.28), fender + 0.17, zF - 0.25, 10), 0xd8d2b0);
      add(bag, cyl(0.24, 0.24, 0.06, 'y', s * half * 0.45, deck + 0.02, topFront - 0.35, 12), col, true);
      add(bag, box(0.2, 0.07, 0.08, s * half * 0.45, deck + 0.04, topFront - 0.06), GLASS);
    }
    // 機関室の格子と排気管
    for (let i = 0; i < 7; i++) add(bag, box(half * 1.3, 0.02, 0.07, 0, deck + 0.012, zR + 0.45 + i * 0.17), DARK);
    for (const s of [1, -1]) {
      add(bag, cyl(0.11, 0.11, 0.4, 'z', s * half * 0.5, fender + 0.12, zR - 0.1, 10), 0x3a2c22);
      add(bag, box(0.5, 0.18, 0.9, s * (W / 2 - d.trackW / 2), rs.top + 0.14, -L * 0.18), col, true);   // 雑具箱
    }
    // 工具
    add(bag, cyl(0.025, 0.025, 1.6, 'z', W / 2 - 0.12, rs.top + 0.09, L * 0.12, 6), 0x5a4128);
    if (m.drums) for (const s of [1, -1]) {
      add(bag, cyl(0.27, 0.27, 0.85, 'x', s * half * 0.52, fender + 0.22, zR - 0.28, 14), col, true);
      for (const k of [-0.28, 0.28]) add(bag, cyl(0.285, 0.285, 0.04, 'x', s * half * 0.52 + k, fender + 0.22, zR - 0.28, 14), DARK);
    }
    if (m.era) for (let r = 0; r < 2; r++) for (let i = -3; i <= 3; i++) {
      const slope = (deck - fender) / (zF - topFront), z = zF - 0.35 - r * 0.38;
      add(bag, box(0.34, 0.09, 0.32, i * 0.37, fender + (zF - z) * slope + 0.04, z, Math.atan(slope)), col, true);
    }
    if (m.sloped || m.square) add(bag, cyl(0.07, 0.07, 0.15, 'z', half * 0.45, (deck + fender) / 2, m.square ? zF - 1.0 : zF - 0.55, 8), BLACK);
    if (m.rivet) for (let i = 0; i < 9; i++) for (const s of [1, -1]) add(bag, box(0.04, 0.04, 0.04, s * (half + 0.005), deck - 0.1, zR + 0.4 + i * (L - 1.6) / 8), STEEL);
    return { fender, half };
  }

  // ------------------------------------------------ 砲塔。原点は砲塔の下の面の中心
  function turret(bag, t, d) {
    const m = t.m, col = m.color, [tl, tw, th] = m.ts;
    const a = tl / 2, b = tw / 2;
    let front = a * 0.8, gunY = th * 0.52, mant = [0.7, 0.42, 0.25], cup = [b * 0.45, th, -a * 0.2], roof = th;
    const P = (pts, y0, y1, sx, sz, dz) => add(bag, loftY(mirror(pts), y0, y1, sx, sz, dz), col, true);
    add(bag, cyl(Math.min(b, a) * 0.78, Math.min(b, a) * 0.78, 0.1, 'y', 0, 0.03, 0, 20), col, true);   // 旋回環

    switch (m.tt) {
      case 'round':      // 小さな円筒砲塔（チハ・S35）
        add(bag, cyl(b, b * 0.82, th, 'y', 0, th / 2 + 0.04, 0, m.rivet ? 14 : 24), col, true);
        add(bag, box(tw * 0.6, th * 0.75, 0.55, 0, th * 0.45, -b), col, true);
        front = b * 0.82; mant = [0.55, 0.38, 0.22]; cup = [0.2, th, -0.15]; break;
      case 'cast':       // 鋳造の丸い砲塔
        add(bag, dome([[0, 0], [0.86, 0], [1.0, th * 0.34], [0.93, th * 0.72], [0.72, th], [0, th * 1.03]], b, a * 0.82, 0.04, 0.05), col, true);
        if (m.bustle) P([[b * 0.75, -a * 0.35], [b * 0.6, -a - 0.25]], th * 0.25, th * 0.92, 0.9, 0.95);
        front = a * 0.78; mant = [0.95, th * 0.62, 0.22]; break;
      case 'dome':       // 半球形（T-55〜T-90）
        add(bag, dome([[0, 0], [0.93, 0], [1.0, th * 0.25], [0.88, th * 0.62], [0.62, th * 0.9], [0.3, th], [0, th * 1.02]], b, a, 0.03, 0, 24), col, true);
        front = a * 0.86; gunY = th * 0.42; mant = [0.55, 0.34, 0.3]; roof = th * 0.92; cup = [-b * 0.42, th * 0.85, -a * 0.1]; break;
      case 'turtle':     // 亀の甲のような低い鋳造砲塔（74式・レオ1・AMX-30）
        add(bag, dome([[0, 0], [0.8, 0], [1.0, th * 0.42], [0.82, th * 0.85], [0.55, th], [0, th * 1.02]], b, a * 0.72, 0.04, 0.12), col, true);
        P([[b * 0.72, -a * 0.2], [b * 0.62, -a * 0.95]], th * 0.2, th * 0.95, 0.85, 0.95);
        front = a * 0.68; mant = [0.6, th * 0.55, 0.45]; break;
      case 'needle':     // 前が細く尖った鋳造砲塔（M60・チーフテン）
        P([[0, a * 0.82], [b * 0.45, a * 0.7], [b, a * 0.05], [b * 0.9, -a * 0.55], [b * 0.6, -a * 0.9]], 0.05, th * 0.45, 1.02);
        add(bag, solid(mirror([[0, a * 0.82], [b * 0.45, a * 0.7], [b, a * 0.05], [b * 0.9, -a * 0.55], [b * 0.6, -a * 0.9]]).map(p => new V3(p[0] * 1.02, th * 0.45, p[1] * 1.02)),
          mirror([[0, a * 0.35], [b * 0.3, a * 0.3], [b * 0.66, -a * 0.02], [b * 0.66, -a * 0.5], [b * 0.45, -a * 0.82]]).map(p => new V3(p[0], th, p[1]))), col, true);
        front = a * 0.74; gunY = th * 0.45; mant = [0.55, th * 0.55, 0.4]; break;
      case 'hex':        // T-34-85
        P([[b * 0.45, a * 0.85], [b, a * 0.2], [b * 0.9, -a * 0.5], [b * 0.55, -a * 1.05]], 0.05, th, 0.74, 0.86);
        front = a * 0.78; mant = [0.85, th * 0.62, 0.32]; break;
      case 'horseshoe': { // ティーガー：前が平ら、後ろが丸い
        const h = [[b * 0.95, a * 0.72]];
        for (let i = 0; i <= 6; i++) { const q = Math.PI / 2 * i / 6; h.push([b * Math.cos(q), -a * 0.1 - b * 0.85 * Math.sin(q)]); }
        h[h.length - 1][0] = 0;
        P(h, 0.05, th, 0.98);
        P([[b * 0.45, -a * 0.95], [b * 0.4, -a * 0.95 - 0.35]], th * 0.2, th * 0.85, 1);
        front = a * 0.72; mant = [1.5, th * 0.7, 0.2]; cup = [b * 0.5, th, -a * 0.35]; break;
      }
      case 'narrow':     // パンター
        P([[b * 0.6, a * 0.75], [b * 0.92, -a * 0.15], [b * 0.82, -a * 0.85]], 0.05, th, 0.7, 0.88, -0.05);
        front = a * 0.7; mant = [1.15, th * 0.66, 0.35]; cup = [b * 0.38, th, -a * 0.35]; break;
      case 'square':     // チャーチル
        P([[b * 0.85, a * 0.75], [b, a * 0.55], [b, -a * 0.7], [b * 0.8, -a]], 0.05, th, 0.95);
        front = a * 0.75; mant = [0.8, th * 0.55, 0.2]; break;
      case 'bins':       // センチュリオン：周りに雑具箱
        P([[b * 0.45, a * 0.68], [b * 0.8, a * 0.35], [b * 0.78, -a * 0.6], [b * 0.6, -a * 0.8]], 0.05, th, 0.88);
        for (const s of [1, -1]) { add(bag, box(0.32, th * 0.48, a * 0.75, s * b * 0.95, th * 0.55, -a * 0.25), col, true); }
        front = a * 0.66; mant = [0.8, th * 0.6, 0.3]; break;
      case 'box':        // 90式：角ばった箱形
        P([[b * 0.22, a * 0.78], [b, a * 0.62], [b, -a * 0.55], [b * 0.88, -a]], 0.06, th, 0.95, 0.98);
        front = a * 0.74; mant = [0.55, th * 0.7, 0.45]; break;
      case 'abrams':     // M1A2：低く長い傾斜装甲
        P([[b * 0.2, a * 0.8], [b * 0.55, a * 0.72], [b, a * 0.05], [b * 0.97, -a * 0.6], [b * 0.8, -a * 0.95]], 0.1, th * 0.55, 1.0);
        add(bag, solid(mirror([[b * 0.2, a * 0.8], [b * 0.55, a * 0.72], [b, a * 0.05], [b * 0.97, -a * 0.6], [b * 0.8, -a * 0.95]]).map(p => new V3(p[0], th * 0.55, p[1])),
          mirror([[b * 0.2, a * 0.35], [b * 0.5, a * 0.3], [b * 0.82, -a * 0.02], [b * 0.84, -a * 0.6], [b * 0.72, -a * 0.95]]).map(p => new V3(p[0], th, p[1]))), col, true);
        front = a * 0.74; gunY = th * 0.45; mant = [0.6, th * 0.55, 0.5]; break;
      case 'arrow':      // レオパルト2A6：矢じり形の増加装甲
        P([[b * 0.3, a * 0.35], [b, a * 0.2], [b, -a * 0.75], [b * 0.85, -a]], 0.06, th, 0.97);
        for (const s of [1, -1]) add(bag, loftY([[s * 0.24, a * 0.85], [s * 0.24, a * 0.3], [s * b, a * 0.18]], 0.08, th * 0.96, 1), col, true);
        front = a * 0.66; mant = [0.55, th * 0.6, 0.5]; break;
      case 'wedge':      // 10式
        P([[b * 0.22, a * 0.82], [b * 0.7, a * 0.6], [b, a * 0.1], [b, -a * 0.6], [b * 0.8, -a]], 0.06, th * 0.6, 1);
        add(bag, solid(mirror([[b * 0.22, a * 0.82], [b * 0.7, a * 0.6], [b, a * 0.1], [b, -a * 0.6], [b * 0.8, -a]]).map(p => new V3(p[0], th * 0.6, p[1])),
          mirror([[b * 0.2, a * 0.4], [b * 0.55, a * 0.3], [b * 0.82, 0], [b * 0.82, -a * 0.6], [b * 0.7, -a]]).map(p => new V3(p[0], th, p[1]))), col, true);
        front = a * 0.76; gunY = th * 0.45; mant = [0.5, th * 0.6, 0.45]; break;
      case 'chally':     // チャレンジャー2
        P([[b * 0.3, a * 0.75], [b * 0.62, a * 0.62], [b, -a * 0.02], [b * 0.96, -a * 0.65], [b * 0.8, -a]], 0.06, th, 0.84, 0.86, -0.1);
        front = a * 0.64; gunY = th * 0.45; mant = [0.7, th * 0.5, 0.55]; break;
      case 'slab':       // ルクレール
        P([[b * 0.28, a * 0.8], [b * 0.92, a * 0.45], [b, a * 0.3], [b, -a * 0.8], [b * 0.9, -a]], 0.06, th, 0.94, 0.97);
        front = a * 0.74; mant = [0.45, th * 0.55, 0.5]; break;
      case 'oscil':      // AMX-13：揺動砲塔
        P([[b * 0.55, a * 0.4], [b * 0.7, -a * 0.1], [b * 0.6, -a * 0.35]], 0.05, th * 0.45, 0.95);
        add(bag, sideX([[a * 0.55, th * 0.45], [a * 0.3, th], [-a * 1.05, th], [-a * 1.15, th * 0.5], [-a * 0.3, th * 0.45]], -b * 0.55, b * 0.55), col, true);
        front = a * 0.45; gunY = th * 0.72; mant = [0.6, th * 0.45, 0.35]; cup = [b * 0.28, th, -a * 0.3]; break;
    }

    // 車長塔とハッチ
    const cr = m.cupolaBig ? 0.42 : 0.3, chh = m.cupolaBig ? 0.36 : 0.17;
    add(bag, cyl(cr, cr * 0.9, chh, 'y', cup[0], cup[1] + chh / 2 - 0.02, cup[2], 14), col, true);
    add(bag, cyl(cr * 0.7, cr * 0.6, 0.06, 'y', cup[0], cup[1] + chh + 0.02, cup[2], 14), col, true);
    for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3; add(bag, box(0.09, 0.05, 0.03, cup[0] + Math.sin(q) * cr, cup[1] + chh - 0.07, cup[2] + Math.cos(q) * cr, 0, q), GLASS); }
    add(bag, cyl(0.23, 0.23, 0.05, 'y', -cup[0], roof + 0.01, cup[2] + 0.05, 12), col, true);
    add(bag, box(0.18, 0.13, 0.2, -cup[0] * 0.8, roof + 0.04, a * 0.18), col, true);      // 照準器
    add(bag, box(0.13, 0.08, 0.02, -cup[0] * 0.8, roof + 0.05, a * 0.18 + 0.11), GLASS);
    // アンテナ
    add(bag, cyl(0.014, 0.006, 1.4, 'y', -b * 0.55, roof + 0.7, -a * 0.6, 5), BLACK);
    if (m.mg || t.era !== 'ww2') {
      add(bag, box(0.07, 0.2, 0.07, cup[0], cup[1] + chh + 0.1, cup[2] + 0.2), BLACK);
      add(bag, box(0.1, 0.11, 0.42, cup[0], cup[1] + chh + 0.23, cup[2] + 0.22), BLACK);
      add(bag, cyl(0.022, 0.022, 0.6, 'z', cup[0], cup[1] + chh + 0.25, cup[2] + 0.7, 6), BLACK);
    }
    if (m.smoke) for (const s of [1, -1]) for (let i = 0; i < 4; i++)
      add(bag, cyl(0.05, 0.05, 0.22, 'z', s * (b * 0.96 + 0.04), th * 0.62 + (i % 2) * 0.1, a * 0.02 - i * 0.11, 8).translate(0, 0, 0), DARK);
    if (m.panel) { add(bag, cyl(0.17, 0.17, 0.3, 'y', b * 0.3, roof + 0.15, a * 0.05, 10), col, true); add(bag, box(0.2, 0.14, 0.02, b * 0.3, roof + 0.2, a * 0.05 + 0.17), GLASS); }
    if (m.rail) {      // チハの鉢巻アンテナ
      for (let i = 0; i < 16; i++) {
        const q = i * Math.PI / 8, r = b + 0.1;
        add(bag, box(r * 0.4, 0.025, 0.025, Math.sin(q) * r, th + 0.12, Math.cos(q) * r, 0, q), STEEL);
        if (i % 4 === 0) add(bag, box(0.025, 0.16, 0.025, Math.sin(q) * r, th + 0.04, Math.cos(q) * r), STEEL);
      }
    }
    if (m.era) for (const s of [1, -1]) for (let i = 0; i < (m.era === 2 ? 4 : 3); i++) {
      const q = s * (0.32 + i * 0.3);
      add(bag, box(0.42, th * 0.34, 0.2, Math.sin(q) * b * 0.98, th * 0.36, Math.cos(q) * a * 0.99, -0.3, q), col, true);
    }
    if (m.ir) add(bag, box(0.34, 0.3, 0.22, -0.55, th * 0.55, front + 0.02), DARK);
    if (m.bustle) { add(bag, box(tw * 0.62, 0.3, 0.35, 0, th * 0.5, -a - 0.2), STEEL); add(bag, cyl(0.12, 0.12, tw * 0.5, 'x', 0, th * 0.72, -a - 0.22, 8), 0x55543c); }
    if (m.star) for (const s of [1, -1]) for (let i = 0; i < 5; i++) {
      const q = i * Math.PI * 2 / 5;
      add(bag, box(0.02, 0.2, 0.07, s * (b * 1.005), th * 0.5 + Math.cos(q) * 0.08, Math.sin(q) * 0.08, q), 0xe8e6d8);
    }
    return { gunY, front, mant };
  }

  // 砲。原点は耳軸
  function gun(bag, t, info) {
    const m = t.m, col = m.color, r = Math.max(0.045, t.cal / 1000 * 0.72), len = t.gunL;
    const [mw, mh, md] = info.mant;
    const round = m.tt === 'turtle' || m.tt === 'needle' || m.tt === 'cast' || m.tt === 'dome', k = round ? 0.72 : 1;
    add(bag, loftY([[mw * k / 2, -0.1], [-mw * k / 2, -0.1], [-mw * k * 0.33, md], [mw * k * 0.33, md]], -mh * k / 2, mh * k / 2, 1), col, true);
    if (round) add(bag, cyl(mh * 0.3, mh * 0.3, mw * 0.55, 'x', 0, 0, md * 0.55, 14), col, true);
    add(bag, cyl(r * 2.1, r * 1.5, 0.5, 'z', 0, 0, md + 0.2, 12), col, true);
    const z0 = md + 0.4;
    add(bag, cyl(r * 1.3, r, len * 0.45, 'z', 0, 0, z0 + len * 0.225, 12), col, true);
    add(bag, cyl(r, r * 0.9, len * 0.55, 'z', 0, 0, z0 + len * 0.725, 12), col, true);
    const end = z0 + len;
    if (m.muzzle === 'brake') { add(bag, cyl(r * 1.9, r * 1.9, 0.34, 'z', 0, 0, end - 0.1, 12), col, true); add(bag, box(r * 4, r * 1.2, 0.1, 0, 0, end - 0.1), BLACK); }
    if (m.muzzle === 'dbrake') for (const k of [0.3, 0.08]) add(bag, cyl(r * 2.0, r * 2.0, 0.16, 'z', 0, 0, end - k, 12), col, true);
    if (m.muzzle === 'tbrake') { add(bag, box(r * 5.2, r * 2.4, 0.3, 0, 0, end - 0.1), col, true); add(bag, box(r * 5.3, r * 1.0, 0.1, 0, 0, end - 0.1), BLACK); }
    if (m.muzzle === 'bore') add(bag, cyl(r * 1.7, r * 1.7, 0.55, 'z', 0, 0, z0 + len * 0.55, 12), col, true);
    if (m.muzzle === 'boreEnd') add(bag, cyl(r * 1.6, r * 1.6, 0.4, 'z', 0, 0, end - 0.3, 12), col, true);
    if (m.muzzle === 'sleeve') {
      for (let i = 1; i < 6; i++) add(bag, cyl(r * 1.45, r * 1.45, 0.07, 'z', 0, 0, z0 + len * i / 6, 12), col, true);
      add(bag, cyl(r * 1.8, r * 1.8, 0.6, 'z', 0, 0, z0 + len * 0.52, 12), col, true);
      add(bag, box(0.07, 0.07, 0.12, 0, r * 1.4, end - 0.08), STEEL);
    }
    add(bag, cyl(r * 0.6, r * 0.6, 0.02, 'z', 0, 0, end + 0.005, 10), BLACK);
    add(bag, cyl(0.025, 0.025, 0.1, 'z', mw * 0.32, 0.06, md + 0.04, 6), BLACK);      // 同軸機銃
    return end;
  }

  // 迷彩と汚れをシェーダーで塗る材質。読み込むデータは増やさず、位置・法線・陰(AO)から描く
  //   迷彩 / 鋼板のムラ / 上面のほこり / くぼみから流れるさびの筋 / 角や上面の塗装のはげ / 下まわりの泥はね
  //   hoff は部品の原点の高さ（車体の接地面から）。無い形（簡易版）では 0 になる
  const WEATHER_GLSL = [
    'float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}',
    'float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);float a=mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y);float b=mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y);return mix(a,b,f.z);}',
    'float fbm(vec3 p){return (0.5*vn(p)+0.25*vn(p*2.03+7.1)+0.125*vn(p*4.01+3.7)+0.0625*vn(p*8.02+1.3))/0.9375;}',
  ].join('\n');
  const WEATHER_FRAG = [
    'vec3 nw=normalize(vN); float up=clamp(nw.y,0.0,1.0);',
    'if(vCamo>0.01){',
    '  float ao=vCamo;',
    // 買った迷彩は地の色も塗り替える。模様は camoMode で選ぶ（0 まだら、1 しま、2 四角、3 角ばった切り抜き）
    '  if(baseOn>0.5) diffuseColor.rgb=camoBase*ao;',
    '  if(camoOn>0.5){',
    '    if(camoMode<0.5){ if(vn(vP*1.25+3.0)>0.60) diffuseColor.rgb=camoA*ao; else if(vn(vP*1.05+11.0)>0.63) diffuseColor.rgb=camoB*ao; }',
    '    else if(camoMode<1.5){ if(sin(vP.z*5.2+vP.y*2.6+vn(vP*1.4)*5.0)>0.62) diffuseColor.rgb=camoA*ao; }',
    '    else if(camoMode<2.5){ vec3 q=floor(vP*7.0)/7.0; if(vn(q*1.7+3.0)>0.58) diffuseColor.rgb=camoA*ao; else if(vn(q*2.1+11.0)>0.60) diffuseColor.rgb=camoB*ao; }',
    '    else { float u=vP.x*1.3+vP.z*0.8+vP.y*0.5, w=vP.z*1.1-vP.y*1.7+vP.x*0.4; float k=h3(vec3(floor(u),floor(w),3.0)); if(k>0.64) diffuseColor.rgb=camoA*ao; else if(k<0.28) diffuseColor.rgb=camoB*ao; }',
    '  }',
    // 鋼板のムラ（大きな濃淡と細かいざらつき）
    '  diffuseColor.rgb*=0.80+0.40*fbm(vP*0.9+5.0); diffuseColor.rgb*=0.92+0.16*vn(vP*7.0);',
    // 上を向いた面のほこりと色あせ
    '  diffuseColor.rgb=mix(diffuseColor.rgb, vec3(0.34,0.29,0.21)*ao, up*up*0.5*wear*smoothstep(0.3,0.7,fbm(vP*1.6+20.0)));',
    // くぼみ（陰の濃い所）から下へ流れるさびの筋
    '  float streak=vn(vec3(vP.x*16.0,vP.y*1.3,vP.z*16.0)+40.0)*fbm(vP*3.0+50.0);',
    '  diffuseColor.rgb=mix(diffuseColor.rgb, vec3(0.22,0.08,0.025)*ao, smoothstep(0.3,0.52,streak)*smoothstep(0.45,0.7,fbm(vP*0.7+60.0))*(1.0-up*0.7)*(0.3+0.7*smoothstep(0.95,0.55,ao))*0.8*wear);',
    // 出っぱった所と上面の塗装のはげ（下地の鋼）
    '  float chip=smoothstep(0.66,0.72,vn(vP*30.0+9.0))*smoothstep(0.5,0.8,fbm(vP*3.5+70.0));',
    '  diffuseColor.rgb=mix(diffuseColor.rgb, vec3(0.085,0.08,0.075)*ao, chip*smoothstep(0.7,0.95,ao)*(0.5+0.5*up)*wear);',
    '}',
    // 下まわりの泥はね（塗っていない履帯・転輪にも）
    'float hw=vH+(fbm(vP*2.2+90.0)-0.5)*0.55;',
    'float mud=(1.0-smoothstep(0.35,1.35,hw))*(0.55+0.45*smoothstep(0.42,0.6,fbm(vP*6.5+30.0)));',
    'diffuseColor.rgb=mix(diffuseColor.rgb, vec3(0.15,0.105,0.06)*(0.6+0.4*fbm(vP*12.0)), mud*(vCamo>0.01?0.88:0.75));',
  ].join('\n');
  // tr: 履帯を回す設定（1両ごとの車体の材質だけが持つ）。off は左右の履帯の進んだ距離、pitch は板の間隔
  function material(m, tr, skin) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: skin && skin.metal ? 0.42 : 0.82, metalness: skin && skin.metal || 0.08 });
    const T = tr || { off: new THREE.Vector2(), on: { value: 0 }, pitch: 0.17 };
    mat.userData.tread = T;
    const lin3 = h => new THREE.Color(h).convertSRGBToLinear();
    const c = (skin ? [skin.a, skin.b] : m.camo || [m.color, m.color]).map(lin3), base = lin3(skin ? skin.base : 0);
    const amount = skin || m.camo ? 1 : 0;
    mat.onBeforeCompile = function (s) {
      s.uniforms.wear = { value: m.wear === undefined ? 1 : m.wear };      // 汚れの濃さ（八咫烏は黒く見せるために薄い）
      s.uniforms.camoA = { value: c[0] }; s.uniforms.camoB = { value: c[1] }; s.uniforms.camoOn = { value: amount };
      s.uniforms.camoBase = { value: base }; s.uniforms.baseOn = { value: skin ? 1 : 0 }; s.uniforms.camoMode = { value: skin ? skin.mode : 0 };
      s.uniforms.treadOff = { value: T.off }; s.uniforms.treadOn = T.on; s.uniforms.treadPitch = { value: T.pitch }; 
      // 履帯の板を、1つ後ろの板の位置へ向けて板1枚分の間でずらし続ける（板が同じ形で並ぶので回って見える）。左右（+x が左）で別の距離
      s.vertexShader = 'attribute float camo;\nattribute float hoff;\nattribute float tread;\nuniform vec2 treadOff;\nuniform float treadOn;\nuniform float treadPitch;\nvarying float vCamo;\nvarying vec3 vP;\nvarying vec3 vN;\nvarying float vH;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCamo = camo; vP = position; vN = normal; vH = position.y + hoff;\n' +
          'if (tread > 0.5 && treadOn > 0.5) { float sh = mod(position.x > 0.0 ? treadOff.x : treadOff.y, treadPitch); float ang = (tread - 1.0) * 6.2831853 / 254.0; transformed.z += cos(ang) * sh; transformed.y += sin(ang) * sh; }');
      s.fragmentShader = 'uniform float wear; uniform vec3 camoBase; uniform float baseOn; uniform float camoMode;\nuniform vec3 camoA; uniform vec3 camoB; uniform float camoOn;\nvarying float vCamo;\nvarying vec3 vP;\nvarying vec3 vN;\nvarying float vH;\n' +
        WEATHER_GLSL + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + WEATHER_FRAG);
    };
    mat.customProgramCacheKey = () => 'tankcamo';
    return mat;
  }

  // ------------------------------------------------ Blender で作った車両
  const PARTS = ['hull', 'turret', 'gun', 'barrel'];
  const bytes = s => typeof s === 'string' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer : s;
  const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  // 詰めた配列（位置 mm・法線・色と陰と迷彩の印）を形に戻す
  function decode(d, hoff) {
    const p = new Int16Array(bytes(d.p)), n = new Int8Array(bytes(d.n)), c = new Uint8Array(bytes(d.c));
    const count = p.length / 3, pos = new Float32Array(p.length), col = new Float32Array(p.length), camo = new Float32Array(count), tread = new Float32Array(count);
    for (let i = 0; i < p.length; i++) pos[i] = p[i] / 1000;
    for (let i = 0; i < count; i++) {
      const ao = c[i * 5 + 3] / 255;
      for (let k = 0; k < 3; k++) col[i * 3 + k] = lin(c[i * 5 + k] / 255) * ao;
      camo[i] = c[i * 5 + 4] === 255 ? Math.max(0.05, ao) : 0;   // 迷彩の色にも陰をかける
      tread[i] = c[i * 5 + 4] === 255 ? 0 : c[i * 5 + 4];                // 履帯の板（回して見せる）。値は動く向き 1〜254
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('camo', new THREE.BufferAttribute(camo, 1));
    g.setAttribute('tread', new THREE.BufferAttribute(tread, 1));
    g.setAttribute('hoff', new THREE.BufferAttribute(new Float32Array(count).fill(hoff || 0), 1));   // 部品の原点の高さ（泥はねの高さに使う）
    g.setIndex(new THREE.BufferAttribute(d.w === 4 ? new Uint32Array(bytes(d.i)) : new Uint16Array(bytes(d.i)), 1));
    return g;
  }
  // 部品の原点の高さ: 車体 0、砲塔 deck、砲と砲身 deck+gunY
  const decodeAll = (data, m) => Object.fromEntries(PARTS.map((k, i) => [k, decode(data[k], [m.base || 0, m.deck, m.deck + m.gunY, m.deck + m.gunY][i])]));
  // 詰め直して小さくした近景（tools/near_pack.py）を、元の配列に戻す
  async function unpack(o) {
    if (!o.z) return o;
    const stream = new Blob([bytes(o.z)]).stream().pipeThrough(new DecompressionStream('gzip'));
    const src = new Uint8Array(await new Response(stream).arrayBuffer());
    let at = 0;
    return Object.fromEntries(Object.entries(o.parts).map(([name, d]) => {
      const part = { w: d.w };
      for (const [k, stride] of [['p', 6], ['n', 3], ['c', 5], ['i', d.w]]) {
        const out = new Uint8Array(d[k]);
        for (let p = 0; p < stride; p++) for (let j = p, prev = 0; j < d[k]; j += stride) out[j] = prev = (prev + src[at++]) & 255;
        part[k] = out.buffer;
      }
      return [name, part];
    }));
  }
  // 近景は車両ごとのファイルを必要になってから読む。読めないときは遠景のまま
  const loading = {}, farLoading = {};
  const addScript = src => new Promise(done => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => done(true); s.onerror = () => done(false);
    document.head.appendChild(s);
  });
  // 在庫から入れた車両の遠景と寸法は1両ずつのファイル（far.js には足さない）。戦いを始める前に読む。読めたら true
  function loadFar(id) {
    const t = TK.byId[id];
    if (!t || !t.stock || (TK.FAR && TK.FAR[id])) return Promise.resolve(true);
    if (!farLoading[id]) farLoading[id] = addScript('models/far/' + id + '.js').then(ok => { if (!ok || !(TK.FAR && TK.FAR[id])) { delete farLoading[id]; return false; } return true; });
    return farLoading[id];
  }
  function loadNear(id) {
    if (TK.byId[id].stock && !(TK.FAR && TK.FAR[id])) return loadFar(id).then(ok => ok ? loadNear(id) : undefined);
    if (TK.byId[id].foe === 'fort') return Promise.resolve();   // 要塞砲は遠景モデルだけ
    const file = TK.byId[id].model || id;                      // 時代違いの列車は同じ形のファイルを使う
    if (!(TK.FAR && TK.FAR[file])) return Promise.resolve();
    if (!loading[id]) loading[id] = new Promise(done => {
      const s = document.createElement('script');
      s.src = 'models/near/' + file + '.js';
      s.onload = () => {
        const data = TK.NEAR && TK.NEAR[file];              // 同じ形を使う車両があるので、待つ前に手元に取る
        if (!TK.byId[id].model && TK.NEAR) delete TK.NEAR[id];
        unpack(data).then(d => { proto(id).near = decodeAll(d, proto(id)); })
          .catch(e => console.warn('近景モデルを読めませんでした: ' + id, e))      // 遠景のまま続ける
          .then(done);
      };
      s.onerror = () => done();
      document.head.appendChild(s);
    });
    return loading[id];
  }

  function proto(id) {
    const t = TK.byId[id], made = TK.FAR && TK.FAR[t.model || id];
    if (cache[id] && !(made && cache[id].fallback)) return cache[id];     // 読み込む前に作った簡易版は、読めたら作り直す
    if (made) {
      const p = Object.assign({ far: decodeAll(made.far, made.meta), near: null, mat: material(t.m) }, made.meta), k = t.scale;
      if (k) {                                          // 大きさを変えた車両（巨大要塞砲）: 形と、弾・当たり判定に使う寸法を同じ倍率にする
        for (const g of Object.values(p.far)) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) a[i] *= k; }
        for (const key of ['deck', 'th', 'tz', 'gunY', 'gunZ', 'muzzle', 'top']) if (p[key] != null) p[key] *= k;
        if (p.box) p.box = p.box.map(v => v.map(n => n * k));
        if (p.cab) p.cab = p.cab.map(v => v.map(n => n * k));
      }
      if (t.hit) Object.assign(p, t.hit);                 // 見た目を別の形に差し替える車両（艦砲塔）
      return (cache[id] = p);
    }
    const d = dims(t);
    const hb = Bag(), tb = Bag(), gb = Bag();
    hull(hb, t, d);
    const info = turret(tb, t, d);
    const end = gun(gb, t, info);
    return (cache[id] = {
      fallback: !!t.stock,
      hull: finish(hb), turret: finish(tb), gun: finish(gb), mat: material(t.m),
      deck: d.deck, th: d.th, tz: t.m.tz, gunY: info.gunY, gunZ: info.front, muzzle: end
    });
  }

  const CHIN = [0, 1.18, 6.8];      // 八咫烏の銃座の回る中心（enemy/heli.js の弾の出る位置と合わせる）
  // 1両ぶんの表示物。形と材質は同じ車種で共有する。meshes は [車体, 砲塔, 砲（防盾）, 砲身]（簡易版は3つ）
  function build(id) {
    const p = proto(id);
    const root = new THREE.Group();
    const tur = new THREE.Group(); tur.position.set(p.tx || 0, p.deck, p.tz);      // tx・gx: 回転翼が左右に分かれる機体の軸の位置
    const g = new THREE.Group(); g.position.set(0, p.gunY, p.gunZ);
    const src = p.far || p;
    // 車体だけは1両ごとの材質（履帯の回り方が車両ごとに違うため）
    const tr = p.tread ? { off: new THREE.Vector2(), on: { value: 0 }, pitch: p.tread[0] } : null;
    const hm = tr ? material(TK.byId[id].m, tr) : p.mat;
    const h = new THREE.Mesh(src.hull, hm), tm = new THREE.Mesh(src.turret, p.mat), gm = new THREE.Mesh(src.gun, p.mat);
    const meshes = [h, tm, gm];
    let barrel = gm;                                     // 発砲で下がる部分
    if (p.far) { barrel = new THREE.Mesh(src.barrel, p.mat); meshes.push(barrel); g.add(barrel); }
    g.add(gm); tur.add(tm, g); root.add(h, tur);
    // ヘリ: turret の節がメインローター、gun の節がテールローター（メインローターと一緒には回さない）
    if (TK.byId[id].fly) { root.add(g); g.position.set(p.gx || 0, p.deck + p.gunY, p.tz + p.gunZ); }
    if (p.tiltY) { root.add(barrel); barrel.position.set(0, p.tiltY, p.tz); }      // 傾くナセルの機体（八咫烏）: barrel の節が左右のナセル
    const subs = addSubs(id, root, meshes);
    const sp = TK.byId[id].spin, wheels = sp && TK.FAR && TK.FAR[sp.model] ? sp.at.map(([x, y, z]) => {      // 大きな車輪（ツァーリ）。game.js が回す
      const def = TK.FAR[sp.model], geo = subGeo[sp.model] || (subGeo[sp.model] = decodeAll(def.far, sp.axis === 'z' ? Object.assign({}, def.meta, { base: y }) : def.meta)), w = new THREE.Mesh(geo.hull, p.mat);
      w.position.set(x, y, z); w.castShadow = true; meshes.push(w); root.add(w); return w;
    }) : null;
    if (tr) filler(h, src.hull);      // 車体の子にする（照準鏡で自分の車体を隠すとき、一緒に隠れるように）
    for (const m of meshes) { m.castShadow = true; m.receiveShadow = true; }
    const v = { id, root, turret: tur, gun: g, barrel, meshes, subs, wheels, p, detailed: false, tread: tr, hullMat: tr ? hm : null, chin: null };
    if (id === 'yatagarasu') prop('yatagarasu_chin').then(mesh => {      // あごの旋回銃座（game.js が照準へ向ける）
      if (!mesh) return;
      mesh.material = h.material; mesh.position.set(CHIN[0], CHIN[1], CHIN[2]); mesh.rotation.order = 'YXZ';
      root.add(mesh); meshes.push(mesh); v.chin = mesh;
    });
    return v;
  }
  // 買った迷彩（campaign/camo.js）を、この1両だけに塗る（同じ車種の敵には塗らない）
  function paint(v, camo) {
    const skin = TK.camo && TK.camo.get(camo);
    if (!skin) return;
    const id = v.id, m = TK.byId[id].m, mat = material(m, null, skin), hm = v.tread ? material(m, v.tread, skin) : mat;
    if (v.hullMat) v.hullMat.dispose();
    v.meshes.forEach((x, i) => { x.material = i ? mat : hm; });
    v.hullMat = v.tread ? hm : null; v.paintMat = mat;
  }
  // 履帯の車両は、左右の履帯の内側に、履帯の輪の形の暗い板を張る。無いと転輪の間から向こう側が透ける
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x0d0c0a, side: THREE.DoubleSide });
  function filler(body, hull) {
    const f = hull.userData.filler !== undefined ? hull.userData.filler : (hull.userData.filler = fillerGeo(hull));
    if (f) for (const x of f.xs) { const m = new THREE.Mesh(f.geo, fillMat); m.position.x = x; body.add(m); }
  }
  // 履帯の部分（tread の印がある頂点）を真横から見た外周（凸包）を、少し内側に縮めた形。xs は左右の履帯の内側の位置
  function fillerGeo(g) {
    const pos = g.attributes.position, tread = g.attributes.tread;
    if (!tread) return null;
    const pts = [];
    let left = 1e9, right = 1e9, cy = 0, cz = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      if (!tread.getX(i)) continue;
      if (x > 0) right = Math.min(right, x); else left = Math.min(left, -x);
      pts.push([pos.getZ(i), pos.getY(i)]);
    }
    if (pts.length < 3) return null;
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = list => { const h = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    const ring = half(pts).concat(half(pts.slice().reverse()));
    for (const [z, y] of ring) { cz += z / ring.length; cy += y / ring.length; }
    const shape = new THREE.Shape(ring.map(([z, y]) => new THREE.Vector2(z - Math.sign(z - cz) * 0.05, y - Math.sign(y - cy) * 0.05)));
    const geo = new THREE.ShapeGeometry(shape).rotateY(-Math.PI / 2);        // 形の x が、車両の前後（z）になる
    return { geo, xs: [right, -left].filter(x => Math.abs(x) < 20 && Math.abs(x) > 0.1) };
  }

  // 副砲（spec.subs）: TK.FAR の副砲の形を台座の位置に載せる。近景への差し替えは本体の4つだけ
  const subGeo = {};                                        // 形の名前ごと
  function addSubs(id, root, meshes) {
    const s = TK.byId[id].subs;
    if (!s || s.hidden || !TK.FAR || s.mounts.some(m => !TK.FAR[m[5] || s.model])) return null;
    const mat = material(TK.byId[id].m);
    return s.mounts.map(mount => {
      const [x, y, z, c] = mount, name = mount[5] || s.model;
      // T-35 の副砲塔は、載る高さを渡して泥はねが付かないようにする（形は地面の高さで作ってある）
      const geo = subGeo[name] || (subGeo[name] = decodeAll(TK.FAR[name].far, s.manual ? Object.assign({}, TK.FAR[name].meta, { deck: y, gunY: s.gun, base: y }) : TK.FAR[name].meta));
      const part = k => { const m = new THREE.Mesh(geo[k], mat); m.castShadow = true; m.receiveShadow = true; return m; };
      const base = new THREE.Group(), tur = new THREE.Group(), gun = new THREE.Group();
      base.position.set(x, y, z); gun.position.y = s.gun;
      if (s.manual && Math.abs(c) > 90) tur.rotation.y = Math.PI;          // 後ろの砲塔は後ろ向きが定位置
      const ms = [part('hull'), part('turret'), part('gun'), part('barrel')];
      meshes.push(...ms);                                   // 撃破の色・照準鏡で隠すのは本体と一緒
      gun.add(ms[2], ms[3]); tur.add(ms[1], gun); base.add(ms[0], tur); root.add(base);
      return { turret: tur, gun };
    });
  }
  // 近くの車両だけ細かい形に差し替える
  function detail(v, near) {
    const p = v.p;
    if (!p.far) return;
    const use = near && !!p.near;
    if (use === v.detailed) return;
    v.detailed = use;
    const src = use ? p.near : p.far;
    v.meshes.forEach((m, i) => { if (i < PARTS.length) m.geometry = src[PARTS[i]]; });
    if (v.decorN >= 2) { const hidden = v.decor && v.decor[0] && !v.decor[0].visible; TK.mastery.decorate(v, v.decorN); if (hidden) for (const d of v.decor) d.visible = false; }
  }

  // 砲の向き。fixed: 固定戦闘室は戦闘室（turret の節）を回さず、砲だけを振る。
  //  砲の付け根は、弾の出る位置（combat.js の muzzlePoint: 砲塔の中心まわりに ty 回した所）に合わせて動かす
  function lay(v, ty, pitch, fixed) {
    if (!fixed) { v.turret.rotation.y = ty; v.gun.rotation.x = -pitch; return; }
    v.gun.position.set(v.p.gunZ * Math.sin(ty), v.p.gunY, v.p.gunZ * Math.cos(ty));
    v.gun.rotation.order = 'YXZ'; v.gun.rotation.set(-pitch, ty, 0);
  }

  // 戦闘室ごとは回らず、砲だけが左右に振れる車両（見せ方だけの区別。前からある車両は表の一覧）
  const fixedHouse = id => !!(TK.byId[id].casemate || TK.STOCK_DATA && TK.STOCK_DATA.casemate.includes(id));      // 在庫の車両は印

  // 車両ではない置き物（駐機した F-35 と CH-47）。車体の節だけを使う。形は近景を読み、無ければ遠景。同じ形は共有する
  const props = {};
  function prop(id) {
    if (!props[id]) props[id] = (TK.FAR && TK.FAR[id] ? Promise.resolve(true) : addScript('models/far/' + id + '.js')).then(async ok => {
      if (!ok || !(TK.FAR && TK.FAR[id])) return null;
      const m = TK.FAR[id];
      const near = await addScript('models/near/' + id + '.js').then(got => got && TK.NEAR && TK.NEAR[id] ? unpack(TK.NEAR[id]) : null).catch(() => null);
      return { geo: decodeAll(near || m.far, m.meta).hull, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.15 }) };
    });
    return props[id].then(p => {
      if (!p) return null;
      const mesh = new THREE.Mesh(p.geo, p.mat); mesh.castShadow = mesh.receiveShadow = true; return mesh;
    });
  }

  // ナセルを a（ラジアン。0=真上、前へ倒すと+）だけ傾ける。回転翼の軸も一緒に回る
  function tilt(v, a) {
    const p = v.p, y = p.tiltY + p.tiltH * Math.cos(a), z = p.tz + p.tiltH * Math.sin(a);
    v.barrel.rotation.x = v.turret.rotation.x = v.gun.rotation.x = a;
    v.turret.position.set(p.tx, y, z); v.gun.position.set(p.gx, y, z);
    v.tilt = a;
  }

  return { build, paint, proto, prop, tilt, detail, loadNear, loadFar, lay, fixedHouse, unpack };
})();
