// 戦車戦 - 装甲列車戦: 乗る・降りる・列車への当たり・乗り手の射撃
//  乗っている車両は t.riding。表示は消して機関車の位置に固定する。弾や爆風は列車の3両の箱で受けて、乗り手の耐久が減る（装甲は乗り手の戦車のもの）
//  砲は前後の砲の車両を交互に撃つ。威力は乗り手の戦車（勲章の改造と腕を含む）の火力の CFG.power 倍
window.TK = window.TK || {};

TK.trainRide = (function () {
  const V3 = THREE.Vector3;
  const cfg = () => TK.trainMode.CFG;
  const train = () => TK.trainMode.S.M && TK.trainMode.S.M.train;
  const car = (T, k) => TK.trainMode.car(T.s, k * cfg().gap), cars = T => [-1, 0, 1].map(k => car(T, k));      // 車両は {x, z, yaw, o}
  const ground = p => TK.world.height(p.x, p.z);
  // 点を、車両 o の座標（横, 前後）にする
  const local = (p, o) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = p.x - o.x, dz = p.z - o.z; return new V3(dx * c - dz * s, p.y, dx * s + dz * c); };
  // 機関車（の車体）からの距離
  const reachDist = t => { const p = local(t.pos, car(train(), 0)); return Math.hypot(p.x, Math.max(0, Math.abs(p.z) - cfg().half)); };
  const canRide = t => !t.dead && !t.gone && !t.riding && !t.hq && t.core === undefined && !t.spec.fly && !t.spec.fixed && !t.spec.boomer && !t.spec.rail;
  // 乗れないわけ（乗れるなら null）。wait はあと何秒で乗れるか
  function refuse(t) {
    const T = train(), B = TK.trainMode.S.B;
    if (!T || !canRide(t) || t.spec.sp === 'laser' && t.hot) return { why: 'no' };      // 緊急冷却中は乗れない
    if (reachDist(t) > cfg().radius) return { why: 'far' };
    if (T.rider >= 0) return { why: 'taken' };
    const wait = Math.max(T.cool[t.team], t.boardAt || 0) - B.time;
    return wait > 0 ? { why: 'wait', wait } : null;
  }
  function board(t) {
    if (refuse(t)) return false;
    const T = train(), api = TK.trainMode.S.api;
    T.rider = t.nid; T.empty = 0;
    TK.combat.mainGun(t);                       // 火炎・ミサイルに切り替えていたら、主砲に戻してから乗る
    t.riding = true; t.boardSide = local(t.pos, car(T, 0)).x < 0 ? -1 : 1; t.v = 0; t.input.fire = false; t.safeUntil = t.fresh = 0;
    t.reload = Math.max(t.reload, 1); t.charge = t.volley = 0;
    stick(t);
    api.emit('objective', (t.team ? '敵' : '味方') + 'が列車に乗り込んだ');
    return true;
  }
  function stick(t) {
    const T = train(), o = car(T, 0);
    t.pos.set(o.x, ground(o), o.z); t.heading = o.yaw + (TK.trainMode.sideOf(t.team) * o.o > 0 ? 0 : Math.PI); t.v = 0; t.moved = Math.abs(T.v) / 60;
    t.quat.identity();
  }
  // 列車の横の、乗った側の空いた所
  function beside(t) {
    const T = train(), W = TK.world, B = TK.trainMode.S.B, r = Math.max(3, t.radius), side = t.boardSide || 1, x = side * (cfg().width / 2 + r + 1.5), off = TK.trainMode.side;
    const free = (px, pz) => !W.blocked(px, pz, r) && !B.tanks.some(o => o !== t && !o.dead && !o.riding && Math.hypot(o.pos.x - px, o.pos.z - pz) < r + o.radius);
    for (let d = 0; d <= 30; d += 3) for (const dz of d ? [-d, d] : [0]) for (const k of [1, 1.6]) { const p = off(T.s + dz, x * k); if (free(p.x, p.z)) return [p.x, p.z]; }
    const p = off(T.s, x);
    return W.freeSpot(p.x, p.z, r, (a, b) => local({ x: a, y: 0, z: b }, car(T, 0)).x * side > 0);
  }
  // 降りる。down は撃破
  function leave(t, down) {
    const T = train(), B = TK.trainMode.S.B, C = cfg(), api = TK.trainMode.S.api;
    if (!t.riding || !T) return;
    const [x, z] = beside(t);
    t.riding = false; T.rider = -1; T.empty = 0; T.v = 0;
    t.pos.set(x, TK.world.height(x, z), z); t.v = 0; t.input.fire = false;
    B.orient(t);
    if (down) { T.cool[t.team] = B.time + C.coolLost; T.cool[1 - t.team] = B.time + C.coolOther; api.emit('objective', (t.team ? '敵' : '味方') + 'の乗り手がやられた'); }
    else { t.boardAt = B.time + C.coolLeave; api.emit('objective', (t.team ? '敵' : '味方') + 'が列車を降りた'); }
  }
  // 乗り手がいなくなったとき（撃破・消えた）の後始末
  function watch() {
    const T = train(), B = TK.trainMode.S.B;
    if (T.rider < 0) return;
    const r = B.tanks.find(t => t.nid === T.rider);
    if (!r) T.rider = -1; else if (r.dead) leave(r, true); else if (!r.riding) T.rider = -1;
  }

  // ---- 当たり
  // 線分 a→b が列車の箱に入る所（0〜1）と面
  function carHit(a, b, u, pad) {
    const C = cfg(), y = ground(u);
    a = local(a, u); b = local(b, u);
    const min = [-C.width / 2 - pad, y + 0.1 - pad, -C.half - pad], max = [C.width / 2 + pad, y + C.height + pad, C.half + pad];
    let t0 = 0, t1 = 1, axis = -1, sign = 0;
    for (let i = 0; i < 3; i++) {
      const p = a.getComponent(i), d = b.getComponent(i) - p;
      if (Math.abs(d) < 1e-9) { if (p < min[i] || p > max[i]) return null; continue; }
      let u = (min[i] - p) / d, v = (max[i] - p) / d, s = -1;
      if (u > v) { const w = u; u = v; v = w; s = 1; }
      if (u > t0) { t0 = u; axis = i; sign = s; }
      if (v < t1) t1 = v;
      if (t0 > t1) return null;
    }
    return axis < 0 ? null : { t: t0, axis, sign, dir: b.clone().sub(a).normalize() };
  }
  function first(a, b, pad) {
    const T = train();
    if (!T) return null;
    let best = null;
    for (const u of cars(T)) { const h = carHit(a, b, u, pad || 0); if (h && (!best || h.t < best.t)) best = h; }
    return best;
  }
  // 乗り手への当たり（combat.js の hitTank の代わり）
  function hit(t, a, b, pad) {
    const h = first(a, b, pad);
    if (!h) return null;
    const ahead = TK.trainMode.sideOf(t.team) * car(train(), 0).o;
    const face = h.axis === 2 ? (h.sign * ahead > 0 ? 'front' : 'rear') : h.axis === 0 ? 'side' : 'top';
    // 装甲の向きは、進む向きを前にした車体の座標で返す（乗り手の quat は単位のまま）
    return { t: h.t, face, sign: h.sign, dir: h.dir, part: 'hull' };
  }
  // 無人の列車は弾を受け止める
  function block(a, b, from) {
    const T = train();
    if (!T || T.rider >= 0 || from && from.riding) return 2;
    const h = first(a, b);
    return h ? h.t : 2;
  }
  // 爆風の中心から列車までの距離
  function dist(p) {
    const T = train(), C = cfg();
    return Math.min(...cars(T).map(u => { const y = ground(u), q = local(p, u); return Math.hypot(Math.max(0, Math.abs(q.x) - C.width / 2), Math.max(0, q.y - y - C.height, y - q.y), Math.max(0, Math.abs(q.z) - C.half)); }));
  }
  // ほかの戦車は列車に入れない（列車は押されず、止まらない。横へ押し出す）
  function push(t) {
    const T = train(), C = cfg();
    if (!T || t.riding || t.spec.fly) return;
    const r = t.spec.W * 0.5 + 0.3, x = C.width / 2 + r;
    for (const u of cars(T)) {
      const q = local(t.pos, u);
      if (Math.abs(q.x) >= x || Math.abs(q.z) >= C.half + r * 0.6) continue;
      const yaw = u.yaw, d = (q.x < 0 ? -1 : 1) * x - q.x;
      t.pos.x += Math.cos(yaw) * d; t.pos.z -= Math.sin(yaw) * d; t.v *= 0.9;
    }
  }

  // ---- 射撃
  // 乗り手の戦車の火力から、1発の威力と間隔を決める
  function gun(t) {
    const s = t.gspec || t.spec, rapid = s.rapid, skill = t.skill ? t.skill.reload : 1;
    const dmg = s.arty ? (s.arty.dmg || s.dmg) * (s.arty.n || 1) : rapid ? rapid.dmg * s.dmg / TK.byId[t.id].dmg : s.dmg * (s.oldK || 1);
    const clip = s.clip, reload = (rapid ? rapid.reload : clip ? ((clip.n - 1) * clip.gap + s.reload) / clip.n : s.reload + (s.sp === 'betelgeuse' ? TK.special.NOVA.charge : 0)) * skill;      // 弾倉式は1発あたりの平均。ノヴァは溜めも数える
    const dps = Math.max(8, dmg / Math.max(rapid ? 0.05 : 0.2, reload)) * cfg().power;
    const every = Math.max(2, Math.min(7, reload));
    return { dmg: dps * every, every, pen: Math.max(100, s.pen || 0), cal: Math.max(75, Math.min(152, s.cal || 105)), shell: Math.max(300, s.shell || 300) };
  }
  // 砲塔の向き（車両から見た角度）。k は 0 が後ろ、1 が前の砲の車両
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), carAt = (T, k) => car(T, k ? 1 : -1);
  const want = (t, k) => { const o = carAt(train(), k), a = t.input.aim; return wrap(Math.atan2(a.x - o.x, a.z - o.z) - o.yaw); };
  function turn(t, dt) {
    const T = train(), step = cfg().trav * Math.PI / 180 * dt;
    for (let k = 0; k < 2; k++) T.ty[k] = wrap(T.ty[k] + Math.max(-step, Math.min(step, wrap(want(t, k) - T.ty[k]))));
  }
  // 次に撃つ砲が、狙いからどれだけずれているか(rad)
  const offAim = t => Math.abs(wrap(want(t, train().gun) - train().ty[train().gun]));
  // 次に撃つ砲の車両の砲口と向き。左右は砲塔の今の向き、上下は aim へ山なりに届く角度
  function muzzle(t, g) {
    const T = train(), o = carAt(T, T.gun), y = ground(o) + 3.35, a = t.input.aim;
    const d = Math.hypot(a.x - o.x, a.z - o.z) || 1, h = a.y - y, v2 = g.shell * g.shell, G = 9.8, yaw = o.yaw + T.ty[T.gun];
    const q = v2 * v2 - G * (G * d * d + 2 * h * v2), el = q < 0 ? Math.PI / 4 : Math.atan((v2 - Math.sqrt(q)) / (G * d));
    const dir = new V3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    return { pos: new V3(o.x + Math.sin(yaw) * 4.95, y, o.z + Math.cos(yaw) * 4.95), dir, yaw: T.ty[T.gun] };
  }
  function fire(t) {
    if (t.dead || !t.riding || t.reload > 0) return false;
    if (t.ai && offAim(t) > 0.04) return false;      // AI は砲塔が向くまで撃たない
    const T = train(), B = TK.trainMode.S.B, api = TK.trainMode.S.api, g = gun(t), m = muzzle(t, g);
    const spread = t.ai && !TK.trainMode.S.B.versus ? 0.004 : 0.0015;
    m.dir.x += (api.rand() - 0.5) * spread; m.dir.y += (api.rand() - 0.5) * spread; m.dir.z += (api.rand() - 0.5) * spread; m.dir.normalize();
    // sec: この弾の威力と貫徹（戦車の主砲とは別。榴弾の爆風は持たない）
    const sec = Object.assign({}, t.spec, { dmg: g.dmg, pen: g.pen, cal: g.cal, shell: g.shell, oldK: 0, flat: 0, mgOnly: false, rapid: null });
    B.shells.push({ pos: m.pos.clone(), vel: m.dir.clone().multiplyScalar(g.shell), from: t, life: 4, sec, train: true });
    t.reload = t.reloadMax = g.every;
    T.at = { yaw: m.yaw, gun: T.gun, time: B.time };
    T.gun = 1 - T.gun;
    api.emit('fire', t, m.pos, m.dir);
    return true;
  }
  // 戦車が、いま線路のどちら側にいるか
  const sideNow = t => local(t.pos, car(train(), 0)).x < 0 ? -1 : 1;
  return { sideNow, canRide, refuse, board, leave, watch, stick, hit, block, dist, push, fire, gun, muzzle, turn, offAim, reachDist, cars };
})();
