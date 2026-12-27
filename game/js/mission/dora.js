// 戦車戦 - 28面（冷戦の最後）の任務: 80cm列車砲ドーラ。谷の奥のドーラへ、遮蔽物を伝って近づいて本体を撃ち壊す
//  実物は砲身を左右に振れず、線路の向きでしか狙えない。戦車を直接撃つ兵器ではないので、撃ち方はゲームの作り物
//  撃つ印や警告は出さない（砲身の上げ下げ・音・火・飛んでくる弾で分かるようにする）
//  missions.js から opt.mission === 'dora' のときだけ呼ばれる
window.TK = window.TK || {};

TK.dora = (function () {
  const V3 = THREE.Vector3;
  const AT = { z: 170 };
  const HULL = 32;                         // 本体の中心から前端まで
  const RANGE = 185;                       // 前端からこれより遠くでは抜けない
  const BASE = { z: 10.8, up: 1.8, x: 2.6, h: 4 };   // 砲の基部（弱い所）: 中心からの前への距離、高さ（車体の上面から）、当たりを大ダメージにする幅と高さ
  const CYCLE = 24, FIRST = 9, RAISE = 6, LOCK = 0.5, SPEED = 140, LEAD = 0.4;   // 発射の間隔・最初の1発まで・砲身を上げる時間・狙いを決める時刻・弾の速さ
  const SWING = 0.022, CURVE = 400;        // 緩い曲線の線路（半径 400m）を前後に ±9m ほど動く。弾は谷の中ならどこへでも届く
  const KILL_R = 5, BLAST_R = 14, NEAR = 0.65;   // 直撃の範囲・爆風の範囲・至近弾の最大（耐久の割合）
  const LIMIT = 600, WAKE = 80;
  // 遮蔽物の列（z）と、列ごとの x。いちばん手前は出撃の場所を隠す長い壁
  const ROWS = [-158, -124, -90, -56, -22, 12, 46];
  const XS = [[0], [-45, -18, 10, 38], [-38, -10, 18, 45], [-40, -13, 14, 40], [-34, -8, 18, 40], [-34, -12, 11, 33], [-32, -11, 12, 34]];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 護衛（味方の位置から離れた所で眠っていて、近づくか撃たれると動き出す）
  const GUARDS = { t72: [[34, 75]], m60: [[-22, 72]], fort_l_c: [[33, 62]], aa: [[-24, 112], [24, 112]], v150: [[-34, 75]] };

  let B = null, api = null, D = null, M = null;

  function start(b, a, mission) {
    B = b; api = a; M = mission;
    const W = TK.world;
    const put = (t, x, z, heading) => { t.pos.set(x, W.height(x, z), z); t.heading = heading; t.v = 0; if (t.ai) t.ai.last.set(x, 0, z); api.orient(t); };
    // 自分たちは手前の壁の後ろから
    B.tanks.filter(t => t.team === 0).forEach((t, i) => put(t, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9, -170 - (t === B.lead ? 0 : 6), 0));
    for (const t of B.tanks.filter(t => t.team === 1)) { api.emit('remove', t); }
    B.tanks = B.tanks.filter(t => t.team === 0);
    const spawn = (id, x, z) => { const t = api.spawnAt(id, 1, x, z, Math.PI); put(t, x, z, Math.PI); t.dorm = true; t.input.aim.set(x, t.pos.y + 2, z - 100); return t; };
    const body = spawn('dora', 0, AT.z);
    const guards = [];
    for (const [id, at] of Object.entries(GUARDS)) for (const [x, z] of at) guards.push(spawn(id, x, z));
    guards.forEach(t => { t.home = t.pos.clone(); });
    // 遮蔽物
    const covers = [];
    ROWS.forEach((z, row) => XS[row].forEach((x, k) => {
      const o = W.addCover({ x, z, hx: row === 0 ? 22 : 5, hz: 1.5, h: 5 });
      o.row = row; covers.push(o);
    }));
    D = B.dora = { body, guards, covers, wait: FIRST, shot: null, lock: null, since: 99, dir: 0, aimAt: null };
    M.limit = LIMIT;
  }

  const live = list => list.filter(t => !t.dead);
  const chest = t => new V3(t.pos.x, t.pos.y + t.spec.H * 0.6, t.pos.z);
  function muzzle() {
    const h = D.body.heading;
    return new V3(D.body.pos.x + Math.sin(h) * 22, D.body.pos.y + 11, D.body.pos.z + Math.cos(h) * 22);
  }

  // 見た目の砲口（上げた角度に合わせる）。当たるかどうかの判定は muzzle() の高さで行う（壁を越えて当たらないように）
  function tip() {
    const b = D.body, h = b.heading, p = b.p, c = Math.cos(b.pitch) * p.muzzle;
    return new V3(b.pos.x + Math.sin(h) * c, b.pos.y + p.deck + p.gunY + Math.sin(b.pitch) * p.muzzle, b.pos.z + Math.cos(h) * c);
  }
  const front = () => D.body.pos.z - HULL;
  // 通信プレイ: ゲストは任務を計算しないので、ホストから飛んでいる弾を受け取る（本体・壁はほかの写しで届く）
  const xyz = v => [v.x, v.y, v.z].map(n => Math.round(n * 100) / 100);
  const snap = () => D.shot ? [...xyz(D.shot.vis), ...xyz(D.shot.to), D.shot.t, D.shot.dur] : 0;
  function sync(a) { D.shot = a ? { vis: new V3(a[0], a[1], a[2]), to: new V3(a[3], a[4], a[5]), t: a[6], dur: a[7] } : null; }
  function tween(dt) { if (D.shot) D.shot.t += dt; }
  // 当てた人: 隊長か、通信プレイの味方の人（missions.js と同じ）
  const byPlayer = h => !!h && (h === B.lead || h.human && h.team === 0);
  // 撃った車両が本体の前端から遠すぎるか
  const far = (from, t) => Math.hypot(from.pos.x - t.pos.x, from.pos.z - (t.pos.z - HULL)) > RANGE;
  function base() {
    const b = D.body, h = b.heading;
    return new V3(b.pos.x + Math.sin(h) * BASE.z, b.pos.y + b.p.deck + BASE.up, b.pos.z + Math.cos(h) * BASE.z);
  }

  // 狙う相手: ほとんどは自分（隊長車）。ときどき仲間
  function pickTarget() {
    const crew = live(B.tanks.filter(t => t.team === 0));
    if (!crew.length) return null;
    return !B.lead.dead && api.rand() < 0.5 ? B.lead : crew[Math.floor(api.rand() * crew.length)];
  }

  function fire() {
    const L = D.lock, from = muzzle(), W = TK.world;
    const dir = L.clone().sub(from), len = dir.length(); dir.divideScalar(len);
    // 狙った点の少し先まで見て、建物か地面に当たればそこで炸裂する
    const end = from.clone().addScaledVector(dir, len + 25);
    const hit = W.rayShell(from, end);
    const ground = hit <= 1 ? from.clone().lerp(end, hit) : L.clone();
    const to = ground.distanceTo(from) < len - 1.5 ? ground : L.clone();
    const cover = hit <= 1 && ground.distanceTo(from) < len + 1.5 ? D.covers.find(o => !o.broken && Math.abs(o.x - ground.x) <= o.hx + 0.6 && Math.abs(o.z - ground.z) <= o.hz + 0.6) : null;
    const vis = tip();
    D.shot = { from, vis, to, cover, t: 0, dur: from.distanceTo(to) / SPEED };
    D.since = 0;
    api.emit('fire', D.body, vis, to.clone().sub(vis).normalize());
    api.emit('artyFire', { from: D.body, sx: vis.x, sy: vis.y, sz: vis.z, x: to.x, z: to.z, r: BLAST_R, t: 0, dur: D.shot.dur });
  }

  // 着弾: 遮蔽物の手前で炸裂したことにして、間に壁があれば爆風も届かない。判定してから壁を壊す
  function boom() {
    const s = D.shot, W = TK.world;
    D.shot = null;
    const back = s.from.clone().sub(s.to).normalize(), p = s.to.clone().addScaledVector(back, 1.2);
    p.y = Math.max(p.y, W.height(p.x, p.z) + 1);
    for (const t of B.tanks) {
      if (t.dead || t.team !== 0) continue;
      const d = Math.hypot(t.pos.x - s.to.x, t.pos.z - s.to.z);
      if (d > BLAST_R || W.rayShell(p, chest(t)) <= 1) continue;
      api.blast(t, D.body, d <= KILL_R ? t.hp + 1 : (t.spec.baseHp || t.spec.hp) * NEAR * (1 - (d - KILL_R) / (BLAST_R - KILL_R + 1)));
    }
    if (s.cover) W.removeCover(s.cover);
    api.emit('artyBoom', { x: s.to.x, z: s.to.z, r: BLAST_R, from: D.body });
  }

  function update(dt) {
    const body = D.body;
    for (const g of D.guards) if (g.dorm && !g.dead && (g.lastHitBy || B.tanks.some(c => c.team === 0 && !c.dead && c.pos.distanceTo(g.pos) < WAKE))) g.dorm = false;
    if (B.state !== 'fight') { D.shot = null; return; }
    if ([D.body].concat(D.guards).some(t => byPlayer(t.lastHitBy))) D.fought = true;      // とどめを仲間が刺しても勝ちになる
    D.since += dt;
    if (D.shot) { D.shot.t += dt; if (D.shot.t >= D.shot.dur) boom(); }
    const before = D.wait;
    D.wait -= dt;
    if (!D.aimAt || D.aimAt.dead) D.aimAt = pickTarget();
    const o = D.aimAt;
    if (o) {
      // 曲線の線路を前後に動いて向きを合わせる（急には変えられない）
      const want = clamp(Math.atan2(body.pos.x - o.pos.x, body.pos.z - o.pos.z), -SWING, SWING);
      if (!body.dead) {
        D.dir += clamp(want - D.dir, -0.004 * dt, 0.004 * dt);
        body.pos.x = CURVE * (1 - Math.cos(D.dir)); body.pos.z = AT.z + CURVE * Math.sin(D.dir);
        body.pos.y = TK.world.height(body.pos.x, body.pos.z);
        body.heading = Math.PI + D.dir; api.orient(body);
      }
      if (before > LOCK && D.wait <= LOCK) {
        // 走っている先を読んで狙いを決める
        const flight = (muzzle().distanceTo(o.pos) / SPEED + LOCK) * LEAD;       // 読みは半分ほど（走り続けていれば直撃はまれ）
        const x = o.pos.x + Math.sin(o.heading) * o.v * flight, z = o.pos.z + Math.cos(o.heading) * o.v * flight;
        D.lock = new V3(x, TK.world.height(x, z) + o.spec.H * 0.5, z);
      }
    }
    // 砲身: 装填の間は下げ、撃つ前に上げる
    const up = D.wait < RAISE || D.since < 1.5;
    body.input.aim.set(body.pos.x + Math.sin(body.heading) * 100, body.pos.y + (up ? 75 : 19), body.pos.z + Math.cos(body.heading) * 100);
    if (D.wait <= 0) {
      if (D.lock && !body.dead) fire();
      D.wait = CYCLE; D.lock = null; D.aimAt = null;
    }
  }

  // 仲間（と確認スクリプトの自分）: 撃った直後に次の列へ。射程に入ったら横へ出て撃ち、撃たれる前に陰へ戻る
  function ai(t, dt) {
    const a = t.ai, W = TK.world;
    const inRange = z => front() - z < RANGE - 4;
    // 壊された壁の次は、射程の手前なら1つ先の列へ
    if (t.dc && t.dc.broken) { if (!inRange(t.dc.z)) t.row = t.dc.row + 1; t.dc = null; }
    const rowOf = c => c.broken ? -1 : c.row;
    // 同じ壁に集まると詰まるので、仲間が使っている壁は後回し
    const used = o => B.tanks.some(u => u !== t && u.team === 0 && !u.dead && u.dc === o) ? 1 : 0;
    const nearest = row => D.covers.filter(o => !o.broken && o.row === row).sort((p, q) => used(p) - used(q) || Math.hypot(p.x - t.pos.x, p.z - t.pos.z) - Math.hypot(q.x - t.pos.x, q.z - t.pos.z))[0];
    const next = from => { for (let r = from; r < ROWS.length; r++) { const c = nearest(r); if (c) return c; } for (let r = from - 1; r >= 0; r--) { const c = nearest(r); if (c) return c; } return null; };
    if (!t.dc) t.dc = next(t.row || 0);
    const hidden = t.dc && Math.abs(t.pos.x - t.dc.x) < t.dc.hx && t.pos.z < t.dc.z && t.pos.z > t.dc.z - 18;
    // 次の列へは、弾が落ちた直後に。仲間は自分より2列先へは行かない
    const limit = t === B.lead || B.lead.ai ? ROWS.length : (B.lead.pos.z < -140 ? 1 : ROWS.filter(z => z < B.lead.pos.z + 40).length);
    const charge = B.order === 'charge' && !!t.squad;                          // 突撃: 撃つのを待たず、隊長より先へも進む
    if (t.dc && (charge || (!D.shot && D.since < 9)) && hidden && !inRange(t.dc.z - 6) && t.dc.row + 1 <= (charge ? ROWS.length : limit) && rowOf(t.dc) >= 0) { const c = next(t.dc.row + 1); if (c && c.row > t.dc.row) t.dc = c; }
    if (t.dc) t.row = t.dc.row;
    // 目標: 近くで動き出した護衛、いなければ射程内のドーラ
    const near = list => list.sort((p, q) => t.pos.distanceTo(p.pos) - t.pos.distanceTo(q.pos))[0];
    // ドーラが射程に入ったらドーラを撃つ。護衛は、すぐ近くに来たものと、こちらを撃ってきたものだけ
    const guard = near(live(D.guards).filter(g => !g.dorm && (t.pos.distanceTo(g.pos) < 60 || (!(front() - t.pos.z < RANGE) && t.pos.distanceTo(g.pos) < 100))));
    const target = guard || (front() - t.pos.z < RANGE && !D.body.dead ? D.body : null);
    const peek = t.dc && inRange(t.dc.z) && D.wait > 9 && D.wait < CYCLE - 2.5 && !D.shot;
    if (a.target !== target) { a.target = target || null; a.seen = 0; }
    if (target) {
      a.think -= dt;
      if (a.think <= 0) {
        a.think = 1.2;
        const d = t.pos.distanceTo(target.pos), j = 0.9 * (t.skill ? t.skill.aim : 1) * (1 + d / 90);
        a.err.set((api.rand() - 0.5) * j, (api.rand() - 0.4) * j * 0.4, (api.rand() - 0.5) * j);
      }
    }
    a.free = true; a.near = 4; a.pace = 1;
    const c = t.dc;
    if (B.order === 'hold' && t.squad && t.hold) a.goal.copy(t.hold);
    else if (c) {
      const side = t.slot ? (t.slot % 2 ? -1 : 1) : (t.pos.x < c.x ? -1 : 1);
      if (peek) a.goal.set(c.x + side * (c.hx + 2.2), 0, c.z - 3);
      else a.goal.set(c.x, 0, c.z - 9);     // 壁から少し離れて、向きを変えられるように
    } else if (target) a.goal.copy(target.pos);
    a.goal.x = clamp(a.goal.x, -W.HALF + 8, W.HALF - 8);
    a.face = target ? Math.atan2(target.pos.x - t.pos.x, target.pos.z - t.pos.z) : 0;
    api.steer(t, dt);
    if (target === D.body) t.input.aim.copy(base()).add(a.err);          // 砲の基部を狙う
    drive(t);
  }

  function detour(p, goal) {
    for (const o of D.covers) {
      if (o.broken || (p.z - o.z) * (goal.z - o.z) >= 0) continue;          // 壁をまたがない
      const x = p.x + (goal.x - p.x) * (o.z - p.z) / (goal.z - p.z);
      if (Math.abs(x - o.x) > o.hx + 3) continue;
      const side = goal.x + p.x > o.x * 2 ? 1 : -1, edge = o.x + side * (o.hx + 6);
      const near = p.z < o.z ? o.z - 9 : o.z + 9, far = p.z < o.z ? o.z + 9 : o.z - 9;
      return new V3(edge, 0, Math.abs(p.x - edge) > 5 ? near : far);        // まず端へ、次に向こう側へ（着いたと見なす幅より広く取る）
    }
    return goal;
  }

  // 移動は自前: 後ろの行き先へはそのまま下がる（向き直っていると撃たれる）。走り続けていれば直撃はまれ
  function drive(t) {
    const a = t.ai, inp = t.input, g = detour(t.pos, a.goal), dx = g.x - t.pos.x, dz = g.z - t.pos.z, d = Math.hypot(dx, dz);
    if (a.back > 0) return;                                      // 引っかかって下がっている間は任せる
    if (d < a.near) { inp.throttle = 0; inp.steer = 0; return; }
    let h = Math.atan2(dx, dz) - t.heading; h = Math.atan2(Math.sin(h), Math.cos(h));
    const rev = Math.abs(h) > Math.PI * 0.6 && d < 30;
    if (rev) h = Math.atan2(Math.sin(h + Math.PI), Math.cos(h + Math.PI));
    inp.steer = clamp(-h * 2.2, -1, 1);
    inp.throttle = (Math.abs(h) > 1.2 ? 0.2 : 1) * clamp(d / 12, 0.35, 1) * (rev ? -1 : 1);
  }

  function judge() {
    const lead = B.lead;
    if (B.lives == null && lead && lead.dead) return { state: 'lose', reason: 'lead' };
    if (D.body.dead) return D.fought || [D.body].concat(D.guards).some(t => byPlayer(t.lastHitBy)) ? { state: 'win' } : { state: 'lose', reason: 'idle' };
    return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
  }
  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const status = () => 'ドーラ攻略　残り ' + clock(M.limit - M.t) + '　ドーラの耐久 ' + Math.ceil(Math.max(0, D.body.hp) / D.body.spec.hp * 100) + '%';

  // ------------------------------------------------ 表示（遮蔽物の壁と、飛んでくる大きな弾）
  let group = null, walls = null, ball = null, puff = 0, shown = null;
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  // 防壁の表示。戻り値は 壁 → { wall: 立っている形, bits: がれき }
  function wallViews(group, covers) {
    const walls = new Map();
    const mat = new THREE.MeshStandardMaterial({ color: lin(0x8b877c), roughness: 1, flatShading: true });
    const rubble = new THREE.MeshStandardMaterial({ color: lin(0x66635b), roughness: 1, flatShading: true });
    for (const o of covers) {
      const g = new THREE.Group(); g.position.set(o.x, o.y, o.z);
      // コンクリートの防壁: 裾の広い土台、本体、上の張り出し
      const wall = new THREE.Group(), slab = (w, h, d, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.y = y; m.castShadow = m.receiveShadow = true; wall.add(m); };
      slab(o.hx * 2 + 0.6, 1.2, o.hz * 2 + 1.4, 0.6); slab(o.hx * 2, o.h - 1.2, o.hz * 1.4, 1.2 + (o.h - 1.2) / 2); slab(o.hx * 2 + 0.3, 0.45, o.hz * 2, o.h - 0.2);
      for (let k = -1; k <= 1; k++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.5, o.h - 0.6, o.hz * 2), mat); rib.position.set(k * (o.hx - 0.5), (o.h - 0.6) / 2, 0); wall.add(rib); }
      const bits = new THREE.Group(); bits.visible = false;
      for (let k = 0; k < 9; k++) {
        const s = 0.8 + (k * 7 % 5) * 0.25, m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rubble);
        m.position.set((k / 8 - 0.5) * o.hx * 1.9, s * 0.4, ((k * 5) % 7 - 3) * 0.5); m.rotation.set(k, k * 2, k * 3); bits.add(m);
      }
      g.add(wall, bits); group.add(g); walls.set(o, { wall, bits });
    }
    return walls;
  }
  function view(scene, b) {
    const d = b.dora;
    if (shown !== d) {
      if (group) { scene.remove(group); group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); group = null; }
      shown = d;
      if (!d) return;
      group = new THREE.Group(); scene.add(group);
      walls = wallViews(group, d.covers);
      group.add(track());
      ball = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), new THREE.MeshBasicMaterial({ color: lin(0xffb040), fog: false }));
      ball.visible = false; group.add(ball);
    }
    if (!d) return;
    for (const [o, v] of walls) { v.wall.visible = !o.broken; v.bits.visible = !!o.broken; }
    const s = d.shot;
    ball.visible = !!s;
    if (s) {
      ball.position.copy(s.vis).lerp(s.to, Math.min(1, s.t / s.dur));
      TK.fx.puff(ball.position.clone(), 0xd8d2c4, 2.2, 1.4, null, { opacity: 0.55, grow: 2.2 });
    }
  }

  // 線路（地面に固定。左右の車体の下に1組ずつ、本体はこの上を前後に動く）
  function track() {
    const g = new THREE.Group(), W = TK.world, step = 2, n = 56;
    const make = (w, h, d, color, count) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: lin(color), roughness: 0.9 }), count); m.receiveShadow = true; g.add(m); return m; };
    const rails = make(0.16, 0.16, step + 0.06, 0x5a4636, n * 4), ties = make(3.1, 0.12, 0.45, 0x3a2f24, n * 2 * 2);
    const o = new THREE.Object3D();
    let r = 0, k = 0;
    const put = (mesh, i, s, off, y) => {
      const a = s / CURVE, x = CURVE * (1 - Math.cos(a)) + Math.cos(a) * off, z = AT.z + CURVE * Math.sin(a) - Math.sin(a) * off;
      o.position.set(x, W.height(x, z) + y, z); o.rotation.set(0, a, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    };
    for (let i = 0; i < n; i++) {
      const s = (i - n / 2 + 0.5) * step;
      for (const side of [-3.17, 3.17]) {
        for (const gauge of [-1, 1]) put(rails, r++, s, side + gauge, 0.02);
        for (const d of [-0.5, 0.5]) put(ties, k++, s + d, side, -0.05);
      }
    }
    return g;
  }

  return { RANGE, BASE, far, snap, sync, tween, walls: wallViews, start, update, ai, judge, status, view, get current() { return D; } };
})();
