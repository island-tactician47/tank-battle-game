// 戦車戦 - 1両ごとの AI の腕前（防衛線・侵攻戦・陣取り戦）。いつもの AI が照準と舵を決めた後に、腕前に応じて直す
//  0 新兵: 照準がぶれる・反応が遅い・突っ込む  1 一人前: 傷ついたら下がる  2 熟練: 囲まれたら味方へ寄る・固まらない・味方ごしに撃たない
//  3 達人: 装填中に車体を振る・自走砲は撃ったら場所を変える。味方は階位、敵は達人ゲージで決まる
window.TK = window.TK || {};

TK.ace = (function () {
  //  err: 照準のずれの倍率  lead: 見越し射撃の量  react: 考え直す間隔の倍率
  const RANKS = [
    { name: '新兵', err: 2.8, lead: 0.3, react: 1.7 },
    { name: '一人前', err: 1.3, lead: 0.7, react: 1.0 },
    { name: '熟練', err: 0.6, lead: 0.95, react: 0.7 },
    { name: '達人', err: 0.25, lead: 1.05, react: 0.5 }
  ];
  const enemyRank = g => g < 100 ? 0 : g < 300 ? 1 : g < 550 ? 2 : 3;
  const allyRank = level => level < 4 ? 1 : level < 10 ? 2 : 3;
  function assign(t, rank) {
    if (TK.evenMatch) rank = 2;      // 調整の試合: 敵味方とも同じ腕前
    t.ace = rank;
    t.smart = t.team === 0 || rank >= 2;            // 弱点狙い・斜め構え・陰に隠れる（enemy/smart.js）
  }

  const near = (B, t, team, r) => B.tanks.filter(o => o !== t && !o.dead && !o.hidden && !o.dorm && o.team === team && o.pos.distanceTo(t.pos) < r);
  // 撃つ先の手前に味方がいるか
  function blocked(B, t, aim) {
    const ax = aim.x - t.pos.x, az = aim.z - t.pos.z, len = Math.hypot(ax, az) || 1;
    return B.tanks.some(o => {
      if (o === t || o.dead || o.team !== t.team || o.spec.fly) return false;
      const dx = o.pos.x - t.pos.x, dz = o.pos.z - t.pos.z, along = (dx * ax + dz * az) / len;
      return along > 4 && along < len - 6 && Math.abs(dx * az - dz * ax) / len < o.radius * 0.8;
    });
  }
  // (x, z) の方へ走らせる（今の舵を上書きする）
  function drive(B, t, x, z) {
    // 壁の向こうへは門を回る。経路は舵取りの本体（steer）とは別に覚える
    if (TK.nav && TK.nav.on) {
      const via = { pos: t.pos, navMem: t.ai.aceNav, risky: t.risky }, w = TK.nav.way(via, { x, z }, B.time);
      t.ai.aceNav = via.navMem;
      if (w) { x = w[0]; z = w[1]; }
    }
    let dh = Math.atan2(x - t.pos.x, z - t.pos.z) - t.heading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const back = Math.abs(dh) > 2.1;                 // 後ろへ下がるときは、正面を向けたまま後退する
    if (back) dh = Math.atan2(Math.sin(dh + Math.PI), Math.cos(dh + Math.PI));
    t.input.steer = Math.max(-1, Math.min(1, -dh * 2.2));
    t.input.throttle = back ? -1 : Math.abs(dh) > 1.2 ? 0.3 : 1;
  }

  // 傷ついた・囲まれたときの下がり先。0.5秒ごとに考え直す
  function fallback(B, t) {
    const mates = near(B, t, t.team, 160), foes = near(B, t, 1 - t.team, 110);
    const hurt = t.hp < t.spec.hp * 0.3 && foes.length > 0, alone = t.ace >= 2 && foes.length >= near(B, t, t.team, 70).length + 3;
    if (!hurt && !alone) return null;
    // いちばん味方が固まっている所へ。味方がいなければ敵の反対へ
    let best = null, top = 0;
    for (const m of mates) { const n = 1 + near(B, m, t.team, 50).length - near(B, m, 1 - t.team, 60).length; if (n > top) { top = n; best = m; } }
    if (best && best.pos.distanceTo(t.pos) > 18) return { x: best.pos.x, z: best.pos.z };
    if (!foes.length) return null;
    const cx = foes.reduce((s, o) => s + o.pos.x, 0) / foes.length, cz = foes.reduce((s, o) => s + o.pos.z, 0) / foes.length, a = Math.atan2(t.pos.x - cx, t.pos.z - cz);
    const H = TK.world.HALF - 12, clamp = v => Math.max(-H, Math.min(H, v));
    return { x: Math.max(12 - TK.world.WIDE, Math.min(TK.world.WIDE - 12, t.pos.x + Math.sin(a) * 45)), z: clamp(t.pos.z + Math.cos(a) * 45) };
  }

  // combat.js が、AI の戦車を動かす直前に毎フレーム呼ぶ
  function post(t, B, dt) {
    const rank = t.ace, R = RANKS[rank], a = t.ai, o = a.target, spec = t.spec, inp = t.input;
    if (o && !o.dead && !spec.arty) {
      inp.aim.addScaledVector(a.err, R.err - 1);
      if (!spec.atgm) {                               // 見越し射撃の量（いつもの AI は 0.8）
        const d = t.pos.distanceTo(o.pos), more = o.v * (d / spec.shell) * (R.lead - 0.8);
        inp.aim.x += Math.sin(o.heading) * more; inp.aim.z += Math.cos(o.heading) * more;
      }
    }
    if (rank === 0 && a.think > 0.5) a.think += dt * 0.4;          // 考え直すのが遅い
    else if (rank >= 2 && a.think > R.react) a.think = R.react;
    if (spec.fixed || spec.rail || t.haul) return;

    if (spec.arty) {                                  // 撃ったら場所を変える（達人）
      if (rank < 3 && !(rank === 2 && TK.smartAI.unit(t, B, 'scoot'))) return;
      if (t.reload > t.reloadMax - 0.3 && !a.scoot) { a.scoot = { x: t.pos.x + (a.side || 1) * 22, z: t.pos.z + (t.nid % 3 - 1) * 8, until: B.time + 4 }; if (rank === 2 && TK.roles) TK.roles.count('scoot', t); }
      if (a.scoot) { if (B.time > a.scoot.until) { a.scoot = null; a.side = -(a.side || 1); } else drive(B, t, a.scoot.x, a.scoot.z); }
      return;
    }
    if (rank < 1) return;
    a.fbAt = a.fbAt || 0;
    if (B.time >= a.fbAt) { a.fbAt = B.time + 0.5; a.fb = fallback(B, t); }
    const ordered = t.team === 0 && B.order === 'hold' && t.hold;
    if (a.fb && !ordered) drive(B, t, a.fb.x, a.fb.z);
    if (rank < 2) return;
    // 固まっていると砲撃でまとめてやられる: すぐ隣の味方からは離れる
    if (!a.fb && Math.abs(inp.throttle) < 0.2) {
      const m = near(B, t, t.team, t.radius + 8)[0];
      if (m) drive(B, t, t.pos.x * 2 - m.pos.x, t.pos.z * 2 - m.pos.z);
    }
    if (inp.fire && blocked(B, t, inp.aim)) inp.fire = false;
    // 装填中に狙われていたら、車体を振ってかわす
    if (rank >= 3 && !a.fb && t.reload > 1.5 && Math.abs(inp.throttle) > 0.3 && B.tanks.some(f => !f.dead && f.team !== t.team && f.ai && f.ai.target === t))
      inp.steer = Math.max(-1, Math.min(1, inp.steer + Math.sin(B.time * 2.4 + (t.nid || 0)) * 0.6));
  }

  return { RANKS, enemyRank, allyRank, assign, post };
})();
