// 戦車戦 - 40面（決戦）の任務: 履帯を付けて陸に上がった大和（ゲームの作り物）
//  距離を取って撃ち合う。遠くでは主砲（下に8度まで）、中ほどでは副砲と高角砲、舷側から65m以内は機銃の猛斉射。大和は近づかれると離れようとする。
//  耐久は大和全体で1本。0にすれば勝ち。装甲は場所ごとに違い、上部や艦首尾は当てても減りが小さい。壊れた履帯は弾を止めるだけ。
//  履帯と副砲・高角砲は個別にも壊せる。1分ごとに護衛の部隊長（チハ）が来て、倒すと回復アイテムを落とす。
//  動いている大和にぶつかると、耐久が減って弾かれる。撃つ印や警告は出さない（砲塔の向き・発砲炎・音・飛んでくる弾で分かるようにする）
//  missions.js から opt.mission === 'yamato' のときだけ呼ばれる
//  艦の座標: 前方 +X、上 +Y、右舷 +Z。原点は艦の中央の喫水線（地面から TH の高さ）
window.TK = window.TK || {};

TK.landship = (function () {
  const V3 = THREE.Vector3;
  const S = 0.7;                               // 大きさ（実物に対する倍率）
  const TH = 6;                                // 喫水線の高さ（水面下は切り落として、この高さの車台に載せる）
  const HP = 10000;                            // 大和全体の耐久
  const HP_BY = [0, 3300, 5500, 7800, HP];     // 仲間がやられた時の最大耐久（生き残りの両数ごと。残りの割合は変えない）
  const REACH = 260;                           // 艦の外形からこれより遠い弾は効かない
  const SPEED = 3.6, TURN = 0.018;             // 進む速さ(m/s)と旋回(rad/s)
  const DEP = 8 * Math.PI / 180;               // 主砲の俯角（艦から約100mより内側は撃てない）
  const MAIN = { every: 18, fly: 130, kill: 4.5, blast: 13, near: 0.55, arc: 2.4, spread: 13 };
  const SEC = { every: 3.3, fly: 150, kill: 1.5, blast: 6, dmg: 0.27, range: 300, spread: 20 };
  const HA = { every: 3, fly: 170, kill: 1.2, blast: 4.5, dmg: 0.23, range: 260, spread: 18 };
  // 舷側の機銃の猛斉射: 近づきすぎた相手へ。1発は耐久の割合 dmg。壁の陰には当たらない
  const MG = { range: 65, every: 0.11, dmg: 0.018, fly: 320 };
  const LIMIT = 900;
  const BOSS = { id: 'chiha', every: 60, side: 75, hp: 30 };     // 護衛の部隊長: 出る車両、間隔(秒)、自分の横どれだけに出るか、耐久（現代の戦車砲なら1発）
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const k = v => v * S;

  // ---- 部位。box は艦の座標（m、倍率を掛けた後）。hp 0 は壊せない。armor は戦車砲から見た厚さ
  const box = (x0, x1, y0, y1, z0, z1) => [[x0, y0, z0], [x1, y1, z1]];
  function layout() {
    const P = [];
    const add = (key, name, kind, b, hp, armor, more) => P.push(Object.assign({ key, name, kind, box: b, hp, max: hp, armor, dead: false }, more));
    // 船体。中央の下の帯だけが厚い装甲帯。その上と艦首尾は薄い（当たっても耐久の減りは小さい）。mult は大和全体の耐久への効き
    const soft = (key, name, x0, x1, y0, y1, w) => add(key, name, 'hull', box(k(x0), k(x1), y0, y1, -k(w), k(w)), 0, 100, { mult: 0.4 });
    add('belt', '装甲帯', 'hull', box(k(-70), k(60), -0.5, k(4), -k(19.4), k(19.4)), 0, 440, { mult: 1 });
    soft('upper', '舷側の上部', -70, 60, k(4), k(10), 19.4);
    for (const [x0, x1, w] of [[60, 100, 13], [100, 131, 6]]) soft('bow', '艦首', x0, x1, -0.5, k(10), w);
    for (const [x0, x1, w] of [[-110, -70, 16], [-133, -110, 11]]) soft('stern', '艦尾', x0, x1, -0.5, k(10), w);
    soft('bridge', '艦橋', -6, 10, k(10), k(46), 6);
    soft('funnel', '煙突', -34, -16, k(10), k(28), 5);
    // 主砲塔（位置は ship.js の TK.YAMATO）。壊せないが、盾になる
    [[50, 8.333], [27.5, 11.8], [-62.5, 9.1]].forEach(([x, y], i) => add('main' + i, '主砲塔', 'main', box(k(x - 9.6), k(x + 9.6), k(y - 2), k(y + 4.4), -k(9.4), k(9.4)), 0, 600, { turret: i, mult: 0.4 }));
    // 副砲（15.5cm）と高角砲（12.7cm）。壊すと撃たなくなる
    add('secF', '前部副砲', 'sec', box(k(8), k(18), k(13), k(20), -k(6), k(6)), 140, 100, { gun: [k(15), k(17.5), 0], w: SEC, mult: 0.4 });
    add('secA', '後部副砲', 'sec', box(k(-48), k(-38), k(9), k(16), -k(6), k(6)), 140, 100, { gun: [k(-43), k(13.5), 0], w: SEC, mult: 0.4 });
    for (const side of [1, -1]) for (const [x, n] of [[-6, '前'], [-30, '後']]) {
      add('ha' + n + side, (side > 0 ? '右舷' : '左舷') + n + '部の高角砲', 'sec', box(k(x - 9), k(x + 9), k(7), k(14), Math.min(side * k(9), side * k(19)), Math.max(side * k(9), side * k(19))), 100, 100, { gun: [k(x), k(11.5), side * k(18)], side, w: HA, mult: 0.4 });
    }
    // 履帯の車台: 片舷3組。片舷が全部壊れると遅くなり、両舷で止まる
    for (const side of [1, -1]) for (const x of [70, 0, -70]) {
      add('track' + side + x, (side > 0 ? '右' : '左') + '舷の履帯', 'track', box(k(x - 26), k(x + 26), -TH, -0.5, Math.min(side * k(12), side * k(25)), Math.max(side * k(12), side * k(25))), 250, 120, { side, x: k(x), mult: 0.5 });
    }
    return P;
  }

  let B = null, api = null, D = null, M = null;

  const toLocal = (p, out) => { const dx = p.x - D.pos.x, dz = p.z - D.pos.z, c = Math.cos(D.heading), s = Math.sin(D.heading); return (out || new V3()).set(dx * c - dz * s, p.y - D.pos.y, dx * s + dz * c); };
  const toWorld = (l, out) => { const c = Math.cos(D.heading), s = Math.sin(D.heading); return (out || new V3()).set(D.pos.x + l.x * c + l.z * s, D.pos.y + l.y, D.pos.z - l.x * s + l.z * c); };
  const center = q => toWorld(new V3((q.box[0][0] + q.box[1][0]) / 2, (q.box[0][1] + q.box[1][1]) / 2, (q.box[0][2] + q.box[1][2]) / 2));
  const gunAt = q => toWorld(new V3(q.gun[0], q.gun[1], q.gun[2]));
  const turretPos = i => { const t = TK.YAMATO.turrets[i]; return toWorld(new V3(k(t.pos[0]), k(t.pos[1] + 2.6), 0)); };
  const parts = kind => D.parts.filter(q => q.kind === kind && !q.dead);
  // 主砲が当たらない内側の距離（砲の高さと俯角から）
  const blind = i => (turretPos(i).y - TK.world.height(D.pos.x, D.pos.z) - 2) / Math.tan(DEP);
  // 艦の外形（上から見た長方形）までの距離
  function gap(p) { const l = toLocal(p, _g); return Math.hypot(Math.max(0, Math.abs(l.x + k(1)) - k(132)), Math.max(0, Math.abs(l.z) - k(25))); }
  const _g = new V3();

  function start(b, a, mission) {
    B = b; api = a; M = mission;
    const W = TK.world;
    const put = (t, x, z, heading) => { t.pos.set(x, W.height(x, z), z); t.heading = heading; t.v = 0; if (t.ai) t.ai.last.set(x, 0, z); api.orient(t); };
    B.tanks.filter(t => t.team === 0).forEach((t, i) => put(t, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 11, -340 - (t === B.lead ? 0 : 8), 0));
    // 護衛は戦いの途中から来る部隊長だけ（update で出す）
    const guards = [];
    const covers = [];
    [[-300, [0]], [-258, [-70, -20, 30, 85]], [-214, [-95, -45, 5, 55, 105]], [-170, [-75, -25, 25, 75]], [-126, [-105, -50, 5, 60, 110]], [-82, [-80, -30, 30, 80]]].forEach(([z, xs], row) => xs.forEach(x => {
      const o = W.addCover({ x, z, hx: row === 0 ? 24 : 7, hz: 1.8, h: 6 });
      o.row = row; covers.push(o);
    }));
    // 大和の左右にも少し（艦がぶつかれば壊れる）。row は手前の列より後ろの番号
    for (const [x, z] of [[-135, 60], [-160, 115], [-135, 170], [135, 60], [160, 115], [135, 170]]) {
      const o = W.addCover({ x, z, hx: 7, hz: 1.8, h: 6 }); o.row = 6; covers.push(o);
    }
    const y = W.height(0, 110) + TH;
    D = B.yamato = {
      pos: new V3(0, y, 110), heading: Math.PI / 2, v: 0, parts: layout(), covers, guards,
      yaw: TK.YAMATO.turrets.map(t => t.rot), mainT: 10, mgT: 0, mgSaid: false, falling: [], shots: [], nextBoss: BOSS.every, hp: HP, max: HP, dead: false,
      actor: { isPlayer: false, team: 1, spec: { name: '陸上大和', cal: 460 }, pos: new V3(0, y + 8, 110) }
    };
    D.parts.filter(q => q.w).forEach((q, i) => { q.t = 2 + i * 0.9; });
    M.limit = LIMIT;
  }

  const live = () => B.tanks.filter(t => t.team === 0 && !t.dead);
  const chest = t => new V3(t.pos.x, t.pos.y + t.spec.H * 0.6, t.pos.z);

  // ---- 艦の弾。壁か地面に当たればそこで炸裂する
  function shootAt(from, o, w, kind) {
    const W = TK.world, flight = from.distanceTo(o.pos) / w.fly;
    const lead = 0.4 * flight;
    const a = api.rand() * Math.PI * 2, r = Math.sqrt(api.rand()) * w.spread;
    const x = o.pos.x + Math.sin(o.heading) * o.v * lead + Math.cos(a) * r, z = o.pos.z + Math.cos(o.heading) * o.v * lead + Math.sin(a) * r;
    const aim = new V3(x, W.height(x, z) + o.spec.H * 0.4, z);
    const dir = aim.clone().sub(from), len = dir.length(); dir.divideScalar(len);
    const end = from.clone().addScaledVector(dir, len + 25);
    const hit = W.rayShell(from, end);
    const to = hit <= 1 && hit * (len + 25) < len + 1.5 ? from.clone().lerp(end, hit) : aim;
    const cover = hit <= 1 ? D.covers.find(c => !c.broken && Math.abs(c.x - to.x) <= c.hx + 0.6 && Math.abs(c.z - to.z) <= c.hz + 0.6) : null;
    D.shots.push({ from, to, cover, w, kind, t: 0, dur: from.distanceTo(to) / w.fly });
    api.emit('artyFire', { from: D.actor, sx: from.x, sy: from.y, sz: from.z, x: to.x, z: to.z, r: w.blast, t: 0, dur: from.distanceTo(to) / w.fly, salvo: kind !== 'main' });
  }
  function boom(s) {
    if (s.kind === 'mg') {                                 // 機銃の弾は、当たった1両だけ
      const t = s.o;
      if (!t.dead && TK.world.rayShell(s.from, chest(t)) > 1 && Math.hypot(t.pos.x - s.to.x, t.pos.z - s.to.z) < t.radius + 1) api.blast(t, D.actor, (t.spec.baseHp || t.spec.hp) * MG.dmg);
      return;
    }
    const W = TK.world, back = s.from.clone().sub(s.to).normalize(), p = s.to.clone().addScaledVector(back, 1.2);
    p.y = Math.max(p.y, W.height(p.x, p.z) + 1);
    for (const t of B.tanks) {
      if (t.dead || t.team !== 0) continue;
      const d = Math.hypot(t.pos.x - s.to.x, t.pos.z - s.to.z);
      if (d > s.w.blast || W.rayShell(p, chest(t)) <= 1) continue;
      if (s.kind === 'main' && W.rayShell(s.from, chest(t)) <= 1) continue;   // 壁が砲との間にあれば、脇に落ちた弾の爆風も受けない
      const f = 1 - Math.max(0, d - s.w.kill) / (s.w.blast - s.w.kill + 1);
      api.blast(t, D.actor, s.kind === 'main' ? (d <= s.w.kill ? t.hp + 1 : (t.spec.baseHp || t.spec.hp) * s.w.near * f) : (t.spec.baseHp || t.spec.hp) * s.w.dmg * f);
    }
    if (s.cover && s.kind === 'main') D.falling.push({ o: s.cover, t: 0.8 });     // 壁は斉射が終わってから崩れる
    api.emit('artyBoom', { x: s.to.x, z: s.to.z, r: s.w.blast, from: D.actor, salvo: s.kind !== 'main' });
  }

  // ---- 進む・曲がる。近づかれたら離れようとする
  function move(dt, lead) {
    const was = D.heading;
    const W = TK.world, tr = parts('track'), sides = (tr.some(q => q.side > 0) ? 1 : 0) + (tr.some(q => q.side < 0) ? 1 : 0);
    const power = [0, 0.45, 1][sides];
    const d = gap(lead.pos);
    const fx = Math.cos(D.heading), fz = -Math.sin(D.heading), along = (lead.pos.x - D.pos.x) * fx + (lead.pos.z - D.pos.z) * fz;
    const want = d < 110 ? -Math.sign(along || 1) : d > 330 ? Math.sign(along) : 0;
    D.v += clamp(want * SPEED * power - D.v, -0.6 * dt, 0.6 * dt);
    // 舷側を斜めに向けようとする（3基の主砲のうち多くが撃てる向き）
    const to = Math.atan2(-(lead.pos.z - D.pos.z), lead.pos.x - D.pos.x);
    const a = wrap(to - D.heading), goal = a > 0 ? to - 0.9 : to + 0.9;
    D.heading = wrap(D.heading + clamp(wrap(goal - D.heading), -TURN * power * dt, TURN * power * dt));
    D.pos.x = clamp(D.pos.x + Math.cos(D.heading) * D.v * dt, -170, 170);
    D.pos.z = clamp(D.pos.z - Math.sin(D.heading) * D.v * dt, 10, 230);
    D.pos.y = W.height(D.pos.x, D.pos.z) + TH;
    D.actor.pos.set(D.pos.x, D.pos.y + 8, D.pos.z);
    for (const c of D.covers) if (!c.broken && gap(_c.set(c.x, D.pos.y, c.z)) < c.hx) W.removeCover(c);   // ぶつかった壁は壊れる
    // 戦車は外へ押し出す（轢いてもやられない）
    for (const t of B.tanks) {
      if (t.dead) continue;
      const l = toLocal(t.pos, _c), x0 = k(-133) - t.radius, x1 = k(131) + t.radius;
      // 幅は場所ごと（履帯のある所は広く、艦首と艦尾は細い）
      const zw = k(l.x > k(114) ? 7 : l.x > k(96) ? 13 : l.x < k(-110) ? 12 : l.x < k(-96) ? 17 : 25) + t.radius;
      if (l.x <= x0 || l.x >= x1 || Math.abs(l.z) >= zw) continue;
      // 当たった面の外向き（艦の座標）と、そこでの艦の動く速さ（前進と旋回）
      const lx = l.x, lz = l.z, w = wrap(D.heading - was) / dt;
      const dx = l.x - x0 < x1 - l.x ? x0 - l.x : x1 - l.x, dz = zw - Math.abs(l.z);
      const endFace = Math.abs(dx) < dz, nx = endFace ? Math.sign(dx) : 0, nz = endFace ? 0 : Math.sign(lz || 1);
      if (endFace) l.x += dx; else l.z = nz * zw;
      const y = t.pos.y; toWorld(l, t.pos); t.pos.y = y; api.orient(t);
      const c = Math.cos(D.heading), s = Math.sin(D.heading);
      ram(t, nx * c + nz * s, -nx * s + nz * c, D.v * c + w * (-lx * s + lz * c), -D.v * s + w * (-lx * c - lz * s));
    }
    // 弾かれた戦車は滑っていく（壁と戦場の端では止まる）
    for (const t of B.tanks) {
      if (t.dead || !t.knock) continue;
      const v = t.knock;
      t.pos.x = clamp(t.pos.x + v.x * dt, -W.HALF + 4, W.HALF - 4); t.pos.z = clamp(t.pos.z + v.z * dt, -W.HALF + 4, W.HALF - 4);
      v.multiplyScalar(Math.exp(-4 * dt));
      W.pushOut(t.pos, t.radius); api.orient(t);
      if (v.length() < 0.5) t.knock = null;
    }
  }
  const _c = new V3();
  // ぶつかった: (nx,nz) は艦から外への向き、(sx,sz) はそこでの艦の速度。近づく速さがあれば弾き、味方は耐久も減る
  function ram(t, nx, nz, sx, sz) {
    const into = Math.sin(t.heading) * t.v * nx + Math.cos(t.heading) * t.v * nz;       // 戦車の速さの、外向きの成分
    const closing = sx * nx + sz * nz - into;
    if (into < 0) t.v *= Math.max(0, 1 + into / Math.max(0.1, Math.abs(t.v)) * 0.5);    // 艦に向かう勢いは消える
    if (closing < 1 || B.time < (t.ramWait || 0)) return;
    t.ramWait = B.time + 1.2; t.v = 0;
    t.knock = new V3(nx, 0, nz).multiplyScalar(22 + closing);
    if (t.team !== 0) return;                                                           // 護衛は弾かれるだけ
    const dmg = (t.spec.baseHp || t.spec.hp) * Math.min(0.3, 0.12 + closing * 0.012);
    api.blast(t, D.actor, dmg, true); t.ramHit = t.lastHitAt;
    api.emit('ram', t, Math.round(dmg));
  }

  // 護衛の部隊長: 1分ごとに自分の横から来る。倒すと回復アイテムを落とし、拾うと味方の耐久が戻る
  function bosses(lead) {
    const W = TK.world, lim = W.HALF - 10;
    if (M.t >= D.nextBoss) {
      D.nextBoss += BOSS.every;
      const first = api.rand() < 0.5 ? 1 : -1;
      let x = 0, z = 0;
      for (const [s, dz] of [[first, 10], [-first, 10], [first, -40], [-first, -40], [first, -90]]) {
        x = clamp(lead.pos.x + s * BOSS.side, -lim, lim); z = clamp(lead.pos.z + dz, -lim, lim);
        if (gap(_c.set(x, 0, z)) > 30 && Math.abs(x - lead.pos.x) + Math.abs(z - lead.pos.z) > 50 && !D.covers.some(c => !c.broken && Math.abs(c.x - x) < c.hx + 6 && Math.abs(c.z - z) < c.hz + 6)) break;
      }
      const t = api.spawnAt(BOSS.id, 1, x, z, Math.atan2(lead.pos.x - x, lead.pos.z - z));
      t.flag = true; t.escortBoss = true; t.home = null; t.spec = Object.assign({}, t.spec, { hp: BOSS.hp }); t.hp = BOSS.hp; t.goalPoint = lead.pos; D.guards.push(t);
      api.emit('objective', '敵の部隊長（' + t.spec.name + '）が来た');
    }
    for (const g of D.guards) if (g.dead && !g.dropped) { g.dropped = true; M.items.push({ x: g.pos.x, z: g.pos.z }); api.emit('objective', '部隊長を撃破　回復アイテムが落ちた'); }
    // 大和の下になったアイテムは、拾える所まで外へ出す
    for (const it of M.items) if (gap(_c.set(it.x, 0, it.z)) < 8) { const l = toLocal(_c, new V3()); toWorld(l.set(clamp(l.x, k(-133), k(131)), 0, Math.sign(l.z || 1) * (k(25) + 12)), _c); it.x = _c.x; it.z = _c.z; }
    TK.missions.pickups();
  }

  function update(dt) {
    if (B.state !== 'fight') { D.shots.length = 0; return; }
    for (let i = D.shots.length - 1; i >= 0; i--) { const s = D.shots[i]; s.t += dt; if (s.t >= s.dur) { D.shots.splice(i, 1); boom(s); } }
    for (let i = D.falling.length - 1; i >= 0; i--) { const f = D.falling[i]; if ((f.t -= dt) <= 0) { D.falling.splice(i, 1); if (!f.o.broken) TK.world.removeCover(f.o); } }
    if (D.dead) return;
    const crew = live();
    if (!crew.length) return;
    const n = crew.length + B.downed();                                   // 復活を待つ戦車は、やられたことにしない
    if (D.crewN == null) D.crewN = n;
    else if (n < D.crewN) {                                     // 仲間がやられた: 残りの割合のまま、最大耐久を下げる
      D.crewN = n;
      const max = Math.min(D.max, HP_BY[n] || HP);
      D.hp = D.hp / D.max * max; D.max = max;
    }
    const lead = B.lead.dead ? crew[0] : B.lead;
    move(dt, lead);
    bosses(lead);
    // 主砲: 砲塔ごとに、射界にいて俯角の内に入る相手を狙う
    D.mainT -= dt;
    let fired = false;
    TK.YAMATO.turrets.forEach((tu, i) => {
      const part = D.parts.find(q => q.turret === i);
      if (part.dead) return;
      const p = turretPos(i), min = blind(i);
      const can = crew.filter(t => {
        const d = Math.hypot(t.pos.x - p.x, t.pos.z - p.z), rel = wrap(Math.atan2(-(t.pos.z - p.z), t.pos.x - p.x) - D.heading - tu.rot);
        return d > min && Math.abs(rel) < MAIN.arc;
      });
      const o = can.includes(B.lead) ? B.lead : can[0];
      if (!o) return;
      const rel = wrap(Math.atan2(-(o.pos.z - p.z), o.pos.x - p.x) - D.heading - tu.rot);
      const cur = wrap(D.yaw[i] - tu.rot), step = clamp(rel - cur, -0.14 * dt, 0.14 * dt);       // 射界の中だけを回る
      D.yaw[i] = tu.rot + cur + step;
      if (D.mainT <= 0 && Math.abs(rel - cur) < 0.12) {
        fired = true;
        const dir = D.heading + D.yaw[i];
        const muzzle = p.clone().add(new V3(Math.cos(dir) * k(22), 0, -Math.sin(dir) * k(22)));
        shootAt(muzzle, o, MAIN, 'main');
      }
    });
    if (fired) D.mainT = MAIN.every;
    // 機銃: 近づきすぎた相手へ、近い側の舷から切れ目なく撃つ
    D.mgT -= dt;
    if (D.mgT <= 0) {
      D.mgT = MG.every;
      for (const o of crew) {
        if (gap(o.pos) > MG.range) continue;
        const l = toLocal(o.pos, _c), from = toWorld(new V3(clamp(l.x, k(-90), k(90)) + (api.rand() - 0.5) * 24, k(12), Math.sign(l.z || 1) * k(18)));
        if (TK.world.rayShell(from, chest(o)) <= 1) continue;
        const to = chest(o).add(new V3((api.rand() - 0.5) * 3, (api.rand() - 0.5) * 1.5, (api.rand() - 0.5) * 3)), dur = from.distanceTo(to) / MG.fly;
        D.shots.push({ from, to, kind: 'mg', o, w: MG, t: 0, dur });
        api.emit('shipMg', from);
      }
    }
    // 副砲と高角砲: 届く中でいちばん近い相手。舷側の高角砲はその側だけ
    for (const q of D.parts) {
      if (!q.w || q.dead) continue;
      q.t -= dt;
      if (q.t > 0) continue;
      const from = gunAt(q), floor = TK.world.height(from.x, from.z), min = (from.y - floor - 2) / Math.tan(14 * Math.PI / 180);
      const o = crew.filter(t => {
        const d = Math.hypot(t.pos.x - from.x, t.pos.z - from.z);
        if (d > q.w.range || d < min) return false;
        if (q.side && toLocal(t.pos, _c).z * q.side < k(19)) return false;
        return TK.world.rayShell(from, chest(t)) > 1;
      }).sort((a, b) => a.pos.distanceTo(from) - b.pos.distanceTo(from))[0];
      if (!o) { q.t = 0.6; continue; }
      q.t = q.w.every * (0.8 + api.rand() * 0.4);
      shootAt(from, o, q.w, 'sec');
    }
  }

  // ---- 戦車の弾が艦に当たるか（線分 a→b）。当たれば { t, part }
  const _a = new V3(), _b = new V3();
  function slab(a, b, min, max) {
    let t0 = 0, t1 = 1;
    const p = [a.x, a.y, a.z], q = [b.x, b.y, b.z];
    for (let i = 0; i < 3; i++) {
      const d = q[i] - p[i];
      if (Math.abs(d) < 1e-9) { if (p[i] < min[i] || p[i] > max[i]) return null; continue; }
      let u = (min[i] - p[i]) / d, v = (max[i] - p[i]) / d;
      if (u > v) { const w = u; u = v; v = w; }
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
      if (t0 > t1) return null;
    }
    return t0;
  }
  function hit(a, b) {
    if (!D) return null;
    if (Math.hypot((a.x + b.x) / 2 - D.pos.x, (a.z + b.z) / 2 - D.pos.z) > 130 + a.distanceTo(b) / 2) return null;
    toLocal(a, _a); toLocal(b, _b);
    // 部位の箱は船体の箱より少し内側にも掛かるので、当たり始めが近ければ部位を優先する
    const slack = 3 / Math.max(3, a.distanceTo(b));
    let best = null, score = 1e9;
    for (const q of D.parts) {
      const t = slab(_a, _b, q.box[0], q.box[1]);
      if (t === null) continue;
      const sc = t + (q.kind === 'hull' || (q.dead && q.kind !== 'track') ? slack : 0);
      if (sc < score) { score = sc; best = { t, part: q }; }
    }
    return best;
  }
  const ray = (a, b) => { const h = hit(a, b); return h ? h.t : 2; };
  const reachOk = from => gap(from.pos) <= REACH;
  // 自走砲の仲間が艦を狙うときの的。効く距離の外なら撃たない
  function artyMark(t) {
    if (!D || D.dead || !reachOk(t)) return null;
    const d = t.pos.distanceTo(D.pos), a = t.spec.arty;
    return d < a.min || d > a.max ? null : { pos: D.pos, v: 0, heading: 0, dead: false };
  }

  function applyHit(shell, h, point) {
    const from = shell.from, s = shell.alt || shell.sec || from.spec, q = h.part;
    if (from.team !== 0 || D.dead) { api.emit('impact', point, 'armor', from); return; }
    if (q.kind === 'track' && q.dead) { api.emit('impact', point, 'bounce', from); api.emit('shipHit', from, { part: q, kind: 'bounce', dmg: 0, broke: false, gone: true }); return; }
    const ratio = s.pen * (0.85 + api.rand() * 0.3) / q.armor;
    let kind = ratio >= 1 ? 'pen' : ratio > 0.72 ? 'partial' : 'bounce';
    const far = !reachOk(from);
    if (far) kind = 'bounce';
    const raw = kind === 'bounce' ? 0 : s.dmg * (s === from.spec && from.spec.oldK || 1) * (kind === 'pen' ? 1 : 0.4) * (0.85 + api.rand() * 0.3);
    const dmg = shell.part ? Math.floor(raw * shell.part + api.rand()) : raw && shell.sec && s.rapid ? Math.max(kind === 'pen' ? 1 : 0, Math.floor(raw + api.rand())) : Math.round(raw);      // 連射の弾の端数は combat.js と同じ
    api.emit('impact', point, kind === 'bounce' ? 'bounce' : 'pen', from);
    const broke = damagePart(q, dmg);
    damageShip(from, Math.round(dmg * q.mult), q, kind, broke, far);
  }

  // 味方の自走砲の弾が落ちた。爆風の届く履帯と砲を削り、大和全体には1発分だけ
  function splash(s) {
    if (D.dead) return;
    const l = toLocal(new V3(s.x, D.pos.y, s.z), new V3());
    let near = null, best = s.r, broke = false;
    const far = !reachOk(s.from);
    for (const q of D.parts) {
      if (q.kind === 'track' && q.dead) continue;
      const d = Math.hypot(Math.max(q.box[0][0] - l.x, 0, l.x - q.box[1][0]), Math.max(q.box[0][2] - l.z, 0, l.z - q.box[1][2]));
      if (d > s.r) continue;
      if (!near || d < best || (d === best && q.box[1][1] > near.box[1][1])) { near = q; best = d; }   // 曲射は上から落ちる
      if (!far && damagePart(q, Math.round(s.dmg * 0.5 * (1 - 0.4 * d / s.r)))) broke = q;
    }
    if (!near) return;
    const dmg = far ? 0 : Math.round(s.dmg * 0.5 * (1 - 0.4 * best / s.r) * (near.turret != null ? 1 : near.mult));   // 主砲塔に落ちた爆風は1倍のまま（曲射の効きは変えない）
    damageShip(s.from, dmg, broke || near, far ? 'bounce' : 'pen', !!broke, far);
  }
  // 壊せる部位（履帯・副砲・高角砲）。壊れたときは true
  function damagePart(q, dmg) {
    if (!q.max || q.dead || !dmg) return false;
    q.hp = Math.max(0, q.hp - dmg);
    if (q.hp === 0) q.dead = true;
    return q.dead;
  }
  // 核砲弾: 爆風が艦にかかれば、耐久の一部を削る
  function nuke(s) {
    if (D.dead || gap(new V3(s.x, D.pos.y, s.z)) > s.r) return;
    const far = !reachOk(s.from);      // ほかの砲と同じで、離れすぎると効かない
    damageShip(s.from, far ? 0 : Math.round(D.max * TK.NUKE.boss), D.parts.find(q => q.kind === 'hull'), far ? 'bounce' : 'pen', false, far);
  }
  function damageShip(from, dmg, q, kind, broke, far) {
    if (from) from.dealt = (from.dealt || 0) + Math.min(dmg, D.hp) / D.max * (from.nuking ? 0.5 : 1);   // 大和は丸ごとで敵1両分
    D.hp = Math.max(0, D.hp - dmg);
    if (dmg) D.fought = D.fought || byPlayer(from);
    api.emit('shipHit', from, { part: q, kind, dmg, broke, far });
    if (D.hp === 0) { D.dead = true; D.shots.length = 0; api.emit('sunk', { spec: D.actor.spec, land: true }); }
  }

  // ---- 通信プレイ: ゲストは任務を計算しないので、艦の位置・耐久・壊れた部位・飛んでいる弾をホストから受け取る
  const n2 = n => Math.round(n * 100) / 100, xyz = v => [n2(v.x), n2(v.y), n2(v.z)];
  function snap() {
    return { p: xyz(D.pos), h: Math.round(D.heading * 1e4) / 1e4, hp: D.hp, max: D.max, dead: D.dead, yaw: D.yaw,
      off: D.parts.map((q, i) => q.dead ? i : -1).filter(i => i >= 0), sh: D.shots.map(s => [...xyz(s.from), ...xyz(s.to), s.kind, n2(s.t), n2(s.dur)]) };
  }
  function sync(a) {
    D.goalPos = new V3(a.p[0], a.p[1], a.p[2]); D.goalHeading = a.h;
    D.hp = a.hp; D.max = a.max; D.dead = a.dead; D.yaw = a.yaw;
    D.parts.forEach((q, i) => { q.dead = a.off.includes(i); });
    D.shots = a.sh.map(s => ({ from: new V3(s[0], s[1], s[2]), to: new V3(s[3], s[4], s[5]), kind: s[6], t: s[7], dur: s[8] }));
  }
  function tween(dt) {                        // 写しの間をなめらかに寄せる
    if (D.goalPos) {
      const f = 1 - Math.exp(-dt * 15);
      D.pos.lerp(D.goalPos, f); D.heading = wrap(D.heading + wrap(D.goalHeading - D.heading) * f);
      D.actor.pos.set(D.pos.x, D.pos.y + 8, D.pos.z);
    }
    for (const s of D.shots) s.t += dt;
  }
  // 当てた人: 隊長か、通信プレイの味方の人（missions.js と同じ）
  const byPlayer = h => !!h && (h === B.lead || h.human && h.team === 0);

  // ---- 仲間（と確認スクリプトの自分）: 壁を伝って内側へ入り、砲 → 履帯 → 船体の順に撃つ
  function pickPart(t) {
    if (gap(t.pos) > REACH) return null;
    const dist = q => { const c = center(q); return Math.hypot(c.x - t.pos.x, c.z - t.pos.z); };
    // 自分の側にあって、船体の陰にならない部位だけ
    const eye = new V3(t.pos.x, t.pos.y + 2.4, t.pos.z);
    const seen = q => { const h = hit(eye, aimAt(q, t)); return h && h.part.key === q.key; };
    const near = list => list.sort((a, b) => dist(a) - dist(b))[0];
    const guns = D.parts.filter(q => q.kind === 'sec' && !q.dead && dist(q) > (center(q).y - t.pos.y) * 2.9 && seen(q));
    if (guns.length) return near(guns);
    // 装甲帯を抜ける車両は装甲帯、抜けない車両は薄い上部
    const hull = D.parts.find(q => q.key === (t.spec.pen >= 400 ? 'belt' : 'upper'));
    if (seen(hull)) return hull;
    return near(D.parts.filter(q => q.kind === 'track' && !q.dead && seen(q))) || hull;
  }
  // 狙う点。船体は、こちら側の舷の面
  function aimAt(q, t) {
    if (q.key !== 'belt' && q.key !== 'upper') return center(q);
    const l = toLocal(t.pos, new V3());
    return toWorld(l.set(clamp(l.x, k(-62), k(52)), (q.box[0][1] + q.box[1][1]) / 2, Math.sign(l.z || 1) * q.box[1][2]));
  }
  function ai(t, dt) {
    const a = t.ai, W = TK.world;
    a.free = true; a.near = 4; a.pace = 1;
    const d = gap(t.pos);
    // 近くで動き出した護衛を先に
    const guard = D.guards.filter(g => !g.dead && !g.dorm && t.pos.distanceTo(g.pos) < 70).sort((p, q) => t.pos.distanceTo(p.pos) - t.pos.distanceTo(q.pos))[0] || null;
    if (a.target !== guard) { a.target = guard; a.seen = 0; }
    if (guard) { a.think -= dt; if (a.think <= 0) { a.think = 1.2; const j = 0.9 * (t.skill ? t.skill.aim : 1) * (1 + t.pos.distanceTo(guard.pos) / 90); a.err.set((api.rand() - 0.5) * j, (api.rand() - 0.4) * j * 0.4, (api.rand() - 0.5) * j); } }
    a.pick = (a.pick || 0) - dt;
    if (a.pick <= 0 || (a.part && a.part.dead)) { a.pick = 0.7; a.part = pickPart(t); }
    // 行き先
    const i = t.slot || 0, off = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
    const escort = B.order === 'follow' && t.squad && t !== B.lead && !B.lead.ai && !B.lead.dead;
    if (B.order === 'hold' && t.squad && t.hold) a.goal.copy(t.hold);
    else if (escort) {
      // 隊長の左右の少し後ろ。主砲の届く所では、近くに無事な壁があればその陰へ
      const h = B.lead.heading;
      a.goal.set(B.lead.pos.x + Math.cos(h) * off * 11 - Math.sin(h) * 7, 0, B.lead.pos.z - Math.sin(h) * off * 11 - Math.cos(h) * 7);
      const c = gap(B.lead.pos) > 180 ? D.covers.find(c => !c.broken && Math.abs(c.x - a.goal.x) < c.hx + 10 && c.z > a.goal.z - 4 && c.z < a.goal.z + 26) : null;
      if (c) a.goal.set(clamp(a.goal.x, c.x - c.hx + 2, c.x + c.hx - 2), 0, c.z - 10);
      t.dc = null; t.open = false;
    } else {
      const l = toLocal(t.pos, _c), side = Math.sign(l.z || 1);
      const lead = t === B.lead || B.lead.ai || B.lead.dead;
      // 遠いうちは壁の陰を伝う。近づいたら、機銃の届かない距離で舷側と向き合う
      const far = d > 180 && B.order !== 'charge' && !t.open;
      if (far) {
        const limit = lead ? 99 : B.lead.pos.z + 50;
        const reloading = D.mainT > 8 || D.mainT < -1;   // 撃った直後（か、撃てる主砲がないとき）に次の壁へ
        if (!t.dc || t.dc.broken || (reloading && t.pos.z > t.dc.z - 20 && Math.abs(t.pos.x - t.dc.x) < t.dc.hx + 9)) {
          const from = t.dc ? t.dc.z + 1 : t.pos.z;
          const next = D.covers.filter(c => !c.broken && c.z > from && c.z < Math.min(limit, D.pos.z - k(30) - 60)).sort((p, q) => (p.z - q.z) * 3 + Math.abs(p.x - t.pos.x - off * 25) - Math.abs(q.x - t.pos.x - off * 25))[0];
          if (next) t.dc = next; else if (t.dc && (lead || t.dc.z + 30 < B.lead.pos.z)) { t.dc = null; t.open = true; }
        }
      } else t.dc = null;
      if (t.dc) a.goal.set(t.dc.x + off * 3.5, 0, t.dc.z - 10);
      else {
        toWorld(_c.set(clamp(l.x, k(-90), k(80)) + off * 22, 0, side * (k(25) + 125 + Math.abs(off) * 6)), a.goal);
      }
    }
    // 自分（AIのとき）は、味方が傷んでいれば回復アイテムを拾いに行く
    if (t === B.lead && M.items.length && live().some(c => c.hp < c.spec.hp * 0.8)) {
      const it = M.items.slice().sort((p, q) => Math.hypot(p.x - t.pos.x, p.z - t.pos.z) - Math.hypot(q.x - t.pos.x, q.z - t.pos.z))[0];
      if (Math.hypot(it.x - t.pos.x, it.z - t.pos.z) < 150) { a.goal.set(it.x, 0, it.z); a.near = 3; }
    }
    // どの命令でも、大和の中や真横すぐには居座らない
    const me = toLocal(t.pos, _c), mz = Math.sign(me.z || 1);
    if (gap(t.pos) < MG.range + 10) toWorld(_c.set(clamp(me.x, k(-133), k(131)), 0, mz * (k(25) + 120)), a.goal);
    else {
      const g = toLocal(a.goal, new V3());
      if (g.x > k(-133) - 8 && g.x < k(131) + 8 && Math.abs(g.z) < k(25) + MG.range + 10) toWorld(g.set(g.x, 0, Math.sign(g.z || mz) * (k(25) + 120)), a.goal);
    }
    a.goal.x = clamp(a.goal.x, -W.HALF + 8, W.HALF - 8); a.goal.z = clamp(a.goal.z, -W.HALF + 8, W.HALF - 8);
    const target = guard;
    a.face = target ? Math.atan2(target.pos.x - t.pos.x, target.pos.z - t.pos.z) : a.part ? Math.atan2(aimAt(a.part, t).x - t.pos.x, aimAt(a.part, t).z - t.pos.z) : 0;
    api.steer(t, dt);
    if (!guard && a.part) t.input.aim.copy(aimAt(a.part, t));
    drive(t);
    TK.foes.dodge(t, B);
  }
  // 撃つ: 護衛を狙っていなければ部位を撃つ。撃てたときは true
  function aiFire(t, off) {
    const a = t.ai;
    if (a.target) return false;
    if (a.part && !a.part.dead && t.reload <= 0 && off < 0.03) {
      const from = new V3(t.pos.x, t.pos.y + 2.4, t.pos.z), to = aimAt(a.part, t);
      if (TK.world.rayShell(from, to) > 1) api.fire(t);                  // 壁や地面に当たるうちは撃たない
    }
    return true;
  }

  // 船体と壁を回り込んで進む
  function detour(t, goal) {
    const p = t.pos, a = toLocal(p, new V3()), b = toLocal(goal, new V3());
    const hx = k(133) + 14, hz = k(25) + 14;
    if (Math.sign(a.z) !== Math.sign(b.z) && Math.min(a.x, b.x) < k(131) + 10 && Math.max(a.x, b.x) > k(-133) - 10) {
      // 反対側へは、艦尾の角を回る
      const sa = Math.sign(a.z || 1);
      if (a.x > -hx + 6) return toWorld(new V3(-hx, 0, sa * hz));
      return toWorld(new V3(-hx, 0, -sa * hz));
    }
    for (const o of D.covers) {
      if (o.broken || (p.z - o.z) * (goal.z - o.z) >= 0) continue;
      const x = p.x + (goal.x - p.x) * (o.z - p.z) / (goal.z - p.z);
      if (Math.abs(x - o.x) > o.hx + 3) continue;
      const side = goal.x + p.x > o.x * 2 ? 1 : -1, edge = o.x + side * (o.hx + 7);
      const near = p.z < o.z ? o.z - 9 : o.z + 9, far = p.z < o.z ? o.z + 9 : o.z - 9;
      return new V3(edge, 0, Math.abs(p.x - edge) > 4 ? near : far);
    }
    return goal;
  }
  function drive(t) {
    const a = t.ai, inp = t.input, g = detour(t, a.goal), dx = g.x - t.pos.x, dz = g.z - t.pos.z, d = Math.hypot(dx, dz);
    if (a.back > 0) return;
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
    if (D.dead) return D.fought || D.guards.some(g => byPlayer(g.lastHitBy)) ? { state: 'win' } : { state: 'lose', reason: 'idle' };
    return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
  }
  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const status = () => '大和攻略　残り ' + clock(M.limit - M.t) + '　大和の耐久 ' + Math.ceil(D.hp / D.max * 100) + '%　履帯 ' + parts('track').length + '/6';

  // ------------------------------------------------ 表示（大和・履帯の車台・壁・飛んでくる弾）
  let group = null, ship = null, rig = null, walls = null, balls = [], shown = null, gl = null, clipped = [];
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  const plane = new THREE.Plane(new V3(0, 1, 0), 0);
  function unclip() { for (const m of clipped) { m.clippingPlanes = null; m.needsUpdate = true; } clipped = []; }

  // 船底の板: 喫水線より下を描かないので、下から覗くと中が透ける。喫水線の輪郭（形を輪切りにして測った値。実寸 m の [x, 半幅]）で塞ぐ
  const KEEL = [[124, 0], [120, 0.4], [112, 1.9], [104, 3.7], [96, 5.4], [80, 9.1], [64, 12.8], [48, 16.1], [32, 17.5], [8, 18.5], [-16, 18.6], [-64, 18.2], [-80, 16.4], [-104, 13.6], [-112, 11.2], [-128, 6.1], [-131, 0]];
  function keel() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#5a241c'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(' + (i % 2 ? '20,10,8' : '150,80,55') + ',' + (0.04 + (i * 37 % 10) / 100) + ')'; g.fillRect(i * 97 % 256, i * 53 % 256, 2 + i % 9, 2 + i % 5); }
    g.strokeStyle = 'rgba(10,5,4,0.6)'; g.lineWidth = 2;
    for (let r = 0; r < 4; r++) { g.strokeRect(0, r * 64, 256, 64); for (let x = (r % 2) * 48; x < 256; x += 96) g.strokeRect(x, r * 64, 1, 64); }      // 鋼板の継ぎ目
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(0.07, 0.07); tex.encoding = THREE.sRGBEncoding;   // 1枚で約14m
    const pts = KEEL.concat(KEEL.slice(1, -1).reverse().map(p => [p[0], -p[1]])).map(p => new THREE.Vector2(k(p[0]), k(p[1])));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
    m.position.y = 0.45; m.receiveShadow = true; return m;
  }

  // ------------------------------------------------ 撃破の演出: 次々に爆発し、主砲塔が吹き飛び、艦も車台も焼けた灰色になる
  let wreck = null;
  const TURRET_AT = [0.9, 1.9, 3.0], FINALE = 4.2;                       // 秒
  const onShip = (x, y, z) => toWorld(new V3(k(x), k(y), k(z)));
  function blast(pos, big) {
    if (big) TK.fx.explode(pos); else TK.fx.burst(pos, 5);
    const size = big ? 22 : 9;                                           // 艦が大きいので、遠くから見える大きさの火の玉と黒煙を足す
    for (let i = 0; i < (big ? 7 : 3); i++) {
      const at = pos.clone().add(new V3((Math.random() - 0.5) * size * 0.6, Math.random() * size * 0.4, (Math.random() - 0.5) * size * 0.6));
      TK.fx.puff(at, i % 2 ? 0xff9a30 : 0xd8450e, size * (0.6 + Math.random() * 0.5), 0.5 + Math.random() * 0.5, new V3(0, 4, 0), { opacity: 0.95, grow: 1.6 });
      TK.fx.puff(at.clone(), 0x1c1915, size * 0.8, 2 + Math.random() * 2, new V3((Math.random() - 0.5) * 6, 6 + Math.random() * 6, (Math.random() - 0.5) * 6), { opacity: 0.7, grow: 2 });
    }
    if (api2.onBoom) api2.onBoom(pos, big);
  }
  function burnOut() {
    // 材質は写しごとに共有されているので、色を変えずに焼けた材質へ差し替える（水面下を描かない切り取りは艦だけ）
    const hullMat = new THREE.MeshStandardMaterial({ color: lin(0x3c3c3e), roughness: 1, metalness: 0, clippingPlanes: [plane], clipShadows: true });
    const free = new THREE.MeshStandardMaterial({ color: lin(0x3c3c3e), roughness: 1, metalness: 0 });
    ship.root.traverse(o => { if (o.isMesh) o.material = hullMat; });
    rig.g.traverse(o => { if (o.isMesh) o.material = free; });
    for (const f of wreck.flying) f.o.traverse(o => { if (o.isMesh) o.material = free; });
    wreck.mats = [hullMat, free]; wreck.burnt = true;
  }
  function launch(i) {
    const o = ship.turrets[i];
    if (!o) return;
    blast(turretPos(i), true);
    o.updateWorldMatrix(true, false); group.attach(o);                  // 艦から外して、世界の座標で飛ばす
    o.traverse(m => { if (m.isMesh) m.material = wreck.mats ? wreck.mats[1] : m.material.clone(); });
    if (!wreck.mats) o.traverse(m => { if (m.isMesh) m.material.clippingPlanes = null; });
    const a = Math.random() * Math.PI * 2;
    wreck.flying.push({ o, v: new V3(Math.cos(a) * 9, 24 + Math.random() * 8, Math.sin(a) * 9), spin: new V3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3) });
  }
  function sinking(d) {
    const now = performance.now();
    if (!wreck) wreck = { t: 0, last: now, next: 0, turret: 0, flying: [], burnt: false, fire: 0 };
    const w = wreck, dt = Math.min(0.1, (now - w.last) / 1000);
    w.last = now; w.t += dt;
    if (w.t < FINALE + 0.8 && w.t >= w.next) { w.next = w.t + 0.22; blast(onShip((Math.random() - 0.5) * 230, 3 + Math.random() * 16, (Math.random() - 0.5) * 30), false); }
    if (w.turret < TURRET_AT.length && w.t >= TURRET_AT[w.turret]) launch(w.turret++);
    if (!w.burnt && w.t >= 2.2) burnOut();
    if (!w.final && w.t >= FINALE) { w.final = true; for (const x of [-80, -20, 30, 80]) blast(onShip(x, 9, 0), true); }
    for (const f of w.flying) {
      if (f.down) continue;
      f.v.y -= 18 * dt; f.o.position.addScaledVector(f.v, dt);
      f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt;
      TK.fx.puff(f.o.position.clone(), 0x26221e, 4, 1.4, null, { opacity: 0.6, grow: 2 });
      if (f.v.y < 0 && f.o.position.y <= TK.world.height(f.o.position.x, f.o.position.z) + 1) { f.down = true; blast(f.o.position.clone(), true); }
    }
    rig.hull.rotation.x = 0.07 * Math.min(1, Math.max(0, (w.t - FINALE) / 1.5));      // 最後に傾く
    if ((w.fire -= dt) <= 0) {                                             // 燃え続ける
      w.fire = 0.12;
      const at = onShip((Math.random() - 0.5) * 200, 8 + Math.random() * 8, (Math.random() - 0.5) * 24);
      TK.fx.puff(at, 0x1c1915, 9, 3, new V3(0, 5, 0), { opacity: 0.7, grow: 2.5 });
      TK.fx.puff(at.clone(), 0xe8661a, 4, 0.7, new V3(0, 3, 0), { opacity: 0.85, grow: 1.2 });
    }
  }
  const api2 = {};

  function view(scene, b, renderer) {
    const d = b.yamato;
    if (shown !== d) {
      if (wreck) { for (const f of wreck.flying) f.o.removeFromParent(); if (wreck.mats) wreck.mats.forEach(m => m.dispose()); wreck = null; }
      if (group) { unclip(); scene.remove(group); ship.root.removeFromParent(); group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); }); group = null; ship = null; balls = []; }
      shown = d;
      if (!d) return;
      gl = renderer; if (gl) gl.localClippingEnabled = true;
      group = new THREE.Group(); scene.add(group);
      const hull = new THREE.Group(); group.add(hull);
      ship = TK.ship.create(TK.YAMATO); ship.root.scale.setScalar(S); hull.add(ship.root);
      rig = TK.chassis.build(d, S, TH); hull.add(rig.g); rig.hull = hull;
      hull.add(keel());
      walls = TK.dora.walls(group, d.covers);
    }
    if (!d) return;
    rig.hull.position.copy(d.pos); rig.hull.rotation.y = d.heading;
    // 水面下は描かない（読み込みで形が差し替わるたびに、新しい材質にも掛ける）
    plane.constant = -(d.pos.y + 0.42);
    ship.root.traverse(o => { if (o.isMesh && !o.material.clippingPlanes) { o.material.clippingPlanes = [plane]; o.material.clipShadows = true; o.material.needsUpdate = true; clipped.push(o.material); } });
    if (!d.dead) d.yaw.forEach((y, i) => { if (ship.turrets[i]) ship.turrets[i].rotation.y = y; });
    for (const [q, u] of rig.units) { u.ok.visible = !q.dead; u.broken.visible = q.dead; }
    for (const [o, v] of walls) { v.wall.visible = !o.broken; v.bits.visible = !!o.broken; }
    while (balls.length < d.shots.length) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: lin(0xffb040), fog: false })); group.add(m); balls.push(m); }
    balls.forEach((m, i) => {
      const s = d.shots[i];
      m.visible = !!s;
      if (!s) return;
      m.position.copy(s.from).lerp(s.to, Math.min(1, s.t / s.dur));
      m.scale.setScalar(s.kind === 'main' ? 1.5 : s.kind === 'mg' ? 0.22 : 0.6);
      if (s.kind === 'main' || s.kind !== 'mg' && Math.random() < 0.4) TK.fx.puff(m.position.clone(), 0xd8d2c4, s.kind === 'main' ? 2.4 : 0.9, 1, null, { opacity: 0.5, grow: 2 });
    });
    if (d.dead) sinking(d);
  }
  function mini(ctx, X, Y, s) {
    if (!D) return;
    ctx.save(); ctx.translate(X(D.pos.x), Y(D.pos.z)); ctx.rotate(Math.PI / 2 - D.heading + Math.PI);
    ctx.fillStyle = '#ff5540'; ctx.fillRect(-k(25) * s, -k(132) * s, k(50) * s, k(264) * s);
    ctx.restore();
  }

  return { S, TH, HP, REACH, snap, sync, tween, start, update, hit, ray, splash, nuke, artyMark, applyHit, ai, aiFire, aimAt, judge, status, view, mini, set onBoom(f) { api2.onBoom = f; }, toWorld, toLocal, blind, center, get current() { return D; } };
})();
