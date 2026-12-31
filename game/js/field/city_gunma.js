// 戦車戦 - 実在の駅前を元にした市街地（迎撃戦用）。高崎駅西口・伊勢崎駅南口
//  形の作り方は field/city.js と同じ（道路・建物の箱）。ここは配置のデータと、駅・線路・デッキ・高架など駅前らしい見た目を足す
//  建物・道路・線路は国土地理院のベクトルタイルから作った（出典: 国土地理院。データは field/city_gunma_data.js、作り方は render/gsi/）
//  地図データにない駅舎・デッキ・広場の舗装は、目安で足してある。建物の高さは地図にないので、建物の種類（普通・堅ろう・高層）と広さから決めた
//  迎撃戦では自分の隊が (0, -30) から北（+z）を向いて出るので、どちらも駅を -z 側に置き、駅前広場を守る形にしてある
window.TK = window.TK || {};

TK.cityMaps = (function () {
  const R = (x0, x1, z0, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 });
  // 建物（ビル。砲弾を止める）。floors 階建て
  const bld = (x0, x1, z0, z1, floors, style, c) => Object.assign(R(x0, x1, z0, z1), { kind: 'house', style, ruin: false, h: floors * 3.3 + 0.6, c });
  // 道路。dir は長い方向（'x' 東西に延びる帯 / 'z' 南北に延びる帯）
  const road = (x0, x1, z0, z1) => Object.assign(R(x0, x1, z0, z1), { dir: x1 - x0 > z1 - z0 ? 'x' : 'z' });
  const pillar = (x, z, r, h) => ({ kind: 'pillar', x, z, hx: r, hz: r, h });
  const C = { white: 0xc9c6bf, gray: 0xa4a39e, beige: 0xbdb19c, brown: 0x9e8b78, blue: 0x9aa3ab, dark: 0x85827c };

  const COLS = [C.white, C.gray, C.beige, C.blue, C.brown, C.dark], SHACK = [0xd2ccc0, 0xc4baa8, 0xb8b4ac, 0xcfc4b0];
  const hit = (o, x0, x1, z0, z1) => o.x + o.hx > x0 && o.x - o.hx < x1 && o.z + o.hz > z0 && o.z - o.hz < z1;
  // 地図データ（city_gunma_data.js）から、建物の箱・道路・線路・屋根を作る。keep: 建物を置かない場所 [x0, x1, z0, z1]
  function fromData(D, keep) {
    const obstacles = [], roads = [], extra = { rails: [], decks: [], signs: [], roofs: [] };
    for (const [k, x0, x1, z0, z1, fl, c] of D.b) {
      const o = k === 's'
        ? Object.assign(R(x0, x1, z0, z1), { kind: 'shack', soft: 1, hp: 2, h: 5.4 + c * 0.4, c: SHACK[c % 4] })
        : bld(x0, x1, z0, z1, fl, fl >= 6 ? 'office' : ['flat', 'brick', 'office'][c % 3], COLS[c % 6]);
      if (!keep.some(a => hit(o, ...a))) obstacles.push(o);
    }
    // 道路: 表示は路面の1枚（extra.surf）。当たりと「道の上か」の判定用に、中心線に沿って小さな箱を並べる
    for (const [w, ...c] of D.r) for (let i = 0; i + 3 < c.length; i += 2) {
      const x0 = c[i], z0 = c[i + 1], x1 = c[i + 2], z1 = c[i + 3], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / w));
      for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; roads.push(Object.assign(road(x - w / 2, x + w / 2, z - w / 2, z + w / 2), { rot: 1 })); }
    }
    extra.surf = D.surf; extra.xw = D.xw; extra.mark = D.mark;
    for (const [x0, x1, z0, z1, up, shape] of D.roof) extra.roofs.push({ x0, x1, z0, z1, y: up ? 15.5 : 4.2, shape });
    // 線路（路線の中心線。1本が複線）。高架は桁の下の柱（16mおき、近い柱はまとめる）だけが通れない
    const seen = new Set();
    for (const [up, ...c] of D.rail) {
      const pts = []; for (let i = 0; i + 1 < c.length; i += 2) pts.push([c[i], c[i + 1]]);
      extra.rails.push({ up: !!up, pts });
      if (!up) continue;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
        for (let t = 0; t <= L; t += 16) {
          const x = x0 + (x1 - x0) * t / L, z = z0 + (z1 - z0) * t / L, key = Math.round(x / 12) + ',' + Math.round(z / 12);
          if (seen.has(key) || Math.abs(x) > 196 || Math.abs(z) > 196 || keep.some(a => x > a[0] && x < a[1] && z > a[2] && z < a[3])) continue;
          seen.add(key); obstacles.push(pillar(x, z, 0.9, 7.9));
        }
      }
    }
    return { obstacles, roads, parks: [], walks: [], paved: [], extra };
  }

  // ------------------------------------------------ 高崎駅西口
  //  国土地理院の地図を 5.5 度回し、線路を x 軸にそろえた。+z が西（駅から離れる方）、-x が北
  //  駅舎の西の面は z=-110、その奥（東）が線路。自分の隊の前がロータリー
  function takasaki(rnd, H) {
    const spawn = [-52, 52, -50, -20], station = [-70, 90, -122, -98], deck = [-6, 86, -98, -62];
    const m = fromData(TK.cityGunmaData.takasaki, [spawn, station]), ex = m.extra;
    // 駅舎（地図データには駅舎の形がないので、線路の手前に置いた目安の箱）と駅名
    m.obstacles.push(bld(station[0], station[1], station[2], station[3] - 2, 5, 'office', C.white));
    ex.signs.push({ text: '高崎駅', x: 10, z: station[3] - 1.8, y: 13, w: 20 });
    // 駅前広場の舗装と、駅舎からロータリーへ渡るペデストリアンデッキ（2階の高さ。下は通れ、柱だけが通れない）
    m.paved.push(Object.assign(R(-6, 86, -98, -22), { c: 0x86827a }));
    ex.decks.push({ x0: deck[0], x1: deck[1], z0: deck[2], z1: deck[3], y: 6.5 });
    for (const x of [6, 30, 54, 76]) for (const z of [-90, -70]) m.obstacles.push(pillar(x, z, 0.7, 6.5));
    return m;
  }

  // ------------------------------------------------ 伊勢崎駅南口
  //  国土地理院の地図を 11.7 度回し、線路を x 軸にそろえた。+z が南、+x が東
  //  JR と東武の高架の下に駅、南口に駅前広場とバスのロータリー、その先に自分の隊
  function isesaki(rnd, H) {
    const spawn = [-52, 52, -50, -20], station = [-34, 34, -146, -112];
    const m = fromData(TK.cityGunmaData.isesaki, [spawn, station]), ex = m.extra;
    // 駅舎は高架の下（地図データには駅舎の形がないので目安の箱）
    m.obstacles.push(bld(station[0], station[1], station[2], station[3], 2, 'office', C.white));
    ex.signs.push({ text: '伊勢崎駅', x: 0, z: station[3] + 0.4, y: 8.6, w: 14 });
    m.paved.push(Object.assign(R(-40, 60, -112, -50), { c: 0x86827a }));
    return m;
  }

  // ------------------------------------------------ 表示（道路・建物は city.js、ここは舗装・駅・線路・デッキ・高架・柱）
  function build(group, data, height, lin) {
    const debris = TK.city.build(group, Object.assign({}, data, { roads: [], plain: 1 }), height, lin);     // 道路の帯は描かない（路面はこのあと1枚で描く）
    const T = TK.fieldTex, ex = data.extra;
    const mats = new Map(), mat = (k, f) => { if (!mats.has(k)) mats.set(k, f()); return mats.get(k); };
    const walk = T.sidewalk();
    // 舗装（広場・歩道・駐車場）: 地面に沿う板
    for (const p of data.paved) {
      const g = new THREE.PlaneGeometry(p.hx * 2, p.hz * 2, Math.max(1, Math.ceil(p.hx / 4)), Math.max(1, Math.ceil(p.hz / 4))).rotateX(-Math.PI / 2);
      const a = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < a.count; i++) { const x = a.getX(i) + p.x, z = a.getZ(i) + p.z; a.setXYZ(i, x, height(x, z) + 0.05, z); uv.setXY(i, x / 4, z / 4); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat('pave' + p.c, () => TK.fieldGround.grounded(new THREE.MeshStandardMaterial({ map: p.green ? null : p.asphalt ? T.road() : walk, color: lin(p.c), roughness: 1, polygonOffset: true, polygonOffsetFactor: p.green ? -3 : -1, polygonOffsetUnits: p.green ? -3 : -1 }))));
      m.receiveShadow = true; group.add(m);
    }
    const concrete = mat('conc', () => new THREE.MeshStandardMaterial({ color: lin(0x8c8a85), roughness: 0.95 }));
    const steel = mat('steel', () => new THREE.MeshStandardMaterial({ color: lin(0x6d6a66), roughness: 0.5, metalness: 0.6 }));
    const box = (x0, x1, y0, y1, z0, z1, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; group.add(b); return b; };
    const base = (x, z) => height(x, z);
    // 柱
    for (const o of data.obstacles) if (o.kind === 'pillar') {
      const top = o.h, m = new THREE.Mesh(new THREE.CylinderGeometry(o.hx, o.hx, top + 1, 10), concrete);
      m.position.set(o.x, o.y + (top + 1) / 2, o.z); m.castShadow = true; o.mesh = m; group.add(m);
    }
    // ペデストリアンデッキ: 床と手すり
    for (const d of ex.decks) {
      const y = base((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2) + d.y;
      box(d.x0, d.x1, y - 0.6, y, d.z0, d.z1, concrete);
      const rail = mat('rail', () => new THREE.MeshStandardMaterial({ color: lin(0xd8dde0), roughness: 0.3, metalness: 0.4, transparent: true, opacity: 0.6 }));
      box(d.x0, d.x1, y, y + 1.1, d.z1 - 0.1, d.z1, rail); box(d.x0, d.x1, y, y + 1.1, d.z0, d.z0 + 0.1, rail);
      if (d.x1 - d.x0 > 30) { box(d.x0, d.x0 + 0.1, y, y + 1.1, d.z0, d.z1, rail); box(d.x1 - 0.1, d.x1, y, y + 1.1, d.z0, d.z1, rail); }
    }
    // 路面: 交差点も含めて1枚の面。地面の高さに合わせる
    if (ex.surf) {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g2 = c.getContext('2d');
      g2.fillStyle = '#4c4b48'; g2.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5000; i++) { const k = 55 + Math.random() * 60; g2.fillStyle = 'rgba(' + k + ',' + k + ',' + (k - 4) + ',0.45)'; g2.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
      const asphalt = TK.fieldGround.grounded(new THREE.MeshStandardMaterial({ map: t, color: lin(0xb8b8b8), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      for (const [v, ix] of ex.surf) {
        const pos = new Float32Array(v.length / 2 * 3), uv = new Float32Array(v.length);
        for (let i = 0; i < v.length / 2; i++) { const x = v[2 * i], z = v[2 * i + 1]; pos.set([x, height(x, z) + 0.12, z], i * 3); uv[2 * i] = x / 8; uv[2 * i + 1] = z / 8; }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(ix); geo.computeVertexNormals();
        if (geo.attributes.normal.getY(0) < 0) { const a = geo.index.array; for (let i = 0; i < a.length; i += 3) { const k = a[i]; a[i] = a[i + 1]; a[i + 1] = k; } geo.computeVertexNormals(); }
        const m = new THREE.Mesh(geo, asphalt); m.receiveShadow = true; group.add(m);
      }
    }
    // 白線: 横断歩道のしま・停止線・センターラインの破線（1枚の InstancedMesh）
    const lines = (ex.xw || []).map(([x, z, a, w, l]) => [x, z, a, w, l]).concat((ex.mark || []).map(([x, z, a, l, w]) => [x, z, a, w, l]));
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    if (lines.length) {
      const paint = new THREE.MeshStandardMaterial({ color: lin(0xd8d6cf), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), paint, lines.length);
      lines.forEach(([x, z, a, w, l], i) => { Q.setFromAxisAngle(UP, a); P.set(x, height(x, z) + 0.16, z); S.set(w, 1, l); im.setMatrixAt(i, M4.compose(P, Q, S)); });
      im.receiveShadow = true; group.add(im);
    }
    // 線路と高架橋: 中心線に沿った帯（角はつなぐ）。地上は砂利とレール（複線）、高架は桁の床・裏・側壁の上に砂利とレール
    const gravel = mat('gravel', () => new THREE.MeshStandardMaterial({ color: lin(0x6a665f), roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const steel2 = mat('steel2', () => new THREE.MeshStandardMaterial({ color: lin(0x8a8784), roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
    const conc2 = mat('conc2', () => new THREE.MeshStandardMaterial({ color: lin(0x8c8a85), roughness: 0.95, side: THREE.DoubleSide }));
    //  中心線を4m以下に刻み、各点で左右の向き（角は二等分）を出す
    const prep = pts => {
      const q = [];
      for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4)); for (let k = 0; k < n; k++) q.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]); }
      q.push(pts[pts.length - 1]);
      return q.map((p, i) => {
        const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
        return [p[0], p[1], -dz / L, dx / L];
      });
    };
    const geoOf = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    //  横に o0〜o1 の平らな帯（高さ y は地面から）
    const flat = (q, o0, o1, y, pos, idx) => {
      const s = pos.length / 3;
      q.forEach(([x, z, nx, nz], i) => { for (const o of [o0, o1]) { const px = x + nx * o, pz = z + nz * o; pos.push(px, height(px, pz) * (y > 5 ? 0 : 1) + (y > 5 ? height(x, z) : 0) + y, pz); } if (i) idx.push(s + 2 * i - 2, s + 2 * i - 1, s + 2 * i, s + 2 * i - 1, s + 2 * i + 1, s + 2 * i); });
    };
    //  横 o の位置に立つ壁（y0〜y1）
    const wall = (q, o, y0, y1, pos, idx) => {
      const s = pos.length / 3;
      q.forEach(([x, z, nx, nz], i) => { const px = x + nx * o, pz = z + nz * o, g = height(x, z); pos.push(px, g + y0, pz, px, g + y1, pz); if (i) idx.push(s + 2 * i - 2, s + 2 * i - 1, s + 2 * i, s + 2 * i - 1, s + 2 * i + 1, s + 2 * i); });
    };
    const G = { gravel: [[], []], steel: [[], []], deck: [[], []] };
    for (const r of ex.rails) {
      if (r.pts.length < 2) continue;
      const q = prep(r.pts), y = r.up ? 9.6 : 0.1;
      flat(q, -3.4, 3.4, y, ...G.gravel);
      for (const c of [-2, 2]) for (const s2 of [-0.72, 0.72]) flat(q, c + s2 - 0.05, c + s2 + 0.05, y + 0.16, ...G.steel);
      if (r.up) { flat(q, -3.8, 3.8, 9.5, ...G.deck); flat(q, -3.8, 3.8, 7.9, ...G.deck); for (const o of [-3.8, 3.8]) wall(q, o, 7.9, 10.7, ...G.deck); }
    }
    for (const [k, m] of [['gravel', gravel], ['steel', steel2], ['deck', conc2]]) {
      if (!G[k][1].length) continue;
      const mesh = new THREE.Mesh(geoOf(...G[k]), m); mesh.castShadow = k === 'deck'; mesh.receiveShadow = true; group.add(mesh);
    }
    // 屋根（ホームの上屋・バス停）
    const roofM = mat('roofs', () => new THREE.MeshStandardMaterial({ color: lin(0x8a8f94), roughness: 0.6, metalness: 0.3 }));
    const roofM2 = mat('roofs2', () => new THREE.MeshStandardMaterial({ color: lin(0x8a8f94), roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
    for (const r of ex.roofs) {
      const y = base((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2) + r.y;
      if (!r.shape) { box(r.x0, r.x1, y, y + 0.3, r.z0, r.z1, roofM); continue; }
      const [v, ix] = r.shape, pos = [];                  // 地図の形のままの屋根（薄い板）
      for (let i = 0; i < v.length; i += 2) pos.push(v[i], y + 0.3, v[i + 1]);
      const m = new THREE.Mesh(geoOf(pos, ix), roofM2); m.castShadow = m.receiveShadow = true; group.add(m);
    }
    // 駅名の看板
    for (const s of ex.signs) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const g = c.getContext('2d'); g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#1d4f8a'; g.fillRect(0, 108, 512, 20);
      g.fillStyle = '#20242a'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.text, 256, 56);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w / 4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
      m.position.set(s.x, base(s.x, s.z) + s.y, s.z + 0.05); m.rotation.y = 0; group.add(m);
    }
    return debris;
  }

  return { takasaki: { layout: takasaki, build }, isesaki: { layout: isesaki, build } };
})();
