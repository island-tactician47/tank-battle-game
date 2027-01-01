// 戦車戦 - 任務の表示（拠点・偵察の旗・味方陣地の円・車列の道しるべ）
window.TK = window.TK || {};

TK.missionView = (function () {
  let group = null, scene = null, M = null, flags = [];
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  // 丘でも見えるように、円の頂点を1つずつ地面の高さに合わせる
  function drape(geo, x, z, lift) {
    const W = TK.world, p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, W.height(x + p.getX(i), z + p.getZ(i)) + lift);
    return geo;
  }
  function ring(x, z, r, color) {
    const mat = o => new THREE.MeshBasicMaterial({ color: lin(color), transparent: true, opacity: o, depthWrite: false, fog: false });
    const g = new THREE.Mesh(drape(new THREE.RingGeometry(r - 1.2, r, 96).rotateX(-Math.PI / 2), x, z, 0.35), mat(0.95));
    g.position.set(x, 0, z); g.renderOrder = 3; group.add(g);
    // 内側の塗りは、半径方向にも分けて地面に沿わせる
    const fill = new THREE.Mesh(drape(new THREE.RingGeometry(0.01, r - 1.2, 64, 12).rotateX(-Math.PI / 2), x, z, 0.3), mat(0.28));
    fill.position.set(x, 0, z); group.add(fill);
    return g;
  }
  function flag(x, z, color) {
    const W = TK.world, y = W.height(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 6).translate(0, 3, 0), new THREE.MeshStandardMaterial({ color: lin(0xdddddd) }));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1).translate(0.9, 5.3, 0), new THREE.MeshBasicMaterial({ color: lin(color), side: THREE.DoubleSide }));
    g.add(pole, cloth); g.userData.cloth = cloth; group.add(g);
    return g;
  }
  // 要塞の壁: コンクリートの区切りと、上の胸壁。2026-12-25 コンクリートの模様・銃眼・壁の前の対戦車障害物・鉄条網・砲撃の穴を足した（見た目だけ。当たり判定は変えない）
  function walls(list) {
    const W = TK.world, tex = TK.fieldTex.concrete();
    const mat = new THREE.MeshStandardMaterial({ color: lin(M.wallColor || 0x9a968a), map: tex, roughness: 1 }), cap = new THREE.MeshStandardMaterial({ color: lin(M.wallColor || 0x9a968a).multiplyScalar(0.7), map: tex, roughness: 1 });
    const dark = new THREE.MeshBasicMaterial({ color: 0x0c0b0a }), steel = new THREE.MeshStandardMaterial({ color: lin(0x4a4540), roughness: 0.8, metalness: 0.3 });
    const front = new Map(), side = M.foeSide || -1;                   // 壁ごとに、攻め手の面（ふつうは z が小さい側。防衛線は大きい側: foeSide）
    for (const o of list) {
      const box = new THREE.BoxGeometry(o.hx * 2 - 0.15, o.h, o.hz * 2), uv = box.attributes.uv, n = box.attributes.normal, q = box.attributes.position;
      for (let i = 0; i < uv.count; i++) {                             // 模様が引き伸ばされないよう、面の大きさに合わせて繰り返す（約4m）
        const ax = Math.abs(n.getX(i)) > 0.5 ? [q.getZ(i), q.getY(i)] : Math.abs(n.getY(i)) > 0.5 ? [q.getX(i), q.getZ(i)] : [q.getX(i), q.getY(i)];
        uv.setXY(i, (ax[0] + o.x) / 4, ax[1] / 4);
      }
      const body = new THREE.Mesh(box, mat); body.position.set(o.x, o.y + o.h / 2, o.z);
      body.castShadow = body.receiveShadow = true; group.add(body);
      for (let x = -o.hx + 1.2; x < o.hx; x += 3.2) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, o.hz * 2 - 1), cap); m.position.set(o.x + x, o.y + o.h + 0.45, o.z); m.castShadow = true; group.add(m);
      }
      for (let x = -o.hx + 4; x < o.hx - 2; x += 8) {                  // 銃眼（両面）
        for (const side of [-1, 1]) { const sl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.35), dark); sl.position.set(o.x + x, o.y + o.h * 0.68, o.z + side * (o.hz + 0.02)); if (side < 0) sl.rotation.y = Math.PI; group.add(sl); }
      }
      if (o.bare || M.kind === 'hold' && o.hz > o.hx) continue;        // 防衛線: 縦の壁と囲いの横・後ろには、障害物を並べない
      if (!front.has(o.z)) front.set(o.z, []);
      front.get(o.z).push(o);
    }
    // 壁の手前 5〜9m に、鉄骨を組んだ対戦車障害物と鉄条網（壁が続く所だけ。門の前は空ける）
    const beam = new THREE.BoxGeometry(0.22, 0.22, 2.3), hedge = new THREE.Group();
    [[0, 0, 0.6], [Math.PI / 2, 0, 0.6], [0, Math.PI / 2, -0.6]].forEach(([a, b, c]) => { const m = new THREE.Mesh(beam, steel); m.rotation.set(a + 0.62, b, c); m.position.y = 0.75; m.castShadow = true; hedge.add(m); });
    const post = new THREE.CylinderGeometry(0.06, 0.06, 1.3, 4).translate(0, 0.65, 0), wire = new THREE.LineBasicMaterial({ color: 0x3a3630 });
    for (const [z, segs] of front) {
      for (const o of segs) {
        for (let x = o.x - o.hx + 2.5; x < o.x + o.hx - 1.5; x += 5) {
          const h = hedge.clone(), hz = z + side * (o.hz + 5.5 + ((x * 7) % 3));
          h.position.set(x, W.height(x, hz), hz); h.rotation.y = x * 1.3; group.add(h);
        }
        const pts = [], wz = z + side * (o.hz + 9.5);
        for (let x = o.x - o.hx + 1; x <= o.x + o.hx - 1; x += 1.4) pts.push(new THREE.Vector3(x, W.height(x, wz) + 0.45 + 0.35 * Math.abs(Math.sin(x * 2.3)), wz + 0.25 * Math.sin(x * 4.1)));
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
        const top = pts.map(v => v.clone().setY(v.y + 0.5)); group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(top), wire));
        for (let x = o.x - o.hx + 1; x <= o.x + o.hx - 1; x += 4.2) { const m = new THREE.Mesh(post, steel); m.position.set(x, W.height(x, wz), wz); group.add(m); }
      }
    }
    // 攻め手側の野原に、砲撃でできた穴（地面に沿わせた焦げ跡）
    const zs = [...front.keys()], z0 = side > 0 ? Math.max(...zs) : Math.min(...zs), scar = new THREE.MeshBasicMaterial({ map: TK.fieldTex.scorch(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (let i = 0; i < 70; i++) {
      const x = Math.sin(i * 12.989) * (M.kind === 'hold' ? W.WIDE : W.HALF) * 0.8, z = z0 + side * (20 + Math.abs(Math.sin(i * 78.233)) * 220), r = 2.5 + (i % 5) * 0.9;
      const g = drape(new THREE.PlaneGeometry(r * 2, r * 2, 4, 4).rotateX(-Math.PI / 2), x, z, 0.06);
      const m = new THREE.Mesh(g, scar); m.position.set(x, 0, z); m.renderOrder = 1; group.add(m);
    }
  }
  // 艦砲塔の砲台: 車両の形を隠して、大和の主砲塔を小さくしたものと、コンクリートの台座を付ける
  let navalShip = null;
  function naval(v) {
    v.wreck = mat => { v.wrecked = mat; for (const m of v.extra) m.material = mat; };
    for (const m of v.meshes) m.visible = false;
    const k = TK.byId[v.id].scale || 1;                     // 砲塔と台座の大きさ
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.5 * k, 4.0 * k, 1.8 * k, 20), new THREE.MeshStandardMaterial({ color: lin(0x8d8a7e), roughness: 1 }));
    base.position.y = 0.9 * k; base.userData.mat = base.material; v.base = base; base.castShadow = base.receiveShadow = true; v.root.add(base);
    const holder = new THREE.Group(); holder.position.y = 0.55 * k; v.turret.add(holder);
    v.extra = [base];                                       // 撃破で焼けた色にする物と、後始末する物
    const sv = navalShip || (navalShip = TK.ship.create(TK.YAMATO));   // 大和の形は1回だけ読んで使い回す
    let shown = '', tries = 0;
    const put = () => {
      if (sv.quality !== shown && sv.turrets[0]) {
        shown = sv.quality;
        const n = sv.turrets[0].clone(); n.position.set(0, 0, 0); n.rotation.set(0, -Math.PI / 2, 0);
        holder.clear(); holder.add(n); holder.scale.setScalar(0.38 * k);
        v.extra = [base]; n.traverse(o => { if (o.isMesh) v.extra.push(o); });
        if (v.wrecked) v.wreck(v.wrecked);
      }
      if (shown !== 'full' && ++tries < 120 && (holder.parent && v.root.parent || tries < 4)) setTimeout(put, 500);
    };
    put();
  }
  // ビーコン: 光の柱を立てた黄色い箱。運ばれている間は車両の上に出る
  let mark = null, domes = [];      // domes: 司令部のシールド
  function beaconMesh() {
    const g = new THREE.Group(), mat = o => new THREE.MeshBasicMaterial({ color: lin(0xffd24a), transparent: o < 1, opacity: o, depthWrite: o === 1, fog: false });
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), mat(1));
    g.add(body, new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 10, 1, true).translate(0, 20, 0), mat(0.35)));
    g.userData = { body, mat: g.children.map(c => c.material) }; group.add(g);
    return g;
  }
  let marks = [];
  function attach(sc, m) {
    detach(); scene = sc; M = m; flags = [];
    group = new THREE.Group(); scene.add(group);
    if (M.kind === 'bridge') { const b = TK.hmap.data.bridge; M.ring = ring(b.x, b.half + 9, 7, 0xe8b53a); M.ring.visible = false; group.children[group.children.length - 1].visible = false; M.fill = group.children[group.children.length - 1]; }
    if (M.kind === 'field' && M.ringAt) { const g = M.ringAt; M.ring = ring(g.x, g.z, g.r, 0xe8b53a); M.fill = group.children[group.children.length - 1]; M.ring.visible = M.fill.visible = false; }
    if (M.kind === 'defend') ring(M.zone.x, M.zone.z, M.zone.r, 0xe8b53a);
    if (M.kind === 'recon') { for (const p of M.points) { ring(p.x, p.z, p.r, 0x49b6ff); flags.push(flag(p.x, p.z, 0x49b6ff)); } }
    if (M.kind === 'capture') for (const p of M.points) { ring(p.x, p.z, p.r, 0xe8b53a); flags.push(flag(p.x, p.z, 0xe8b53a)); }
    if (M.walls) walls(M.walls);
    for (const R of M.rivers || []) {                  // 防衛線・侵攻戦の川: 地面に沿わせた水面と橋の板。橋は水面より少し高く、岸に低い縁を置く
      const water = new THREE.MeshStandardMaterial({ color: lin(0x2f5f7c), roughness: 0.2, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 }), deck = new THREE.MeshStandardMaterial({ color: lin(0x8b857a), map: TK.fieldTex.concrete(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 });
      const bank = new THREE.MeshStandardMaterial({ color: lin(0x6a6252), roughness: 1 });
      const sheet = (x, z, w, d, lift, mat) => {       // 地面の高さ + lift の面
        const g = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(d / 4))).rotateX(-Math.PI / 2), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const px = p.getX(i) + x, pz = p.getZ(i) + z; p.setXYZ(i, px, TK.world.height(px, pz) + lift, pz); }
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m);
      };
      for (let e = 0; e < R.edges.length - 1; e++) {
        const x0 = R.edges[e], x1 = R.edges[e + 1], w = x1 - x0, x = (x0 + x1) / 2, bridge = e % 2 === 1;
        if (w < 1) continue;
        if (!bridge) {
          sheet(x, R.z, w, R.half * 2 - 2, 0.06, water);
          for (const s of [-1, 1]) for (let px = x0; px < x1 - 0.1; px += 8) { const len = Math.min(8, x1 - px), z = R.z + s * (R.half - 1); const c = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.9), bank); c.position.set(px + len / 2, TK.world.height(px + len / 2, z) + 0.12, z); group.add(c); }
        } else {
          sheet(x, R.z, w, R.half * 2 + 3, 0.12, deck);
          for (const s of [-1, 1]) for (let z = R.z - R.half; z < R.z + R.half - 0.1; z += 6.5) { const rx = x + s * (w / 2 - 0.25), rail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 6), deck); rail.position.set(rx, TK.world.height(rx, z + 3) + 0.45, z + 3); rail.castShadow = true; group.add(rail); }
        }
      }
    }
    if (M.river) for (let e = 0; e < M.riverX.length; e += 2) {      // 川の水面
      const w = M.riverX[e + 1] - M.riverX[e], mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, M.river.half * 2 - 2), new THREE.MeshStandardMaterial({ color: lin(0x3a6f8f), roughness: 0.2, metalness: 0.2 }));
      mesh.position.set((M.riverX[e] + M.riverX[e + 1]) / 2, TK.world.height((M.riverX[e] + M.riverX[e + 1]) / 2, 0) + 1.2, 0); group.add(mesh);
    }
    if (M.kind === 'train') TK.trainView.attach(group, M);
    marks = M.kind === 'zone' ? M.points.map(p => { const r = ring(p.x, p.z, p.r, 0xdddddd); return [r, group.children[group.children.length - 1], flag(p.x, p.z, 0xdddddd).userData.cloth]; }) : [];
    mark = null; domes = [];
    if (TK.front.duel(M.kind)) for (const i of [0, 1]) {                 // 本拠地の境目（敵は入れない）
      const H = TK.world.HALF, z = (i ? 1 : -1) * H * TK.front.BASE, mat = new THREE.MeshBasicMaterial({ color: lin((TK.combat.flip ? !i : i) ? 0xff5540 : 0x49b6ff), transparent: true, opacity: 0.3, depthWrite: false });
      for (let x = 5 - TK.world.WIDE; x < TK.world.WIDE; x += 10) { const d = new THREE.Mesh(new THREE.BoxGeometry(9, 1.2, 0.3), mat); d.position.set(x, TK.world.height(x, z) + 0.6, z); group.add(d); }
    }
    if (M.kind === 'assault' && M.hqs) domes = M.hqs.map(t => {
      const d = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: lin(0xff5540), transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
      d.position.set(t.pos.x, TK.world.height(t.pos.x, t.pos.z), t.pos.z); d.visible = false; group.add(d);
      return d;
    });
    if (M.kind === 'core') domes = M.core.map((c, i) => {
      const p = c.unit.pos, d = new THREE.Mesh(new THREE.SphereGeometry(TK.front.DOME, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: lin(i ? 0xff5540 : 0x49b6ff), transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
      d.position.set(p.x, TK.world.height(p.x, p.z), p.z); group.add(d); flag(p.x + 16, p.z, i ? 0xff5540 : 0x49b6ff);
      return d;
    });
    if (M.kind === 'beacon') { M.goals.forEach((g, i) => { const c = i ? 0xff5540 : 0x49b6ff; ring(g.x, g.z, g.r, c); flag(g.x, g.z, c); }); mark = beaconMesh(); }
    if (M.kind === 'hold' && M.hqPos) { const p = M.hqPos; ring(p.x, p.z, 18, 0x49b6ff); flag(p.x + 16, p.z, 0x49b6ff); }      // 防衛線: 守る司令部
    if (M.kind === 'withdraw') ring(M.exit.x, M.exit.z, M.exit.r, 0x6fe35a);
    if (M.kind === 'escort') {
      ring(TK.world.pathX(178), 178, 16, 0x6fe35a);                            // 到着地点
      for (let z = -100; z < 170; z += 30) flag(TK.world.pathX(z) + 7, z, 0xe8b53a).scale.setScalar(0.45);   // 道しるべ
    }
  }
  // 回復アイテム: 緑の箱に白い十字。遠くからも見えるように光の柱を立てる
  const items = new Map();
  function itemMesh(it) {
    const g = new THREE.Group(); g.position.set(it.x, TK.world.height(it.x, it.z), it.z);
    const mat = (c, o) => new THREE.MeshBasicMaterial({ color: lin(c), transparent: o < 1, opacity: o, depthWrite: o === 1, fog: false });
    const body = new THREE.Group(); body.position.y = 4.5;
    body.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), mat(0x2fae4a, 1)), new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.9), mat(0xffffff, 1)), new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 1.9), mat(0xffffff, 1)));
    g.add(body, new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 40, 10, 1, true).translate(0, 20, 0), mat(0x6fff8a, 0.28)));
    g.userData.body = body; group.add(g);
    return g;
  }
  function drop(g) { group.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  function update() {
    if (!M || !group) return;
    if (M.kind === 'train') TK.trainView.update(M);
    if (M.kind === 'bridge') { M.ring.visible = M.fill.visible = M.phase === 3; }
    if (M.kind === 'field' && M.ring) M.ring.visible = M.fill.visible = M.ringOn;
    if (M.items) {                                             // 掃討と40面
      for (const it of M.items) { let g = items.get(it); if (!g) items.set(it, g = itemMesh(it)); g.userData.body.rotation.y = performance.now() / 600; g.position.set(it.x, TK.world.height(it.x, it.z), it.z); }
      for (const [it, g] of items) if (!M.items.includes(it)) { drop(g); items.delete(it); }
    }
    if (M.kind === 'core') domes.forEach((d, i) => { const c = M.core[i]; d.visible = c.open <= 0 && !c.unit.dead; d.material.opacity = 0.08 + 0.22 * c.shield / c.max; });
    if (mark && M.beacon) {
      const b = M.beacon, c = TK.front.carrier(), col = lin(c ? (c.team ? 0xff5540 : 0x49b6ff) : 0xffd24a);
      mark.position.set(b.x, TK.world.height(b.x, b.z) + (c ? 4.6 : 1.6), b.z);
      mark.userData.body.rotation.y = performance.now() / 500;
      for (const m of mark.userData.mat) m.color.copy(col);
    }
    if (M.kind === 'assault' && M.hqs) M.hqs.forEach((t, i) => { if (domes[i]) domes[i].visible = !t.dead && i >= M.done + 2; });
    if (M.kind === 'zone') M.points.forEach((p, i) => {
      if (!marks[i]) return;
      const tone = team => lin(team === 0 ? 0x49b6ff : team === 1 ? 0xff5540 : 0xdddddd), [line, fill, cloth] = marks[i];
      line.material.color.copy(tone(p.owner)); cloth.material.color.copy(tone(p.owner));      // 輪と旗は、持っている側
      // 塗りは、進み具合の分だけ濃くする（0 は白く薄い、占領し切ると一番濃い）
      const k = Math.min(1, Math.abs(p.prog));
      fill.material.color.copy(tone(k > 0.01 ? (p.prog > 0 ? 0 : 1) : -1)); fill.material.opacity = 0.24 + 0.4 * k;
    });
    if (M.kind === 'recon' || M.kind === 'capture') M.points.forEach((p, i) => { if (p.done && flags[i]) flags[i].userData.cloth.material.color.copy(lin(0x6fe35a)); });
  }
  // 司令部（render/scripts/t_hq.py）: 屋上のレーダーを回し、通信塔の先と屋上に陣営の色の灯りをつける（味方は青、敵は赤）
  //  灯りは光る点（加算合成のスプライト）。材質は色ごとに1つを共有し、点滅は大きさで見せる
  const HQ = { radar: 0.9, masts: [[8.5, 0], [7.0, 1], [8.5, 2], [7.0, 3]].map(([h, k]) => { const a = Math.PI / 4 + k * Math.PI / 2; return [Math.sin(a) * 5, 2.6 + h + 1.75, Math.cos(a) * 5]; }) };
  let hqTex = null; const hqMats = {};
  function hqMat(c) {
    if (!hqTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); hqTex = new THREE.CanvasTexture(cv);
    }
    return hqMats[c] || (hqMats[c] = new THREE.SpriteMaterial({ map: hqTex, color: lin(c), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  }
  function hq(v, t, dt, friendly) {
    if (!v.hq) {
      const mat = hqMat(friendly ? 0x49b6ff : 0xff5540), lights = HQ.masts.map(([x, y, z]) => { const s = new THREE.Sprite(mat); s.position.set(x, y, z); v.root.add(s); return s; });
      const top = new THREE.Sprite(mat); top.position.set(0, v.p.deck + v.p.th + 0.6, 0); v.root.add(top);
      v.hq = { lights, top, friendly };
    }
    const h = v.hq, on = !t.dead, now = performance.now() / 1000;
    if (on) v.gun.rotation.y += dt * HQ.radar;
    h.lights.forEach((s, i) => { s.visible = on; s.scale.setScalar(Math.sin(now * 3 + i * 1.6) > -0.2 ? 2.6 : 0.9); });
    h.top.visible = on; h.top.scale.setScalar(4 + 2.2 * Math.abs(Math.sin(now * 2.2)));
  }
  function detach() {
    if (group && scene) { scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    TK.trainView.detach(); group = null; M = null; flags = []; mark = null; domes = []; items.clear();
  }
  return { naval, attach, update, detach, hq };
})();
