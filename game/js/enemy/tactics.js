// 戦車戦 - 指揮役の AI（防衛線・侵攻戦・陣取り戦）。勢力ごとに戦法を選び、各車の行き先（t.tac）と集中して狙う敵（t.focus）を決める
//  敵の勢力は難易度（達人ゲージ）が高いほど多くの戦法を使う。味方の勢力はいつも全部使う。部屋主だけが動かす
window.TK = window.TK || {};

TK.tactics = (function () {
  // 編成: 8両の役割。plays はその編成が好んで使う戦法
  const LINEUPS = [
    { name: '均衡', roles: ['tank', 'tank', 'tank', 'tank', 'tank', 'spg', 'rocket', 'wheeled'], plays: ['push', 'split', 'barrage', 'pincer'] },
    { name: '重装楔', roles: ['heavy', 'heavy', 'heavy', 'heavy', 'heavy', 'tank', 'spg', 'gun'], plays: ['push', 'barrage', 'feint'] },
    { name: '装輪急襲', roles: ['wheeled', 'wheeled', 'wheeled', 'wheeled', 'wheeled', 'tank', 'tank', 'gun'], plays: ['infiltrate', 'pincer', 'split', 'feint'] },
    { name: '砲兵主体', roles: ['spg', 'spg', 'spg', 'rocket', 'heavy', 'heavy', 'tank', 'tank'], plays: ['barrage', 'push'] },
    { name: 'ロケット強襲', roles: ['rocket', 'rocket', 'wheeled', 'wheeled', 'tank', 'tank', 'tank', 'heavy'], plays: ['barrage', 'infiltrate', 'push'] },
    { name: '対空混成', roles: ['gun', 'gun', 'gun', 'tank', 'tank', 'heavy', 'spg', 'wheeled'], plays: ['push', 'split', 'pincer'] },
    { name: '超重戦車隊', roles: ['giant', 'heavy', 'heavy', 'tank', 'tank', 'gun', 'spg', 'rocket'], plays: ['push', 'barrage', 'infiltrate'] },
    { name: '快速分散', roles: ['wheeled', 'wheeled', 'tank', 'tank', 'tank', 'tank', 'rocket', 'spg'], plays: ['split', 'feint', 'infiltrate', 'pincer'] }
  ];
  const PLAY_NAME = { push: '一点突破', split: '二正面', barrage: '砲撃してから突入', pincer: '挟み撃ち', infiltrate: '裏取り', feint: '陽動', defend: '防御' };
  // この難易度で使える戦法
  const unlocked = g => ['push', 'split'].concat(g >= 150 ? ['barrage', 'defend'] : [], g >= 350 ? ['pincer', 'infiltrate'] : [], g >= 550 ? ['feint'] : []);

  // 敵の8両。g は達人ゲージ、rand は乱数
  function lineup(g, rand) {
    const L = Math.min(400, g), era = L >= 260 ? 'modern' : L >= 120 ? 'cold' : 'ww2', pick = list => list[Math.floor(rand() * list.length)];
    const plain = TK.TANKS.filter(t => t.era === era && !t.proto && !t.stock && !t.hist && !t.arty && !t.fly && t.id !== 'maus').sort((a, b) => TK.CAMPAIGN.power(a) - TK.CAMPAIGN.power(b));
    const foes = f => TK.FOE_TANKS.filter(t => t.foe === f && t.era === era);
    const comp = pick(LINEUPS);
    const one = role => {
      if (role === 'heavy') return pick(plain.slice(Math.floor(plain.length * (0.4 + 0.3 * L / 400)))).id;
      if (role === 'gun') { const list = TK.TANKS.concat(TK.FOE_TANKS).filter(t => t.rapid && !t.stock && !t.proto && !t.fly && !t.fixed && (era === 'ww2' ? t.era !== 'modern' : t.era === era)); if (list.length) return pick(list).id; }
      if (role === 'giant') return L >= 200 ? 'musashi_e' : 'oi';
      const list = role === 'spg' || role === 'rocket' || role === 'wheeled' ? foes(role) : [];
      return list.length ? pick(list).id : TK.siege.tankFor(L, rand);
    };
    return { name: comp.name, plays: comp.plays, ids: comp.roles.map(one) };
  }

  let B = null, M = null, state = null, rand = Math.random;
  function start(b, mission, gauge, plays, r) {
    B = b; M = mission; rand = r;
    state = [0, 1].map(team => ({ team, g: team ? gauge : 1000, plays: team ? plays : null, play: null, until: 0, next: 0, since: 0, goals: [], focus: null }));
    for (const t of B.tanks) { t.tac = null; t.focus = null; }
  }

  // 指揮役が動かす車両。味方の「集合」はその人について行く。侵攻戦の「防衛」は、その場で待つ
  const orderOf = () => B.order;                     // 命令は部屋主（自分）だけが出し、味方の AI 全員に届く
  const members = team => B.tanks.filter(t => t.team === team && !t.dead && !t.gone && t.ai && !t.dorm && !t.hq && !t.spec.fixed && !t.spec.boomer && !t.spec.fly &&
    (team === 1 || t.squad && orderOf(t) !== 'follow' && !(orderOf(t) === 'hold' && M.kind === 'assault')));
  // 味方の車種（人の乗る車両も数える）
  const roleOf = t => t.spec.arty ? 'arty' : t.spec.rapid ? 'gun' : t.spec.wheels ? 'wheel' : t.spec.ton >= 55 ? 'heavy' : 'tank';
  // 味方の戦法は、こちらの編成と戦況から決める
  function bestPlay(S) {
    const n = { arty: 0, gun: 0, wheel: 0, heavy: 0, tank: 0 };
    for (const t of B.tanks) if (t.team === S.team && !t.dead) n[roleOf(t)]++;
    if (M.kind === 'zone') {
      const held = M.points.filter(p => p.owner === S.team).length;
      if (held > M.points.length / 2) return 'defend';                          // 勝っている間は守る
    }
    if (n.arty >= 2) return 'barrage';                                           // 砲があれば、撃ち込んでから突入
    if (n.wheel >= 2) return rand() < 0.5 ? 'infiltrate' : 'pincer';             // 足があれば、裏や横へ
    if (n.heavy >= 4) return 'push';                                             // 重装なら固まって押す
    return M.kind === 'zone' && rand() < 0.6 ? 'split' : 'pincer';
  }
  const foesOf = team => B.tanks.filter(o => o.team !== team && !o.dead && !o.gone && !o.hidden && !o.dorm);
  const near = (list, p, r) => list.filter(t => Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < r).length;
  const home = team => ({ x: 0, z: (team ? 1 : -1) * TK.world.HALF * 0.84 });

  // 取りに行く（守る）場所。任務ごとに違う
  function objectives(team) {
    const foes = foesOf(team);
    if (M.kind === 'zone') {
      const want = M.points.filter(p => p.owner !== team);
      // 味方は、人がもう向かっている地点は任せて、ほかを優先する
      const men = team ? [] : B.tanks.filter(t => t.team === 0 && !t.dead && t.human);
      return (want.length ? want : M.points).slice().sort((a, b) => near(foes, a, 60) - near(foes, b, 60) + (near(men, a, 90) - near(men, b, 90)) * 2 + (rand() - 0.5));
    }
    if (M.kind === 'hold') {
      if (team) return [{ x: 0, z: 0 }];
      // 味方は拠点の外周で、敵の多い側へ寄る
      return [{ x: 0, z: 18 }, { x: 18, z: 0 }, { x: -18, z: 0 }, { x: 0, z: -18 }].sort((a, b) => near(foes, { x: b.x * 6, z: b.z * 6 }, 120) - near(foes, { x: a.x * 6, z: a.z * 6 }, 120));
    }
    const hq = M.hqs.filter(h => !h.dead);
    if (!hq.length) return [home(team)];
    const h = hq[0].pos;
    return team ? [{ x: -35, z: h.z - 30 }, { x: 35, z: h.z - 30 }] : [{ x: -20, z: h.z - 45 }, { x: 20, z: h.z - 45 }];
  }
  function choose(S) {
    const goals = objectives(S.team), ours = M.kind === 'zone' && M.points.filter(p => p.owner === S.team).length > M.points.length / 2;
    let list = S.team ? unlocked(S.g) : [bestPlay(S)];
    if (S.plays) { const like = list.filter(k => S.plays.includes(k)); if (like.length && rand() < 0.75) list = like; }
    if (M.kind !== 'zone') list = list.filter(k => k !== 'defend');
    if (M.kind === 'hold' && !S.team) { S.play = 'defend'; S.goals = goals; S.since = B.time; S.until = B.time + 30; return; }   // 防衛線の味方は拠点の中で守る
    S.play = S.team && ours && S.g >= 150 && rand() < 0.6 ? 'defend' : list[Math.floor(rand() * list.length)];
    S.goals = S.play === 'defend' ? M.points.filter(p => p.owner === S.team) : goals;
    if (!S.goals.length) S.goals = goals;
    S.since = B.time;
    // 難易度が高いほど、戦法を早く切り替える
    S.until = B.time + 45 - Math.min(20, S.g / 40) + rand() * 10;
  }
  // 集中して狙う敵: 見通せる中で、自走砲・弱った敵・目標のそばの敵を先に
  function pickFocus(S, mine) {
    const p = S.goals[0];
    let best = null, top = -1;
    for (const o of foesOf(S.team)) {
      if (o.hq) continue;
      const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
      let sc = 1 / (1 + d / 80) * (o.spec.arty ? 1.8 : 1) * (1.6 - o.hp / o.spec.hp);
      if (o === S.focus) sc *= 1.3;
      sc *= 1 + near(mine, o.pos, 150) * 0.3;
      if (sc > top) { top = sc; best = o; }
    }
    return best;
  }
  const spread = (p, i, r) => ({ x: p.x + Math.sin(i * 2.4) * r, z: p.z + Math.cos(i * 2.4) * r });
  // p の手前（自分の側）に d だけ離れた待機場所
  function stage(S, p, d) {
    const h = home(S.team), dx = h.x - p.x, dz = h.z - p.z, len = Math.hypot(dx, dz) || 1, k = Math.min(d, len * 0.8) / len;
    return { x: p.x + dx * k, z: p.z + dz * k };
  }
  // p へ横から回り込む中継点。通り過ぎた車両は、そのまま p へ向かう
  function flank(t, p, side) {
    const H = TK.world.HALF, wx = side * H * (M.kind === 'assault' ? 0.22 : 0.72), wz = p.z + (home(t.team).z > p.z ? 1 : -1) * 20;
    if (t.flankAt === t.team + ':' + side + ':' + Math.round(p.x) + ':' + Math.round(p.z)) return p;
    if (Math.hypot(t.pos.x - wx, t.pos.z - wz) < 35) { t.flankAt = t.team + ':' + side + ':' + Math.round(p.x) + ':' + Math.round(p.z); return p; }
    return { x: wx, z: wz };
  }

  function command(S) {
    const mine = members(S.team);
    if (!mine.length) return;
    if (B.time >= S.until || !S.play || S.play !== 'defend' && M.kind === 'zone' && S.goals.every(p => p.owner === S.team)) choose(S);
    // 目標は任務の進み（落とした司令部など）で古くなるので、選び直す
    else if (M.kind !== 'zone') S.goals = objectives(S.team);
    S.focus = S.g >= 100 ? pickFocus(S, mine) : null;
    const age = B.time - S.since, [a, b = a] = S.goals, inZone = M.kind === 'hold' && !S.team;
    // 「防衛」を命じた車両は、持っている地点（拠点）を守る
    const guard = S.team ? [] : mine.filter(t => orderOf(t) === 'hold');
    if (guard.length) {
      const own = M.kind === 'zone' ? M.points.filter(p => p.owner === S.team) : [];
      const at = own.length ? own : M.kind === 'zone' ? [home(S.team)] : [{ x: 0, z: 0 }];
      guard.forEach((t, i) => { t.tac = spread(at[i % at.length], i, M.kind === 'zone' ? 16 : 20); });
    }
    const free = mine.filter(t => !guard.includes(t));
    const arty = free.filter(t => t.spec.arty), rest = free.filter(t => !t.spec.arty).sort((x, y) => y.spec.speed - x.spec.speed);
    // 味方: 自走砲に乗る人がいれば、速くない1両が護衛につく
    const gunner = !S.team && B.tanks.find(t => t.team === 0 && !t.dead && t.human && t.spec.arty);
    const escort = gunner && rest.length > 2 ? rest.pop() : null;
    if (escort) escort.tac = spread({ x: gunner.pos.x, z: gunner.pos.z + 18 }, 0, 6);
    for (const t of mine) t.focus = S.focus;
    arty.forEach((t, i) => { t.tac = spread(inZone ? { x: 0, z: -20 } : stage(S, a, 150), i, inZone ? 12 : 24); });
    rest.forEach((t, i) => {
      let p = a, r = 14;
      if (S.play === 'split') p = i % 2 ? b : a;
      else if (S.play === 'defend') { p = S.goals[i % S.goals.length]; r = inZone ? 9 : 20; }
      else if (S.play === 'barrage') { if (age < 16 && arty.length) { p = stage(S, a, 95); r = 30; } }
      else if (S.play === 'pincer') {
        if (i % 2) p = flank(t, a, i % 4 === 1 ? 1 : -1);
        else if (age < 14) p = stage(S, a, 80);                  // 正面の組は、回り込む組を待つ
      } else if (S.play === 'infiltrate') {
        if (i < 3) {                                            // 速い車両が裏へ: 相手の陣地に近い地点へ
          const h = home(1 - S.team), rear = M.kind === 'zone' ? M.points.slice().sort((x, y) => Math.abs(x.z - h.z) - Math.abs(y.z - h.z))[0] : { x: a.x, z: a.z + (h.z > a.z ? 45 : -45) };
          p = flank(t, rear, S.team ? 1 : -1);
        }
      } else if (S.play === 'feint') p = i < 2 ? a : age < 14 ? stage(S, b, 110) : b;
      t.tac = spread(p, i, r);
    });
  }

  // 命令が変わったら、すぐ考え直す
  function redo() { if (state) state[0].next = 0, state[0].until = 0; }
  function update() {
    if (!state) return;
    for (const S of state) {
      if (B.time < S.next) continue;
      S.next = B.time + (S.team && S.g < 150 ? 4 : 2);
      // 指揮から外れた車両（命令が変わった仲間など）は、自分の判断に戻す
      for (const t of B.tanks) if (t.team === S.team) { t.tac = null; t.focus = null; }
      command(S);
    }
  }
  const playOf = team => state && state[team].play ? PLAY_NAME[state[team].play] : '';

  return { LINEUPS, lineup, start, update, redo, playOf };
})();
