// 戦車戦 - 塹壕戦の AI: 土のうの壁の後ろに車体を隠して撃ち合う。combat.js の think から呼ぶ（敵も味方も）
//  座る: 近くの壁の、相手の反対側で、そこから相手の砲塔が見える所。味方と同じ所には座らない
//  離れる: 回り込まれた・約10秒撃てない・相手が見えない。離れた壁にはしばらく戻らない
//  相手の車体が壁に隠れているときは、砲塔を狙う（t.aimTurret）
window.TK = window.TK || {};

TK.trench = (function () {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const REACH = 90, WAIT = 10, AGAIN = 20, NEAR_TASK = 24;
  // 砲が壁より低い車両と、撃つのに車体を向ける車両・自分の動きがある車両は座らない
  const fits = t => !t.spec.arc && !t.spec.arty && !t.spec.fly && !t.spec.fixed && !t.spec.foe && !t.rush && !t.haul && !t.guard && !t.unit && !t.amb && t.spec.H * 0.92 > 1.7;

  function clearShot(W, x, z, t, o) {
    return W.rayShell(V(x, W.height(x, z) + t.spec.H * 0.92, z), V(o.pos.x, o.pos.y + o.p.deck + o.p.th * 0.5, o.pos.z)) >= 1;
  }
  // 壁 b の、相手 o から見て裏側の席（t がそこから撃てなければ null）
  function seatAt(W, B, t, o, b) {
    const side = Math.sign(o.pos.z - b.z) || 1, z = b.z - side * (b.hz + t.radius + 0.4), span = Math.max(0, b.hx - 2.5);
    const x = b.x + Math.max(-span, Math.min(span, (o.pos.x - b.x) * 0.15));
    const d = Math.hypot(o.pos.x - x, o.pos.z - z);
    if (d < 30 || d > 200 || Math.abs(o.pos.x - x) > Math.abs(o.pos.z - z) * 1.5) return null;      // 横からは隠れられない
    if (B.tanks.some(m => m !== t && !m.dead && m.seat && Math.hypot(m.seat.x - x, m.seat.z - z) < t.radius + m.radius + 1)) return null;
    if (W.blocked(x, z, t.radius * 0.8) || !clearShot(W, x, z, t, o)) return null;
    return { x, z, b, side };
  }
  function leave(t, B) {
    if (!t.seat) return;
    t.left = { b: t.seat.b, until: B.time + AGAIN };
    t.ai.near = t.seat.near; t.seat = null;
  }

  function goal(t, o, B) {
    const W = TK.world;
    t.aimTurret = false;
    if (!/^trench/.test(W.stage.plan || '') || !o) return;
    // 相手の車体が土のうに隠れていて、砲塔だけ見えるなら砲塔を狙う
    if (!o.spec.fly) {
      const from = V(t.pos.x, t.pos.y + t.spec.H * 0.92, t.pos.z);
      t.aimTurret = W.rayShell(from, V(o.pos.x, o.pos.y + o.p.deck * 0.55, o.pos.z)) < 1 && clearShot(W, t.pos.x, t.pos.z, t, o);
    }
    if (!fits(t) || o.spec.fly) { leave(t, B); return; }
    // 8対8の占領・ビーコン・司令部: 地点へ向かうのが先。行き先の近く以外の席は使わない
    const aim = B.mission && B.mission.kind !== 'dm' && t.tac, onTask = (x, z) => !aim || Math.hypot(x - aim.x, z - aim.z) < NEAR_TASK;
    if (t.seat && !onTask(t.seat.x, t.seat.z)) leave(t, B);
    const s = t.seat;
    if (s) {
      if (t.reload > s.reload + 0.3) s.last = B.time;              // 撃った
      s.reload = t.reload;
      s.in = Math.hypot(s.x - t.pos.x, s.z - t.pos.z) < 3.5;
      const flanked = Math.sign(o.pos.z - s.b.z) !== s.side || Math.abs(o.pos.x - s.x) > Math.abs(o.pos.z - s.z) * 2.2;
      if (flanked || B.time - s.last > WAIT + (s.in ? t.reloadMax || 6 : 6) || !W.obstacles.includes(s.b)) leave(t, B);
    }
    if (!t.seat) {
      let best = null, near = REACH;
      for (const b of W.obstacles) {
        if (b.kind !== 'berm' || t.left && t.left.b === b && B.time < t.left.until) continue;
        const d = Math.hypot(b.x - t.pos.x, b.z - t.pos.z);
        if (d >= near) continue;
        const c = seatAt(W, B, t, o, b);
        if (c && onTask(c.x, c.z)) { near = d; best = c; }
      }
      if (best) t.seat = Object.assign(best, { last: B.time, reload: t.reload, near: t.ai.near, in: false });
    }
    if (t.seat) {
      t.ai.goal.set(t.seat.x, 0, t.seat.z); t.ai.near = 1.8;
      t.ai.cover = { x: t.seat.x, z: t.seat.z };                   // 車体を斜めに構えない（正面を向ける）
    }
  }
  return { goal, leave, fits };
})();
