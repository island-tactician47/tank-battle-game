// 戦車戦 - 固定地図の表示（道・川・橋・建物・石垣・瓦礫・擱座車両・爆破・夕暮れ・ミニマップ）。形の判定は history/map.js
//  橋は1944年の写真（米陸軍戦史センター）を元にした石造アーチ: 尖った水切りと円錐の頭を持つ橋脚、石の欄干。寸法は推定
window.TK = window.TK || {};

TK.hmapView = (function () {
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  let spans = [], debris = null, fall = -1, root = null, dusk = 0;

  // ---- 模様（canvas）
  let seed = 1;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function canvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }
  const grey = (k, a) => 'rgba(' + (k | 0) + ',' + (k | 0) + ',' + ((k * 0.96) | 0) + ',' + (a === undefined ? 1 : a) + ')';
  // 石積み（w×h の画素に、大小の石を段に並べる）
  function stones(g, w, h, row) {
    g.fillStyle = grey(120); g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += row) for (let x = -20, i = 0; x < w; i++) {
      const l = row * (1.2 + rnd() * 1.6);
      g.fillStyle = grey(165 + rnd() * 75); g.fillRect(x + 1, y + 1, l - 2, row - 2);
      g.fillStyle = grey(90, 0.25); g.fillRect(x + 1, y + row - 4, l - 2, 3);
      x += l;
    }
  }
  // 壁の1区画（横3m×1階3.2m）: 石壁と窓1つ
  function facade(brick) {
    return canvas(128, 128, (g, w, h) => {
      seed = brick ? 71 : 33;
      stones(g, w, h, brick ? 7 : 12);
      g.fillStyle = grey(215); g.fillRect(38, 28, 52, 70);                  // 石の枠
      g.fillStyle = '#20262c'; g.fillRect(44, 34, 40, 58);
      g.strokeStyle = grey(200); g.lineWidth = 3; g.beginPath(); g.moveTo(64, 34); g.lineTo(64, 92); g.moveTo(44, 58); g.lineTo(84, 58); g.stroke();
      g.fillStyle = grey(225); g.fillRect(34, 96, 60, 7);                    // 窓台
    });
  }

  // ---- 四角形を集めて1つの形にする
  function Bag() { return { pos: [], uv: [], col: [] }; }
  function quad(bag, a, b, c, d, uw, vh, color) {
    const P = [a, b, c, a, c, d], U = [[0, 0], [uw, 0], [uw, vh], [0, 0], [uw, vh], [0, vh]];
    for (let i = 0; i < 6; i++) { bag.pos.push(P[i][0], P[i][1], P[i][2]); bag.uv.push(U[i][0], U[i][1]); bag.col.push(color.r, color.g, color.b); }
  }
  function tri(bag, a, b, c, color) {
    for (const [p, u] of [[a, [0, 0]], [b, [1, 0]], [c, [0.5, 1]]]) { bag.pos.push(p[0], p[1], p[2]); bag.uv.push(u[0] * 2, u[1]); bag.col.push(color.r, color.g, color.b); }
  }
  function mesh(bag, map, opt) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bag.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(bag.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(bag.col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, map: map || null, roughness: 0.95, side: THREE.DoubleSide }, opt)));
    m.castShadow = true; m.receiveShadow = true; root.add(m);
    return m;
  }
  // 箱の4つの壁。bay は窓1区画の幅
  function walls(bag, x, z, hx, hz, y0, y1, color, bay) {
    const c = [[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4], len = Math.hypot(bx - ax, bz - az);
      quad(bag, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], bay ? Math.max(1, Math.round(len / bay)) : len / 3, bay ? Math.max(1, Math.round((y1 - y0) / 3.2)) : (y1 - y0) / 3, color);
    }
  }
  // 切妻屋根（長い方向に棟）
  function gable(roof, wall, x, z, hx, hz, y, rise, roofColor, wallColor) {
    const alongX = hx >= hz, L = (alongX ? hx : hz) + 0.3, S = (alongX ? hz : hx) + 0.45;
    const P = (l, s, h) => alongX ? [x + l, h, z + s] : [x + s, h, z + l];
    const len = Math.hypot(S, rise);
    for (const k of [-1, 1]) quad(roof, P(-L, k * S, y), P(L, k * S, y), P(L, 0, y + rise), P(-L, 0, y + rise), L * 2 / 2, len / 2, roofColor);
    for (const k of [-1, 1]) tri(wall, P(k * (L - 0.3), -S + 0.45, y), P(k * (L - 0.3), S - 0.45, y), P(k * (L - 0.3), 0, y + rise - 0.1), wallColor);
  }

  function buildings(D, height) {
    const stone = Bag(), brick = Bag(), plain = Bag(), roof = Bag(), trim = Bag();
    seed = 5;
    const TINT = [0xb8b2a6, 0xa49e94, 0xc4bcae, 0x96928a, 0xb0a492];
    const slate = [lin(0x4a5058), lin(0x3d4248), lin(0x555a60), lin(0x5a4a44)];
    for (const [x, z, hx, hz, h, style] of D.buildings || []) {
      const y = height(x, z) - 0.8, top = y + 0.8 + h;
      const abbey = style === 'abbey' || style === 'tower', big = style === 'tannery';
      const col = lin(style === 'adobe' ? 0xb99d70 : style === 'block' ? 0x8f8d86 : style === 'wood' ? 0x6f5a40 : abbey ? 0x9a5a48 : big ? 0x77706a : TINT[Math.floor(rnd() * TINT.length)]);
      const bag = abbey ? brick : stone;
      walls(bag, x, z, hx, hz, y + 0.8, top, col, big ? 2.4 : 3);
      walls(plain, x, z, hx + 0.08, hz + 0.08, y - 0.6, y + 1.3, lin(0x66625a));          // 腰の石
      const rc = abbey ? lin(0x34383e) : slate[Math.floor(rnd() * slate.length)];
      if (style === 'tower') {
        const tip = [x, top + 6, z], c = [[x - hx - 0.3, top, z - hz - 0.3], [x + hx + 0.3, top, z - hz - 0.3], [x + hx + 0.3, top, z + hz + 0.3], [x - hx - 0.3, top, z + hz + 0.3]];
        for (let i = 0; i < 4; i++) tri(roof, c[i], c[(i + 1) % 4], tip, rc);
      } else if (style === 'adobe' || style === 'block') {                       // 平らな屋根
        quad(plain, [x - hx, top, z - hz], [x + hx, top, z - hz], [x + hx, top, z + hz], [x - hx, top, z + hz], hx, hz, col);
      } else gable(roof, plain, x, z, hx, hz, top, Math.min(hx, hz) * 0.75 + 0.6, rc, col);
      // 煙突
      for (let k = 0; k < (style === 'adobe' || style === 'block' ? 0 : style === 'house' ? 1 : 2); k++) {
        const cx = x + (hx >= hz ? (k ? -1 : 1) * hx * 0.6 : 0), cz = z + (hx < hz ? (k ? -1 : 1) * hz * 0.6 : 0), ct = top + Math.min(hx, hz) * 0.75 + 1.3;
        walls(plain, cx, cz, 0.35, 0.35, top, ct, lin(0x6a5248));
        quad(plain, [cx - 0.35, ct, cz - 0.35], [cx + 0.35, ct, cz - 0.35], [cx + 0.35, ct, cz + 0.35], [cx - 0.35, ct, cz + 0.35], 1, 1, lin(0x222222));
      }
      // 扉
      const dx = Math.sign((D.bridge ? D.bridge.x : 0) - x) || 1;
      quad(trim, [x + dx * (hx + 0.11), y + 0.8, z - 0.6], [x + dx * (hx + 0.11), y + 0.8, z + 0.6], [x + dx * (hx + 0.11), y + 3.1, z + 0.6], [x + dx * (hx + 0.11), y + 3.1, z - 0.6], 1, 1, lin(0x3a2a1e));
    }
    seed = 9;
    const rough = canvas(128, 128, (g, w, h) => stones(g, w, h, 14));
    mesh(stone, facade(false)); mesh(brick, facade(true)); mesh(plain, rough);
    mesh(roof, canvas(64, 64, (g, w, h) => { g.fillStyle = grey(185); g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y % 16 ? -4 : 0); x < w; x += 10) { g.fillStyle = grey(175 + rnd() * 70); g.fillRect(x, y, 9, 7); } }), { roughness: 0.6, metalness: 0.15 });
    mesh(trim);
    // 石垣と瓦礫
    const wall = Bag(), rock = Bag();
    for (const [x, z, hx, hz] of D.walls || []) {
      const y = height(x, z) - 0.3;
      walls(wall, x, z, hx, hz, y, y + 1.6, lin(0x8c877c));
      quad(wall, [x - hx, y + 1.6, z - hz], [x + hx, y + 1.6, z - hz], [x + hx, y + 1.6, z + hz], [x - hx, y + 1.6, z + hz], hx, hz, lin(0x9a958a));
    }
    if (wall.pos.length) mesh(wall, rough);
    const chunk = [];
    for (const [x, z, r] of D.rubble || []) for (let i = 0; i < 16; i++) { const a = rnd() * 6.3, d = Math.sqrt(rnd()) * r, k = 0.2 + rnd() * 0.5 * (1 - d / r * 0.5); chunk.push([x + Math.cos(a) * d, height(x, z) + k * 0.4, z + Math.sin(a) * d, k, rnd() < 0.3 ? 0x7a5a4c : 0x85807a]); }
    if (chunk.length) rocks(chunk, root);
  }
  function rocks(list, parent) {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), list.length);
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach(([x, y, z, k, c], i) => { q.setFromEuler(e.set(i * 1.7, i * 2.3, i)); mat.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(k * 1.3, k * 0.8, k)); m.setMatrixAt(i, mat); m.setColorAt(i, lin(c)); });
    m.castShadow = true; m.frustumCulled = false; parent.add(m);
    return m;
  }

  // ---- 道と川
  function strip(bag, pts, w, height, lift, color, onBridge) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 2), nx = (bz - az) / len * w / 2, nz = -(bx - ax) / len * w / 2;
      for (let k = 0; k < n; k++) {
        const P = (t, s) => { const x = ax + (bx - ax) * t + nx * s, z = az + (bz - az) * t + nz * s; return [x, height(x, z) + lift, z]; };
        quad(bag, P(k / n, -1), P(k / n, 1), P((k + 1) / n, 1), P((k + 1) / n, -1), w / 3, len / n / 3, color);
      }
      // 曲がり角の継ぎ目
      for (let a = 0; a < 8; a++) {
        const P = q => { const x = bx + Math.cos(q) * w / 2, z = bz + Math.sin(q) * w / 2; return [x, height(x, z) + lift - 0.01, z]; };
        if (i < pts.length - 1) tri(bag, [bx, height(bx, bz) + lift - 0.01, bz], P(a * Math.PI / 4), P((a + 1) * Math.PI / 4), color);
      }
    }
  }
  function roads(D) {
    const bag = Bag(), H = TK.hmap;
    seed = 17;
    const cob = canvas(128, 128, (g, w, h) => { g.fillStyle = grey(140); g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { g.fillStyle = grey(150 + rnd() * 90); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 3, 2 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } g.fillStyle = 'rgba(80,65,45,.25)'; g.fillRect(30, 0, 18, h); g.fillRect(84, 0, 18, h); });
    for (const r of D.roads || []) strip(bag, r.pts, r.w, H.ground, 0.09, lin(D.roadColor || 0x6e685e));
    for (const q of D.squares || []) for (let x = q.x - q.hx; x < q.x + q.hx; x += 2) for (let z = q.z - q.hz; z < q.z + q.hz; z += 2) {
      const P = (px, pz) => [px, H.ground(px, pz) + 0.11, pz];
      quad(bag, P(x, z), P(x + 2, z), P(x + 2, z + 2), P(x, z + 2), 0.66, 0.66, lin(0x77716a));
    }
    if (!bag.pos.length) return;
    const m = mesh(bag, cob, D.roadColor ? { roughness: 1 } : { roughness: 0.55, metalness: 0.1 });   // 色の指定が無ければ、霧雨でぬれた石畳
    m.castShadow = false;
  }
  // ---- 生け垣（土手と茂み）・土の盛り・鉄条網・線路
  function field(D, height) {
    seed = 61;
    const solid = (color, rough) => new THREE.MeshStandardMaterial({ color: lin(color), roughness: rough === undefined ? 1 : rough, flatShading: true });
    const many = (geo, mat, list) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(geo, mat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      list.forEach(([x, y, z, sx, sy, sz, ry, rx], i) => { q.setFromEuler(e.set(rx || 0, ry || 0, 0, 'YXZ')); M4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)); m.setMatrixAt(i, M4); });
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m);
    };
    const bank = [], bush = [], bush2 = [];
    for (const [x, z, hx, hz] of D.hedges || []) {
      const alongX = hx >= hz, L = Math.max(hx, hz) * 2, n = Math.ceil(L / 4);
      for (let k = 0; k < n; k++) {
        const t = -L / 2 + (k + 0.5) * L / n, px = x + (alongX ? t : 0), pz = z + (alongX ? 0 : t), y = height(px, pz);
        bank.push([px, y + 0.6, pz, alongX ? L / n + 0.1 : hx * 2, 1.6, alongX ? hz * 2 : L / n + 0.1]);
        for (let j = 0; j < 3; j++) {
          const a = t + (j - 1) * 1.35, bx = x + (alongX ? a : (rnd() - 0.5) * 0.6), bz = z + (alongX ? (rnd() - 0.5) * 0.6 : a), s = 1.1 + rnd() * 0.7;
          (rnd() < 0.5 ? bush : bush2).push([bx, height(bx, bz) + 1.6 + rnd() * 0.8, bz, s, s * (0.85 + rnd() * 0.4), s, rnd() * 6]);
        }
      }
    }
    many(new THREE.BoxGeometry(1, 1, 1), solid(0x4a3f28), bank);
    many(new THREE.IcosahedronGeometry(1, 0), solid(0x35501f), bush);
    many(new THREE.IcosahedronGeometry(1, 0), solid(0x46602a), bush2);
    // 土の盛り（見た目だけ。弾は抜ける）
    const mound = [];
    for (const [x, z, hx, hz, h] of D.berms || []) mound.push([x, height(x, z) + h / 2 - 0.15, z, hx, h, hz]);
    many(new THREE.CylinderGeometry(0.55, 1.2, 1, 4).rotateY(Math.PI / 4).scale(1.414, 1, 1.414), solid(D.bermColor || 0xa8905c), mound);
    // ピアノ線: 低い輪を並べる
    const coil = [];
    for (const [x, z, hx, hz] of D.wire || []) for (let px = x - hx + 0.6; px < x + hx; px += 0.55) for (let pz = z - hz + 0.6; pz < z + hz; pz += 1.6)
      coil.push([px, height(px, pz) + 0.14, pz + (rnd() - 0.5) * 0.5, 1, 1, 1, Math.PI / 2 + (rnd() - 0.5) * 0.5]);
    many(new THREE.TorusGeometry(0.24, 0.012, 3, 10), solid(0x2c2c2a, 0.5), coil);
    // 線路（枕木とレール）
    const tie = [], rail = [];
    for (const [a, b] of D.rails || []) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / 2);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = height(x, z);
        for (const d of [-0.66, 0, 0.66]) tie.push([x + Math.sin(ry) * d, y + 0.08, z + Math.cos(ry) * d, 2.4, 0.14, 0.26, ry]);
        for (const s of [-0.75, 0.75]) rail.push([x + Math.cos(ry) * s, y + 0.22, z - Math.sin(ry) * s, 0.08, 0.14, len / n + 0.05, ry]);
      }
    }
    many(new THREE.BoxGeometry(1, 1, 1), solid(0x3a2c20), tie);
    many(new THREE.BoxGeometry(1, 1, 1), solid(0x6a625a, 0.5), rail);
  }
  function river(D) {
    const bag = Bag(), H = TK.hmap, r = D.river;
    seed = 23;
    const ripple = canvas(128, 128, (g, w, h) => { g.fillStyle = grey(200); g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.strokeStyle = grey(rnd() < 0.5 ? 255 : 140, 0.5); g.lineWidth = 1.5; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + rnd() * 14, y + (rnd() - 0.5) * 3); g.stroke(); } });
    for (let x = -340; x < 340; x += 4) {
      const a = H.riverZ(x), b = H.riverZ(x + 4), w = r.half + 3.5;
      quad(bag, [x, r.water, a - w], [x + 4, r.water, b - w], [x + 4, r.water, b + w], [x, r.water, a + w], 0.5, w / 4, lin(0x1e2a28));
    }
    const m = mesh(bag, ripple, { roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.92 });
    m.castShadow = false; m.userData.water = true;
    return m;
  }

  // ---- 橋
  function bridge(D) {
    const b = D.bridge, r = D.river, H = TK.hmap, len = b.half * 2 / b.spans, W = (b.width + 0.55) * 2, bed = r.bed - 0.3;
    seed = 41;
    const face = canvas(256, 256, (g, w, h) => stones(g, w, h, 22)); face.repeat.set(1 / 4, 1 / 4);
    const stoneMat = new THREE.MeshStandardMaterial({ color: lin(0x968e80), map: face, roughness: 1 });
    const capMat = new THREE.MeshStandardMaterial({ color: lin(0xaaa294), roughness: 1, flatShading: true });
    const deckTex = canvas(128, 128, (g, w, h) => stones(g, w, h, 11)); deckTex.repeat.set(2, 2);
    const deckMat = new THREE.MeshStandardMaterial({ color: lin(0x6b655c), map: deckTex, roughness: 0.7 });
    const add = (parent, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    spans = [];
    for (let i = 0; i < b.spans; i++) {
      const z0 = -b.half + len * i, z1 = z0 + len, g = new THREE.Group(), mid = (z0 + z1) / 2;
      const top = z => H.deckY(z) - 0.06;
      // 側面の形: 上は路面、下は半円に近いアーチをくりぬく
      const s = new THREE.Shape(), a = z0 + 0.9, c = z1 - 0.9, spring = r.water - 0.1, crown = H.deckY(mid) - 0.75;
      s.moveTo(z0, bed); s.lineTo(a, bed); s.lineTo(a, spring);
      for (let k = 1; k < 16; k++) { const t = Math.PI * (1 - k / 16); s.lineTo(mid + Math.cos(t) * (c - a) / 2, spring + Math.sin(t) * (crown - spring)); }
      s.lineTo(c, spring); s.lineTo(c, bed); s.lineTo(z1, bed);
      for (let k = 6; k >= 0; k--) { const z = z0 + len * k / 6; s.lineTo(z, top(z)); }
      const body = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(b.x + W / 2, 0, 0);
      add(g, body, stoneMat);
      // アーチの縁石
      const arc = k => { const t = Math.PI * (1 - k / 15); return [mid + Math.cos(t) * ((c - a) / 2 + 0.18), spring + Math.sin(t) * (crown - spring + 0.18)]; };
      for (const side of [-1, 1]) for (let k = 0; k < 15; k++) {
        const [za, ya] = arc(k), [zb, yb] = arc(k + 1), dz = zb - za, dy = yb - ya;
        const v = add(g, new THREE.BoxGeometry(0.16, 0.42, Math.hypot(dz, dy) + 0.09), capMat);   // 外側の角にすき間が出ないよう少し長く
        v.position.set(b.x + side * (W / 2 + 0.03), (ya + yb) / 2, (za + zb) / 2); v.rotation.x = -Math.atan2(dy, dz);
      }
      // 路面と欄干（笠石と、ところどころの柱）
      for (let k = 0; k < 6; k++) {
        const za = z0 + len * k / 6, zb = za + len / 6, zc = (za + zb) / 2, y = H.deckY(zc), tilt = -Math.atan2(H.deckY(zb) - H.deckY(za), len / 6);
        const d = add(g, new THREE.BoxGeometry(b.width * 2, 0.16, len / 6 + 0.04), deckMat); d.position.set(b.x, y - 0.06, zc); d.rotation.x = tilt;
        for (const side of [-1, 1]) {
          const p = add(g, new THREE.BoxGeometry(0.42, 0.92, len / 6 + 0.02), stoneMat); p.position.set(b.x + side * (b.width + 0.3), y + 0.44, zc); p.rotation.x = tilt;
          const cap = add(g, new THREE.BoxGeometry(0.56, 0.14, len / 6 + 0.02), capMat); cap.position.set(b.x + side * (b.width + 0.3), y + 0.97, zc); cap.rotation.x = tilt;
        }
      }
      g.userData.mid = mid; root.add(g); spans.push(g);
    }
    // 橋脚の水切り（上流・下流とも尖らせ、円錐の石の頭をのせる）
    for (let i = 1; i < b.spans; i++) {
      const z = -b.half + len * i;
      for (const side of [-1, 1]) {
        const s = new THREE.Shape(); s.moveTo(0, -1.15); s.lineTo(side * 1.9, 0); s.lineTo(0, 1.15);
        const h = r.water + 1.1 - bed, geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(b.x + side * W / 2, bed, z);
        add(root, geo, stoneMat);
        const cone = add(root, new THREE.ConeGeometry(1.05, 1.1, 8), capMat);
        cone.position.set(b.x + side * (W / 2 + 0.55), r.water + 1.6, z); cone.scale.set(0.8, 1, 1.05);
      }
    }
    // 両端の親柱
    for (const z of [-b.half, b.half]) for (const side of [-1, 1]) {
      const y = H.deckY(z), p = add(root, new THREE.BoxGeometry(0.75, 1.9, 0.75), stoneMat);
      p.position.set(b.x + side * (b.width + 0.42), y + 0.6, z);
      add(root, new THREE.ConeGeometry(0.55, 0.45, 4).rotateY(Math.PI / 4), capMat).position.set(p.position.x, y + 1.77, z);
    }
    // 落ちたあとのがれき（爆破まで隠す）
    const [g0, g1] = H.gap(), list = [];
    for (let i = 0; i < 90; i++) list.push([b.x + (rnd() - 0.5) * W * 1.5, r.water - 0.5 + rnd() * 0.9, g0 + rnd() * (g1 - g0), 0.3 + rnd() * rnd() * 1.1, 0x8c857a]);
    debris = rocks(list, root); debris.visible = false;
  }

  function build(group, height) {
    const D = TK.hmap.data;
    root = group; fall = -1; dusk = 0; spans = []; debris = null;
    roads(D); if (D.river) river(D); if (D.bridge) bridge(D); buildings(D, height); field(D, TK.hmap.ground);
    // 擱座した車両
    for (const w of D.wrecks || []) {
      const v = TK.models.build(w.id), burnt = new THREE.MeshStandardMaterial({ color: lin(0x2c2a26), roughness: 1 });
      for (const m of v.meshes) m.material = burnt;
      v.root.position.set(w.x, height(w.x, w.z), w.z); v.root.rotation.set(0.04, w.h, 0.06); v.turret.rotation.y = 0.5; v.gun.rotation.x = 0.1;
      root.add(v.root);
    }
    // 電柱と電線（写真の町並みにある）
    const pole = new THREE.MeshStandardMaterial({ color: lin(0x3a2e22), roughness: 1 });
    for (const [x, z] of D.poles || []) {
      const y = height(x, z);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8, 6).translate(0, 4, 0), pole); p.position.set(x, y, z); p.castShadow = true; root.add(p);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), pole); arm.position.set(x, y + 7.5, z); root.add(arm);
    }
  }

  // 地面の色（泥・町の土・林の下草・川岸）
  const mud = lin(0x4a3f2e), town = lin(0x5a574e), bank = lin(0x2e2c22), wood = lin(0x2f3522), cliff = lin(0x5a564c);
  function paint(c, x, z, y) {
    const H = TK.hmap, D = H.data, road = H.roadDist(x, z);
    if (!D.river) {                                              // 橋の無い地図: 道ぎわの土と、地図の指定する色の面
      if (road < 3) c.lerp(lin(D.roadColor || 0x4a3f2e), Math.max(0, 0.6 - Math.max(0, road) * 0.2));
      for (const [px, pz, rx, rz, color, k] of D.tint || []) { const d = Math.hypot((x - px) / rx, (z - pz) / rz); if (d < 1.2) c.lerp(lin(color), k * Math.max(0, Math.min(1, (1.2 - d) * 3))); }
      for (const [dx, dz, hx, hz] of D.ditches || []) if (Math.abs(x - dx) < hx + 1.5 && Math.abs(z - dz) < hz + 1.5) c.lerp(lin(0x2a2418), 0.6);
      for (const [wx, wz, rx, rz] of D.woods || []) { const d = Math.hypot((x - wx) / rx, (z - wz) / rz); if (d < 1.15) c.lerp(wood, 0.6 * Math.min(1, (1.15 - d) * 3)); }
      return;
    }
    if (road < 3.5) c.lerp(mud, Math.max(0, 0.75 - Math.max(0, road) * 0.2));
    if (z > 24 && z < 170 && x > -90 && x < 70) c.lerp(town, 0.4);
    for (const [wx, wz, rx, rz] of D.woods) { const d = Math.hypot((x - wx) / rx, (z - wz) / rz); if (d < 1.15) c.lerp(wood, 0.6 * Math.min(1, (1.15 - d) * 3)); }
    const d = Math.abs(z - H.riverZ(x)) - D.river.half;
    if (d < 4) c.lerp(bank, Math.max(0, Math.min(0.85, (4 - d) / 4)));
    if (Math.abs(x - D.bridge.x) > D.ground.cliffIn + 1 && z < -14 && z > -122 && x < D.bridge.x) c.lerp(cliff, Math.min(0.7, Math.max(0, y - 3) * 0.12));
  }

  // 爆破: 落ちる径間を動かし始める
  function blow() { fall = 0; if (debris) debris.visible = true; }
  function update(scene, B, dt) {
    const M = B.mission;
    if (fall >= 0 && fall < 1.6 && spans.length) {
      fall += dt;
      const g = spans[TK.hmap.data.bridge.blow], k = Math.min(1, (fall / 1.3) ** 2);
      // 径間の中心を軸に傾けながら落とす
      const mid = g.userData.mid, a = 0.2 * k;
      g.rotation.set(a, 0, 0.05 * k);
      g.position.set(0, -3.6 * k + mid * Math.sin(a), mid * (1 - Math.cos(a)));
    }
    // 夕暮れ: 爆破の段になったら空と光を落とす
    const want = M && M.night ? 1 : 0;
    dusk += (want - dusk) * Math.min(1, dt * 0.25);
    const sky = lin(TK.weather.look(TK.world.stage).sky).lerp(lin(0x2b3142), dusk * 0.8);
    scene.background = sky; if (scene.fog) scene.fog.color.copy(sky);
    for (const l of scene.children) if (l.isLight) { if (l.userData.base === undefined) l.userData.base = l.intensity; l.intensity = l.userData.base * (1 - dusk * 0.42); }
  }
  // 固定地図を離れたら光を戻す
  function restore(scene) { for (const l of scene.children) if (l.isLight && l.userData.base !== undefined) { l.intensity = l.userData.base; delete l.userData.base; } }      // 次の戦いは天気が違うので、覚え直す

  // ミニマップ: 川・道・橋
  function mini(g, X, Y, s) {
    const H = TK.hmap, D = H.data;
    const line = (pts, w, color) => { g.strokeStyle = color; g.lineWidth = w * s; g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z))); g.stroke(); };
    if (D.river) { const water = []; for (let x = -200; x <= 200; x += 20) water.push([x, H.riverZ(x)]); line(water, D.river.half * 2, 'rgba(60,110,160,.75)'); }
    for (const r of D.roads || []) line(r.pts, r.w * 0.6, 'rgba(200,180,140,.45)');
    for (const l of D.rails || []) line(l, 3, 'rgba(40,40,40,.8)');
    if (!D.bridge) { g.lineWidth = 1; return; }
    const b = D.bridge, [g0, g1] = H.gap();
    if (H.blown) { line([[b.x, -b.half], [b.x, g0]], 9, '#d8d0c0'); line([[b.x, g1], [b.x, b.half]], 9, '#d8d0c0'); }
    else line([[b.x, -b.half], [b.x, b.half]], 9, '#d8d0c0');
    g.lineWidth = 1;
  }
  return { build, paint, blow, update, restore, mini };
})();
