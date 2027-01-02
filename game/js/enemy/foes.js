// 戦車戦 - 特別な敵の動き。自走砲の曲射と、砲弾が降る円からの回避。画面の部品には触らない
//  砲弾は「撃った時に決めた点」へ決まった秒数で落ちる（フレームの速さに関係なく、予告の円の中心に当たる）
window.TK = window.TK || {};

TK.foes = (function () {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // 自走砲: 遠ければその場から撃つ。近づかれたら逃げる
  function spgAI(t, dt, B, steer) {
    const ai = t.ai, a = { salvo: !!t.spec.salvo };
    ai.think -= dt;
    if (ai.think <= 0 || (ai.target && ai.target.dead)) {
      ai.think = 0.8;
      let best = null, bd = 1e9;
      for (const o of B.tanks) { if (o.dead || o.team === t.team || o.spec.fly || o.safeUntil > B.time) continue; const d = t.pos.distanceTo(o.pos) * (o === t.focus ? 0.3 : 1); if (d < bd) { bd = d; best = o; } }
      ai.target = best; if (best) bd = t.pos.distanceTo(best.pos);
      const busy = a.salvo && t.reload > t.reloadMax * 0.4;          // ロケット砲車は撃った後しばらく動けない（叩く隙）
      if (best && bd < 75 && !busy) {
        const a = Math.atan2(t.pos.x - best.pos.x, t.pos.z - best.pos.z), H = TK.world.HALF - 10;
        ai.goal.set(clamp(t.pos.x + Math.sin(a) * 40, 10 - TK.world.WIDE, TK.world.WIDE - 10), 0, clamp(t.pos.z + Math.cos(a) * 40, -H, H));
      } else ai.goal.copy(t.pos);
    }
    if (t.tac && !(ai.target && t.pos.distanceTo(ai.target.pos) < 75)) ai.goal.set(t.tac.x, 0, t.tac.z);      // 8人戦: 指揮役の AI の位置取り（近づかれたら退避が先）
    steer(t, dt);
  }
  const OFF = 0.035;      // 砲の向きのずれ（rad、約2度）がこれより大きい間は撃てない。人も AI も同じ
  function launch(t, off, B, rand, diff, emit) {
    const mate = t.skill && (t.squad || B.versus), a = t.spec.arty;      // 仲間は撃つ正確さと装填が腕前で決まる。8対8は敵も同じ式
    const o = t.ai.target || (mate && B.yamato && TK.landship.artyMark(t));
    if (!o || o.dead || t.reload > 0 || off > OFF) return;
    const d = t.pos.distanceTo(o.pos);
    if (d < a.min || d > (t.id === 's2b1' && a.max === 450 ? 320 : a.max)) return;
    // 砲兵陣地の面: 一斉に降ってくると避けようがないので、飛んでいる弾の数を抑えて、撃つ間をずらす
    const M = B.mission;
    if (M && M.shellCap && t.team !== 0) { if (new Set(B.arty.filter(q => q.from.team !== 0).map(q => q.from)).size >= M.shellCap || B.time < M.nextShot) return; M.nextShot = B.time + 1.2; }
    // 少し先を狙う（まっすぐ走り続けると当たりやすく、向きを変えれば外れる）
    const ace = t.ace != null && TK.ace.RANKS[t.ace];
    const lead = o.v * flight(t, o.pos.x, o.pos.z) * (ace ? ace.lead * 0.9 : mate ? 0.5 + Math.min(t.level || 1, 20) * 0.025 : 0.5), err = rand() * (mate ? t.skill.aim : diff.err) * (ace ? ace.err : 1) * 2.5, ang = rand() * Math.PI * 2;
    const x = o.pos.x + Math.sin(o.heading) * lead + Math.sin(ang) * err, z = o.pos.z + Math.cos(o.heading) * lead + Math.cos(ang) * err;
    shoot(t, x, z, B, rand, emit, t.spec.reload * (mate ? t.skill.reload : B.versus || B.sandbox ? 1 : diff.reload));
  }
  // 自分が乗る自走砲: 照準した地点へ撃つ（届く距離に丸める）。車体の向きの都合で砲が向いていなければ撃たない
  // 届く距離。核砲弾を選んでいる間は、近くへは撃てない
  const range = t => ({ min: t.nukeLeft > 0 && t.input.he ? TK.NUKE.min : t.spec.arty.min, max: t.spec.arty.max });
  function aimAt(t) {
    const a = range(t), p = t.input.aim, d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z) || 1, k = clamp(d, a.min, a.max) / d;
    return { x: t.pos.x + (p.x - t.pos.x) * k, z: t.pos.z + (p.z - t.pos.z) * k };
  }
  // いま自走砲・ロケット砲が狙っている所（8対8で敵の分を常に出す。）。ゲストはホストから届いた値（netAim）を使う
  function aims(B) {
    const out = [];
    for (const t of B.tanks) {
      const a = t.spec.arty;
      if (!a || t.dead || t.gone || t.riding) continue;
      if (t.netAim !== undefined) { if (t.netAim) out.push(Object.assign({ t }, t.netAim)); continue; }
      const man = t.human || t.isPlayer;
      let p;
      if (man || t.clearing) p = aimAt(t);
      else {
        const o = t.ai && t.ai.target;
        if (!o || o.dead) continue;
        const d = t.pos.distanceTo(o.pos);
        if (d < a.min || d > a.max) continue;
        p = o.pos;
      }
      const r = man && t.nukeLeft > 0 && t.input.he ? TK.NUKE.r : (man || B.versus || B.sandbox ? a.hr : a.r) + (a.n ? a.spread : 0);
      out.push({ t, x: p.x, z: p.z, r });
    }
    return out;
  }
  // 砲が今向いている所。照準（aimAt）を向きと距離の遅れの分だけ後から追いかける
  function gunPoint(t) {
    const p = aimAt(t), d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z), q = Math.atan2(p.x - t.pos.x, p.z - t.pos.z) - (t.offY || 0), r = t.gd != null ? t.gd : d;
    return { x: t.pos.x + Math.sin(q) * r, z: t.pos.z + Math.cos(q) * r };
  }
  // 決まった地点へ1回撃つ（地雷原を開ける）
  const shell = (t, x, z, B, rand, emit) => shoot(t, x, z, B, rand, emit, t.spec.reload * (t.skill ? t.skill.reload : 1));
  function launchAt(t, off, B, rand, emit) {
    if (t.reload > 0 || off > OFF) return false;
    const p = aimAt(t);
    shoot(t, p.x, p.z, B, rand, emit, t.spec.reload * (t.skill ? t.skill.reload : 1));
    return true;
  }
  // 着弾までの秒数: 戦車の弾と同じ縮め方の弾速（t.spec.shell = 120 + 初速の15%）を、38度で撃ち上げたときの水平の速さにする
  const flight = (t, x, z) => Math.max(0.3, Math.hypot(x - t.pos.x, z - t.pos.z) / (t.spec.shell * 0.788));
  function shoot(t, x, z, B, rand, emit, reload) {
    const a = t.spec.arty, m = B.muzzlePoint(t).pos;
    t.reload = t.reloadMax = reload;
    t.recoil = 1;
    t.safeUntil = t.fresh = 0;                    // 撃ったら復活直後の保護は切れる
    const base = { r: a.r, dmg: a.dmg * (t.squad && a.n && !TK.evenMatch && !B.versus && !B.sandbox && !(B.fair && t.team === 0) ? 1.5 : 1), dur: flight(t, x, z), from: t, sx: m.x, sy: m.y, sz: m.z };
    if (t.human || t.isPlayer || B.versus || B.sandbox || B.fair && t.team === 0) Object.assign(base, { r: a.hr, dmg: TK.ARTY_HIST.dmg(a), hist: { r: a.r, dmg: base.dmg } });   // 人の砲（8対8の4モードは AI の砲も）は史実の法則の威力。hist: 元の値
    if (B.versus) base.dmg *= 0.5;      // 8対8は人の砲も AI の砲も半分
    if (!a.n) {
      const shot = Object.assign({ x, z, t: 0 }, base);
      if (t.nukeOn && t.nukeLeft > 0) { t.nukeLeft--; Object.assign(shot, { r: TK.NUKE.r, nuke: true }); }
      B.arty.push(shot);
      emit('fire', t, m, B.muzzlePoint(t).dir);
      emit('artyFire', shot);
      return;
    }
    // 斉射。t が負の弾はまだ撃っていない。salvo は全弾で共有し、回避と落下音に使う
    const salvo = { x, z, r: a.spread + base.r };
    for (let i = 0; i < a.n; i++) {
      const d = Math.sqrt(rand()) * a.spread, q = rand() * Math.PI * 2;
      const px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d;
      B.arty.push(Object.assign({ x: px, z: pz, t: -0.01 - i * a.gap, salvo }, base, { dur: flight(t, px, pz) }));
    }
  }
  function update(dt, B, damage, emit) {
    if (B.state !== 'fight') { B.arty.length = 0; return; }     // 勝敗が決まった後は当たらない
    for (let i = B.arty.length - 1; i >= 0; i--) {
      const s = B.arty[i];
      if (s.t < 0 && s.from.dead) { B.arty.splice(i, 1); continue; }     // 撃つ前に壊された分は出ない
      const waiting = s.t < 0;
      s.t += dt;
      if (waiting && s.t >= 0) emit('artyFire', s);
      if (s.t < s.dur) continue;
      B.arty.splice(i, 1);
      if (B.ambush) TK.ambush.clear(s.x, s.z, s.r);                 // 地雷も吹き飛ぶ
      for (const c of TK.world.craftHit({ x: s.x, y: TK.world.height(s.x, s.z) + 2, z: s.z }, s.nuke ? s.r : s.r * 0.7, 3)) emit('craft', { x: c.x, z: c.z }, s.from);      // 駐機した機体にも当たる
      if (s.nuke) { nuke(s, B, damage); emit('artyBoom', s); continue; }
      for (const t of B.tanks) {
        if (t.dead || t.team === s.from.team) continue;
        const R = t.core !== undefined && TK.front ? TK.front.domeOf(t) : 0;      // シールドを張った司令部は、丸屋根の縁からの距離
        const d = Math.max(0, Math.hypot(t.pos.x - s.x, t.pos.z - s.z) - R);
        if (t.spec.fly) { if (s.hist && d <= s.r) B.shootDown(t, s.from); continue; }      // 人の撃った曲射は、真上の空中で炸裂してヘリを落とす
        if (t.spec.oldArty && s.hist) { if (d <= s.hist.r + t.radius * 0.5) damage(t, s.from, s.hist.dmg); }      // ラーテは元の威力で受ける（車体が大きいので半径の半分を足す）
        else if (t.core !== undefined && s.hist) { if (d <= s.hist.r) damage(t, s.from, s.hist.dmg * (1 - 0.4 * d / s.hist.r)); }      // 司令部は元の威力で受ける（史実の威力だと斉射1回で壊れる）
        else {
          const e = t.spec.weak ? Math.max(0, d - t.radius * 0.5) : d;      // ドーラは車体が大きいので、端に落ちても当たる
          if (e > s.r) continue;
          let dmg = s.hist ? TK.ARTY_HIST.at(s.dmg, e, s.r, t.spec.ton) : s.dmg * (1 - 0.4 * e / s.r);
          if (t.spec.weak) {                       // ドーラは、1回の射撃（斉射は全弾あわせて）で耐久の4分の1まで
            const shot = s.salvo || s;
            dmg = Math.min(dmg, t.spec.hp * 0.25 - (shot.weakDone || 0));
            if (dmg < 1) continue;
            shot.weakDone = (shot.weakDone || 0) + dmg;
          }
          damage(t, s.from, dmg);
        }
      }
      if (B.yamato && s.from.team === 0) TK.landship.splash(s.hist ? Object.assign({}, s, s.hist) : s);      // 40面: 自走砲は大和の部位も削る
      emit('artyBoom', s);
    }
  }
  // 核砲弾の炸裂: 半径の中は敵味方も撃った本人も撃破。ボスは耐久の一部を削るだけ
  function nuke(s, B, damage) {
    s.from.nuking = true;
    for (const t of B.tanks.slice()) {
      if (t.dead || t.gone || Math.hypot(t.pos.x - s.x, t.pos.z - s.z) > s.r + t.radius * 0.5) continue;
      if (t.spec.fly) B.shootDown(t, s.from);
      else damage(t, s.from, t.spec.foe === 'boss' || t.spec.weak ? t.spec.hp * TK.NUKE.boss : Math.ceil(t.hp));
    }
    if (B.yamato && s.from.team === 0) TK.landship.nuke(s);
    s.from.nuking = false;
  }
  // AI の車両（仲間・トラック・敵）は、相手の砲弾が降る円の中にいたら外へ出る。steer の最後に呼ぶ
  function dodge(t, B) {
    const hit = B.arty.find(s => { const c = s.salvo || s; return s.from.team !== t.team && !s.nuke && Math.hypot(t.pos.x - c.x, t.pos.z - c.z) < c.r + 2; });
    if (!hit) return;
    const s = hit.salvo || hit;
    const away = Math.atan2(t.pos.x - s.x, t.pos.z - s.z), back = Math.cos(away - t.heading) < 0;
    const dh = wrap((back ? away + Math.PI : away) - t.heading);
    t.input.steer = clamp(-dh * 2.2, -1, 1); t.input.throttle = back ? -1 : 1; t.ai.back = 0;
  }
  // ---- 装甲列車: 東西の線路の上を一定の速さで往復する。並びは 砲・機関車・砲
  const GAP = 11.6;
  const railZ = () => TK.world.HALF > 200 ? 60 : 40;
  // from: 途中から出るときの端（-1 は西、1 は東）。指定がなければ中央から
  function trainStart(B, from) {
    const cars = B.tanks.filter(t => t.spec.rail), loco = cars.find(t => t.spec.role === 'loco'), guns = cars.filter(t => t !== loco);
    B.train = loco ? { z: railZ(), s: from ? from * (TK.world.HALF - 50) : 0, v: 0, dir: from ? -from : 1, loco, guns, cars: [guns[0], loco, guns[1]].filter(Boolean), stopped: false } : null;
  }
  function trainUpdate(B, dt, orient, emit) {
    const T = B.train;
    if (!T) return;
    const speed = T.loco.spec.rail_speed, lim = TK.world.HALF - 50;
    const want = T.loco.dead || B.state !== 'fight' ? 0 : T.dir * speed;
    T.v += clamp(want - T.v, -1.5 * dt, 1.5 * dt);
    T.s += T.v * dt;
    if (T.s > lim) T.dir = -1; else if (T.s < -lim) T.dir = 1;
    if (T.loco.dead && !T.stopped) { T.stopped = true; if (T.guns.some(g => !g.dead)) emit('objective', '機関車を破壊！　列車が止まる'); }
    T.cars.forEach((t, i) => {
      t.pos.x = T.s + (i - 1) * GAP; t.pos.z = T.z; t.heading = Math.PI / 2; t.v = t.dead ? 0 : T.v; t.moved = Math.abs(T.v) * dt;
      t.trackL = (t.trackL || 0) + T.v * dt; t.trackR = t.trackL;
      orient(t);
    });
  }
  // 装輪戦車: 装填できていれば止まって撃ち、撃ったら装填の間に相手の横へ走り抜ける（倒し方は止まった瞬間を撃つ）。runGun は走り続けて撃つ
  //  普通の AI が行き先を決めた後に上書きする。相手が見えない・遠い・任務の目標へ向かう間は何もしない
  function wheeledGoal(t, dt, B) {
    const ai = t.ai, o = ai.target;
    const d = o ? t.pos.distanceTo(o.pos) : 1e9;
    if (!o || !ai.vis || d > t.spec.range || (t.goalPoint && d > 110) || (t.home && !ai.hitBy && o.pos.distanceTo(t.home) > 150)) { ai.hop = null; ai.wait = 0; return; }
    const loaded = !t.spec.runGun && t.reload <= 0.6;        // 走りながら撃てる車両は止まらない
    ai.wait = loaded && !(ai.wait < 0) ? (ai.wait || 0) + dt : Math.min(0, (ai.wait || 0) + dt);
    if (ai.wait > 6) ai.wait = -3;                                    // 撃てないまま止まっていたら場所を変える
    if (loaded && ai.wait >= 0) { ai.hop = null; ai.goal.copy(t.pos); return; }
    if (!ai.hop || Math.hypot(ai.hop.x - t.pos.x, ai.hop.z - t.pos.z) < 9) {
      ai.side = -ai.side;
      const H = TK.world.HALF - 12;
      for (let k = 0; k < 6; k++) {
        const a = Math.atan2(t.pos.x - o.pos.x, t.pos.z - o.pos.z) + ai.side * (0.6 + 0.12 * k), r = Math.max(60, Math.min(100, d));
        ai.hop = { x: clamp(o.pos.x + Math.sin(a) * r, -H, H), z: clamp(o.pos.z + Math.cos(a) * r, -H, H) };
        if (!TK.world.blocked(ai.hop.x, ai.hop.z, t.radius)) break;
      }
    }
    ai.goal.set(ai.hop.x, 0, ai.hop.z);
  }
  // 迎撃戦の突撃: 左右に分かれて、隊長車の横・後ろへ回り込む（途中で止まらない）。回り込んだか30秒で、通常の AI に戻る
  function rushGoal(t, dt, B) {
    const R = t.rush, L = B.lead, d = t.pos.distanceTo(L.pos);
    const rel = Math.atan2(t.pos.x - L.pos.x, t.pos.z - L.pos.z);
    R.time += dt;
    if (R.time > 30 || (Math.abs(wrap(rel - L.heading)) > 1.75 && d < 90)) { t.rush = null; t.ai.think = 0; return; }
    const diff = wrap(L.heading + R.side * 2.2 - rel), far = Math.abs(diff) > 0.7, H = TK.world.HALF - 12;
    for (let k = 0; k < 8; k++) {
      // 遠回りの間は大きな弧（70m）で、近づいたら45m。建物の中なら、角度と距離を少しずつ変える
      const a = rel + clamp(diff, -0.7, 0.7) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.2, r = (far ? 70 : 45) + Math.floor(k / 3) * 8;
      const x = clamp(L.pos.x + Math.sin(a) * r, -H, H), z = clamp(L.pos.z + Math.cos(a) * r, -H, H);
      if (k === 7 || !TK.world.blocked(x, z, t.radius)) { t.ai.goal.set(x, 0, z); return; }
    }
  }
  return { shell, OFF, gunPoint, aims, wheeledGoal, rushGoal, spgAI, launch, launchAt, aimAt, range, update, dodge, railZ, trainStart, trainUpdate };
})();
