// 戦車戦 - 待ち伏せ（突撃一辺倒にならないように）
//  敵の一部は進路沿いの茂みや建物の陰で待ち、こちらが近づくまで見えない。対戦車砲と地雷原も置く
//  間延びしないように:
//   ① 待ち伏せの敵は撃つと、8秒のあいだ姿とミニマップの位置が見える
//   ② 敵が残り3両以下になったら、隠れるのをやめてこちらへ来る
//   ③ 60秒撃ち合いがないと、隠れている敵の半分は位置を変え、残りは反撃に出る
//   ④ 置くのは進路（道）沿いと敵の陣地の手前だけ。マップの隅には置かない
//  使う面: キャンペーン11面からの殲滅と車列護衛（車列護衛は地雷なし）。START で決める（仮の境目）
//  画面には触らない（隠れている戦車は t.hidden、地雷原は B.ambush.fields を game.js とミニマップが読む）
window.TK = window.TK || {};

TK.ambush = (function () {
  const START = 10, KINDS = ['destroy', 'escort'];
  const SEE = 55, SHOW_SEC = 8, QUIET_SEC = 60, OUT_AT = 3, MINE_R = 3.2, MINE_DMG = 0.3;
  let B = null, api = null, A = null;

  const wanted = opt => !!(opt.campaign && opt.campaign.stage >= START && KINDS.includes(opt.mission || 'destroy') && !opt.noAmbush && !opt.vs);

  // ④ 待ち伏せの場所: 道から少し外れた、遮蔽物か木の近く。隅と自分の出撃地点の近くは避ける
  function spot(rand, W, zLo, zHi) {
    let best = null, bs = -1;
    for (let i = 0; i < 24; i++) {
      const z = zLo + rand() * (zHi - zLo), side = rand() < 0.5 ? -1 : 1;
      const x = Math.max(-W.HALF + 40, Math.min(W.HALF - 40, W.pathX(z) + side * (22 + rand() * 30)));
      if (W.blocked(x, z, 4) || (A && A.units.some(u => Math.hypot(u.pos.x - x, u.pos.z - z) < 35))) continue;   // 待ち伏せどうしは離す
      let sc = 0;                                                    // 近くに高い遮蔽物があるほど良い
      for (const o of W.obstacles) { const d = Math.hypot(o.x - x, o.z - z); if (!o.low && d < 18) sc += 18 - d; }
      sc += rand() * 4;
      if (sc > bs) { bs = sc; best = { x, z }; }
    }
    return best;
  }

  function start(b, opt, a) {
    B = b; api = a; B.ambush = null;
    if (!wanted(opt)) return;
    const W = TK.world, rand = api.rand, era = TK.byId[opt.tank].era;
    A = B.ambush = { units: [], fields: [], quietAt: 0, out: false };
    // 待ち伏せに回す敵: 普通の戦車から3割（1〜4両）
    const foes = B.tanks.filter(t => t.team === 1 && !t.dead && !t.spec.fixed && !t.spec.rail && !t.spec.arty && !t.spec.fly && t.spec.foe !== 'wheeled');
    const n = Math.max(1, Math.min(4, Math.round(foes.length * 0.3)));
    for (let i = 0; i < n && i < foes.length; i++) hide(foes[foes.length - 1 - i], spot(rand, W, -30, 110));
    // 対戦車砲（軽い要塞砲を小さな砲座として使う）: 11面から1門、26面から2門
    const gun = TK.FOE_TANKS.find(t => t.model === 'fort_l' && t.era === era);
    if (gun) for (let i = 0; i < (opt.campaign.stage >= 25 ? 2 : 1); i++) {
      const s = spot(rand, W, 20, 110); if (!s) continue;
      const t = api.spawnAt(gun.id, 1, s.x, s.z, Math.PI);
      t.spec = Object.assign({}, t.spec, { name: '対戦車砲', hp: Math.round(t.spec.hp * 0.6) }); t.hp = t.spec.hp;
      hide(t, s);
    }
    // 地雷原: 道の上に1〜2か所（車列護衛はトラックが通るので置かない）
    if ((opt.mission || 'destroy') === 'destroy') for (let i = 0; i < (opt.campaign.stage >= 25 ? 2 : 1); i++) {
      const z = -40 + rand() * 90, x = W.pathX(z), mines = [];
      for (let k = 0; k < 8; k++) mines.push({ x: x + (rand() - 0.5) * 18, z: z + (rand() - 0.5) * 18, live: true });
      A.fields.push({ x, z, r: 14, mines, known: false });
    }
  }
  function hide(t, s) {
    if (!t || !s) return;
    t.pos.set(s.x, TK.world.height(s.x, s.z), s.z);
    t.heading = Math.atan2(TK.world.pathX(s.z - 60) - s.x, -60);          // 南（こちらの来る方）の道へ向く
    t.home = t.pos.clone(); t.dorm = true; t.hidden = true;
    t.amb = { spot: { x: s.x, z: s.z }, showUntil: 0, free: false };
    t.input.aim.set(s.x + Math.sin(t.heading) * 100, t.pos.y + 2, s.z + Math.cos(t.heading) * 100);
    A.units.push(t);
  }
  // 自由になる（隠れるのをやめて普通の敵に戻る）
  function free(t) { t.amb.free = true; t.dorm = false; t.hidden = false; t.home = null; }

  function update(dt) {
    if (!B || !A || B.ambush !== A || B.state !== 'fight') return;
    const mine = B.tanks.filter(t => t.team === 0 && !t.dead);
    if (B.shells.some(s => !(s.from && s.from.spec.fly)) || B.arty.length) A.quietAt = B.time;
    // 地雷
    for (const f of A.fields) for (const m of f.mines) {
      if (!m.live) continue;
      const t = mine.find(o => !o.dead && Math.hypot(o.pos.x - m.x, o.pos.z - m.z) < MINE_R + o.radius * 0.5);
      if (!t) continue;
      m.live = false; f.known = true; t.v = 0;
      const at = new THREE.Vector3(m.x, TK.world.height(m.x, m.z), m.z);
      api.emit('impact', at, 'ground'); api.emit('impact', at.clone().setY(at.y + 1), 'pen');
      api.blast(t, { spec: { name: '地雷' }, pos: at, team: 1, isPlayer: false }, t.spec.hp * MINE_DMG, true);
      if (t.isPlayer) api.emit('objective', '地雷を踏んだ！　地雷原（赤い円）を避けろ');
    }
    // 待ち伏せの敵
    let left = 0;
    for (const t of B.tanks) if (t.team === 1 && !t.dead && !t.spec.rail && !t.spec.fly) left++;
    if (!A.out && left <= OUT_AT) {                                          // ② 残りわずか
      A.out = true;
      let any = false;
      for (const t of A.units) if (!t.dead && !t.amb.free && !t.spec.fixed) { free(t); any = true; }
      if (any) api.emit('objective', '隠れていた敵が出てきた');
    }
    if (B.time - A.quietAt > QUIET_SEC) {                                    // ③ 静かすぎる
      A.quietAt = B.time;
      let k = 0;
      for (const t of A.units) {
        if (t.dead || t.amb.free || t.spec.fixed) continue;
        if (k++ % 2) free(t);
        else { const s = spot(api.rand, TK.world, -60, 60); if (s) { t.amb.spot = s; t.home = new THREE.Vector3(s.x, 0, s.z); t.dorm = false; } }
      }
    }
    for (const t of A.units) {
      if (t.dead) { t.hidden = false; continue; }
      if (t.amb.free) continue;
      if (t.dorm && mine.some(o => o.pos.distanceTo(t.pos) < 210 && api.canSee(t, o))) t.dorm = false;   // こちらが見えたら撃ち始める
      if (t.reload > t.reloadMax - dt * 1.5) t.amb.showUntil = B.time + SHOW_SEC;                       // ① 撃ったらばれる
      t.hidden = B.time > t.amb.showUntil && !mine.some(o => o.pos.distanceTo(t.pos) < SEE && api.canSee(o, t));
    }
  }
  // 砲弾が落ちた所の地雷を吹き飛ばす。r は弾や爆風の届く半径
  function clear(x, z, r) {
    if (!B || !A || B.ambush !== A) return;
    for (const f of A.fields) for (const m of f.mines) {
      if (!m.live || Math.hypot(m.x - x, m.z - z) > r) continue;
      m.live = false;
      api.emit('burst', null, new THREE.Vector3(m.x, TK.world.height(m.x, m.z), m.z), 2.5);
    }
  }
  // 隠れている間は、その場で撃つ（行き先を待ち伏せの場所に固定する）
  function goal(t) { if (t.amb && !t.amb.free) { t.ai.goal.set(t.amb.spot.x, 0, t.amb.spot.z); t.ai.near = 4; } }

  return { start, update, goal, wanted, clear, START };
})();
