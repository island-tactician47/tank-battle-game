// 戦車戦 - 装甲列車戦の表示: 線路・鉄橋・川・関門・列車の3両・陣営の色の帯と旗・車輪と煙・列車の上の札。小地図もここ
window.TK = window.TK || {};

TK.trainView = (function () {
  const BLUE = 0x49b6ff, RED = 0xff5540, GRAY = 0xb8b8b0, YELLOW = 0xffd24a;
  let V = null;
  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  // そのチームの色（通信で北の側になっても、自分の側は青）
  const tone = team => team < 0 ? GRAY : team ? RED : BLUE;      // team は画面から見た番号（0 が味方）
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  const solid = c => new THREE.MeshStandardMaterial({ color: lin(c), roughness: 0.8, metalness: 0.2 });

  function track(group, T) {
    const W = TK.world, o = new THREE.Object3D(), unit = new THREE.BoxGeometry(1, 1, 1), lines = TK.trainMode.path.lines, segs = [].concat(...lines.map(l => l.slice(1).map((q, i) => [l[i], q])));
    const ties = new THREE.InstancedMesh(unit, solid(0x4a3626), segs.length), rails = new THREE.InstancedMesh(unit, solid(0x77726c), segs.length * 2);      // レールは1mずつ（曲がりがなめらかに見える）
    const ground = p => W.height(p.x, p.z);
    o.rotation.order = 'YXZ';
    segs.forEach(([p, q], i) => {
      const dx = q.x - p.x, dz = q.z - p.z, yaw = Math.atan2(dx, dz), a = ground(p), b = ground(q), flat = Math.hypot(dx, dz);
      o.position.set(p.x, a + 0.08, p.z); o.rotation.set(0, yaw, 0); o.scale.set(2.6, 0.14, 0.34); o.updateMatrix(); ties.setMatrixAt(i, o.matrix);
      for (const k of [0, 1]) {
        const side = k ? 0.72 : -0.72;
        o.position.set((p.x + q.x) / 2 + side * Math.cos(yaw), (a + b) / 2 + 0.2, (p.z + q.z) / 2 - side * Math.sin(yaw));
        o.rotation.set(-Math.atan2(b - a, flat), yaw, 0); o.scale.set(0.09, 0.12, Math.hypot(flat, b - a) + 0.04); o.updateMatrix(); rails.setMatrixAt(i * 2 + k, o.matrix);
      }
    });
    ties.frustumCulled = rails.frustumCulled = false;
    group.add(ties, rails);
    // 両端の車止め
    for (const l of lines) for (const [p, q] of [[l[0], l[1]], [l[l.length - 1], l[l.length - 2]]]) {
      if (lines.some(m => m !== l && m.slice(30, -30).some(r => Math.hypot(r.x - p.x, r.z - p.z) < 4))) continue;      // ほかの線路の本線にかかる車止めは置かない
      const stop = box(2.8, 1.2, 0.6, solid(0x6a2a20), p.x, ground(p) + 0.6, p.z); stop.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); group.add(stop);
    }
  }
  // 川の水面と、鉄橋（線路）・戦車用の橋
  function rivers(group, R) {
    const W = TK.world, water = new THREE.MeshStandardMaterial({ color: lin(0x3a6f8f), roughness: 0.2, metalness: 0.2 }), iron = solid(0x5a4038), deck = solid(0x6e685c);
    for (const z of R.at) {
      const edges = [-W.WIDE - 20].concat(...R.bridges.map(x => [x - R.bw, x + R.bw]), W.WIDE + 20);
      for (let e = 0; e < edges.length; e += 2) {
        const x = (edges[e] + edges[e + 1]) / 2;
        group.add(box(edges[e + 1] - edges[e], 0.3, R.half * 2 - 2, water, x, W.height(x, z) + 1.4, z));
      }
      for (const x of R.bridges) {
        const y = W.height(x, z), rail = TK.trainPath.near(TK.trainMode.path, x, z) < 4, len = R.half * 2 + 4, half = R.bw;
        group.add(box(R.bw * 2, 0.16, len, deck, x, y + 0.02, z));      // 渡れる幅ぶんの床板（鉄橋も）
        for (const s of [-1, 1]) {
          const side = x + s * half;
          group.add(box(0.35, 0.35, len, iron, side, y + (rail ? 5.2 : 1.1), z), box(0.35, 0.35, len, iron, side, y + 0.35, z));
          const n = rail ? 6 : 4;
          for (let i = 0; i <= n; i++) {
            const zz = z - len / 2 + i * len / n;
            group.add(box(0.28, rail ? 5.2 : 1.1, 0.28, iron, side, y + (rail ? 2.6 : 0.55), zz));
            if (rail && i < n) { const d = box(0.18, Math.hypot(len / n, 4.9), 0.18, iron, side, y + 2.75, zz + len / n / 2); d.rotation.x = (i % 2 ? -1 : 1) * Math.atan2(len / n, 4.9); group.add(d); }
          }
        }
        if (rail) for (let i = 0; i <= 3; i++) group.add(box(half * 2, 0.3, 0.3, iron, x, y + 5.2, z - len / 2 + i * len / 3));
      }
    }
  }
  // 関門: 踏切のような軽い遮断機と信号灯。開くと棒がはね上がり、灯りが赤から緑になる。棒と踏切の板の色は通る側（攻める側）
  const OPEN = 1.42;                                           // 棒がはね上がる角度
  function gate(group, g, team) {
    // 列車は中心が g.s に来て止まるので、遮断機は停車した列車の先頭より少し先に置く
    const C = TK.trainMode.CFG, { x, z, yaw } = TK.trainMode.point(g.s, TK.trainMode.sideOf(team) * (C.gap + C.half + 1.2));
    const y = TK.world.height(x, z), mat = new THREE.MeshStandardMaterial({ color: lin(tone(team)), roughness: 0.6 });
    const post = solid(0x55534c), white = solid(0xe8e6dc), dark = solid(0x2a2a28), root = new THREE.Group();
    root.position.set(x, y, z); root.rotation.y = yaw;
    // 支柱と、棒（根元を軸に回る。反対側に重り）
    root.add(box(0.34, 1.5, 0.34, post, 2.35, 0.75, 0), box(0.6, 0.18, 0.6, dark, 2.35, 0.09, 0));
    const arm = new THREE.Group(); arm.position.set(2.35, 1.4, -0.24);
    for (let i = 0; i < 8; i++) arm.add(box(0.58, 0.15, 0.1, i % 2 ? white : mat, -0.29 - i * 0.58, 0, 0));
    arm.add(box(0.7, 0.12, 0.1, post, 0.35, 0, 0), box(0.34, 0.4, 0.22, dark, 0.75, 0, 0));
    root.add(arm);
    // 反対側: 信号灯と、×形の踏切の板、棒の受け
    root.add(box(0.18, 2.7, 0.18, post, -2.55, 1.35, 0), box(0.6, 0.18, 0.6, dark, -2.55, 0.09, 0), box(0.16, 0.16, 0.34, post, -2.5, 1.3, -0.24));
    for (const a of [-1, 1]) { const sign = box(1.15, 0.2, 0.05, a > 0 ? mat : white, -2.55, 2.45, -0.12 - a * 0.012); sign.rotation.z = a * 0.6; root.add(sign); }
    const lamp = new THREE.MeshBasicMaterial({ color: lin(0xff3b28) }), light = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), lamp);
    light.position.set(-2.55, 2.85, 0); root.add(box(0.42, 0.1, 0.42, dark, -2.55, 3.06, 0), light);
    group.add(root);
    return { g, arm, light };
  }
  // 列車の3両。前後の砲の車両はキャンペーンの装甲列車と同じ形、真ん中はディーゼル機関車
  function cars(group) {
    const band = new THREE.MeshStandardMaterial({ color: lin(GRAY), roughness: 0.6 }), dark = solid(0x2a2a28), steel = solid(0x8a8780);
    const list = [-1, 0, 1].map(k => {
      const id = k ? 'train_gun' : 'train_loco', v = TK.models.build(id);
      TK.models.loadNear(id);
      v.k = k; group.add(v.root);
      return v;
    });
    for (const v of list) for (const s of [-1, 1]) v.root.add(v.k ? box(0.06, 0.16, 8.7, band, s * 1.59, 1.9, 0) : box(0.05, 0.16, 10.4, band, s * 1.47, 1.4, 0));
    const loco = list[1].root;
    // 屋根の上の矢印: 走る向き（乗り手がいる間だけ）
    const way = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: lin(GRAY), fog: false }));
    way.position.set(0, 6.4, 0); loco.add(way);
    // 陣営の旗
    const cloth = box(0.06, 0.8, 1.3, band, 0, 5.1, -0.65);
    loco.add(box(0.12, 2.1, 0.12, dark, 0, 4.5, 0), cloth);
    // 車輪の輻だけを形の外側に重ねて回す（車輪そのものは形に入っている）
    const wheels = [];
    for (const s of [-1, 1]) for (const z of [-4.07, -2.43, 2.43, 4.07]) {
      const w = new THREE.Group(); w.position.set(s * 0.84, 0.69, z);
      w.add(box(0.05, 0.07, 0.6, steel, 0, 0, 0), box(0.05, 0.6, 0.07, steel, 0, 0, 0));
      loco.add(w); wheels.push(w);
    }
    return { list, band, cloth, way, wheels, roll: 0 };
  }
  // 排気の煙
  function puffs(group) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    return { list: Array.from({ length: 36 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false; group.add(s);
      return { s, t: 9, life: 1, size: 1, dx: 0, dz: 0 };
    }), i: 0, wait: 0, side: 1 };
  }
  function puff(P, x, y, z, color, size, life, dx, dz) {
    const p = P.list[P.i++ % P.list.length];
    p.t = 0; p.life = life; p.size = size; p.dx = dx; p.dz = dz; p.s.position.set(x, y, z); p.s.material.color.copy(lin(color)); p.s.visible = true;
  }
  // 列車の上の札: 持っている側・乗り手の耐久・次に乗れるまで
  function tag(group) {
    const cv = document.createElement('canvas'); cv.width = 384; cv.height = 112;
    const tex = new THREE.CanvasTexture(cv), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false, sizeAttenuation: false }));
    s.scale.set(0.18, 0.0525, 1); s.renderOrder = 6; group.add(s);
    const t = { s, g: cv.getContext('2d'), tex, key: '', far: false }, at = new THREE.Vector3();
    s.onBeforeRender = (renderer, scene, camera) => {
      const d = camera.position.distanceTo(at.setFromMatrixPosition(s.matrixWorld)), k = Math.max(0.35, Math.min(1, 40 / d)) * 1.73 / camera.projectionMatrix.elements[5];
      s.scale.set(0.18 * k, 0.0525 * k, 1); t.far = d > 90;
    };
    return t;
  }
  function paintTag(t, T) {
    const B = TK.combat, r = TK.trainMode.rider(), mine = B.player ? B.player.team : 0, tr = TK.i18n ? TK.i18n.tr : v => v;
    const team = r ? r.team : -1, hp = r ? Math.max(0, r.hp / r.spec.hp) : 0;
    const waits = [0, 1].map(k => Math.ceil(Math.max(0, T.cool[k] - B.time))), w = r ? 0 : waits[mine];
    const words = r ? tr(team === mine ? '味方が運行中' : '敵が運行中') : w ? tr('次に乗れるまで') + ' ' + w : tr('無人（乗れる）');
    const key = team + ':' + Math.round(hp * 100) + ':' + words + ':' + t.far;
    if (key === t.key) return;
    t.key = key;
    const g = t.g, css = '#' + tone(team).toString(16).padStart(6, '0');
    g.clearRect(0, 0, 384, 112);
    g.fillStyle = 'rgba(12,16,12,.72)'; g.fillRect(0, 0, 384, 112);
    g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css;
    if (t.far) g.fillRect(24, 26, 336, 28); else g.fillText(words, 192, 40, 360);      // 遠いときは色と耐久だけ
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(24, 76, 336, 16);
    if (r) { g.fillStyle = css; g.fillRect(24, 76, 336 * hp, 16); }
    t.tex.needsUpdate = true;
  }

  function attach(group, M) {
    const T = M.train, map = TK.world.stage.trainMap;
    track(group, T); if (map.rivers) rivers(group, map.rivers);
    V = { gates: [0, 1].flatMap(team => T.gates[team].map(g => gate(group, g, team))), train: cars(group), puffs: puffs(group), tag: tag(group), at: performance.now(), s: T.s };
    update(M);
  }
  function update(M) {
    if (!V) return;
    const T = M.train, W = TK.world, now = performance.now(), dt = Math.min(0.1, (now - V.at) / 1000); V.at = now;
    const r = TK.trainMode.rider(), team = r ? r.team : -1, here = TK.trainMode.pos(T.s), y = W.height(here.x, here.z), moved = T.s - V.s; V.s = T.s;
    const Tr = V.train;
    for (const v of Tr.list) {
      const { x: cx, z: cz, yaw: cy } = TK.trainMode.car(T.s, v.k * TK.trainMode.CFG.gap);
      v.root.position.set(cx, W.height(cx, cz), cz); v.root.rotation.y = cy;
      const P = TK.combat.player;
      TK.models.detail(v, !P || Math.hypot(P.pos.x - cx, P.pos.z - cz) < 90);      // 遠い車両は軽い形
      if (v.k) {                                                // 砲の車両: 直近に撃った砲だけ向ける。撃った直後は砲身が下がる
        const at = T.at && (T.at.gun ? 1 : -1) === v.k ? T.at : null;
        v.turret.rotation.y = T.ty[v.k > 0 ? 1 : 0];
        v.barrel.position.z = at ? -0.5 * Math.max(0, 1 - (TK.combat.time - at.time) * 3) : 0;
      }
    }
    Tr.band.color.copy(lin(tone(team))); Tr.cloth.visible = team >= 0;
    Tr.way.visible = !!r && !(TK.combat.player && TK.combat.player.riding);
    if (r) { Tr.way.material.color.copy(lin(tone(team))); Tr.way.rotation.y = TK.trainMode.sideOf(team) * TK.trainMode.car(T.s, 0).o > 0 ? 0 : Math.PI; }
    Tr.roll += moved * TK.trainMode.car(T.s, 0).o / 0.43;
    for (const w of Tr.wheels) w.rotation.x = Tr.roll;
    // 排気は走る速さで濃く・多くなる。止まっている間は薄い煙がときどき出る
    const P = V.puffs, speed = Math.min(1, Math.abs(T.v) / T.speed),      // 2倍速でも煙と音は全速まで
      yaw = TK.trainMode.car(T.s, 0).yaw;
    if ((P.wait -= dt) <= 0) {
      P.wait = speed > 0.05 ? 0.3 - 0.16 * speed : 0.8; P.side = -P.side;
      puff(P, here.x + (Math.cos(yaw) * 0.52 + Math.sin(yaw) * 1.75) * P.side, y + 3.55, here.z + (Math.cos(yaw) * 1.75 - Math.sin(yaw) * 0.52) * P.side, speed > 0.05 ? 0x3e3c38 : 0x8a8880, speed > 0.05 ? 0.9 : 0.6, speed > 0.05 ? 1.8 : 1.3, -T.v * TK.trainMode.car(T.s, 0).o * Math.sin(yaw), -T.v * TK.trainMode.car(T.s, 0).o * Math.cos(yaw));
    }
    for (const p of P.list) {
      if (!p.s.visible) continue;
      p.t += dt; const k = p.t / p.life;
      if (k >= 1) { p.s.visible = false; continue; }
      p.s.position.y += dt * 1.6 * (1 - k); p.s.position.x += (0.4 + p.dx * 0.5) * dt; p.s.position.z += p.dz * 0.5 * dt;
      p.s.scale.setScalar(p.size * (1 + k * 2.2)); p.s.material.opacity = 0.6 * (1 - k);
    }
    for (const gv of V.gates) {
      gv.arm.rotation.z += ((gv.g.open ? -OPEN : 0) - gv.arm.rotation.z) * Math.min(1, dt * 3);
      gv.light.material.color.copy(lin(gv.g.open ? 0x4ade5a : 0xff3b28));
      gv.light.visible = gv.g.open || !(gv.g.prog > 0) || Math.sin(now / 120) > 0;      // 突破している間は赤が点滅
    }
    // 音: 近いほど大きい。エンジンのうなりとレールの継ぎ目の音、乗り込み・関門の突破の警笛
    const p = TK.combat.player, near = p ? Math.max(0, 1 - Math.hypot(p.pos.x - here.x, p.pos.z - here.z) / 220) : 0;
    if (TK.combat.state === 'fight') {
      V.hum = (V.hum || 0) - dt; V.clack = (V.clack || 0) - dt * speed;
      if (T.rider >= 0 && V.hum <= 0) { V.hum = 0.11 - 0.03 * speed; TK.audio.diesel(near * (0.45 + 0.55 * speed)); }
      if (speed > 0.08 && V.clack <= 0) { V.clack = 0.9; TK.audio.clack(near); setTimeout(() => TK.audio.clack(near * 0.8), 130); }
      const open = T.passed[0] + T.passed[1];
      if (T.rider >= 0 && T.rider !== V.rider || open > (V.open || 0)) TK.audio.horn(Math.max(0.35, near));
      V.rider = T.rider; V.open = open;
    }
    paintTag(V.tag, T);
    V.tag.s.visible = !(p && p.riding);                  // 自分が乗っている間は、照準の邪魔になるので出さない
    V.tag.s.position.set(here.x, y + 8.4, here.z);
  }
  const detach = () => { V = null; };

  // 小地図: 線路・列車・関門・それぞれが進んだ所
  function mini(g, X, Y, scale, M) {
    const T = M.train, css = team => '#' + tone(team).toString(16).padStart(6, '0'), r = TK.trainMode.rider();
    const line = (from, to, step) => { g.beginPath(); for (let i = 0, n = Math.ceil((to - from) / step); i <= n; i++) { const p = TK.trainMode.pos(from + (to - from) * i / n); g[i ? 'lineTo' : 'moveTo'](X(p.x), Y(p.z)); } g.stroke(); };
    // 線路を横切る短い線（関門）
    const mark = (u, off) => { const a = TK.trainMode.side(u, off), b = TK.trainMode.side(u, -off); g.beginPath(); g.moveTo(X(a.x), Y(a.z)); g.lineTo(X(b.x), Y(b.z)); g.stroke(); };
    const R = TK.world.stage.trainMap.rivers, wide = TK.world.WIDE;
    if (R) for (const z of R.at) { g.fillStyle = '#3a6f8f'; g.fillRect(X(wide), Y(z) - R.half * scale, wide * 2 * scale, R.half * 2 * scale); g.fillStyle = '#8a8270'; for (const x of R.bridges) g.fillRect(X(x) - R.bw * scale, Y(z) - R.half * scale, R.bw * 2 * scale, R.half * 2 * scale); }
    g.strokeStyle = 'rgba(40,28,20,.95)'; g.lineWidth = 3;
    for (const l of TK.trainMode.path.lines) { g.beginPath(); l.forEach((p, i) => { if (i % 4 === 0 || i === l.length - 1) g[i ? 'lineTo' : 'moveTo'](X(p.x), Y(p.z)); }); g.stroke(); }
    for (const team of [0, 1]) {
      g.lineWidth = 2;
      for (const gt of T.gates[team]) { g.strokeStyle = gt.open ? 'rgba(200,200,190,.5)' : css(team); mark(gt.s, 5 / scale); }
      if (T.best[team] > 1) { const p = TK.trainMode.pos(T.best[team] * TK.trainMode.sideOf(team)); g.fillStyle = css(team); g.beginPath(); g.arc(X(p.x), Y(p.z), 3, 0, 7); g.fill(); }
    }
    const len = TK.trainMode.CFG.gap + TK.trainMode.CFG.half;
    g.strokeStyle = r ? css(r.team) : '#' + YELLOW.toString(16); g.lineWidth = 6;
    g.beginPath(); for (let i = 0; i <= 6; i++) { const c = TK.trainMode.car(T.s, -len + len * i / 3); g[i ? 'lineTo' : 'moveTo'](X(c.x), Y(c.z)); } g.stroke();
  }
  return { attach, update, detach, mini, tone };
})();
