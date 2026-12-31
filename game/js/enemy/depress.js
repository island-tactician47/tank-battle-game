// 砲が下がり切らない時の AI の動き（敵味方の AI に共通。自分が操作する車両には掛からない）
//  1. 近くの相手には、車体ではなく砲塔を狙う（要る俯角が小さくなる）
//  2. それでも撃てなければ、地面の傾きが俯角に収まる近くの位置へ移る（同じ場所へ戻って繰り返さない）
//  3. 移る先が無い・移っても撃てない相手は、しばらく後回しにする
window.TK = window.TK || {};
TK.depress = (() => {
  const DEG = Math.PI / 180, W = TK.world, V3 = THREE.Vector3;
  const lowOf = t => {
    if (t.spec.down) return t.spec.down[0];
    const a = TK.ANGLES && (TK.ANGLES[t.id] || TK.ANGLES[t.id.replace(/_[vk]$/, '')]);
    return a ? a[1] : 90;
  };
  const top = o => o.pos.y + o.p.deck + o.p.th * 0.5;      // 砲塔の中ほどの高さ

  // 持ち場や任務を離れて移ってよい車両か（ドーラ戦・大和戦は自前の動きが行き先を上書きするので移らない。史実の部隊も隊形どおりに動く）
  const free = (t, B) => !(B.order === 'hold' && t.hold) && !t.stay && !t.seat && !(t.amb && !t.amb.free) && !t.guard && !t.haul && !t.unit && !t.spec.fixed && !t.spec.rail && !B.dora && !B.yamato;

  // 狙う点（steer が車体を狙った後に呼ぶ）。車体と砲塔の間で往復しないように、少しの間は砲塔を狙い続ける
  function aim(t, o, at, B) {
    const ai = t.ai;
    if (t.pblock < 0 && o.p.th && t.pos.distanceTo(o.pos) < 40) ai.high = { o, until: B.time + 2 };
    if (ai.high && ai.high.o === o && B.time < ai.high.until || ai.shift && ai.shift.o === o) at.y = top(o);      // 移る先は砲塔に届く条件で選んでいる
  }

  // 移っている最中の行き先（無ければ null）
  function goal(t, o, B) {
    const ai = t.ai, s = ai.shift;
    if (!s) return null;
    if (s.o !== o || B.time > s.until || !free(t, B)) { ai.shift = null; return null; }      // 途中で「待て」などが出たら、そちらが先
    if (!t.pblock && ai.vis && Math.hypot(t.pos.x - s.x, t.pos.z - s.z) < 3) s.until = Math.min(s.end, Math.max(s.until, B.time + 3));      // 撃てている間はそこに居る（長くても12秒）
    return s;
  }

  // 相手が見えて、地面の傾きが俯角に収まる、近くの位置
  function find(t, o) {
    const low = (lowOf(t) - 1) * DEG, q = Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z), gun = t.p.deck + t.p.gunY, mark = new V3(o.pos.x, top(o), o.pos.z);
    for (const r of [10, 17]) for (const off of [90, -90, 135, -135, 45, -45, 180, 0]) {
      const h = q + off * DEG, x = t.pos.x + Math.sin(h) * r, z = t.pos.z + Math.cos(h) * r;
      if (Math.abs(x) > W.WIDE - 8 || Math.abs(z) > W.HALF - 8 || W.blocked(x, z, t.radius) || TK.nav && TK.nav.mined(t, x, z)) continue;
      const d = Math.hypot(o.pos.x - x, o.pos.z - z);
      if (d < 12) continue;
      const to = Math.atan2(o.pos.x - x, o.pos.z - z), sx = Math.sin(to) * 3, sz = Math.cos(to) * 3;
      const pitch = Math.atan2(W.height(x + sx, z + sz) - W.height(x - sx, z - sz), 6), eye = new V3(x, W.height(x, z) + gun, z);      // pitch: 相手を向いた時の車首の上がり
      if (Math.atan2(mark.y - eye.y, d) - pitch < -low || W.rayWorld(eye, mark) < 0.98) continue;
      return { x, z };
    }
    return null;
  }

  // 毎コマ呼ぶ。砲が届かないまま時間がたったら、移るか下がる。何かした時は true
  function stuck(t, o, dt, B) {
    const ai = t.ai, s = ai.shift;
    if (!t.pblock) { if (ai.tilt > 0) ai.tilt = Math.max(0, ai.tilt - dt); return false; }
    if (!o || !ai.vis || t.seat && t.seat.in) return false;
    if (s && s.o === o && Math.hypot(t.pos.x - s.x, t.pos.z - s.z) >= 3) return false;      // 移っている途中は数えない
    ai.tilt = (ai.tilt || 0) + dt;
    if (ai.tilt <= 1.2) return false;
    ai.tilt = -2;
    if (t.pblock < 0) {
      const tried = ai.tried && ai.tried.o === o && B.time < ai.tried.until;      // この相手のために1回移った後は、また移らずに目標を後回しにする
      const p = !tried && free(t, B) && find(t, o);
      if (p) { ai.shift = { x: p.x, z: p.z, o, until: B.time + 5, end: B.time + 12 }; ai.tried = { o, until: B.time + 15 }; return true; }
      ai.skip = { o, until: B.time + 6 }; ai.think = 0;
    }
    ai.shift = null; ai.back = 1.6; ai.side = -ai.side;
    return true;
  }

  // 目標選びの点にかける倍率（大きいほど後回し）。撃てなかった相手は、ほかに見える敵がいれば替える
  const penalty = (t, o, B) => { const k = t.ai.skip; return k && k.o === o && B.time < k.until && o.core === undefined && !o.hq ? 2.5 : 1; };

  return { aim, goal, find, stuck, penalty };
})();
