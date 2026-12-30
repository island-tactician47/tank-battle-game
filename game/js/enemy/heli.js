// 戦車戦 - 敵のヘリ: 飛び回りながら、機関銃とロケット弾で撃ってくる。やられたら落ちる（画面の部品には触らない）
window.TK = window.TK || {};

TK.heli = (function () {
  const V3 = THREE.Vector3, ALT = 18, SPEED = 21, TURN = 1.3, G = 9.8;
  const JINK = { speed: 14, accel: 50, min: 0.8, max: 1.6, bob: 2.5, bobSec: 1.8 };              // 回避の横すべり(m/s)と、向きを変える間隔(秒)
  const opt = { jink: true, J: JINK };                                              // 確かめ用に止められる
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  // 地面をなだらかにならした高さの上を飛ぶ
  function orient(t) {
    const W = TK.world, x = t.pos.x, z = t.pos.z;
    let h = W.height(x, z) * 2;
    for (const [dx, dz] of [[14, 0], [-14, 0], [0, 14], [0, -14]]) h += W.height(x + dx, z + dz);
    t.pos.y = Math.max(h / 6, W.height(x, z)) + ALT;
    // 建物の近くでは、屋根を越える高さまで少しずつ上がる
    let need = 0;
    for (const o of W.obstacles) if (o.h > 12 && Math.abs(o.x - x) < o.hx + 24 && Math.abs(o.z - z) < o.hz + 24) need = Math.max(need, (o.y !== undefined ? o.y : W.height(o.x, o.z)) + o.h + 6 - t.pos.y);
    t.lift = t.lift === undefined ? need : t.lift + clamp(need - t.lift, -0.12, 0.25);
    t.pos.y += t.lift;
    t.quat.setFromEuler(_e.set(t.v / SPEED * 0.12, t.heading, t.bank || 0));
  }
  const target = (t, B) => {
    let best = null, near = 1e9;
    for (const o of B.tanks) {
      if (o.dead || o.hidden || o.gone || o.team === t.team || o.spec.fly) continue;
      const d = Math.hypot(o.pos.x - t.pos.x, o.pos.z - t.pos.z) * (o === t.ai.target ? 0.7 : 1);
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
    B.shells.push({ pos: pos.clone(), vel: dir.normalize().multiplyScalar(speed), from: t, sec, life: 4, rocket: sec.rocket });
    return { pos, dir };
  }
  const MG = { cal: 12, pen: 20, flat: 1 };                                  // flat: 装甲に関係なく、この値だけ削る
  const ROCKET = { cal: 80, pen: 0, flat: 1, rocket: true, blast: { r: 5, dmg: 12 } };
  function ai(t, dt, B, rand, emit) {
    const a = t.ai, H = TK.world.HALF - 15;
    const s = a.heli || (a.heli = { side: rand() < 0.5 ? -1 : 1, r: 70, turn: 0, think: 0, mg: 2 + rand() * 2, mgN: 0, rk: 6 + rand() * 4, rkN: 0 });
    s.think -= dt;
    if (s.think <= 0 || (a.target && a.target.dead)) { a.target = target(t, B); s.think = 2; }
    s.turn -= dt;
    if (s.turn <= 0) { s.turn = 4 + rand() * 5; s.r = 55 + rand() * 45; if (rand() < 0.4) s.side = -s.side; }
    const o = a.target, cx = o ? o.pos.x : 0, cz = o ? o.pos.z : 0;
    const rel = Math.atan2(t.pos.x - cx, t.pos.z - cz) + s.side * 0.7;
    const gx = clamp(cx + Math.sin(rel) * s.r, -H, H), gz = clamp(cz + Math.cos(rel) * s.r, -H, H);
    const dh = wrap(Math.atan2(gx - t.pos.x, gz - t.pos.z) - t.heading), turn = clamp(dh * 2, -TURN, TURN);
    t.heading = wrap(t.heading + turn * dt);
    t.bank = (t.bank || 0) + (-turn * 0.25 - (t.bank || 0)) * Math.min(1, dt * 3);
    t.v += clamp(SPEED - t.v, -8 * dt, 8 * dt);
    t.pos.x += Math.sin(t.heading) * t.v * dt; t.pos.z += Math.cos(t.heading) * t.v * dt;
    t.moved = t.v * dt;
    // 回避: 相手から見て左右にすべる。先に機体を傾けるので、向きを読める。ロケット弾を撃っている間は止まる（主砲の狙いどき）
    s.jt = (s.jt || 0) - dt;
    if (s.jt <= 0) { s.jt = JINK.min + rand() * (JINK.max - JINK.min); s.jd = s.jd === 1 ? -1 : s.jd === -1 ? 1 : s.side; }
    const want = opt.jink && o && !s.rkN ? s.jd * JINK.speed : 0;
    s.slide = (s.slide || 0) + clamp(want - (s.slide || 0), -JINK.accel * dt, JINK.accel * dt);
    if (o) {
      const to = Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z);
      t.pos.x = clamp(t.pos.x + Math.cos(to) * s.slide * dt, -H, H); t.pos.z = clamp(t.pos.z - Math.sin(to) * s.slide * dt, -H, H);
      s.tilt = (s.tilt || 0) + (want * 0.03 - (s.tilt || 0)) * Math.min(1, dt * 6);
    }
    orient(t);
    if (opt.jink) { s.bob = (s.bob || 0) + dt; t.pos.y += Math.sin(s.bob * Math.PI * 2 / (JINK.bobSec || 2)) * (JINK.bob || 0); }
    if (s.tilt) { t.quat.setFromEuler(_e.set(t.v / SPEED * 0.12, t.heading, (t.bank || 0) + s.tilt)); }
    if (B.state !== 'fight' || !o) return;
    const d = t.pos.distanceTo(o.pos);
    s.mg -= dt; s.rk -= dt;
    if (s.mg <= 0 && d < 140) {
      const m = shot(t, o, B, rand, 220, true, 0.035, MG);
      emit('subFire', t, m.pos, m.dir);
      if (++s.mgN >= 12) { s.mgN = 0; s.mg = 2.5 + rand() * 1.5; } else s.mg = 0.1;
    }
    if (s.rk <= 0 && d > 40 && d < 150) {
      const m = shot(t, o, B, rand, 80, false, 0.07, ROCKET);
      emit('subFire', t, m.pos, m.dir);
      if (++s.rkN >= 6) { s.rkN = 0; s.rk = 8 + rand() * 4; } else s.rk = 0.16;
    }
  }
  // 人が乗るヘリ: 前後で速さ、左右で向き。撃っている間は機関銃、装填が済んでいればロケット弾を6発
  function pilot(t, dt, B, rand, emit) {
    const H = TK.world.HALF - 15, inp = t.input, s = t.fly || (t.fly = { mg: 0, rk: 0, rkN: 0 });
    const turn = -clamp(inp.steer || 0, -1, 1) * TURN, want = clamp(inp.throttle || 0, -0.35, 1) * SPEED;
    t.heading = wrap(t.heading + turn * dt);
    t.bank = (t.bank || 0) + (-turn * 0.25 - (t.bank || 0)) * Math.min(1, dt * 3);
    t.v += clamp(want - t.v, -12 * dt, 12 * dt);
    const x = t.pos.x, z = t.pos.z;
    t.pos.x = clamp(x + Math.sin(t.heading) * t.v * dt, -H, H); t.pos.z = clamp(z + Math.cos(t.heading) * t.v * dt, -H, H);
    t.moved = t.v * dt;
    orient(t);
    t.reload = Math.max(0, t.reload - dt); s.mg -= dt; s.rk -= dt;
    const fire = inp.fire; inp.fire = false;
    if (B.state !== 'fight') return;
    const at = { pos: inp.aim, p: { deck: 0 }, heading: 0, v: 0 };
    if (t.reload <= 0 && fire) { s.rkN = 6; t.reload = t.spec.reload; t.safeUntil = t.fresh = 0; }
    if (s.rkN > 0 && s.rk <= 0) { const m = shot(t, at, B, rand, 80, false, 0.05, ROCKET); emit('subFire', t, m.pos, m.dir); s.rkN--; s.rk = 0.14; }
    if (fire) s.mgOn = 0.25;
    s.mgOn -= dt;
    if (s.mgOn > 0 && s.mg <= 0) { const m = shot(t, at, B, rand, 220, true, 0.025, MG); emit('subFire', t, m.pos, m.dir); s.mg = 0.1; }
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
  return { ALT, orient, ai, pilot, fall, opt };
})();
