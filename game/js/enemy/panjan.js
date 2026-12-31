// 戦車戦 - 突っ込んで爆発する敵（パンジャンドラムとゴリアテ）: ぶつかっても、撃たれても、時間が切れても爆発する。違いは下の KIND だけ
window.TK = window.TK || {};

TK.panjan = (function () {
  // パンジャンは速くてふらつく。ゴリアテは遅くてまっすぐ来る（wob: ふらつきの強さ）
  const KIND = { panjan: { speed: 19, accel: 5, turn: 1.0, life: 28, r: 9, dmg: 80, wob: 1 }, goliath: { speed: 6, accel: 2, turn: 1.4, life: 75, r: 6, dmg: 60, wob: 0.12 } };
  const CAP = 130, CAP_SEC = 4;       // 続けて爆発しても、1両が CAP_SEC 秒の間に受けるのは CAP まで（まとめて来て一瞬で負けないように）
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const V3 = THREE.Vector3;

  // その場で爆発して消える。api: { damage(t, from, dmg), kill(t, from), remove(t) }
  function explode(t, B, api, emit) {
    t.boomed = true;
    const { r: R, dmg: DMG } = KIND[t.spec.foe];
    const at = new V3(t.pos.x, t.pos.y + 1.2, t.pos.z);
    if (!t.dead) api.kill(t, t);
    emit('burst', t, at, R);
    for (const o of B.tanks.slice()) {
      if (o === t || o.dead || o.gone || o.spec.fly) continue;
      const d = Math.max(0, Math.hypot(o.pos.x - t.pos.x, o.pos.z - t.pos.z) - o.radius * 0.6);
      if (d >= R) continue;
      if (!(B.time - o.pjAt < CAP_SEC)) { o.pjAt = B.time; o.pjSum = 0; }
      const hit = Math.min(DMG * (1 - 0.6 * d / R), CAP - o.pjSum);
      if (hit >= 1) { o.pjSum += hit; api.damage(o, t, hit); }
    }
    api.remove(t);
  }
  // 防衛線・侵攻戦の川: 自分と相手の間に川があれば、近い橋を渡る点を返す
  function ford(M, from, to) {
    for (const R of M && M.rivers || []) {
      const side = Math.sign(from.z - R.z), over = Math.abs(from.z - R.z) < R.half + 2;
      if (!over && side === Math.sign(to.z - R.z)) continue;
      let x = null;
      for (let e = 1; e + 1 < R.edges.length; e += 2) { const mid = (R.edges[e] + R.edges[e + 1]) / 2; if (x === null || Math.abs(mid - from.x) < Math.abs(x - from.x)) x = mid; }
      const onBridge = Math.abs(from.x - x) < 10, far = R.z + (over ? Math.sign(to.z - from.z) : -side) * (R.half + 6);
      return { x, z: onBridge ? far : R.z + side * (R.half + 4) };
    }
    return to;
  }
  function ai(t, dt, B, rand, emit, api) {
    if (t.boomed) return;
    if (t.dead) return explode(t, B, api, emit);                  // 撃たれた（連鎖して決着した後でも片づける）
    if (B.state !== 'fight') return;
    const { speed: SPEED, accel: ACCEL, turn: TURN, life: LIFE, wob } = KIND[t.spec.foe];
    const a = t.ai || {}, s = a.pj || (a.pj = { life: 0, drift: 0, next: 0, seed: rand() * 6 });
    s.life += dt; s.next -= dt;
    let goal = null, near = 1e9;
    for (const o of B.tanks) {
      if (o.dead || o.gone || o.hidden || o.team === t.team || o.spec.fly) continue;
      const d = Math.hypot(o.pos.x - t.pos.x, o.pos.z - t.pos.z);
      if (d < near) { near = d; goal = o; }
    }
    if (s.next <= 0) { s.next = 0.8 + rand() * 1.6; s.drift = (rand() - 0.5) * (rand() < 0.15 ? 2.4 : 0.9); }      // ときどき大きく暴れる
    const aim = goal && ford(B.mission, t.pos, goal.pos);      // 川の向こうの相手へは、橋を通る
    const want = aim ? wrap(Math.atan2(aim.x - t.pos.x, aim.z - t.pos.z) - t.heading) : 0;
    // 前に建物があれば空いている側へよける（目の前まで来たら間に合わずにぶつかる）
    const free = h => { const from = new V3(t.pos.x, t.pos.y + 1.2, t.pos.z); return TK.world.rayWorld(from, new V3(from.x + Math.sin(h) * 14, from.y, from.z + Math.cos(h) * 14)); };
    let dodge = 0;
    const lock = goal && near < 45;                                  // 目の前の相手には食いつく（ふらつきが収まる）
    if (!lock && free(t.heading) < 1) dodge = free(t.heading + 0.6) >= free(t.heading - 0.6) ? 1.8 : -1.8;
    t.heading = wrap(t.heading + (dodge || (lock ? clamp(want * 4, -2.6, 2.6) : clamp(want * 1.6, -TURN, TURN) + (s.drift + Math.sin(s.life * 3 + s.seed) * 0.35) * wob)) * dt);
    t.v += clamp(SPEED - t.v, 0, ACCEL * dt);
    const W = TK.world, x = t.pos.x + Math.sin(t.heading) * t.v * dt, z = t.pos.z + Math.cos(t.heading) * t.v * dt;
    t.pos.x = x; t.pos.z = z; t.moved = t.v * dt; t.trackL = (t.trackL || 0) + t.moved; t.trackR = (t.trackR || 0) + t.moved;
    api.orient(t);
    W.crush(x, z, t.radius * 0.6, t.heading, true);                 // 木や塀はなぎ倒す
    const p = { x, z };
    W.pushOut(p, t.radius * 0.6);                                   // 建物などに当たると押し返される＝ぶつかった
    // 川岸に当たっただけでは爆発せず、岸に沿って進む
    const wet = (B.mission && B.mission.rivers || []).some(R => Math.abs(z - R.z) < R.half + t.radius);
    if (wet) { t.pos.x = p.x; t.pos.z = p.z; }
    const wall = !wet && Math.hypot(p.x - x, p.z - z) > 0.05 || Math.abs(x) > W.HALF - 4 || Math.abs(z) > W.HALF - 4;
    if (wall || s.life > LIFE || (goal && near < (goal.radius + t.radius) * 0.92 + 0.3)) explode(t, B, api, emit);
  }
  return { ai, explode, KIND };
})();
