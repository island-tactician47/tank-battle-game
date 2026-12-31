// 戦車戦 - 8対8の車両の特徴ごとの動き。combat.js のいつもの AI が行き先と舵を決めた後に直す（部屋主の step の中だけで動く）
//  効くのは smartAI.unit の範囲（8対8の4ルールだけ。敵はゲージ300から）。比較で勝ち越せなかったので今は全部止めてある（smart.js の ADOPT）。
//  TK.tacOff と同じように、TK.roleOff = ['light', ...] で1つずつ止めて比べられる（smart.js の unit が見る）
window.TK = window.TK || {};

TK.roles = (function () {
  const DEG = Math.PI / 180, ANGLE = 28 * DEG;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const stats = {};                                        // 確かめ用: 動きごとの発動の回数
  const count = (k, t) => { const key = k + ':' + t.team; stats[key] = (stats[key] || 0) + 1; };
  const on = (t, B, key) => TK.smartAI.unit(t, B, key);
  const base = o => o.core !== undefined || o.hq;           // 司令部は撃つだけの的: 回り込みも後退もしない
  // 持ち場や命令のある車両は、動かさない
  function busy(t, B) {
    if (t.haul || t.guarding || t.guard || t.amb || t.rush || t.stay) return true;
    if (t.team === 0 && B.order && B.order !== 'auto') return true;
    const M = B.mission;
    return !!(M && M.kind === 'zone' && M.points.some(p => p.owner === t.team && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < p.r));
  }
  const plain = s => !s.arty && !s.fly && !s.boomer && !s.fixed && !s.rail && !s.atgm && !s.flame && !s.jet;
  const isLight = s => plain(s) && !s.rapid && !s.casemate && s.foe !== 'wheeled' && s.ton <= 25;      // 装輪戦車は foes.js の wheeledGoal が動かす
  const isHeavy = s => plain(s) && !s.rapid && !s.casemate && s.ton >= 50;
  function to(t, o, bearing, dist) {                        // o から bearing の向きに dist の所を行き先にする
    const W = TK.world;
    t.ai.goal.set(clamp(o.pos.x + Math.sin(bearing) * dist, -W.WIDE + 8, W.WIDE - 8), 0, clamp(o.pos.z + Math.cos(bearing) * dist, -W.HALF + 8, W.HALF - 8));
  }

  // think() が行き先を決めた後
  function goal(t, o, B) {
    const s = t.spec, ai = t.ai;
    if (!plain(s) || base(o) || busy(t, B)) return;
    if (on(t, B, 'peek')) peek(t, o, B);
    if (on(t, B, 'front')) front(t, B, on(t, B, 'retake'));
    const d = t.pos.distanceTo(o.pos);
    const mine = Math.atan2(t.pos.x - o.pos.x, t.pos.z - o.pos.z);      // 相手から自分への向き
    if (isLight(s) && d < 140 && on(t, B, 'light')) {      // 軽戦車: 狙われていれば横へ動き続け、よそを向いていれば側面の後ろ寄りへ
      const look = Math.abs(wrap(mine - (o.heading + (o.ty || 0))));
      if (look < 15 * DEG) { to(t, o, mine + ai.side * 55 * DEG, clamp(d, 55, 80)); count('lightDodge', t); }
      else if (look > 70 * DEG) { to(t, o, o.heading + ai.side * 120 * DEG, 45); count('lightFlank', t); }
    } else if (s.rapid && d < 130 && on(t, B, 'rapid') && TK.world.rayWorld(t.pos.clone().setY(t.pos.y + 2), o.pos.clone().setY(o.pos.y + 2)) > 0.95) {
      // 機関砲車: 今の向きで抜けない相手には、横へ回り込む（指揮役の行き先より先）
      if (!o.spec.fly && !TK.smartAI.canPen(t, o, TK.smartAI.faceTo(o, t)) && TK.smartAI.canPen(t, o, 'side')) { to(t, o, o.heading + ai.side * 95 * DEG, 42); count('rapidFlank', t); }
    }
  }

  // 覗き（peek）: 指揮役の行き先に着いたまま、見えない敵を4秒以上待っている車両は、横へ少しだけ（10〜18m）出て撃てる所を探す。
  //  撃つか8秒たったら元の行き先へ戻り、6秒は次を探さない（陰から顔を出して撃ち、引っ込む）。2026-12-31 の測りでは「判断で止まる」のほぼ全部がこの待ち
  const eyeAt = (x, z, h) => new THREE.Vector3(x, TK.world.height(x, z) + h, z);
  function peek(t, o, B) {
    const ai = t.ai, W = TK.world, now = B.time;
    const P = t.peek || (t.peek = { since: null, at: null, until: 0, rest: 0, reload: t.reload });
    const fired = t.reload > P.reload + 0.3; P.reload = t.reload;
    if (P.at) {
      if (now < P.until && !fired && !o.dead) { ai.goal.set(P.at.x, 0, P.at.z); ai.cover = null; return; }
      P.at = null; P.rest = now + 6; P.since = null; return;
    }
    const gd = Math.hypot(ai.goal.x - t.pos.x, ai.goal.z - t.pos.z);
    if (ai.vis || fired || gd > 10 || o.spec.fly || t.hp < t.spec.hp * 0.35 || now < P.rest || t.pos.distanceTo(o.pos) > 260) { P.since = null; return; }
    if (P.since === null) { P.since = now; return; }
    if (now - P.since < 4) return;
    const h = t.spec.H * 0.92, from = eyeAt(t.pos.x, t.pos.z, 1.5), to = eyeAt(o.pos.x, o.pos.z, o.spec.H * 0.92);
    const toward = Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z);
    for (const [side, r] of [[1, 10], [-1, 10], [1, 18], [-1, 18], [0, 12]]) {
      const a = toward + (side ? side * ai.side * Math.PI / 2 : 0), x = t.pos.x + Math.sin(a) * r, z = t.pos.z + Math.cos(a) * r;
      if (Math.abs(x) > W.WIDE - 8 || Math.abs(z) > W.HALF - 8 || W.blocked(x, z, t.radius) || W.rayWorld(from, eyeAt(x, z, 1.5)) < 0.99) continue;
      if (W.rayWorld(eyeAt(x, z, h), to) > 0.99) { P.at = { x, z }; P.until = now + 8; ai.goal.set(x, 0, z); ai.cover = null; count('peek', t); return; }
    }
    P.since = now - 2;      // 見つからなければ2秒後にもう一度
  }

  // 前へ（front）: 戦車が味方の自走砲より自陣側へ行き先を取らない。行き先が自走砲の並び＋15m より後ろなら、自走砲より 25m 前へ出す。
  //  弱って（耐久35%未満）下がる車両はそのまま。2026-12-31 の測りでは、戦車が自走砲より後ろにいる時間は約34%
  //  陣取り戦で、行き先が持ち切っていない地点（中立・敵のもの・取られかけ）の中なら、取りに行くのを優先して下げたままにする（retake）
  function front(t, B, retake) {
    if (t.hp < t.spec.hp * 0.35) return;
    let n = 0, z = 0;
    for (const a of B.tanks) if (!a.dead && !a.gone && a.team === t.team && a.spec.arty) { n++; z += a.pos.z; }
    if (!n) return;
    const sg = t.team ? 1 : -1, line = z / n * sg, g = t.ai.goal;
    if (g.z * sg <= line - 15) return;
    if (retake && B.mission.kind === 'zone' && B.mission.points.some(p => p.prog * -sg < 1 && Math.hypot(g.x - p.x, g.z - p.z) < p.r)) { count('retake', t); return; }
    const to = clamp((line - 25) * sg, -TK.world.HALF + 8, TK.world.HALF - 8);
    if (!TK.world.blocked(g.x, to, t.radius)) { g.z = to; count('front', t); }
  }

  // steer() が舵を決めた後: 車体の正面を相手に向けたまま後退する
  function drive(t, B) {
    const s = t.spec, ai = t.ai, o = ai.target, inp = t.input;
    if (!o || o.dead || o.spec.fly || !ai.vis || ai.back > 0 || base(o) || !plain(s) || busy(t, B)) return;
    const d = t.pos.distanceTo(o.pos), face = Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z);
    let want = null;
    if (s.casemate && d < 55 && on(t, B, 'casemate')) { want = face; count('casemateBack', t); }      // 固定戦闘室: 寄られたら下がって向け続ける
    else if (isHeavy(s) && d < 100 && on(t, B, 'heavy')) {
      // 重戦車: 下がる行き先が後ろにあるときは、尻を向けずに斜めの正面で後退する（昼飯の角度）
      const gx = ai.goal.x - t.pos.x, gz = ai.goal.z - t.pos.z, gd = Math.hypot(gx, gz);
      if (gd > 10 && gd < 45 && Math.abs(wrap(Math.atan2(gx, gz) - face)) > 130 * DEG) { want = face + ai.side * ANGLE; count('heavyBack', t); }
    }
    if (want === null) return;
    const W = TK.world, clear = !W.blocked(t.pos.x - Math.sin(t.heading) * 6, t.pos.z - Math.cos(t.heading) * 6, t.radius * 0.8);
    const dh = wrap(want - t.heading);
    inp.steer = clamp(-dh * 2.2, -1, 1);
    inp.throttle = clear && Math.abs(dh) < 1.2 ? -1 : 0;
    ai.stuck = 0;
  }

  return { goal, drive, stats, count, isLight, isHeavy };
})();
