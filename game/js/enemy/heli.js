// 戦車戦 - 敵のヘリ: 飛び回りながら、機関銃とロケット弾で撃ってくる。やられたら落ちる（画面の部品には触らない）
window.TK = window.TK || {};

TK.heli = (function () {
  const V3 = THREE.Vector3, ALT = 18, SPEED = 21, TURN = 1.3, G = 9.8;
  // 攻撃ヘリの飛び方: 目標へ機首を向けて突っ込みながら撃つ（または離れた所で止まって撃つ）→ 旋回して離れる → 向き直ってまた入る
  const NEAR = 55, FAR = 140, HOVER = 115;      // 離脱を始める距離・入り直す距離・止まって撃つ距離
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // 速いアタッカー型。味方（と人が乗る機体）はいつも、敵の AI は 8対8・サンドボックス・対戦（B.heliAll）だけ。それ以外の敵は弱い型のまま
  //  速さは FAST 倍で、加減速と建物よけもそれに合わせる。耐久と武器は人の機体と同じ
  const FAST = 2, full = t => !!(t.spec.fly && (t.team === 0 || t.human || t.isPlayer || TK.combat && TK.combat.heliAll)), fast = t => full(t) ? FAST : 1;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  // 地面をなだらかにならした高さの上を飛ぶ
  function orient(t) {
    const W = TK.world, x = t.pos.x, z = t.pos.z;
    let h = W.surface(x, z) * 2;
    for (const [dx, dz] of [[14, 0], [-14, 0], [0, 14], [0, -14]]) h += W.surface(x + dx, z + dz);
    t.pos.y = Math.max(h / 6, W.surface(x, z)) + ALT;
    // 建物の近くでは、屋根を越える高さまで少しずつ上がる
    let need = 0;
    const far = 24 * fast(t);
    for (const o of W.obstacles) if (o.h > 12 && Math.abs(o.x - x) < o.hx + far && Math.abs(o.z - z) < o.hz + far) need = Math.max(need, (o.y !== undefined ? o.y : W.height(o.x, o.z)) + o.h + 6 - t.pos.y);
    t.lift = t.lift === undefined ? need : t.lift + clamp(need - t.lift, -0.12, fast(t) > 1 ? 0.8 : 0.25);
    t.pos.y += t.lift;
    t.pos.y += t.climb || 0;
    t.quat.setFromEuler(_e.set(t.nose !== undefined ? t.nose : t.v / SPEED / fast(t) * 0.12, t.heading, t.bank || 0));
  }
  const target = (t, B) => {
    let best = null, near = 1e9;
    for (const o of B.tanks) {
      if (o.dead || o.hidden || o.gone || o.team === t.team) continue;
      const d = Math.hypot(o.pos.x - t.pos.x, o.pos.z - t.pos.z) * (o === t.ai.target ? 0.7 : 1) * (o.spec.fly ? 100 : 1);      // 地上の敵が先。いなければ敵のヘリを狙う
      if (d < near) { near = d; best = o; }
    }
    return best;
  };
  // 機首の下から、相手へ向けて1発。spread はばらつき(rad)
  function shot(t, o, B, rand, speed, drop, spread, sec) {
    const pos = new V3(t.pos.x + Math.sin(t.heading) * 5, t.pos.y + 0.8, t.pos.z + Math.cos(t.heading) * 5);
    const aim = new V3(o.pos.x, o.pos.y + o.p.deck * 0.7, o.pos.z), tm = pos.distanceTo(aim) / speed;
    aim.x += Math.sin(o.heading) * o.v * tm * 0.6; aim.z += Math.cos(o.heading) * o.v * tm * 0.6;
    if (drop) aim.y += 0.5 * G * tm * tm;
    const dir = aim.sub(pos).normalize();
    dir.x += (rand() - 0.5) * spread; dir.y += (rand() - 0.5) * spread; dir.z += (rand() - 0.5) * spread;
    dir.normalize();
    if (t.id === 'yatagarasu' && !sec.rocket) pos.set(0, 1.18, 6.8).applyQuaternion(t.quat).add(t.pos).addScaledVector(dir, 1.8);      // 機関砲はあごの銃座の砲口から
    B.shells.push({ pos: pos.clone(), vel: dir.clone().multiplyScalar(speed), from: t, sec, life: 4, rocket: sec.rocket });
    return { pos, dir };
  }
  const MG = { cal: 12, pen: 20, flat: 1 };                                  // flat: 装甲に関係なく、この値だけ削る
  const ROCKET = { cal: 80, pen: 0, flat: 1, rocket: true, blast: { r: 5, dmg: 12 } };
  // 人が乗るヘリは機体ごとに違う（耐久と装填は roster.js）。speed・turn は速さと旋回の倍率。
  //  機銃: every 秒ごとに1発、dmg だけ削る。ロケット弾: n 発の斉射、直撃 8 と爆風 blast。値は、どの機体も現代の戦車との1対1がおよそ五分になるように合わせた
  const model = (speed, turn, every, dmg, spread, n, blast) => ({ speed, turn, every, n,
    mg: Object.assign({}, MG, { flat: dmg }), rocket: Object.assign({}, ROCKET, { flat: 8, blast: { r: 5, dmg: blast } }), spread });
  const MODELS = {
    mi24: model(0.82, 0.85, 0.07, 2, 0.035, 12, 45),      // 重くて硬い。12.7mm を撒き、長い斉射
    ah1: model(1.22, 1.2, 0.1, 7, 0.025, 4, 96),          // 速くてもろい。20mm、短い斉射をすぐ撃ち直す
    ah64: model(1, 1, 0.2, 15, 0.022, 6, 96),             // 万能。30mm
    ka52: model(1.1, 1.05, 0.2, 16, 0.022, 4, 140),       // 30mm と大型のロケット弾4発
    ec665: model(1.16, 1.35, 0.2, 15, 0.015, 4, 100),    // 小回りが利いて狙いが正確。30mm
    mi28: model(0.95, 0.85, 0.25, 20, 0.025, 8, 70),      // 硬い。30mm を遅い連射で重く当てる
    a129: model(1.12, 1.25, 0.1, 6, 0.025, 4, 60),        // 軽くて撃ち直しが速い。20mm
    yatagarasu: Object.assign(model(1.6, 1.3, 0.067, 16, 0.02, 8, 140), { boss: true })      // 超ヘリ: 機関砲は毎秒15発。8対8でも火力を下げない（boss）
  };
  const upOf = t => t.spec.speedRoad / TK.byId[t.id].speedRoad || 1;      // 勲章の「機動」と「防御」の改造ぶんの速さ
  const modelOf = t => MODELS[t.id.replace(/_[vk]$/, '')] || MODELS.ah64;
  // 8対8（B.heliDuel）は何回でも復活するので、控えめにする（戦車 1.5 両分が目安）。迎撃戦・キャンペーンはそのまま
  //  機関砲は対空砲と同じ式: 装甲を抜けなければ 0、貫徹に余裕がある薄い装甲には3倍。[口径, 貫徹, 抜けた1発の威力]
  const CANNON = { mi24: [12.7, 20, 1], ah1: [20, 30, 1.5], ah64: [30, 50, 3], ka52: [30, 60, 3], ec665: [30, 50, 3], mi28: [30, 60, 3.7], a129: [20, 30, 1.5] };
  const DUEL = 0.5;    // ロケット弾の威力の倍率（8対8の自走砲・ロケット砲と同じ半分。装填はどのモードも同じ）
  function armsOf(t) {
    const m = modelOf(t);
    if (!(TK.combat && TK.combat.heliDuel) || m.boss) return m;
    const k = TK.HELI_DUEL ?? DUEL, r = m.rocket, [cal, pen, dmg] = CANNON[t.id.replace(/_[vk]$/, '')] || CANNON.ah64;      // TK.HELI_DUEL: 調整の試合で倍率を差し替える
    return Object.assign({}, m, { mg: { cal, pen, dmg, rico: 70, rapid: { thin: 3 } }, rocket: Object.assign({}, r, { flat: r.flat * k, blast: { r: r.blast.r, dmg: r.blast.dmg * k } }) });
  }
  function ai(t, dt, B, rand, emit) {
    const a = t.ai, H = TK.world.HALF - 15;
    const same = full(t), H1 = armsOf(t), q = same ? FAST : 1;      // same: 人のヘリと同じ機体の性能
    const sk = t.skill || { aim: 1, reload: 1, react: 1 };          // 仲間の階位（8対8の敵は達人ゲージ）の腕。戦車と同じで、狙いのずれ・装填・判断に掛ける
    if (!same && !t.scaled) { t.scaled = true; t.spec = Object.assign({}, t.spec, { hp: Math.round(t.spec.hp / 2), baseHp: Math.round((t.spec.baseHp || t.spec.hp) / 2) }); t.hp = Math.min(t.hp, t.spec.hp); }      // AI のヘリの耐久
    const s = a.heli || (a.heli = { side: rand() < 0.5 ? -1 : 1, mode: 'in', hover: false, t: 0, yaw: 0, think: 0, mg: 2 + rand() * 2, mgN: 0, rk: 3 + rand() * 2, rkN: 0 });
    s.think -= dt;
    if (s.think <= 0 || (a.target && a.target.dead)) { a.target = target(t, B); s.think = 2 * sk.react; }
    const o = a.target, cx = o ? o.pos.x : 0, cz = o ? o.pos.z : 0, dist = Math.hypot(cx - t.pos.x, cz - t.pos.z), to = Math.atan2(cx - t.pos.x, cz - t.pos.z);
    s.t += dt;
    let want = to, speed = same ? SPEED * H1.speed * FAST * upOf(t) : SPEED, up = 0;
    const turning = same ? TURN * H1.turn : TURN;
    if (s.mode === 'in') {
      if (s.hover && dist < HOVER) { s.mode = 'hover'; s.t = 0; }
      else if (dist < NEAR) { s.mode = 'out'; s.t = 0; s.side = rand() < 0.5 ? -1 : 1; }
    } else if (s.mode === 'hover') {
      speed = 0;
      if (s.t > 6 || dist < NEAR || dist > HOVER + 45) { s.mode = 'out'; s.t = 0; s.side = rand() < 0.5 ? -1 : 1; }
    } else {                                            // 離脱: 横へ切り返して距離を取る（弱い型は上がりながら）
      want = to + Math.PI - s.side * 0.5; up = same ? 0 : 6;      // 速い型は人の機体と同じで、上昇しない
      if (dist > FAR || s.t > 9) { s.mode = 'in'; s.t = 0; s.hover = rand() < 0.35; }
    }
    if (Math.abs(t.pos.x) > sideLimit(H) - 25 || Math.abs(t.pos.z) > H - 25) if (s.mode === 'out') want = Math.atan2(-t.pos.x, -t.pos.z);      // 端では内側へ回る
    // 旋回は少しずつ効き始め、速いほど大きく傾く
    const dh = wrap(want - t.heading), rate = clamp(dh * 1.6, -turning, turning);
    s.yaw += clamp(rate - s.yaw, -1.6 * dt, 1.6 * dt);
    t.heading = wrap(t.heading + s.yaw * dt);
    t.bank = (t.bank || 0) + (-clamp(Math.atan(t.v * s.yaw / G), -0.6, 0.6) - (t.bank || 0)) * Math.min(1, dt * 3);
    const brake = same ? 12 * FAST : 9, push = same ? 12 * FAST : 6, acc = clamp(speed - t.v, -brake, push) / (same ? 3 : 1);              // 加速は機首を下げ、減速は機首を上げる
    t.v += clamp(speed - t.v, -brake * dt, push * dt);
    t.nose = (t.nose || 0) + (t.v / SPEED / q * 0.1 + acc * 0.025 - (t.nose || 0)) * Math.min(1, dt * 2);
    t.pos.x = clamp(t.pos.x + Math.sin(t.heading) * t.v * dt, -sideLimit(H), sideLimit(H)); t.pos.z = clamp(t.pos.z + Math.cos(t.heading) * t.v * dt, -H, H);
    t.moved = t.v * dt;
    t.climb = (t.climb || 0) + clamp(up - (t.climb || 0), -3 * dt, 3 * dt);
    orient(t);
    if (B.state !== 'fight' || !o) return;
    const d = t.pos.distanceTo(o.pos);
    s.mg -= dt; s.rk -= dt;
    const off = Math.abs(wrap(to - t.heading));      // 機関砲は前寄りの範囲、ロケット弾は機首を向けた時だけ
    if (s.mg <= 0 && d < 140 && off < 1.9 && !(same && s.rkN)) {      // 速い型は人と同じで、ロケット弾の斉射中は機関銃を撃たない
      const m = shot(t, o, B, rand, 220, true, (same ? H1.spread : 0.035) * sk.aim, same ? H1.mg : MG);
      emit('subFire', t, m.pos, m.dir);
      if (same) s.mg = H1.every; else if (++s.mgN >= 12) { s.mgN = 0; s.mg = 2.5 + rand() * 1.5; } else s.mg = 0.1;
    }
    if (s.rk <= 0 && d > 40 && d < 150 && (off < (same ? ROCKET_ARC : 0.3) || s.rkN)) {
      // 人と同じで、ロケット弾は機首の前 ROCKET_ARC までにしか飛ばない
      const yaw = t.heading + clamp(wrap(to - t.heading), -ROCKET_ARC, ROCKET_ARC);
      const at = same && off > ROCKET_ARC ? { pos: new V3(t.pos.x + Math.sin(yaw) * dist, o.pos.y, t.pos.z + Math.cos(yaw) * dist), p: o.p, heading: 0, v: 0 } : o;
      const m = shot(t, at, B, rand, 80, false, (same ? 0.05 : 0.07) * sk.aim, same ? H1.rocket : ROCKET);
      emit('subFire', t, m.pos, m.dir);
      if (++s.rkN >= (same ? H1.n : 6)) { s.rkN = 0; s.rk = (same ? t.spec.reload : 8 + rand() * 4) * sk.reload; } else s.rk = same ? 0.14 : 0.16;
    }
  }
  // 通れる左右の端（8人戦などの外側の壁の内側）
  const sideLimit = H => Math.min(H, TK.world.WIDE - 3);
  // ロケット弾は機首の前（左右 ROCKET_ARC まで）にしか撃てない。狙いがその外なら、端の向きへ飛ぶ
  const ROCKET_ARC = 8 * Math.PI / 180;
  function rocketAt(t) {
    const a = t.input.aim, dx = a.x - t.pos.x, dz = a.z - t.pos.z, d = Math.hypot(dx, dz), yaw = t.heading + clamp(wrap(Math.atan2(dx, dz) - t.heading), -ROCKET_ARC, ROCKET_ARC);
    return new V3(t.pos.x + Math.sin(yaw) * d, a.y, t.pos.z + Math.cos(yaw) * d);
  }
  // 人が乗るヘリ: 前後で速さ、左右で向き。弾の切り替え（input.he）で機銃（全方位）とロケット弾の斉射（前だけ。発数は機体ごと）を使い分ける
  function pilot(t, dt, B, rand, emit) {
    const H = TK.world.HALF - 15, inp = t.input, s = t.fly || (t.fly = { mg: 0, rk: 0, rkN: 0 });
    const rkt = !!inp.he, H1 = armsOf(t), agile = TURN * H1.turn;
    let turn = -clamp(inp.steer || 0, -1, 1) * agile;
    if (rkt && !inp.steer) turn = clamp(wrap(Math.atan2(inp.aim.x - t.pos.x, inp.aim.z - t.pos.z) - t.heading) * 3, -agile, agile);      // 駆逐戦車と同じで、舵を切らなければ機首が照準へ回る
    const up = upOf(t);
    const q = fast(t), want = clamp(inp.throttle || 0, -0.35, 1) * SPEED * H1.speed * up * q;
    t.heading = wrap(t.heading + turn * dt);
    t.bank = (t.bank || 0) + (-turn * 0.25 - (t.bank || 0)) * Math.min(1, dt * 3);
    t.v += clamp(want - t.v, -12 * q * dt, 12 * q * dt);
    const x = t.pos.x, z = t.pos.z;
    t.pos.x = clamp(x + Math.sin(t.heading) * t.v * dt, -sideLimit(H), sideLimit(H)); t.pos.z = clamp(z + Math.cos(t.heading) * t.v * dt, -H, H);
    t.moved = t.v * dt;
    orient(t);
    t.reload = Math.max(0, t.reload - dt); s.mg -= dt; s.rk -= dt;
    const fire = inp.fire; inp.fire = false;
    if (B.state !== 'fight') return;
    const at = { pos: inp.aim, p: { deck: 0 }, heading: 0, v: 0 };
    if (rkt && t.reload <= 0 && fire) { s.rkN = H1.n; t.reload = t.spec.reload; t.safeUntil = t.fresh = 0; }
    if (s.rkN > 0 && s.rk <= 0) { const m = shot(t, { pos: rocketAt(t), p: at.p, heading: 0, v: 0 }, B, rand, 80, false, 0.05, H1.rocket); emit('subFire', t, m.pos, m.dir); s.rkN--; s.rk = 0.14; }
    if (fire && !rkt) s.mgOn = 0.25;
    s.mgOn -= dt;
    if (s.mgOn > 0 && s.mg <= 0) { const m = shot(t, at, B, rand, 220, true, H1.spread, H1.mg); emit('subFire', t, m.pos, m.dir); s.mg = H1.every; }
  }
  // 決着の後: 地上の車両と同じように、その場で速さを落として浮かぶ
  function hover(t, dt) {
    const k = Math.exp(-dt * 2.5);
    t.v *= k; t.bank = (t.bank || 0) * k; t.nose = (t.nose || 0) * k; t.climb = 0;
    t.pos.x += Math.sin(t.heading) * t.v * dt; t.pos.z += Math.cos(t.heading) * t.v * dt;
    t.moved = t.v * dt; t.input.fire = false;
    orient(t);
  }
  // やられたヘリは回りながら落ちて、地面に残る
  function fall(t, dt) {
    if (t.grounded) return;
    const ground = TK.world.height(t.pos.x, t.pos.z);
    t.vy = (t.vy || 0) - G * dt;
    t.pos.y += t.vy * dt;
    t.pos.x += Math.sin(t.heading) * t.v * dt; t.pos.z += Math.cos(t.heading) * t.v * dt;
    t.v *= Math.exp(-dt);
    t.heading = wrap(t.heading + 3 * dt);
    t.bank = (t.bank || 0) + dt * 0.5;
    if (t.pos.y <= ground) { t.pos.y = ground; t.grounded = true; t.v = 0; t.bank = 0.35; }
    t.quat.setFromEuler(_e.set(0.15, t.heading, t.bank));
  }
  // 車両の画面の速さ。ヘリは自分が乗ると FAST 倍の速さになる
  const kmh = (t, v) => t.fly ? v * FAST : v;
  const top = t => SPEED * armsOf(t).speed * upOf(t) * fast(t);      // 最高の速さ（m/s。ナセルの傾きに使う）
  return { ALT, orient, ai, pilot, hover, fall, rocketAt, full, kmh, top, arms: armsOf };
})();
