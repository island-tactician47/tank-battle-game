// 戦車戦 - 固定地図の戦いの進み方と、部隊（1両ごとの役割）の AI
//  役割: hold=持ち場を守る / gun=牽引砲 / advance=道の点を順に進む / ambush=その場で待ち伏せる / truck=工兵のトラック
//   hold・ambush に go（段の番号）があると、その段から道の点を進む。hunt があると道の終わりから敵を探して詰める
//  進み方は2通り。地図に phases があれば下の「段で進む戦い」、無ければ「スタヴローの橋」
//   スタヴロー: 1 町を取り返す → 2 橋を渡って来る敵を防ぐ → 3 工兵を守って爆薬を仕掛ける → 4 爆破
window.TK = window.TK || {};

TK.scenario = (function () {
  const V3 = THREE.Vector3;
  const LIMIT = 600, WAVE2_AT = 170, PLANT = 20, FUSE = 15, NEAR = 65;      // 秒と m。爆薬の設置と導火線は史実（3〜4分と約1分）より短くしてある
  let B = null, api = null, M = null;

  const foes = () => B.tanks.filter(t => t.team === 1);
  const live = () => B.tanks.filter(t => t.team === 1 && !t.dead);
  const bridge = () => TK.hmap.data.bridge;

  // データの座標に正確に置く（spawnAt のずらしは使わない）
  function place(t, u) {
    t.pos.set(u.x, TK.world.height(u.x, u.z), u.z); t.heading = u.h; t.v = 0; t.ty = 0;
    api.orient(t);
    if (t.ai) { t.ai.last.set(u.x, 0, u.z); t.ai.goal.set(u.x, 0, u.z); t.ai.face = u.h; }
    t.input.aim.set(u.x + Math.sin(u.h) * 100, t.pos.y + 2, u.z + Math.cos(u.h) * 100);
  }
  // 勢力の練度を1両に当てる（出撃の最初の装填も直す）
  function rank(t, sk) { t.skill = sk; t.smart = sk.smart; t.reload = t.reloadMax = t.spec.reload * sk.reload; }
  function spawn(u, team) {
    const t = api.spawnAt(u.id, team, u.x, u.z, u.h);
    place(t, u);
    if (SK) rank(t, SK[team]);
    t.unit = u; t.ai.free = true; t.ai.near = 4; t.step = 0; t.born = M.t;
    // もう通り過ぎている最初の点は飛ばす
    const P = u.path;
    if (P && P.length > 1 && Math.hypot(u.x - P[1][0], u.z - P[1][1]) < Math.hypot(P[0][0] - P[1][0], P[0][1] - P[1][1])) t.step = 1;
    if (u.delay) t.dorm = true;
    return t;
  }

  // ------------------------------------------------ 段で進む戦い（地図の phases）
  //  段: label=上の表示, text=入ったときの知らせ, wave=入ったときに出る波, clear=残りがこの両数以下で次へ, time=この秒で次へ,
  //      barrage={team: 撃たれる側, every, after, dmg, name}（予告はしない）, hold=[x,z]（確認用の自分の待ち場所）, goto={x,z,r,left}（最後の段の勝ち方）
  const phaseNow = () => TK.hmap.data.phases[M.phase - 1];
  function shellFire(b) {
    const list = B.tanks.filter(t => t.team === b.team && !t.dead && !t.dorm);
    if (!list.length) return;
    const o = list[Math.floor(api.rand() * list.length)];
    const [ox, oz] = b.from || [0, b.team ? 260 : -260];          // from: 撃ってくる方角（地図の外の砲までのずれ [x, z]）
    const from = { team: 1 - b.team, dead: false, kills: 0, offMap: true, pos: new V3(o.pos.x + ox, 40, o.pos.z + oz), spec: { name: b.name, arty: {} } };
    for (let i = 0; i < (b.n || 4); i++) {
      const x = o.pos.x + (api.rand() - 0.5) * (b.spread || 24), z = o.pos.z + (api.rand() - 0.5) * (b.spread || 24);
      B.arty.push({ x, z, r: 7, dmg: b.dmg, dur: 3, t: -0.01 - i * 0.6, from, sx: o.pos.x + ox / 2, sy: 55, sz: o.pos.z + oz / 2 });
    }
  }
  // 生け垣や壕のすき間（残骸が居座ると通れなくなる）
  const nearGap = p => (TK.hmap.data.hedges || []).concat(TK.hmap.data.ditches || []).some(([x, z, hx, hz]) => Math.hypot(Math.max(0, Math.abs(p.x - x) - hx), Math.max(0, Math.abs(p.z - z) - hz)) < 6);
  function fieldUpdate(dt) {
    M.t += dt; M.phaseT += dt;
    const D = TK.hmap.data, p = phaseNow();
    for (const t of B.tanks) {
      if (t.dorm && t.unit && M.t - t.born > t.unit.delay) t.dorm = false;
      const br = D.bridge;                                         // 橋の上の残骸（道の片付けは橋の上に届かない）
      if (br && t.dead && !t.gone && t !== B.player && t !== B.lead && !t.human && Math.abs(t.pos.x - br.x) < br.width + 3 && Math.abs(t.pos.z) < br.half + 14 && (t.wreckT = (t.wreckT || 0) + dt) > 6) { t.gone = true; api.emit('remove', t); }
      if (t.dead && !t.gone && t !== B.player && t !== B.lead && !t.human && (TK.hmap.roadDist(t.pos.x, t.pos.z) < 4 || nearGap(t.pos)) && (t.wreckT = (t.wreckT || 0) + dt) > 10) { t.gone = true; api.emit('remove', t); }
      const R = D.breach;                                          // 一度でも線を越えた敵は数え続ける
      if (R && t.team === 1 && !t.dead && !t.spec.fixed && (t.pos[R.axis || 'z'] - R.at) * R.dir > 0) t.broke = true;
    }
    const P = D.pursue;
    if (P || D.tidy) {
      // 百両を超えるので、撃破した敵の残骸は少したつと片付ける（B.tanks には残るので、撃破数は変わらない）
      for (const t of B.tanks.slice()) if (t.dead && !t.gone && t.team === 1 && (t.goneT = (t.goneT || 0) + dt) > 12) { t.gone = true; api.emit('remove', t); }
      if (P && M.t > P.after && (M.next -= dt) <= 0) { M.next = P.every; pursuers(P); }
    }
    if (p.barrage) { M.shell -= dt; if (M.shell <= 0) { M.shell = p.barrage.every; shellFire(p.barrage); } }
    if (M.phase < D.phases.length) {
      if (p.clear !== undefined && M.phaseT > 8 && live().filter(t => !p.line || t.unit && t.unit.line === p.line).length <= p.clear || p.time && M.phaseT > p.time) {
        const q = D.phases[M.phase];
        if (q.wave) for (const u of D.foes) if (u.wave === q.wave) spawn(u, 1);
        if (q.wave) for (const u of D.friends) if (u.wave === q.wave) M.friends.push(spawn(u, 0));
        M.shell = (q.barrage || {}).after || 8;
        if (q.heal) for (const c of B.tanks) if (c.team === 0 && !c.dead) c.hp = Math.min(c.spec.hp, c.hp + Math.round(c.spec.hp * q.heal));
        next(M.phase + 1, q.text);
      }
    }
    const S = D.survive, lead = B.lead;                          // 守り切る面: 円の中にいた時間を数える
    if (S && B.heroes().some(h => Math.hypot(h.pos.x - S.x, h.pos.z - S.z) < S.r)) M.held += dt;
    M.ringOn = !!(phaseNow().goto || S);
  }
  // 追手: 隊長車の後ろと横に出して、近い相手を追わせる
  function pursuers(P) {
    // 隊長車がやられていれば、生きている人か仲間のまわりに出す
    const crew = B.tanks.filter(t => t.team === 0 && !t.dead), lead = B.lead.dead ? crew[0] : B.lead;
    if (!lead) return;
    const lim = TK.hmap.data.half - 12, clamp = v => Math.max(-lim, Math.min(lim, v));
    const room = Math.min(P.n, P.total - M.chasers, P.cap - live().filter(t => t.unit && t.unit.chase).length);
    for (let i = 0; i < room; i++) {
      const way = M.chasers % 3;                                  // 0 と 1 は後ろ、2 は横から
      let x, z, ok = false;
      for (let k = 0; k < 12 && !ok; k++) {
        x = way < 2 ? clamp(lead.pos.x + (api.rand() - 0.5) * 260) : (api.rand() < 0.5 ? -lim : lim);
        z = way < 2 ? clamp(lead.pos.z - 120 - api.rand() * 50) : clamp(lead.pos.z - 40 + api.rand() * 90);
        ok = !crew.some(o => Math.hypot(x - o.pos.x, z - o.pos.z) < 90) && !TK.world.blocked(x, z, 5) && !B.tanks.some(o => !o.gone && Math.hypot(o.pos.x - x, o.pos.z - z) < 9);
      }
      if (!ok) break;                                            // 空いた所が無ければ、次の回に出す
      spawn({ id: P.ids[M.chasers % P.ids.length], x, z, h: Math.atan2(lead.pos.x - x, lead.pos.z - z), role: 'advance', hunt: true, chase: true, unit: '追手' }, 1);
      M.chasers++;
    }
    if (room > 0 && M.chasers <= P.n) api.emit('objective', '後ろから追手が来た！　立ち止まるな');
  }
  // 突破した敵の数（breach={axis:'x'|'z', at, dir, n}: at の線を dir の向きに越えた敵が、合わせて n 両で負け）
  const breached = () => B.tanks.filter(t => t.broke).length;
  function fieldJudge() {
    const D = TK.hmap.data, p = phaseNow(), lead = B.lead;
    if (B.lives == null && lead && lead.dead) return { state: 'lose', reason: 'lead' };
    if (D.breach && breached() >= D.breach.n) return { state: 'lose', reason: 'breach' };
    if (M.phase === D.phases.length) {
      const g = p.goto;
      // 守り切る面では、敵がいなくなっても一度は陣地（円）に入ること（放っておいて味方だけで勝たないように）
      if (g ? live().length <= (g.left || 0) && B.heroes().some(h => Math.hypot(h.pos.x - g.x, h.pos.z - g.z) < g.r) : !live().length && (!D.survive || M.held > 0)) return { state: 'win' };
    }
    // 守り切る面（survive={t, need, x, z, r}）: t 秒持ちこたえ、そのあいだに円（守る陣地）の中に合わせて need 秒いれば勝ち
    const S = D.survive;
    if (S && M.t >= S.t && M.held >= S.need) return { state: 'win' };
    return M.t > M.limit ? { state: 'lose', reason: S ? 'absent' : 'late' } : null;
  }
  function fieldStatus() {
    const p = phaseNow(), s = Math.max(0, Math.ceil(M.limit - M.t)), n = live().length, R = TK.hmap.data.breach;
    let out = '残り ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '　' + p.label + '　敵 ' + n + ' 両';
    if (p.goto && n <= (p.goto.left || 0)) out += '　黄色の円へ行け';
    const S = TK.hmap.data.survive;
    if (S) out += '　持ちこたえ ' + Math.min(S.t, Math.floor(M.t)) + '/' + S.t + '秒　黄色の円の中 ' + Math.min(S.need, Math.floor(M.held)) + '/' + S.need + '秒';
    if (R) { const k = breached(); if (k) out += '　突破された敵 ' + k + '/' + R.n; }
    return out;
  }
  function fieldBot(t) {
    const ai = t.ai, p = phaseNow(), set = (x, z) => { ai.goal.set(x, 0, z); ai.face = Math.atan2(x - t.pos.x, z - t.pos.z); };
    let o = null, bd = 1e9;
    for (const q of live()) { if (q.dorm) continue; const d = t.pos.distanceTo(q.pos); if (d < bd) { bd = d; o = q; } }
    if (p.goto && live().length <= (p.goto.left || 0)) return set(p.goto.x, p.goto.z);
    if (p.line) {                                                // 脱出の面: いまの封鎖線の、近い敵へ詰める
      let q = null, qd = 1e9;
      for (const e of live()) if (e.unit && e.unit.line === p.line) { const d = t.pos.distanceTo(e.pos); if (d < qd) { qd = d; q = e; } }
      if (q) { const k = Math.max(0, (qd - (B.canSee(t, q) ? 70 : 14)) / qd); return set(t.pos.x + (q.pos.x - t.pos.x) * k, t.pos.z + (q.pos.z - t.pos.z) * k); }
    }
    const S = TK.hmap.data.survive;                              // 守り切る面: まず陣地に入り、そこで迎え撃つ
    if (S) return Math.hypot(t.pos.x - S.x, t.pos.z - S.z) > S.r * 0.6 ? set(S.x, S.z) : set(t.pos.x, t.pos.z);
    const see = o && B.canSee(t, o);
    if (p.hold) {                                                // 待ち場所で迎え撃ち、近くに来た敵だけ詰める
      if (o && see && bd < 160) return set(t.pos.x, t.pos.z);
      if (o && bd < 60) return set(t.pos.x + (o.pos.x - t.pos.x) * 0.7, t.pos.z + (o.pos.z - t.pos.z) * 0.7);
      return set(p.hold[0], p.hold[1]);
    }
    if (!o) return set(t.pos.x, t.pos.z);
    const k = Math.max(0, (bd - (see ? 80 : 14)) / bd);
    set(t.pos.x + (o.pos.x - t.pos.x) * k, t.pos.z + (o.pos.z - t.pos.z) * k);
  }

  let SK = null;                                                  // 勢力の練度の腕前 [味方, 敵]
  function start(b, a, m, opt) {
    B = b; api = a; M = m; SK = opt && opt.history && opt.history.skill || null;
    const D = TK.hmap.data;
    B.sight = D.sight || null;
    Object.assign(M, { chasers: 0, next: 0, phase: 1, phaseT: 0, plant: 0, fuse: 0, after: 0, held: 0, shell: 6, night: !!(D.phases && D.phases[0].night), limit: D.limit || LIMIT, trucks: [] });
    if (D.phases) Object.assign(M, { name: D.kindName, goal: D.goal, shell: (D.phases[0].barrage || {}).after || 8, ringAt: D.survive || (D.phases.find(p => p.goto) || {}).goto || null, ringOn: false });
    const crew = [B.lead].concat(B.tanks.filter(t => t.team === 0 && t.slot));
    const last = D.crew[D.crew.length - 1];
    crew.forEach((t, i) => {
      if (D.crew[i]) return place(t, D.crew[i]);
      const k = (i - D.crew.length + 1) * 9;      // 席より人が多いとき（通信プレイ）は、最後の席の後ろに並ぶ
      place(t, { x: last.x - Math.sin(last.h) * k, z: last.z - Math.cos(last.h) * k, h: last.h });
    });
    if (SK) { B.fairAI = true; crew.forEach(t => { if (!t.isPlayer) rank(t, SK[0]); }); }   // 敵味方とも同じ条件
    M.friends = D.friends.filter(u => !u.wave || u.wave === 1).map(u => spawn(u, 0));
    for (const u of D.foes) if (!u.wave || u.wave === 1) spawn(u, 1);
    TK.hmap.navBuild();
  }

  // ------------------------------------------------ 部隊の AI
  function think(t) {
    const ai = t.ai, u = t.unit, rand = api.rand, DIFF = B.DIFF;
    let best = null, score = 1e9;
    for (const o of B.tanks) {
      if (o.dead || o.team === t.team) continue;
      const d = t.pos.distanceTo(o.pos);
      if (d > 260) continue;
      const vis = B.canSee(t, o);
      let s = d * (vis ? 1 : 3) * (o === ai.target ? 0.75 : 1) * (o === ai.hitBy ? 0.6 : 1) * (0.85 + rand() * 0.3);
      if (u.role === 'gun') {                                        // 牽引砲は砲の向く範囲の敵を選ぶ
        const a = Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z) - t.heading;
        if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > t.spec.arc[0] * Math.PI / 180) s *= 8;
      }
      if (o.spec.unarmed) s *= 1.6;
      if (s < score) { score = s; best = o; }
    }
    if (best !== ai.target) { ai.target = best; ai.seen = 0; }
    if (best) {
      const d = t.pos.distanceTo(best.pos), j = DIFF.normal.err * (t.skill ? t.skill.aim : 1) * (1 + d / 90);
      ai.err.set((rand() - 0.5) * j, (rand() - 0.4) * j * 0.45, (rand() - 0.5) * j);
    }
  }
  // 行き先を決める
  function orders(t, dt) {
    const ai = t.ai, u = t.unit, o = ai.target;
    ai.face = o ? Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z) : u.role === 'advance' ? t.heading : u.h;
    ai.pace = 1;
    t.stay = false;                                   // stay: 持ち場を離れない（相手が近すぎても下がらない。combat.js）
    if (u.role === 'gun' || t.spec.fixed) { t.stay = true; ai.face = u.h; return; }
    if ((u.role === 'hold' || u.role === 'ambush') && !(u.go && M.phase >= u.go)) { t.stay = true; ai.goal.set(u.x, 0, u.z); return; }
    const path = u.path || [];
    // 撃てる相手が近くに見えたら、止まって撃つ。撃ち続けず、少しずつ前へ出る
    const br = bridge(), nearBridge = !!br && (TK.hmap.inBridge(t.pos.x, t.pos.z) || Math.abs(t.pos.x - br.x) < 8 && Math.abs(t.pos.z) < br.half + 9);
    if (o && ai.vis && t.pos.distanceTo(o.pos) < (u.stop || TK.hmap.data.stop || 110) && !nearBridge) {
      ai.halt = (ai.halt || 0) + 1;                                  // 考え直すたびに数える（7秒ほど撃って5秒ほど進む）
      if (ai.halt % 14 < 8) { ai.goal.copy(t.pos); return; }
    }
    while (t.step < path.length && Math.hypot(path[t.step][0] - t.pos.x, path[t.step][1] - t.pos.z) < 9) t.step++;
    if (t.step < path.length) { ai.goal.set(path[t.step][0], 0, path[t.step][1]); return; }
    if (t.team === 0 && !u.hunt) { const p = path.length ? path[path.length - 1] : [u.x, u.z]; ai.goal.set(p[0], 0, p[1]); return; }
    // 道の終わりまで来た敵は、近くの相手を探して詰める
    let near = null, bd = 1e9;
    for (const q of B.tanks) { if (q.dead || q.team === t.team) continue; const d = t.pos.distanceTo(q.pos); if (d < bd) { bd = d; near = q; } }
    if (near && bd > 45) ai.goal.set(near.pos.x, 0, near.pos.z); else ai.goal.copy(t.pos);
  }
  // 工兵のトラック: 自分（隊長車）が近くにいて、敵がすぐそばにいないときだけ進む
  function truck(t) {
    const ai = t.ai, path = t.unit.path, lead = B.lead;
    ai.target = null;
    t.waiting = !B.heroes().some(h => h.pos.distanceTo(t.pos) <= NEAR) || live().some(o => o.pos.distanceTo(t.pos) < 40);
    while (t.step < path.length && Math.hypot(path[t.step][0] - t.pos.x, path[t.step][1] - t.pos.z) < 6) t.step++;
    t.arrived = t.arrived || t.step >= path.length;
    if (t.waiting || t.arrived) { ai.goal.copy(t.pos); ai.face = t.heading; return; }
    ai.goal.set(path[t.step][0], 0, path[t.step][1]); ai.face = t.heading; ai.pace = 0.75;
  }
  function ai(t, dt) {
    const a = t.ai;
    a.think -= dt;
    if (a.think <= 0 || (a.target && a.target.dead)) {
      a.think = 0.6 + api.rand() * 0.5;
      if (t.unit.role === 'truck') truck(t); else { think(t); orders(t, a.think); }
    }
    api.steer(t, dt);
  }

  // ------------------------------------------------ 進み方
  function next(phase, text) { M.phase = phase; M.phaseT = 0; if (TK.hmap.data.phases) M.night = !!TK.hmap.data.phases[phase - 1].night; api.emit('objective', text); }
  // 米軍の野砲（第118野砲大隊）: 橋の南にいる敵へ時々撃ち込む
  const BLASTER = { team: 0, dead: false, kills: 0, spec: { name: '橋の爆破', blast: true } };
  const GUNNERS = { team: 0, dead: false, kills: 0, offMap: true, spec: { name: '米軍の野砲（第118野砲大隊）', arty: {} } };
  function barrage() {
    const list = live().filter(t => t.pos.z < -30);
    if (!list.length) return;
    const o = list[Math.floor(api.rand() * list.length)];
    GUNNERS.pos = new V3(o.pos.x, 40, 260);
    for (let i = 0; i < 4; i++) {
      const x = o.pos.x + (api.rand() - 0.5) * 16, z = o.pos.z + (api.rand() - 0.5) * 16;
      B.arty.push({ x, z, r: 7, dmg: 22, dur: 3, t: -0.01 - i * 0.6, from: GUNNERS, sx: x - 30, sy: 55, sz: z + 170 });
    }
  }
  // 爆破: 径間が落ち、その上にいた車両は川へ
  function blow() {
    const [g0, g1] = TK.hmap.gap(), b = bridge(), hit = [];
    for (const t of B.tanks) if (!t.gone && !(t.down > 0) && Math.abs(t.pos.x - b.x) < b.width + 2 && t.pos.z > g0 - 2 && t.pos.z < g1 + 2) hit.push(t);
    BLASTER.pos = new V3(b.x, b.deck, (g0 + g1) / 2);
    TK.hmap.demolish();
    for (const t of B.tanks) { t.navMem = null; t.crossing = 0; }
    for (const t of hit) { if (!t.dead) api.blast(t, BLASTER, t.hp + 999); if (!t.human) { t.gone = true; api.emit('remove', t); } }
    api.emit('blast', new V3(b.x, b.deck, (g0 + g1) / 2));
  }

  function update(dt) {
    if (TK.hmap.data.phases) return fieldUpdate(dt);
    M.t += dt; M.phaseT += dt;
    const lead = B.lead, b = bridge();
    for (const t of B.tanks) if (t.dorm && t.unit && M.t - t.born > t.unit.delay) t.dorm = false;
    // 道と橋の上の残骸は、時間がたつと片付ける（道をふさがないように）
    for (const t of B.tanks) {
      if (!t.dead || t.gone || t === B.player || t === lead) continue;
      const span = Math.abs(t.pos.x - b.x) < b.width + 3 && Math.abs(t.pos.z) < b.half + 14;
      if ((span || TK.hmap.roadDist(t.pos.x, t.pos.z) < 6) && (t.wreckT = (t.wreckT || 0) + dt) > (span ? 6 : 10)) { t.gone = true; api.emit('remove', t); }
    }
    if (M.phase === 1) {
      if (M.t > 25 && !live().length || M.t > WAVE2_AT) {
        for (const u of TK.hmap.data.foes) if (u.wave === 2) spawn(u, 1);
        next(2, '南岸から敵が橋へ向かって来る！　橋を守れ');
      }
    } else if (M.phase === 2) {
      M.shell -= dt;
      if (M.shell <= 0) { M.shell = 14; barrage(); }
      const north = live().some(t => t.pos.z > -b.half);
      if (!live().length || (M.phaseT > 100 && !north) || M.phaseT > 200) {
        M.night = true;
        M.trucks = TK.hmap.data.engineers.map(u => {
          const t = spawn(u, 0);
          t.spec = Object.assign({}, t.spec, { hp: 200 }); t.hp = 200;
          return t;
        });
        next(3, '日が暮れた。工兵のトラックを橋まで守れ（離れるとトラックは止まる）');
      }
    } else if (M.phase === 3) {
      const there = M.trucks.some(t => !t.dead && t.arrived);
      if (there && B.heroes().some(h => Math.hypot(h.pos.x - b.x, h.pos.z - b.half) < NEAR)) {
        if (!M.plant) api.emit('objective', '工兵が爆薬を運び始めた。離れるな');
        M.plant += dt;
        if (M.plant >= PLANT) next(4, '導火線に点火！');
      }
    } else if (M.phase === 4) {
      if (!TK.hmap.blown) { M.fuse += dt; if (M.fuse >= FUSE) { blow(); api.emit('objective', '橋が落ちた！　パイパー戦闘団の補給路を断った'); } }
      else M.after += dt;
    }
  }
  function judge() {
    if (TK.hmap.data.phases) return fieldJudge();
    if (B.lives == null && B.lead && B.lead.dead) return { state: 'lose', reason: 'lead' };
    if (M.after > 4) return { state: 'win' };
    if (M.phase === 3 && M.trucks.every(t => t.dead)) return { state: 'lose', reason: 'engineers' };
    return M.t > LIMIT && M.phase < 4 ? { state: 'lose', reason: 'late' } : null;
  }
  function status() {
    if (TK.hmap.data.phases) return fieldStatus();
    const s = Math.max(0, Math.ceil(LIMIT - M.t)), clock = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const head = '残り ' + clock + '　';
    if (M.phase === 1) return head + '① 町を取り返せ　敵 ' + live().length + ' 両';
    if (M.phase === 2) return head + '② 橋を守れ　敵 ' + live().length + ' 両';
    if (M.phase === 3) {
      const t = M.trucks.filter(q => !q.dead);
      if (M.plant > 0) return head + '③ 爆薬の設置 ' + Math.floor(M.plant / PLANT * 100) + '%（橋の北の端から離れるな）';
      return head + '③ 工兵を橋へ　トラック ' + t.length + '台' + (t.some(q => q.arrived) ? '　橋の北の端（黄色の円）へ行け' : t.some(q => q.waiting) ? '　止まっている（近くに戻るか、近くの敵を倒せ）' : '');
    }
    return TK.hmap.blown ? '爆破成功' : '④ 爆破まで ' + Math.ceil(FUSE - M.fuse) + ' 秒　橋から離れろ';
  }
  // 確認スクリプトで自分の車両も AI が動かすときの行き先
  function botGoal(t) {
    if (TK.hmap.data.phases) return fieldBot(t);
    const ai = t.ai, b = bridge(), set = (x, z) => { ai.goal.set(x, 0, z); ai.face = Math.atan2(x - t.pos.x, z - t.pos.z); };
    const near = list => list.sort((a, c) => t.pos.distanceTo(a.pos) - t.pos.distanceTo(c.pos))[0];
    const north = near(live().filter(e => e.pos.z > -b.half && !e.dorm));
    const approach = o => { const d = t.pos.distanceTo(o.pos), k = Math.max(0, (d - (B.canSee(t, o) ? 55 : 14)) / d); set(t.pos.x + (o.pos.x - t.pos.x) * k, t.pos.z + (o.pos.z - t.pos.z) * k); };
    if (M.phase === 1) {                                         // 序盤は広場で迎え撃ち、敵が少なくなったら探しに行く
      if (north && (live().length <= 3 || M.t > 90)) approach(north); else if (north && B.canSee(t, north) && t.pos.distanceTo(north.pos) < 120) set(t.pos.x, t.pos.z); else set(-14, 92);
    }
    else if (M.phase === 2) { if (north && north.pos.z > b.half) approach(north); else set(-2, 56); }
    else {
      // トラックの通り道を空けて、先の広場や川沿いで待つ
      const truck = M.trucks.find(q => !q.dead);
      if (north && (t.pos.distanceTo(north.pos) < 45 || truck && truck.waiting && t.pos.distanceTo(truck.pos) < NEAR)) approach(north);
      else if (truck && !truck.arrived && truck.pos.z > 112) set(-8, 112);
      else if (truck && !truck.arrived && truck.pos.z > 80) set(-26, 84);
      else set(-18, 32);
    }
  }
  return { start, ai, update, judge, status, botGoal, LIMIT };
})();
