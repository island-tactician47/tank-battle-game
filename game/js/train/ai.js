// 戦車戦 - 装甲列車戦の AI。指揮役の代わりに、各車の行き先（t.tac）と狙う相手（t.focus）を決める。撃ち合いそのものは今の AI のまま
//  無人: 近い2両が機関車へ向かって乗る。味方が乗っている: 前と横を守る。敵が乗っている: 進む先で待ち受けて乗り手を狙う
window.TK = window.TK || {};

TK.trainAI = (function () {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let next = 0;
  function spot(off, s, r) {
    const W = TK.world, p = TK.trainMode.side(s, off);      // s は線路の道のり、off は線路からの横の離れ
    let x = clamp(p.x, 10 - W.WIDE, W.WIDE - 10), z = clamp(p.z, 20 - W.HALF, W.HALF - 20);
    if (W.blocked(x, z, r)) [x, z] = W.freeSpot(x, z, r);
    return { x, z };
  }
  // 戦場の向きで決める行き先（dx は横、dz は前後）。列車が止まっている間は、線路が横向きでも自分の陣地の側に並ぶ
  function around(s, dx, dz, r) {
    const W = TK.world, p = TK.trainMode.pos(s);
    let x = clamp(p.x + dx, 10 - W.WIDE, W.WIDE - 10), z = clamp(p.z + dz, 20 - W.HALF, W.HALF - 20);
    if (W.blocked(x, z, r)) [x, z] = W.freeSpot(x, z, r);
    return { x, z };
  }
  function reset() { next = 0; }
  function update() {
    const S = TK.trainMode.S, B = S.B, M = S.M, T = M.train, C = TK.trainMode.CFG, R = TK.trainRide;
    if (B.time < next) return;
    next = B.time + 0.5;
    const rider = TK.trainMode.rider();
    for (const team of [0, 1]) {
      const bots = B.tanks.filter(t => t.team === team && t.ai && !t.dead && !t.riding && !t.spec.fly && !t.spec.fixed && t.core === undefined);
      for (const t of bots) { t.haul = false; t.focus = null; t.ai.free = true; }
      const s = TK.trainMode.sideOf(team);
      let rest = bots;
      if (!rider && T.cool[team] - B.time < 5) {
        // 人が近くにいるときは、乗るのを人に任せる
        const human = B.tanks.some(t => t.team === team && (t.human || t.isPlayer) && !t.bot && R.canRide(t) && R.reachDist(t) < C.radius * 2);
        const go = bots.filter(t => R.canRide(t) && !t.spec.arty && t.hp >= t.spec.hp * 0.4 && (t.boardAt || 0) <= B.time).sort((a, b) => R.reachDist(a) - a.hp * 0.15 - (R.reachDist(b) - b.hp * 0.15)).slice(0, human ? 0 : 2);      // 近くて耐久の残っている2両
        for (const t of go) {
          if (TK.trainMode.rider()) break;
          if (!R.refuse(t)) { R.board(t); continue; }
          t.tac = TK.trainMode.side(T.s, R.sideNow(t) * (C.width / 2 + t.radius + 2)); t.haul = true;
        }
        rest = bots.filter(t => !go.includes(t) && !t.riding);
      }
      const now = TK.trainMode.rider();
      // 敵が乗っている間も、2両は列車の横に付いて走る（乗り手が倒れたら、すぐ乗り込めるように）
      const near = now && now.team !== team ? rest.filter(t => R.canRide(t) && !t.spec.arty).sort((a, b) => R.reachDist(a) - a.hp * 0.15 - (R.reachDist(b) - b.hp * 0.15)).slice(0, 2) : [];
      rest.forEach((t, i) => {
        if (t.riding) return;
        const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
        if (t.spec.arty) { t.tac = around(T.s, side * (40 + row * 12), -s * 110, t.radius); return; }
        if (now && now.team !== team) {                          // 敵の列車: 進む先の左右で待ち受ける
          const es = -s;
          t.focus = now;
          const k = near.indexOf(t);
          t.tac = k >= 0 ? spot(R.sideNow(t) * 18, T.s + es * (6 + k * 8), t.radius) : spot(side * (26 + row * 16), T.s + es * (35 + (i % 3) * 18), t.radius);
        } else if (now) {                                        // 味方の列車: 進む先と横を固める
          t.tac = spot(side * (20 + row * 18), T.s + s * (45 - row * 14), t.radius);
        } else t.tac = around(T.s, side * (22 + row * 18), -s * (10 + row * 8), t.radius);
      });
    }
  }
  // 乗り手の AI: 見える敵のうち近い相手を狙って撃つ
  function ride(t, dt) {
    const S = TK.trainMode.S, B = S.B, T = S.M.train;
    if (!(t.aimAt > B.time)) {
      t.aimAt = B.time + 0.4;
      let best = null, bd = 260;
      for (const o of B.tanks) {
        if (o.dead || o.team === t.team || o.hidden || o.safeUntil > B.time) continue;
        const d = t.pos.distanceTo(o.pos);
        if (d < bd && B.canSee(t, o)) { bd = d; best = o; }
      }
      t.prey = best;
      t.miss = { x: (S.api.rand() - 0.5) * 2.4, z: (S.api.rand() - 0.5) * 2.4 };
    }
    const o = t.prey;
    if (!o || o.dead) return;
    const g = TK.trainRide.gun(t), tm = t.pos.distanceTo(o.pos) / g.shell;
    t.input.aim.set(o.pos.x + Math.sin(o.heading) * o.v * tm + t.miss.x, o.pos.y + o.p.deck * 0.9, o.pos.z + Math.cos(o.heading) * o.v * tm + t.miss.z);
    if (t.reload <= 0) TK.trainRide.fire(t);
  }
  // combat.js から毎フレーム（乗っている車両は、走る・砲を回す処理をしない）
  function rider(t, dt) {
    TK.trainRide.stick(t);
    t.input.throttle = t.input.steer = 0; t.off = 0;
    if (TK.trainMode.S.B.state !== 'fight') return;
    if (t.ai && !t.isPlayer && !t.human || t.bot) ride(t, dt);
    else if (t.input.fire) { TK.trainRide.fire(t); t.input.fire = false; }
  }
  return { update, reset, rider };
})();
