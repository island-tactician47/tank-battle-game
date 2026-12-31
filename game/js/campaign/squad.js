// 戦車戦 - キャンペーンの仲間のAI（アルファ・ブラボー・チャーリー）。チーム戦など他のモードの味方AIは combat.js の runAI のまま
//  基本は隊長車（自分）について行く。敵がいなければ楔形、敵と向き合えば横隊。命令は 続け／待て／突撃
//  目標は、隊長を撃っている敵 → 隊長の狙っている敵 → 自分を撃ってきた敵 → 横や後ろを見せている敵・弱った敵 の順に優先する。
//  弱ったら隊長の後ろへ下がる。突撃では目標の横や後ろ（装甲の薄い所）へ回り込む。Lv が上がるほど、この判断をする割合が増える
window.TK = window.TK || {};

TK.squad = (function () {
  const V3 = THREE.Vector3;
  let api = null, B = null;
  const ORDERS = { follow: '続け', hold: '待て', charge: '突撃', auto: 'おまかせ' };
  // 隊長車から見た持ち場（x: 右が正、z: 前が正、m）。slot 1〜3
  const WEDGE = { 1: [-14, -12], 2: [14, -12], 3: [0, -25] };        // 楔形（移動中）
  const LINE = { 1: [-16, -3], 2: [16, -3], 3: [-32, -6] };          // 横隊（敵と向き合っているとき）

  const fwd = h => new V3(Math.sin(h), 0, Math.cos(h));
  const right = h => new V3(-Math.cos(h), 0, Math.sin(h));          // heading が減ると右へ回る決まりに合わせる
  const trained = t => t.smart && !String(t.crew).startsWith('h');   // 育てる仲間（史実モードの味方は含めない）
  const smart = t => 0.35 + (t.level || 1) * 0.065;                 // 賢い判断をする割合（Lv1 4割 → Lv10 10割）

  function start(b, a) {
    B = b; api = a;
    B.order = 'follow'; B.contactT = -99;
    for (const t of B.tanks) if (t.team === 0 && t.slot) {
      t.squad = true; t.ai.free = true; t.ai.face = 0; t.ai.near = 5;
      t.hold = null;
    }
  }
  function order(kind) {
    if (!B || !ORDERS[kind]) return;
    B.order = kind;
    const keep = B.mission && (B.mission.kind === 'hold' || TK.front.duel(B.mission.kind));       // 陣取り戦と防衛線の「防衛」は、指揮役の AI が場所を決める
    for (const t of B.tanks) if (t.squad) { t.hold = kind === 'hold' && !keep ? t.pos.clone() : null; t.ai.think = 0; }
    if (TK.tactics) TK.tactics.redo();
  }
  // この仲間がついて行く相手。防衛線・侵攻戦で持ち主がやられている間は、拠点（復活の場所）を守る
  function bossOf(t) {
    const lead = B.lead, a = B.mission && B.mission.anchor;
    if (!a || !lead || !lead.dead) return lead;
    return { pos: new V3(a.x, 0, a.z), heading: a.h, v: 0, team: 0, dead: false, input: { aim: new V3(1e6, 0, 1e6) } };
  }

  // 隊長が狙っている敵: 自分が操作するときは照準点に近い敵、AI の隊長（確認スクリプト）は ai.target
  function leadTarget(lead) {
    if (lead.ai) return lead.ai.target;
    let best = null, bd = 25;
    for (const o of B.tanks) {
      if (o.dead || o.team === lead.team) continue;
      const d = o.pos.distanceTo(lead.input.aim);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  function think(t) {
    const ai = t.ai, lead = bossOf(t), rand = api.rand, ord = B.order;
    if (!lead || lead.dead && !(lead.down > 0)) return;
    const wise = rand() < smart(t), lv = t.level || 1, S = TK.smartAI, has = k => t.smart && S.has(t, k);
    const hpRate = t.hp / t.spec.hp, weak = hpRate < 0.25 + Math.min(lv, 10) * 0.02;        // 弱ったら下がる（Lv が高いほど早めに。Lv10 で打ち止め）
    // 敵と向き合っているか: 隊のだれかが 220m 以内の敵を見ている、または隊長が最近撃たれた
    for (const o of B.tanks) {
      if (o.dead || o.team === 0) continue;
      if (o.pos.distanceTo(lead.pos) < 220 && (lead.spec && api.canSee(lead, o) || api.canSee(t, o))) { B.contactT = B.time; break; }
    }
    if (lead.lastHitAt > B.time - 6) B.contactT = B.time;
    const contact = B.time - B.contactT < 8;

    // ---- 目標
    const lt = leadTarget(lead), reach = ord === 'charge' || ord === 'auto' ? 1e9 : ord === 'hold' ? 230 : 200;
    const from = ord === 'hold' || ord === 'auto' ? t.pos : lead.pos;
    let best = null, score = 1e9;
    for (const o of B.tanks) {
      if (o.dead || o.team === 0 || o.hidden || o.safeUntil > B.time) continue;
      const d = t.pos.distanceTo(o.pos);
      if (o.pos.distanceTo(from) > reach) continue;
      const vis = d < 260 && api.canSee(t, o);
      let sc = d * (vis ? 1 : 2.6) * (t.spec.atgm && d < t.spec.atgm.min + 12 ? 3 : 1) * (o === ai.target ? 0.8 : 1) * (o === ai.hitBy ? 0.6 : 1) * (t.smart ? TK.smartAI.pref(t, o, B) : 1);
      if (wise) {
        if (lead.lastHitBy === o && lead.lastHitAt > B.time - 5) sc *= 0.35;   // 隊長を守る
        if (o === lt) sc *= 0.5;                                               // 隊長の目標へ集中射撃
        if (o.hp / o.spec.hp < 0.4) sc *= 0.7;                                 // 弱った敵を仕留める
        // こちらに横や後ろを見せている敵を狙う。正面が抜けない相手は後回し
        const to = t.pos.clone().sub(o.pos).setY(0).normalize(), c = to.dot(fwd(o.heading));
        if (c < 0.6) sc *= 0.75;
        else if (api.expect(t.spec, o.spec, 'hull', 'front').kind === 'bounce') sc *= 1.8;
      }
      // 一撃で倒せる敵は逃さない。危ない敵（こちらを抜ける敵・こちらを狙っている敵・自走砲）を先に
      if (vis && has('finish') && o.hp <= api.expect(t.spec, o.spec, 'hull', S.faceTo(o, t)).dmg) sc *= 0.45;
      if (has('threat') && (o.spec.arty || (o.ai && (o.ai.target === t || o.ai.target === lead) && (S.canPen(o, t, 'front') || lead.spec && S.canPen(o, lead, 'front'))))) sc *= 0.7;
      if (o.spec.fly && !t.spec.rapid) sc *= 2.2;                  // 戦車は地上の敵を先に狙う
      if (B.mission && B.mission.kind === 'hold' && B.mission.hqPos && Math.hypot(o.pos.x - B.mission.hqPos.x, o.pos.z - B.mission.hqPos.z) < 90) sc *= 0.35;   // 防衛線: 司令部に迫る敵を先に
      if (o === t.focus) sc *= o.core === undefined ? 0.4 : 0.15;
      if (o.core !== undefined && o !== t.focus) sc *= 3;
      sc *= TK.depress.penalty(t, o, B);
      sc *= 0.9 + rand() * 0.2;
      if (sc < score) { score = sc; best = o; }
    }
    const same = best === ai.target;
    if (!same) { ai.target = best; ai.seen = 0; }
    if (best && !(trained(t) && same)) {                       // 同じ敵を狙う間は、詰めた狙いを捨てない
      const d = t.pos.distanceTo(best.pos);
      const jit = api.DIFF.normal.err * (t.skill ? t.skill.aim : 0.7) * (1 + d / 90) * 1.1;
      ai.err.set((rand() - 0.5) * jit, (rand() - 0.4) * jit * 0.45, (rand() - 0.5) * jit);
    }

    // ---- 行き先
    const h = lead.heading;
    ai.face = best ? Math.atan2(best.pos.x - t.pos.x, best.pos.z - t.pos.z) : h;
    ai.pace = 1;
    let g;
    if (weak) {
      // 隊長の後ろ（敵と反対側）へ下がる
      g = lead.pos.clone().add(fwd(h).multiplyScalar(-30)).add(right(h).multiplyScalar((t.slot % 2 ? -1 : 1) * 10));
    } else if (ord === 'hold' && t.hold) {
      g = t.hold.clone();
    } else if (ord === 'charge' && best) {
      // 突撃: 目標の横か後ろへ回り込む（賢くないときは真っすぐ詰める）
      const D = 38 + rand() * 14;
      if (wise) {
        const side = right(best.heading), s = side.dot(t.pos.clone().sub(best.pos)) >= 0 ? 1 : -1;
        const dir = side.multiplyScalar(s).add(fwd(best.heading).multiplyScalar(-0.5)).normalize();
        g = best.pos.clone().add(dir.multiplyScalar(D));
      } else g = best.pos.clone().add(t.pos.clone().sub(best.pos).setY(0).normalize().multiplyScalar(D + 15));
    } else {
      const [sx, sz] = (contact ? LINE : WEDGE)[t.slot] || WEDGE[3];
      g = lead.pos.clone().add(right(h).multiplyScalar(sx)).add(fwd(h).multiplyScalar(sz));
      // 隊長が進んでいるときは少し先を目指してついて行く。遅れたら（持ち場から25m以上）もっと先を目指して追いつく
      const late = t.pos.distanceTo(g) > 25;
      g.add(fwd(h).multiplyScalar(Math.max(0, lead.v) * (late ? 3 : 1.5)));
      if (!best) ai.face = h;
    }
    const W = TK.world;
    if (t.tac && !weak && ord !== 'follow' && !(best && t.pos.distanceTo(best.pos) < 35)) g = new V3(t.tac.x, g.y, t.tac.z);   // 指揮役の AI に従う（enemy/tactics.js）
    ai.cover = null;
    if (t.smart && best && ord !== 'hold') {
      // 横へ回り込む: 今の向きでは抜けず、横なら抜ける敵
      if (has('flank') && !weak && !S.canPen(t, best, S.faceTo(best, t)) && S.canPen(t, best, 'side')) {
        const side = right(best.heading), s = side.dot(t.pos.clone().sub(best.pos)) >= 0 ? 1 : -1;
        const p = best.pos.clone().add(side.multiplyScalar(s * 55));
        if (ord === 'charge' || p.distanceTo(lead.pos) < 80) g = p;     // 「突撃」以外は隊長から離れすぎない
      }
      // 撃ったら隠れる: 装填中と傷ついたときは、近くの陰へ（隊長から離れすぎる陰は使わない）
      const hurt = t.hp < t.spec.hp * 0.35;
      if (has('hide') && (hurt || t.reload > 2.5 && t.reload < t.reloadMax - 0.5)) {
        const c = S.cover(t, best, W, hurt ? 60 : has('peek') ? 30 : 14);
        if (c && Math.hypot(c.x - lead.pos.x, c.z - lead.pos.z) < 80) { g.set(c.x, g.y, c.z); ai.cover = c; }
      }
    }
    g.x = Math.max(-W.WIDE + 8, Math.min(W.WIDE - 8, g.x)); g.z = Math.max(-W.HALF + 8, Math.min(W.HALF - 8, g.z));
    ai.goal.copy(g);
  }

  function ai(t, dt) {
    const a = t.ai;
    a.think -= dt;
    if (a.think <= 0 || (a.target && a.target.dead)) { think(t); a.think = (0.8 + api.rand() * 0.8) * (t.skill ? t.skill.react : 1) * (trained(t) ? 0.6 : 1); }
    if (t.haul && t.tac) a.goal.set(t.tac.x, 0, t.tac.z);      // ビーコンを拾う・運ぶ間は、ほかの事より先
    api.steer(t, dt);
    // 蛇行してかわす: 装填中に狙われていたら、進みながら左右に振る
    if (t.smart && B.order !== 'hold' && t.reload > 1.5 && TK.smartAI.has(t, 'weave') && t.input.throttle > 0.3 && B.tanks.some(o => !o.dead && o.team !== t.team && o.ai && o.ai.target === t))
      t.input.steer = Math.max(-1, Math.min(1, t.input.steer + Math.sin(B.time * 2.4 + t.slot) * 0.6));
  }

  // 自走砲・ロケット砲に乗った仲間: 隊長の後ろから撃つ。敵が近づいたら下がる。撃つのは enemy/foes.js の launch
  function arty(t, dt) {
    const a = t.ai, A = t.spec.arty, lead = bossOf(t), rand = api.rand, W = TK.world, ord = B.order;
    a.think -= dt;
    if (lead && (a.think <= 0 || (a.target && a.target.dead))) {
      a.think = (0.7 + rand() * 0.6) * (t.skill ? t.skill.react : 1);
      const lt = leadTarget(lead), blast = A.r + (A.spread || 0), near = (o, p, r) => Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < r;
      let best = null, top = 0, threat = null, td = 1e9;
      const max = t.id === 's2b1' && A.max === 450 ? 320 : A.max;      // オカは AI では320まで（enemy/foes.js）
      for (const o of B.tanks) {
        if (o.dead || o.gone || o.team === 0 || o.hidden || o.safeUntil > B.time || o.dorm && !o.hq || o.spec.fly || o.spec.weak) continue;      // 眠っている敵は起こさない
        const d = t.pos.distanceTo(o.pos);
        if (d < td) { td = d; threat = o; }
        if (d < A.min || d > max) continue;
        // 固まっている敵・隊長の狙う敵・敵の自走砲・弱った敵を先に。味方のそばと、味方の弾が向かっている所は後回し
        let sc = 1 + B.tanks.filter(e => e !== o && !e.dead && e.team !== 0 && near(e, o.pos, blast)).length;
        if (o === lt) sc *= 2;
        if (o === t.focus) sc *= 3;
        if (o.spec.arty) sc *= 1.5;
        if (o.hp / o.spec.hp < 0.4) sc *= 1.3;
        if (B.tanks.some(f => !f.dead && f.team === 0 && near(f, o.pos, blast))) sc *= 0.25;
        if (B.arty.some(s => s.from !== t && s.from.team === 0 && Math.hypot(s.x - o.pos.x, s.z - o.pos.z) < blast)) sc *= 0.6;
        sc *= (0.9 + rand() * 0.2) / (1 + d / 600);
        if (sc > top) { top = sc; best = o; }
      }
      a.target = best;
      const h = lead.heading, safe = Math.min(Math.max(A.min + 20, 90), max * 0.6);
      let g;
      if (threat && td < safe) {                 // 近づかれたら離れる（「待て」でも）
        const to = Math.atan2(t.pos.x - threat.pos.x, t.pos.z - threat.pos.z);
        g = t.pos.clone().add(fwd(to).multiplyScalar(40));
      } else if (t.tac && ord !== 'follow') g = new V3(t.tac.x, t.pos.y, t.tac.z);      // 8人戦: 指揮役の AI の位置取り
      else if (ord === 'hold' && t.hold) g = t.hold.clone();
      else if (ord === 'charge' && threat) g = td > max * 0.8 ? threat.pos.clone() : t.pos.clone();      // 届く所まで前へ出る
      else {
        g = lead.pos.clone().add(fwd(h).multiplyScalar(-45)).add(right(h).multiplyScalar(((t.slot || 2) - 2) * 18));
        g.add(fwd(h).multiplyScalar(Math.max(0, lead.v) * 1.5));
      }
      g.x = Math.max(-W.WIDE + 8, Math.min(W.WIDE - 8, g.x)); g.z = Math.max(-W.HALF + 8, Math.min(W.HALF - 8, g.z));
      a.goal.copy(g);
      const o = best || threat;
      a.face = o ? Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z) : h;
      a.pace = 1; a.cover = null;
    }
    const ship = !a.target && B.yamato && TK.landship.artyMark(t);
    if (ship) a.face = Math.atan2(ship.pos.x - t.pos.x, ship.pos.z - t.pos.z);      // 振れる角度の狭い車両も艦へ向く
    api.steer(t, dt);
    if (ship) t.input.aim.copy(ship.pos);
  }

  return { start, order, ai, arty, ORDERS };
})();
