// 戦車戦 - 任務（キャンペーンと史実モード）。殲滅・拠点防衛・車列護衛・偵察・撤退戦
//  旗艦撃破と占領は広い戦場で、敵は固まりごとに眠っていて、近づくか撃たれると動き出す
//  どの任務も「隊長車（自分）がやられたら負け」。自分が動かないと勝てないように、勝つ条件に自分の車両の行動を入れてある
//  combat.js からは opt.mission があるときだけ呼ばれる（start・update・judge・truckAI・botGoal）
window.TK = window.TK || {};

TK.missions = (function () {
  const V3 = THREE.Vector3;
  const KINDS = {
    destroy: { name: '殲滅', goal: '10分以内に敵を全滅させる' },
    defend: { name: '拠点防衛', goal: '3分のうち半分以上、自分が拠点の中にいて守り切る（敵は3回に分けて来る）' },
    escort: { name: '車列護衛', goal: '7分以内に輸送トラック3台のうち2台を北の端まで送る（先へ進むと敵の増援が来る。自分が離れたり敵がすぐ近くにいるとトラックは止まる）' },
    recon: { name: '偵察', goal: '5分以内に敵地の旗を2か所、近く（60m以内）から見る' },
    withdraw: { name: '撤退戦', goal: '撤収の合図（75秒）まで追ってくる敵を食い止め、4分以内に南の端の味方陣地へ戻る' },
    horde: { name: '大群', goal: '10分以内に、3回に分けて押し寄せる旧式戦車の大群を全滅させる' },
    sweep: { name: '掃討', goal: '15分以内に、広い戦場に散らばる敵の部隊を全滅させる（部隊長を倒すと回復アイテムが落ちる）' },
    battery: { name: '砲兵陣地', goal: '15分以内に、奥の砲兵陣地の自走砲とロケット砲車をすべて撃破する' },
    fortress: { name: '要塞攻略', goal: '15分以内に、要塞の奥の艦砲塔の砲台を2基とも撃ち壊す（壁は抜けない。門から入れ）' },
    yamato: { name: '陸上戦艦', goal: '15分以内に陸上大和を倒せ' },
    dora: { name: '列車砲', goal: '10分以内に、谷の奥の80cm列車砲ドーラを撃ち壊す（遠くからは抜けない。壁の陰を伝って近づけ。砲の基部が弱い）' },
    siege: { name: '迎撃戦', goal: '3波の敵を凌ぎ切る（1波75秒。敵が多い波は出きってから30秒。全滅させると次の波が早く来る。自分がやられたら負け）' },
    ratte: { name: 'ラーテ撃破', goal: '12分以内に、戦場の奥にいるラーテを撃破する' },
    flagship: { name: '旗艦撃破', goal: '12分以内に、戦場の奥にいる敵の旗艦（大きい目印）を撃破する' },
    capture: { name: '占領', goal: '12分以内に3か所の拠点を占領する（敵を追い出して、自分が5秒とどまる）' },
    field: { name: '史実の戦い', goal: '' },                     // 中身は地図（history/maps/）の phases
    bridge: { name: '橋の攻防と爆破', goal: '町を取り返し、橋を渡って来る敵を防ぎ、工兵のトラックを橋まで守って橋を爆破する（10分以内。爆破には自分が近くにいること）' }
  };
  const DEF = { zone: { x: 0, z: -55, r: 28 }, time: 180, capture: 20, waves: [0, 50, 100], need: 0.5 };
  const ESC = { gates: [-60, 30], stopEnemy: 70, stopLead: 110, extra: 2, wreck: 10, lane: 9 };      // 先頭のトラックが gates を越えると増援
  const BIG = 320, WAKE = 150;                                                    // 広い戦場の半分の幅と、眠っている敵が気づく距離
  // 広い戦場の配置（半分の幅 320 のときの座標。市街地は 200 に合わせて縮める）
  const START_AT = [0, -285], SITES = [[-150, -90], [150, -20], [-130, 150]], FLAG_AT = [90, 265];
  const WD_OPEN = 75;                                                // 撤退戦: この秒数までは陣地へ戻っても勝ちにならない
  // 掃討: 半分の幅 420 の戦場。部隊どうしは 290m 以上離し、近づくまで眠っている
  const SWEEP = { half: 420, start: [0, -370], sites: [[-230, -90], [230, -110], [0, 90], [-250, 270], [240, 260]], pick: 10, heal: 0.5 };
  // 砲兵陣地: 半分の幅 420。前衛の戦車の奥に、陣地を3つ。自走砲は始めから撃ってくる
  const BATTERY = { half: 420, start: [0, -370], line: [[-150, -80], [-50, -60], [50, -60], [150, -80]], sites: [[-240, 130], [0, 250], [240, 130]], wake: 300, cap: 4 };
  // 要塞: 半分の幅 320。壁2枚（z と門の中心の x）。守りは 外の壁の前・中・奥 の3組
  const FORT = { half: 320, start: [0, -285], walls: [{ z: -40, gates: [-130, 130] }, { z: 110, gates: [-210, 0, 210] }], gate: 36, wake: 150,
    light: [[-165, -56], [165, -56], [-75, 45], [75, 45]], heavy: [[-130, 25], [130, 25]], naval: [[-55, 210], [55, 210]],
    tank: [[-104, 25], [130, 80], [0, 85]], cap: 5,
    // 自走砲20両: 内の壁の奥に、前後2列
    spg: [145, 265].flatMap(z => Array.from({ length: 10 }, (_, i) => [-270 + i * 60, z])), reach: 800 };
  const SIEGE = { at: [0, -30], heal: 0.25, spawn: 150, near: 120, gap: 6, tail: 30 };   // 迎撃戦: 隊の位置・波の合間の修理・敵が現れる距離
  // 迎撃戦の波を出す。戦車は自分を目指し、自走砲とロケット砲車はその場から撃つ。要塞砲は動かない
  // 敵の出る場所: 自分を中心に7列に広げ、奥へ重ねる。端に寄せられて目の前に出る向きは、回して選び直す
  function siegeSpot(id, i, base) {
    const lead = B.lead, H = TK.world.HALF - 20, clampH = v => Math.max(-H, Math.min(H, v)), spec = TK.byId[id];
    // 実在の駅前は、奥まで探しに行かなくて済むように近くに出す
    const a = base + (i % 7 - 3) * 0.32, d = spec.barrage ? 115 : TK.world.roadSpot(lead.pos.x, lead.pos.z, 4) ? SIEGE.near + 5 : SIEGE.spawn + (spec.arty || spec.fixed ? 20 : 0) + Math.floor(i / 7) * 14;
    let x, z, best = -1;
    for (let k = 0; k < 8 && best < SIEGE.near; k++) {
      const q = a + k * Math.PI / 4, px = clampH(lead.pos.x + Math.sin(q) * d), pz = clampH(lead.pos.z + Math.cos(q) * d), far = Math.hypot(px - lead.pos.x, pz - lead.pos.z);
      if (far > best) { best = far; x = px; z = pz; }
    }
    return { x, z, heading: Math.atan2(lead.pos.x - x, lead.pos.z - z) };
  }
  // 次に出すひと組。列車の車両は分けない
  // 旧式の大群は両数が2倍なので、ひと組も2倍にする（波の長さを変えない）。輸送部隊の護衛は、トラックと一緒に全部出る
  function firstBatch(ids) {
    const kind = M.waves[M.wave - 1].kind;
    let n = kind === 'convoy' ? ids.length : Math.min(ids.length, M.batch * (kind === 'old' || kind === 'giant' ? 2 : 1));      // 巨大要塞砲は、砲3基と護衛3両が最初の組
    while (n < ids.length && TK.byId[ids[n]].rail) n++;
    return ids.slice(0, n);
  }
  function release() { const ids = firstBatch(M.queue); M.queue = M.queue.slice(ids.length); siegeSpawn(ids, M.waves[M.wave - 1].ids.length - M.queue.length - ids.length); M.nextAt = M.waveT + M.every; if (!M.queue.length) M.outAt = M.waveT; }
  // 波が終わる時刻: 75秒。敵が出きるのが遅い波は、出きってから30秒
  const waveEnd = () => Math.max(M.waveSec, M.outAt + SIEGE.tail);
  // at: この組の先頭が、波の中で何両目か（車両ごとの命令を決める）
  function siegeSpawn(ids, at) {
    const base = (api.rand() - 0.5) * 2.4;
    ids.forEach((id, i) => { const p = escortSpot(at + i) || gunSpot(id, at + i) || siegeSpot(id, i, base); siegeOrder(api.spawnAt(id, 1, p.x, p.z, p.heading), at + i); });
    if (ids.some(id => TK.byId[id].rail)) TK.foes.trainStart(B, B.lead.pos.x > 0 ? -1 : 1);     // 列車は自分から遠い側の端から来る
  }
  const isGuard = i => { const w = M.waves[M.wave - 1], from = { barrage: 2, convoy: 0, giant: 3 }[w.kind]; return from !== undefined && i >= from && i < from + w.guards; };
  // 巨大要塞砲の場所: 隊から150〜185m。2基目・3基目は1基目の左右。建物・急な斜面を避け、なるべく隊の見える所
  function gunSpot(id, i) {
    if (!TK.byId[id].scale) return null;
    const W = TK.world, H = W.HALF - 20, lead = B.lead.pos;
    let best = null, score = -1;
    const other = i > 0 && M.guns.length;
    for (let k = 0; k < 300 && score < 3; k++) {
      // 左右に約50m。そこに置けないときは、向きを少しずつ広げて探す
      const a = other ? M.gunBase + (i === 1 ? 0.33 : -0.33) + (api.rand() - 0.5) * (0.15 + k / 50) : api.rand() * Math.PI * 2, d = 150 + api.rand() * 35, x = lead.x + Math.sin(a) * d, z = lead.z + Math.cos(a) * d;
      if (Math.abs(x) > H || Math.abs(z) > H || W.blocked(x, z, 10) || B.tanks.some(o => !o.dead && !o.spec.scale && Math.hypot(o.pos.x - x, o.pos.z - z) < 14) || other && M.guns.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 40)) continue;
      const hs = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].map(([dx, dz]) => W.height(x + dx, z + dz));
      const flat = Math.max(...hs) - Math.min(...hs) < 2.5;
      const seen = W.rayWorld(new V3(x, hs[0] + 5, z), new V3(lead.x, lead.y + 2, lead.z)) > 1;
      const s = (flat ? 1 : 0) + (seen ? 2 : 0);
      if (s > score) { score = s; best = { x, z, heading: Math.atan2(lead.x - x, lead.z - z) }; if (!other) M.gunBase = a; }
    }
    return best;
  }
  const guarded = () => M.waves[M.wave - 1].kind === 'convoy' ? M.convoy : M.guns;
  // 護衛は、守る相手（砲・トラック）のそばに現れる。砲の護衛は、隊から近すぎる（100m未満）ときは、ほかと同じ場所から
  function escortSpot(i) {
    if (M.waves[M.wave - 1].kind === 'convoy') {      // 道の端の両脇に、3列ずつ並んで現れる
      const H = TK.world.HALF, dir = M.convoy[0].dir, k = i >> 1, side = i % 2 ? 1 : -1;
      const z = -dir * (H - 20) + dir * Math.floor(k / 3) * 11, x = TK.world.pathX(z) + side * (12 + 11 * (k % 3));
      return { x, z, heading: dir > 0 ? 0 : Math.PI };
    }
    const list = isGuard(i) && guarded().filter(g => !g.dead), gun = list && list.length && list[i % list.length];
    if (!gun) return null;
    const lead = B.lead.pos, a = Math.atan2(lead.x - gun.pos.x, lead.z - gun.pos.z) + (i % 2 ? 1 : -1) * (0.7 + 0.25 * (i - 2)), H = TK.world.HALF - 12;
    const x = Math.max(-H, Math.min(H, gun.pos.x + Math.sin(a) * (gun.radius + 14))), z = Math.max(-H, Math.min(H, gun.pos.z + Math.cos(a) * (gun.radius + 14)));
    return Math.hypot(x - lead.x, z - lead.z) < 100 ? null : { x, z, heading: Math.atan2(lead.x - x, lead.z - z) };
  }
  // ---- 輸送部隊: トラックは、隊から遠い側の端から、道を反対の端まで走り抜ける
  const CONVOY = { hits: 5, pace: 0.55, edge: 30, limit: 130, flee: 2, more: 0.2 };
  function convoyStart() {
    const w = M.waves[M.wave - 1];
    if (!w.trucks) return;
    const H = TK.world.HALF, dir = B.lead.pos.z > 0 ? 1 : -1, crew = B.tanks.filter(t => t.team === 0);
    // 耐久: 隊の砲で5発ほど（出た直後の一斉射撃で終わらないように。共通の諸元は書き換えず、写しを持たせる）
    const hp = Math.round(crew.reduce((n, t) => n + t.spec.dmg * (t.spec.oldK || 1), 0) / crew.length * CONVOY.hits);
    M.convoy = []; M.fled = 0;
    for (let i = 0; i < w.trucks; i++) {
      const z = -dir * (H - 24 - i * 16), t = api.spawnAt('truck', 1, TK.world.pathX(z), z, dir > 0 ? 0 : Math.PI);
      t.spec = Object.assign({}, t.spec, { hp, baseHp: hp }); t.hp = hp;
      t.convoy = true; t.dir = dir; t.born = M.t; t.ai.free = true; t.ai.face = t.heading; t.ai.near = 4; M.convoy.push(t);
    }
  }
  function convoyUpdate(dt) {
    if (!M.convoy) return;
    const H = TK.world.HALF;
    for (const t of M.convoy) {
      if (t.counted) continue;
      if (t.dead) {
        t.counted = true;
        // 隊が壊したら、生きている車両の耐久が最大の1/3戻る。逃げ切られた後は戻らない
        if (M.fled >= CONVOY.flee || !t.lastHitBy || t.lastHitBy.team !== 0 || t.ownBlast) continue;
        for (const c of B.tanks) if (c.team === 0 && !c.dead) c.hp = Math.min(c.spec.hp, c.hp + Math.round(c.spec.hp / 3));
        api.emit('objective', 'トラック撃破　隊の耐久が回復');
      } else if (t.pos.z * t.dir > H - CONVOY.edge || M.t - t.born > CONVOY.limit) {
        t.counted = true; M.fled++;
        t.dead = true; t.hidden = true; B.tanks.splice(B.tanks.indexOf(t), 1); api.emit('remove', t);
        if (M.fled === CONVOY.flee) convoyFled();
      }
    }
    // 道の上の残骸は時間がたつと片付く（後のトラックが詰まらないように）
    for (const t of B.tanks) {
      if (!t.dead || t.gone || t === B.player || t === B.lead || t.human || Math.abs(t.pos.x - TK.world.pathX(t.pos.z)) > ESC.lane) continue;
      if ((t.wreckT = (t.wreckT || 0) + dt) >= ESC.wreck) { t.gone = true; api.emit('remove', t); }
    }
  }
  // 逃げ切られた: 次の波の敵が2割増える（その波の顔ぶれから足す）
  function convoyFled() {
    const w = M.waves[M.wave];
    if (!w) return;
    const list = w.ids.filter(id => { const s = TK.byId[id]; return !s.arty && !s.fixed && !s.rail && !s.fly && !s.boomer && s.foe !== 'boss'; });
    const more = list.length ? Array.from({ length: Math.ceil(w.ids.length * CONVOY.more) }, () => list[Math.floor(api.rand() * list.length)]) : [];
    M.waves[M.wave] = Object.assign({}, w, { ids: w.ids.concat(more), name: w.name + '（敵が2割増し）' });
    api.emit('objective', '輸送部隊に逃げ切られた　次の波の敵が2割増える');
  }
  // 車両ごとの命令。出たときの波で決まり、次の波になっても変わらない
  function siegeOrder(t, i) {
    const w = M.waves[M.wave - 1];
    t.home = null;
    if (w.kind === 'old') B.makeOld(t);
    if (w.boss && t.id === w.boss.id) {                   // 親玉の強さはゲージで変わる（siege.js の bossStats）
      t.spec = Object.assign({}, t.spec, { hp: w.boss.hp, dmg: w.boss.dmg, reload: w.boss.reload });
      t.hp = w.boss.hp; t.reloadMax = w.boss.reload;
    }
    if (w.kind === 'barrage') { if (i === 0) M.guns = []; if (i < 2) M.guns.push(t); }
    if (w.kind === 'giant') {
      if (i === 0) M.guns = [];
      if (i < 3) { M.guns.push(t); t.reload = 2 + i * 4.5; }      // 撃ち始めをずらす（その後も combat.js が間を空ける）
    }
    //  leash: 相手が守る対象からこの距離より近づいたら向かっていく。輸送部隊の護衛は追わない
    if (isGuard(i)) { t.guard = guarded(); t.leash = w.kind === 'barrage' ? 80 : 0; return; }
    if (w.kind === 'charge') t.rush = { side: (i + 1 >> 1) % 2 ? 1 : -1, time: 0 };     // 左右は2両ずつ（装輪車と戦車が両方に分かれる）
    else if (!t.spec.arty && !t.spec.fixed && !t.spec.rail) t.goalPoint = B.lead.pos;
  }
  const HORDE = { waves: 3, next: [0, 100, 220], heal: 0.25 };                // 大群: この秒数か、残り2両以下で次の波
  // 放置対策の「当てたか」は、隊長車か、人が操作する味方（通信プレイのゲスト）の命中で数える
  const byPlayer = h => !!h && (h === B.lead || h.human && h.team === 0);
  const LIMIT = { horde: 600, sweep: 900, battery: 900, fortress: 900, destroy: 600, escort: 420, recon: 300, withdraw: 240, flagship: 720, capture: 720, ratte: 720 };          // これを過ぎたら負け（放置では勝てない）
  let B = null, api = null, M = null;

  // 空いている場所を探して置き直す（spawnAt と同じ考え方）
  function place(t, x, z, heading) {
    const W = TK.world, rand = api.rand;
    let px = x, pz = z;
    // 迎撃戦は spawnAt（combat.js）と同じ探し方。ほかの任務は、狙った場所からずらしすぎない
    const siege = M.kind === 'siege', r = siege ? Math.max(4, t.radius) : 4, lead = B.lead;
    const taken = (a, b) => B.tanks.some(o => o !== t && Math.hypot(o.pos.x - a, o.pos.z - b) < 8) || siege && t.team === 1 && !!lead && Math.hypot(lead.pos.x - a, lead.pos.z - b) < 100;
    const road = siege && t.team === 1 && !t.convoy && !t.spec.fly && !t.spec.rail && !t.spec.scale && W.roadSpot(x, z, r, (a, b) => !taken(a, b) && (!t.spec.fixed || !lead || Math.hypot(lead.pos.x - a, lead.pos.z - b) < 170));
    if (road) { [px, pz] = road; if (t.spec.fixed && lead) heading = Math.atan2(lead.pos.x - px, lead.pos.z - pz); }
    for (let i = 0; i < (siege ? 120 : 40) && (W.blocked(px, pz, r) || taken(px, pz)); i++) { const k = siege ? 1 + Math.max(0, i - 10) / 30 : 1; px = x + (rand() - 0.5) * 30 * k; pz = z + (rand() - 0.5) * 20 * k; }
    if (siege && (W.blocked(px, pz, r) || taken(px, pz))) [px, pz] = W.freeSpot(px, pz, r, (a, b) => !taken(a, b));
    t.pos.set(px, W.height(px, pz), pz); t.heading = heading; t.v = 0;
    if (t.ai) t.ai.last.set(px, 0, pz);
  }
  // 旗が見えるか（建物・木・地形にさえぎられていないか）
  const _a = new V3(), _b = new V3();
  function sees(t, p) {
    const W = TK.world;
    _a.set(t.pos.x, t.pos.y + t.spec.H, t.pos.z); _b.set(p.x, W.height(p.x, p.z) + 4, p.z);
    return W.rayWorld(_a, _b) >= 0.98;
  }
  const foes = () => B.tanks.filter(t => t.team === 1);
  const inZone = (t, z) => !t.dead && Math.hypot(t.pos.x - z.x, t.pos.z - z.z) < z.r;
  // 道沿いの x（草原・森は土の道、ほかはゆるい曲線）
  const routeX = z => TK.world.pathX(z);
  const isFront = kind => !!TK.front.KINDS[kind];
  const halfFor = (kind, opt) => isFront(kind) ? TK.front.halfFor(kind, opt) : kind === 'sweep' ? SWEEP.half : kind === 'battery' ? BATTERY.half : kind === 'fortress' ? FORT.half : kind === 'flagship' || kind === 'capture' ? BIG : kind === 'ratte' ? 300 : kind === 'dora' ? 240 : kind === 'yamato' ? 400 : 200;
  // この面で出る敵の数（base は面の顔ぶれの数。stage はキャンペーンの面の番号、史実モードは undefined）
  function enemyCount(kind, stage, base) {
    if (stage === undefined) return base;                        // 史実モードは史実の顔ぶれのまま
    if (kind === 'flagship') return Math.max(12, base + 4);
    if (kind === 'capture') return Math.max(9, base + 2);
    if (kind === 'escort') return base + ESC.extra;
    if (kind === 'defend' && stage >= 10) return Math.round(base * 1.3);
    return base;
  }
  // まだ出番でない敵を戦場から外し、出すときに呼ぶ
  function hold(list) { const ids = list.map(t => t.id); for (const t of list) { t.dead = true; t.hidden = true; B.tanks.splice(B.tanks.indexOf(t), 1); api.emit('remove', t); } return ids; }
  const chunks = (list, n) => Array.from({ length: n }, (_, k) => list.slice(Math.ceil(list.length * k / n), Math.ceil(list.length * (k + 1) / n)));
  const at = p => { const k = TK.world.HALF / BIG; return { x: p[0] * k, z: p[1] * k }; };

  // 出撃地点まで届くようにする（砲兵陣地と要塞の面の自走砲だけ。ふつうは 320m）
  function longReach(t) { t.spec = Object.assign({}, t.spec, { arty: Object.assign({}, t.spec.arty, { max: FORT.reach }) }); }
  function start(b, opt, a) {
    B = b; api = a;
    Object.assign(KINDS, TK.front.KINDS);
    const kind = KINDS[opt.mission] || TK.front.KINDS[opt.mission] ? opt.mission : 'destroy';
    M = B.mission = { kind, name: KINDS[kind].name, goal: KINDS[kind].goal, t: 0, limit: LIMIT[kind] || 0 };
    const crew = B.tanks.filter(t => t.team === 0), lead = B.lead, rand = api.rand;
    if (kind === 'bridge' || kind === 'field') { TK.scenario.start(B, api, M, opt); api.emit('mission', M); return M; }   // 史実の固定地図の戦い（history/scenario.js）
    if (isFront(kind)) { TK.front.start(B, api, M, opt); api.emit('mission', M); return M; }
    if (kind === 'dora') { TK.dora.start(B, api, M); return; }
    if (kind === 'yamato') { M.items = []; TK.landship.start(B, api, M); api.emit('mission', M); return; }
    // 敵を足す（先頭の1両＝いちばん強い車両は増やさない）
    const ids = opt.roster.foes, want = enemyCount(kind, opt.campaign && opt.campaign.stage, ids.length);
    const base = ids.slice(1).filter(id => !TK.byId[id].foe), more = base.length ? base : ids.slice(0, 1);   // 増やすのは普通の戦車だけ
    for (let i = ids.length; i < want; i++) api.spawnAt(more[(i - ids.length) % more.length], 1, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, 175, Math.PI);
    if (kind === 'ratte') {
      // 自分たちは南から、ラーテは北の奥。護衛の戦車はラーテの前に並ぶ
      crew.forEach((t, i) => place(t, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, -170 - (t === lead ? 0 : 10), 0));
      const all = foes(), boss = all[0];
      place(boss, 0, 150, Math.PI);
      all.slice(1).forEach((t, i) => place(t, (i % 2 ? 1 : -1) * (24 + 16 * (i >> 1)), 110, Math.PI));
      for (const t of all) t.input.aim.set(t.pos.x, t.pos.y + 2, t.pos.z - 100);
      boss.flag = true; M.flag = boss;
    } else if (kind === 'flagship' || kind === 'capture') {
      // 自分たちは南の端から
      const s = at(START_AT);
      crew.forEach((t, i) => place(t, s.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, s.z - (t === lead ? 0 : 10), 0));
      const all = foes().filter(t => !t.spec.rail), flag = kind === 'flagship' ? all[0] : null;   // 装甲列車は線路の上なので配置しない
      const sites = SITES.map(at), groups = chunks(flag ? all.slice(3) : all, 3);
      if (flag) { sites.push(at(FLAG_AT)); groups.push(all.slice(0, 3)); }
      M.groups = groups.map((list, g) => {
        list.forEach((t, i) => {
          const a = i / list.length * Math.PI * 2, r = flag && t === flag ? 0 : 16;
          place(t, sites[g].x + Math.sin(a) * r, sites[g].z + Math.cos(a) * r, Math.PI);
          t.home = t.pos.clone(); t.dorm = true; t.input.aim.set(t.pos.x, t.pos.y + 2, t.pos.z - 100);   // 砲塔は南向き
        });
        return { list, awake: false, cleared: false };
      });
      if (flag) { flag.flag = true; M.flag = flag; }
      else { M.points = sites.map(p => Object.assign({}, p, { r: 32, hold: 0, done: false })); }
    } else if (kind === 'battery') {
      const s = BATTERY.start;
      crew.forEach((t, i) => place(t, s[0] + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, s[1] - (t === lead ? 0 : 10), 0));
      const all = foes(), front = all.filter(t => !t.spec.arty), guns = all.filter(t => t.spec.arty);
      front.forEach((t, i) => { const p = BATTERY.line[i % BATTERY.line.length]; place(t, p[0], p[1], Math.PI); t.home = t.pos.clone(); });
      guns.forEach(longReach); crew.filter(t => t.spec.arty).forEach(longReach);      // 自分の自走砲も敵と同じだけ届く
      M.groups = BATTERY.sites.map((site, g) => {
        const list = guns.filter((t, i) => i % BATTERY.sites.length === g);
        list.forEach((t, i) => { place(t, site[0] + (i - (list.length - 1) / 2) * 22, site[1] + (i % 2) * 18, Math.PI); t.home = t.pos.clone(); t.input.aim.set(t.pos.x, t.pos.y + 2, t.pos.z - 100); });
        return { list, awake: true };                            // 始めから全部撃ってくる
      });
      M.guns = guns; M.shellCap = BATTERY.cap; M.nextShot = 0;
    } else if (kind === 'fortress') {
      const W = TK.world, H = W.HALF;
      // 壁: 門の所を空けて、短い区切りを並べる
      M.walls = [];
      for (const w of FORT.walls) {
        const edges = [-H].concat(...w.gates.map(x => [x - FORT.gate / 2, x + FORT.gate / 2]), [H]);
        for (let e = 0; e < edges.length; e += 2) {
          const len = edges[e + 1] - edges[e], k = Math.ceil(len / 16);
          for (let i = 0; i < k; i++) M.walls.push(W.addCover({ x: edges[e] + (i + 0.5) * len / k, z: w.z, hx: len / k / 2, hz: 2.5, h: 5.4 }));
        }
      }
      TK.nav.build();
      crew.forEach((t, i) => place(t, FORT.start[0] + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, FORT.start[1] - (t === lead ? 0 : 10), 0));
      const all = foes(), take = f => all.filter(f);
      const sets = [[take(t => t.id === 'fort_l_m'), FORT.light], [take(t => t.id === 'fort_h_m'), FORT.heavy], [take(t => t.spec.naval), FORT.naval], [take(t => t.spec.arty), FORT.spg], [take(t => !t.spec.foe), FORT.tank]];
      for (const [list, spots] of sets) list.forEach((t, i) => { const p = spots[i % spots.length]; place(t, p[0], p[1], Math.PI); t.home = t.pos.clone(); t.input.aim.set(t.pos.x, t.pos.y + 2, t.pos.z - 100); });
      take(t => t.spec.arty).forEach(longReach); crew.filter(t => t.spec.arty).forEach(longReach);
      take(t => !t.spec.foe).forEach(t => { t.home = null; });                // 戦車は持ち場に留まらず、門から出てくる
      M.shellCap = FORT.cap; M.nextShot = 0;
      const group = f => ({ list: all.filter(f), awake: true });
      M.groups = [group(t => t.pos.z < 0), group(t => t.pos.z >= 0 && t.pos.z < 110), group(t => t.pos.z >= 110)];
      M.navals = sets[2][0]; M.forts = [].concat(sets[0][0], sets[1][0], sets[2][0]); M.items = [];
    } else if (kind === 'sweep') {
      const xz = p => ({ x: p[0], z: p[1] }), s = xz(SWEEP.start), sites = SWEEP.sites.map(xz), n = sites.length;
      crew.forEach((t, i) => place(t, s.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, s.z - (t === lead ? 0 : 10), 0));
      // 顔ぶれの先頭から部隊の数だけが部隊長。残りは順に配る
      const all = foes(), rest = all.slice(n);
      M.items = [];
      M.groups = sites.map((site, g) => {
        const list = [all[g]].concat(rest.filter((t, i) => i % n === g)).filter(Boolean);
        list.forEach((t, i) => {
          const a = i / list.length * Math.PI * 2;
          place(t, site.x + Math.sin(a) * (i ? 18 : 0), site.z + Math.cos(a) * (i ? 18 : 0), Math.PI);
          t.home = t.pos.clone(); t.dorm = true; t.input.aim.set(t.pos.x, t.pos.y + 2, t.pos.z - 100);
        });
        if (list[0]) list[0].leader = true;
        return { list, awake: false, dropped: false };
      });
    } else if (kind === 'siege') {
      crew.forEach((t, i) => place(t, SIEGE.at[0] + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, SIEGE.at[1] - (t === lead ? 0 : 10), 0));
      M.waves = opt.waves.slice(); M.convoy = null; M.waveSec = opt.waveSec; M.batch = opt.batch; M.every = opt.every; M.heal = opt.heal; M.daily = opt.siege && opt.siege.daily || null; M.wave = 1; M.waveT = 0; M.nextAt = opt.every;
      // 1波目の敵だけを残し、後の波は出番まで外す（顔ぶれは波の順に並んでいる）
      // 列車は3両まとめて出すので、小分けの区切りに入れる
      const first = firstBatch(opt.waves[0].ids), all = foes(), later = all.slice(first.length); M.queue = opt.waves[0].ids.slice(first.length); M.outAt = 0; if (later.length) hold(later);
      M.guns = []; convoyStart();
      foes().filter(t => !t.convoy).forEach((t, i) => { if (!t.spec.rail) { const p = escortSpot(i) || gunSpot(t.id, i) || siegeSpot(t.id, i, 0); place(t, p.x, p.z, p.heading); } siegeOrder(t, i); });
    } else if (kind === 'horde') {
      const parts = chunks(foes(), HORDE.waves);
      M.later = parts.slice(1).map(hold); M.wave = 1;
      for (const t of foes()) { t.home = null; t.goalPoint = lead.pos; }      // 大群は自分を目指して押し寄せる
    } else if (kind === 'defend') {
      M.zone = Object.assign({}, DEF.zone); M.capture = 0; M.time = DEF.time; M.wave = 1; M.inside = 0;
      // 敵は3つに分ける。2つ目と3つ目はあとから北の端に来る
      const parts = chunks(foes(), 3);
      M.later = parts.slice(1).map(hold);
      for (const t of foes()) { t.home = null; t.goalPoint = new V3(M.zone.x, 0, M.zone.z); }
    } else if (kind === 'escort') {
      M.trucks = []; M.arrived = 0; M.lost = 0;
      // トラックの耐久: 敵のいちばん強い砲に3発まで耐え、4発でやられる（敵が近くても走り続けるので）
      TK.byId.truck.hp = Math.round(Math.max(...foes().filter(t => !t.spec.foe).map(t => t.spec.dmg)) * 3.5);
      for (let i = 0; i < 3; i++) {
        const z = -120 - i * 14, t = api.spawnAt('truck', 0, routeX(z), z, 0);
        t.convoy = true; t.ai.free = true; t.ai.face = 0; t.ai.near = 4; t.wp = 0; M.trucks.push(t);
      }
      // 待ち伏せ: 最初の組は道の両脇の陣地を守る。残りの2組は、車列が先へ進むと前から来る
      const parts = chunks(foes(), 3);
      parts[0].forEach((t, i) => {
        const z = 15 + (i % 2) * 30 + (rand() - 0.5) * 20, side = (i % 2 ? 1 : -1), x = routeX(z) + side * (70 + rand() * 40);
        place(t, x, z, side > 0 ? -Math.PI / 2 : Math.PI / 2); t.home = t.pos.clone();
      });
      M.wave = 1; M.later = parts.slice(1).map(hold);
    } else if (kind === 'recon') {
      M.points = [{ x: -95, z: 35 }, { x: 95, z: 70 }, { x: 0, z: 125 }].map(p => Object.assign(p, { r: 60, seen: 0, done: false }));
      // 旗が岩や建物の中に立つと見えなくなるので、空いている所へずらす
      for (const p of M.points) for (let i = 0; i < 40 && TK.world.blocked(p.x, p.z, 3); i++) { p.x += (rand() - 0.5) * 12; p.z += (rand() - 0.5) * 12; }
      const all = foes();
      all.forEach((t, i) => { const p = M.points[i % 3]; place(t, p.x + (rand() - 0.5) * 80, p.z + 45 + rand() * 35, Math.PI); t.home = t.pos.clone(); });
    } else if (kind === 'withdraw') {
      M.exit = { x: 0, z: -160, r: 30 };
      // 自分たちは中ほどから南へ。敵は北の端と両脇から追ってくる
      crew.forEach((t, i) => place(t, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, 85 + (t === lead ? 0 : 10), Math.PI));
      // 3両に1両は横から回り込んで退路をふさぎに来る
      foes().forEach((t, i) => { const flank = i % 3 === 2; place(t, flank ? (i % 2 ? 1 : -1) * 120 : (rand() - 0.5) * 120, flank ? -75 : 170, flank ? (i % 2 ? -1 : 1) * Math.PI / 2 : Math.PI); t.home = null; });
    }
    api.emit('mission', M);
    return M;
  }

  // 毎フレーム: 時間・拠点の取り合い・偵察・トラックの到着
  // 回復アイテム: 自分が触れると、生きている味方全員の耐久が戻る（掃討と40面）
  function pickups() {
    const takers = B.tanks.filter(t => !t.dead && (t === B.lead || t.human && t.team === 0));   // 隊長車と、通信プレイのゲスト
    for (let i = M.items.length - 1; i >= 0; i--) {
      const it = M.items[i];
      if (!takers.some(t => Math.hypot(t.pos.x - it.x, t.pos.z - it.z) <= SWEEP.pick)) continue;
      M.items.splice(i, 1);
      for (const c of B.tanks) if (c.team === 0 && !c.dead) c.hp = Math.min(c.spec.hp, c.hp + Math.round(c.spec.hp * SWEEP.heal));
      api.emit('objective', '回復アイテムを拾った　味方の耐久が戻った');
    }
  }

  // 仲間がやられたら、残りの割合のままラーテの最大耐久を下げる（大和と同じ）。添字は生き残りの両数
  const RATTE_HP = [0, 0.4, 0.6, 0.8, 1];
  function scaleBoss(t) {
    const n = B.tanks.filter(c => c.team === 0 && !c.dead && !c.gone).length + B.downed();   // 復活を待つ戦車は、やられたことにしない
    if (!n) return;
    if (M.crewN == null) { M.crewN = 4; M.bossHp = t.spec.hp; }              // 最初から4両未満なら、そのぶん下がった耐久で始まる
    if (n >= M.crewN) return;
    M.crewN = n;
    const max = Math.min(t.spec.hp, Math.round(M.bossHp * (RATTE_HP[n] || 1)));
    t.hp = t.hp / t.spec.hp * max; t.spec = Object.assign({}, t.spec, { hp: max, baseHp: t.spec.baseHp || M.bossHp }); t.scaled = true;   // 弾かれた弾の削りは元の耐久で数える
  }

  function update(dt) {
    if (M.kind === 'bridge' || M.kind === 'field') { if (B.state === 'fight') TK.scenario.update(dt); return; }
    if (isFront(M.kind)) { TK.front.update(dt); return; }
    if (M.kind === 'dora') { M.t += dt; TK.dora.update(dt); return; }
    if (M.kind === 'yamato') { M.t += dt; TK.landship.update(dt); return; }
    if (!M || B.state !== 'fight') return;
    M.t += dt;
    const lead = B.lead;
    if (M.kind === 'ratte' && !M.flag.dead) scaleBoss(M.flag);
    if (M.kind === 'defend') {
      if (M.wave < DEF.waves.length && M.t > DEF.waves[M.wave]) {
        const ids = M.later[M.wave - 1]; M.wave++;
        ids.forEach((id, i) => { const t = api.spawnAt(id, 1, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 22, 170, Math.PI); t.goalPoint = new V3(M.zone.x, 0, M.zone.z); });
        if (ids.length) api.emit('wave', M.wave, ids.length);
      }
      const enemyIn = foes().some(t => inZone(t, M.zone)), leadIn = B.heroes().some(h => inZone(h, M.zone));
      if (leadIn && M.t < M.time) M.inside += dt;
      if (enemyIn && !leadIn) M.capture = Math.min(1, M.capture + dt / DEF.capture);
      else if (leadIn) M.capture = Math.max(0, M.capture - dt / 30);
    } else if (M.kind === 'recon') {
      for (const p of M.points) if (!p.done && B.heroes().some(h => inZone(h, p) && sees(h, p))) { p.seen += dt; if (p.seen >= 3) { p.done = true; api.emit('objective', '偵察 ' + M.points.filter(q => q.done).length + '/2'); } }
    } else if (M.kind === 'flagship' || M.kind === 'capture') {
      // 眠っている固まりは、味方が近づくか、1両でも撃たれると、全員が動き出す
      const crew = B.tanks.filter(t => t.team === 0 && !t.dead);
      for (const g of M.groups) {
        if (g.awake || !g.list.some(t => t.lastHitAt !== undefined || crew.some(c => c.pos.distanceTo(t.pos) < WAKE))) continue;
        g.awake = true;
        for (const t of g.list) { t.dorm = false; if (t !== M.flag) t.home = null; }
        if (g.list.some(t => !t.dead)) api.emit('objective', g.list.includes(M.flag) ? '旗艦の部隊が動き出した' : '敵の部隊が動き出した');
      }
      // 固まりを1つ全滅させるごとに、生きている味方を修理する
      for (const g of M.groups) {
        if (g.cleared || !g.list.every(t => t.dead)) continue;
        g.cleared = true;
        for (const c of crew) c.hp = Math.min(c.spec.hp, c.hp + Math.round(c.spec.hp * 0.3));
        api.emit('objective', '敵の部隊を全滅　味方を修理した');
      }
      if (M.kind === 'capture') for (const p of M.points) {
        if (p.done || !B.heroes().some(h => inZone(h, p)) || foes().some(t => inZone(t, p))) { if (!p.done) p.hold = 0; continue; }
        p.hold += dt;
        if (p.hold >= 5) { p.done = true; api.emit('objective', '占領 ' + M.points.filter(q => q.done).length + '/3'); }
      }
    } else if (M.kind === 'battery' || M.kind === 'fortress') {
      const crew = B.tanks.filter(t => t.team === 0 && !t.dead), wake = M.kind === 'battery' ? BATTERY.wake : FORT.wake;
      for (const g of M.groups) {
        if (g.awake || !g.list.some(t => t.lastHitAt !== undefined || crew.some(c => c.pos.distanceTo(t.pos) < wake))) continue;
        g.awake = true;
        for (const t of g.list) t.dorm = false;
        api.emit('objective', M.kind === 'battery' ? '砲兵陣地が撃ち始めた' : '要塞の守りが動き出した');
      }
      if (M.kind === 'fortress') {
        // どの要塞砲を壊しても回復アイテム。艦砲塔は大きいので、少し離して置く
        for (const t of M.forts) if (t.dead && !t.dropped) { t.dropped = true; M.items.push({ x: t.pos.x, z: t.pos.z - (t.spec.naval ? 16 : 12) }); api.emit('objective', '要塞砲を撃破　回復アイテムが落ちた'); }
        pickups();
      }
    } else if (M.kind === 'sweep') {
      const crew = B.tanks.filter(t => t.team === 0 && !t.dead);
      for (const g of M.groups) {
        if (!g.awake && g.list.some(t => t.lastHitAt !== undefined || crew.some(c => c.pos.distanceTo(t.pos) < WAKE))) {
          g.awake = true;
          for (const t of g.list) { t.dorm = false; t.home = null; }
          api.emit('objective', '敵の部隊が動き出した');
        }
        const boss = g.list[0];
        if (boss && boss.dead && !g.dropped) { g.dropped = true; M.items.push({ x: boss.pos.x, z: boss.pos.z }); api.emit('objective', '部隊長を撃破　回復アイテムが落ちた'); }
      }
      pickups();
    } else if (M.kind === 'siege') {
      M.waveT += dt;
      if (foes().some(t => byPlayer(t.lastHitBy))) M.fought = true;
      const clear = !foes().some(t => !t.dead);
      if (M.queue.length && (M.waveT >= M.nextAt || (clear && M.waveT > SIEGE.gap))) release();
      convoyUpdate(dt);
      const driving = M.convoy && M.convoy.some(t => !t.counted);       // トラックの行方が決まるまで、次の波にしない
      // 巨大要塞砲の波は、3基とも壊せば、ほかの敵が残っていても終わる
      const razed = M.waves[M.wave - 1].kind === 'giant' && M.guns.length && M.guns.every(g => g.dead);
      // 親玉の面は、親玉を倒すまで終わらない（時間切れでは勝てない）
      const w0 = M.waves[M.wave - 1], boss = !!w0.boss && foes().some(t => t.id === w0.boss.id && !t.dead);
      const over = razed || !driving && !boss && !M.queue.length && (M.waveT >= waveEnd() || (M.waveT > SIEGE.gap && !foes().some(t => !t.dead)));
      if (over && M.wave < M.waves.length) {
        const w = M.waves[M.wave]; M.wave++; M.waveT = 0;
        for (const c of B.tanks) if (c.team === 0 && !c.dead) c.hp = Math.min(c.spec.hp, c.hp + Math.round(c.spec.hp * M.heal));
        if (M.daily) TK.daily.swap(B, M.daily);                 // 日替わり作戦: 波の前に全員が乗り換える
        M.queue = w.ids.slice(); convoyStart(); release();
        api.emit('objective', '第' + M.wave + '波: ' + w.name);
      } else if (over) M.done = true;
    } else if (M.kind === 'horde') {
      const left = foes().filter(t => !t.dead).length;
      if (foes().some(t => byPlayer(t.lastHitBy))) M.fought = true;     // 自分が一度も当てていなければ勝ちにならない（放置対策）
      if (M.wave < HORDE.waves && (M.t > HORDE.next[M.wave] || left <= 2)) {
        const ids = M.later[M.wave - 1]; M.wave++;
        ids.forEach((id, i) => { const t = api.spawnAt(id, 1, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 22, 170, Math.PI); t.goalPoint = lead.pos; });
        // 波の合間に、生きている味方を修理する
        for (const c of B.tanks) if (c.team === 0 && !c.dead) c.hp = Math.min(c.spec.hp, c.hp + Math.round(c.spec.hp * HORDE.heal));
        if (ids.length) api.emit('wave', M.wave, ids.length);
      }
    } else if (M.kind === 'escort') {
      const front = Math.max(...M.trucks.filter(t => !t.dead || t.arrived).map(t => t.arrived ? 200 : t.pos.z));
      if (M.wave <= ESC.gates.length && front > ESC.gates[M.wave - 1]) {
        const ids = M.later[M.wave - 1]; M.wave++;
        ids.forEach((id, i) => {
          // 車列の 160m 前（北の端まで）の道の脇に現れて、道へ寄せてくる
          const side = i % 2 ? 1 : -1, z = Math.min(185, front + 160 + api.rand() * 20), x = routeX(z) + side * (70 + api.rand() * 40 + Math.floor(i / 2) * 15);
          const t = api.spawnAt(id, 1, x, z, side > 0 ? -Math.PI / 2 : Math.PI / 2); t.goalPoint = new V3(routeX(z - 50), 0, z - 50);
        });
        if (ids.length) api.emit('wave', M.wave, ids.length);
      }
      // 道の上の残骸は時間がたつと片付く。仲間の結果の集計に使うので B.tanks からは抜かない
      for (const t of B.tanks) {
        if (!t.dead || t.gone || t === B.player || t === B.lead || t.human || Math.abs(t.pos.x - routeX(t.pos.z)) > ESC.lane) continue;
        if ((t.wreckT = (t.wreckT || 0) + dt) >= ESC.wreck) { t.gone = true; api.emit('remove', t); }
      }
      for (const t of M.trucks) if (!t.dead && !t.arrived && t.pos.z > 168) {
        t.arrived = true; M.arrived++; api.emit('objective', 'トラック到着 ' + M.arrived + '/3');
        t.dead = true; t.hidden = true; B.tanks.splice(B.tanks.indexOf(t), 1); api.emit('remove', t);
      }
      M.lost = M.trucks.filter(t => t.dead && !t.arrived).length;
    }
  }

  // 勝ち負け。null なら続ける
  function judge(alive) {
    const lead = B.lead;
    if (B.lives == null && lead && lead.dead) return { state: 'lose', reason: 'lead' };
    if (!alive[0]) return { state: 'lose', reason: '' };
    if (isFront(M.kind)) return TK.front.judge();
    const allDead = !alive[1];
    switch (M.kind) {
      case 'dora': return TK.dora.judge();
      case 'bridge': case 'field': return TK.scenario.judge();
      case 'yamato': return TK.landship.judge();
      case 'defend':
        if (M.capture >= 1) return { state: 'lose', reason: 'captured' };
        if (allDead && M.wave >= DEF.waves.length && B.heroes().some(h => inZone(h, M.zone)) && M.inside >= 30) return { state: 'win' };
        if (M.t >= M.time) return M.inside >= M.time * DEF.need ? { state: 'win' } : { state: 'lose', reason: 'absent' };
        return null;
      case 'escort':
        if (M.t > M.limit) return M.arrived >= 2 ? { state: 'win' } : { state: 'lose', reason: 'late' };   // 2台届いていれば、3台目を待つ間の時間切れは勝ち
        if (M.lost >= 2) return { state: 'lose', reason: 'convoy' };
        if (M.arrived >= 2 && M.arrived + M.lost >= 3) return { state: 'win' };
        if (M.arrived >= 2 && allDead && M.wave > ESC.gates.length) return { state: 'win' };
        return null;
      case 'recon':
        if (M.points.filter(p => p.done).length >= 2) return { state: 'win' };
        return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
      case 'siege':
        if (M.done) return M.fought || foes().some(t => byPlayer(t.lastHitBy)) ? { state: 'win' } : { state: 'lose', reason: 'idle' };
        return null;
      case 'horde':
        if (allDead && M.wave >= HORDE.waves) return M.fought || foes().some(t => byPlayer(t.lastHitBy)) ? { state: 'win' } : { state: 'lose', reason: 'idle' };
        return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
      case 'ratte':
      case 'flagship':
        if (M.flag.dead) return { state: 'win' };
        return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
      case 'battery':
      case 'fortress':
        if ((M.kind === 'battery' ? M.guns : M.navals).every(t => t.dead)) return { state: 'win' };
        return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
      case 'capture':
        if (M.points.every(p => p.done)) return { state: 'win' };
        return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
      case 'withdraw':
        if (M.t > M.limit) return { state: 'lose', reason: 'surrounded' };
        if (M.t > WD_OPEN && B.heroes().some(h => inZone(h, M.exit))) return { state: 'win' };
        return null;
      default:
        if (allDead) return { state: 'win' };
        return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
    }
  }

  // 画面の一行: いまの目標と進み具合
  function status() {
    if (!M) return '';
    if (isFront(M.kind)) return TK.front.status();
    const lead = B.lead;
    switch (M.kind) {
      case 'dora': return TK.dora.status();
      case 'bridge': case 'field': return TK.scenario.status();
      case 'yamato': return TK.landship.status();
      case 'defend': {
        const inside = B.heroes().some(h => inZone(h, M.zone));
        return '拠点防衛　残り ' + clock(M.time - M.t) + '　拠点にいた ' + Math.floor(M.inside) + '/' + M.time * DEF.need + '秒　奪われ度 ' + Math.round(M.capture * 100) + '%' + (inside ? '' : '　拠点（黄色の円）に入れ！');
      }
      case 'escort': return '車列護衛　残り ' + clock(M.limit - M.t) + '　到着 ' + M.arrived + '/3　失った ' + M.lost + '/3' + (M.trucks.some(t => t.waiting && !t.dead && !t.arrived) ? '　トラックが止まっている（近くの敵を倒すか、近くに戻れ）' : '');
      case 'recon': {
        const n = M.points.filter(p => p.done).length;
        return '偵察　残り ' + clock(M.limit - M.t) + '　' + n + '/2　青い円に入って旗を見ろ';
      }
      case 'siege': return '迎撃戦　第' + M.wave + '波/' + M.waves.length + '（' + M.waves[M.wave - 1].name + '）　' + (M.waves[M.wave - 1].boss && foes().some(t => t.id === M.waves[M.wave - 1].boss.id && !t.dead) ? '親玉を倒せ' : '残り ' + (M.queue.length ? '−' : clock(waveEnd() - M.waveT))) + '　敵 ' + foes().filter(t => !t.dead).length + ' 両' + (M.queue.length ? '（あと ' + M.queue.length + ' 両来る）' : '');
      case 'horde': return '大群　残り ' + clock(M.limit - M.t) + '　第' + M.wave + '波/' + HORDE.waves + '　敵を全滅させろ';
      case 'battery': return '砲兵陣地　残り ' + clock(M.limit - M.t) + '　自走砲・ロケット砲 ' + M.guns.filter(t => !t.dead).length + ' 両';
      case 'fortress': return '要塞攻略　残り ' + clock(M.limit - M.t) + '　艦砲塔の砲台 ' + M.navals.filter(t => !t.dead).length + ' 基' + (M.items.length ? '　回復アイテム（緑の＋）を拾える' : '');
      case 'sweep': {
        const live = foes().filter(t => !t.dead);
        return '掃討　残り ' + clock(M.limit - M.t) + '　敵 ' + live.length + ' 両' + (M.items.length ? '　回復アイテム（緑の＋）を拾える' : '');
      }
      case 'ratte': return 'ラーテ撃破　残り ' + clock(M.limit - M.t) + '　耐久 ' + Math.ceil(100 * M.flag.hp / M.flag.spec.hp) + '%';
      case 'flagship': return '旗艦撃破　残り ' + clock(M.limit - M.t) + '　旗艦まで ' + (lead ? Math.round(lead.pos.distanceTo(M.flag.pos)) : 0) + 'm';
      case 'capture': return '占領　残り ' + clock(M.limit - M.t) + '　' + M.points.filter(p => p.done).length + '/3' + (M.points.some(p => p.hold > 0 && !p.done) ? '　占領中…' : '　黄色の円の敵を追い出してとどまれ');
      case 'withdraw': return M.t < WD_OPEN ? '撤退戦　撤収の合図まで ' + clock(WD_OPEN - M.t) + '　敵を食い止めろ' : '撤退戦　残り ' + clock(M.limit - M.t) + '　南の味方陣地（緑の円）へ戻れ';
      default: return '殲滅　残り ' + clock(M.limit - M.t) + '　敵を全滅させろ';
    }
  }

  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // 輸送トラック: 道沿いに北へ。護衛（隊長車）が 70m より離れると止まって待つ
  function truckAI(t, dt) {
    const ai = t.ai, lead = B.lead;
    ai.target = null;
    if (t.team === 1) {                       // 迎撃戦の輸送部隊: 待たずに走り抜ける
      const z = t.pos.z + t.dir * 22, H = TK.world.HALF - 12;
      const front = M.convoy.find(o => o !== t && !o.dead && (o.pos.z - t.pos.z) * t.dir > 0 && o.pos.distanceTo(t.pos) < 13);
      if (front) ai.goal.copy(t.pos); else ai.goal.set(TK.world.pathX(z), 0, Math.max(-H, Math.min(H, z)));
      ai.face = t.heading; ai.pace = CONVOY.pace;
      api.steer(t, dt);
      return;
    }
    const ahead = t.pos.z + 22, x = routeX(ahead);
    // 護衛（自分）が離れすぎたとき、または敵がすぐ近くにいるときは止まって待つ
    t.waiting = !B.heroes().some(h => h.pos.distanceTo(t.pos) <= ESC.stopLead) || foes().some(o => !o.dead && o.pos.distanceTo(t.pos) < ESC.stopEnemy);
    // 前のトラックに近すぎるときも止まる
    const front = M.trucks.find(o => o !== t && !o.dead && !o.arrived && o.pos.z > t.pos.z && o.pos.distanceTo(t.pos) < 13);
    if (t.waiting || front) { ai.goal.copy(t.pos); ai.face = t.heading; }
    else { ai.goal.set(x, 0, Math.min(190, ahead)); ai.face = 0; }
    ai.pace = 0.8;
    api.steer(t, dt);
  }

  // 確認スクリプトで自分の車両も AI が動かすときの行き先（人が遊ぶときは使わない）
  function botGoal(t) {
    if (!M) return;
    if (isFront(M.kind)) return TK.front.botGoal(t);
    const ai = t.ai, set = (x, z) => ai.goal.set(x, 0, z);
    if (M.kind === 'bridge' || M.kind === 'field') { TK.scenario.botGoal(t); ai.free = true; return; }
    if (M.kind === 'defend') set(M.zone.x + (t.ai.side * 8), M.zone.z + 6);
    else if (M.kind === 'recon') { const p = M.points.find(q => !q.done); if (p) set(p.x, p.z); }
    else if (M.kind === 'capture' || M.kind === 'flagship' || M.kind === 'ratte') {
      // 占領は次の拠点へ。旗艦撃破は近い固まりから順に片づけて、奥の旗艦へ
      const near = (list) => list.sort((a, b) => t.pos.distanceTo(a.pos) - t.pos.distanceTo(b.pos))[0];
      if (M.kind === 'capture') { const p = M.points.find(q => !q.done); if (p) set(p.x, p.z); }
      else {
        const live = foes().filter(e => !e.dead && e !== M.flag), o = near(live.filter(e => !e.dorm)) || near(live.filter(e => Math.abs(e.pos.z - t.pos.z) < 500)) || M.flag, d = t.pos.distanceTo(o.pos), k = Math.max(0, (d - 40) / d);
        set(t.pos.x + (o.pos.x - t.pos.x) * k, t.pos.z + (o.pos.z - t.pos.z) * k);
      }
    }
    else if (M.kind === 'battery' || M.kind === 'fortress') {
      const near = list => list.sort((a, b) => t.pos.distanceTo(a.pos) - t.pos.distanceTo(b.pos))[0];
      const it = M.items && t.hp < t.spec.hp * 0.8 && M.items[0];
      const live = (M.kind === 'battery' ? M.guns : foes()).filter(e => !e.dead), shown = near(live.filter(e => sees(t, e.pos))), o = shown || near(live);
      if (it) set(it.x, it.z);
      else if (o) { const d = t.pos.distanceTo(o.pos), k = shown ? Math.max(0, (d - 110) / d) : 1; set(t.pos.x + (o.pos.x - t.pos.x) * k, t.pos.z + (o.pos.z - t.pos.z) * k); }
    }
    else if (M.kind === 'sweep') {
      const near = list => list.sort((a, b) => t.pos.distanceTo(a.pos) - t.pos.distanceTo(b.pos))[0];
      const it = t.hp < t.spec.hp * 0.8 && M.items[0];
      if (it) set(it.x, it.z);
      else { const live = foes().filter(e => !e.dead), o = near(live.filter(e => !e.dorm)) || near(live); if (o) { const d = t.pos.distanceTo(o.pos), k = Math.max(0, (d - 40) / d); set(t.pos.x + (o.pos.x - t.pos.x) * k, t.pos.z + (o.pos.z - t.pos.z) * k); } }
    }
    else if (M.kind === 'siege') {                              // 近い敵を追い、いなければ中央で待つ
      const o = foes().filter(e => !e.dead).sort((a, b) => t.pos.distanceTo(a.pos) - t.pos.distanceTo(b.pos))[0];
      const d = o ? t.pos.distanceTo(o.pos) : 0, k = o && d > 220 ? (d - 150) / d : 0;                 // 群れに突っ込まず、下がって構える
      if (k) set(t.pos.x + (o.pos.x - t.pos.x) * k, t.pos.z + (o.pos.z - t.pos.z) * k); else set(SIEGE.at[0] + t.ai.side * 8, SIEGE.at[1]);
    }
    else if (M.kind === 'horde') {                              // 南側で待ち構え、最後の数両は探しに行く
      const live = foes().filter(e => !e.dead), o = M.wave >= HORDE.waves && live.length <= 3 && live[0];
      if (o) set(o.pos.x, o.pos.z); else set(t.ai.side * 8, -120);
    }
    else if (M.kind === 'withdraw') { if (M.t >= WD_OPEN - 25) set(M.exit.x, M.exit.z); else return; }   // 合図の少し前までは戦う
    else if (M.kind === 'escort') {
      // 車列を止めそうな敵（トラックから 200m 以内）がいればそれへ向かい、いなければいちばん後ろのトラックの少し前を進む
      const live = M.trucks.filter(q => !q.dead && !q.arrived), lt = live.sort((a, b) => a.pos.z - b.pos.z)[0];   // いちばん後ろのトラック
      const threat = foes().filter(o => !o.dead && live.some(q => o.pos.distanceTo(q.pos) < 200)).sort((a, b) => a.pos.distanceTo(t.pos) - b.pos.distanceTo(t.pos))[0];
      if (threat) { const d = threat.pos.distanceTo(t.pos), k = Math.max(0, (d - 40) / d); set(t.pos.x + (threat.pos.x - t.pos.x) * k, t.pos.z + (threat.pos.z - t.pos.z) * k); }
      else if (lt) set(lt.pos.x + 16, lt.pos.z + 14);
    }
    if (M.kind !== 'destroy') { ai.free = true; ai.face = Math.atan2(ai.goal.x - t.pos.x, ai.goal.z - t.pos.z); }   // 敵が見えなくても目標へ動く
  }

  return { pickups, KINDS, halfFor, enemyCount, start, update, judge, status, truckAI, botGoal, get current() { return M; } };
})();
