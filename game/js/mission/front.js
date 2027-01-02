// 戦車戦 - 防衛線（hold）・侵攻戦（assault）・陣取り戦（zone）。迎撃戦の画面から出る。達人ゲージはモードごとに別（1000まで）
//  味方は8両（人・自分の仲間・共通で育つ追加の AI）。敵の数は400で頭打ちにして、その先は勲章相当の強化と指揮役の AI で強くする
//  防衛線: 南の奥の味方の司令部を守る。外側から3重の防衛線（壁・門・砲台）があり、北から敵の波が侵入路を通って来る。5波を守り切れば勝ち、司令部を壊されたら負け
//  陣取り戦: 3か所か5か所の地点を取り合う。過半数を90秒持ち続けるか、12分後のポイントで決まる。何度でも復活する
//  侵攻戦: 縦長の戦場で、司令部を4つ壊す（チェックポイント3つと最奥）。人が3回やられたら終わり
//  毎フレームの進行（update）は部屋主だけ。壁と最初の敵は start で作るので、通信のゲストも同じになる
window.TK = window.TK || {};

// 司令部: 撃たない目標。諸元は要塞砲（重）を借り、見た目は専用の形（render/scripts/t_hq.py。管制塔・回るレーダー・通信塔）
//  大きさ（幅12.8・奥行14・甲板2.6）は前に借りていた要塞砲（重）の2倍と同じなので、当たり判定とシールドの大きさは変わらない
(function () {
  const base = TK.byId.fort_h_m;
  TK.byId.hq = Object.assign({}, base, { id: 'hq', name: '作戦司令部', hp: 1600, model: TK.FAR && TK.FAR.hq ? 'hq' : base.model, scale: TK.FAR && TK.FAR.hq ? undefined : base.scale });
  if (TK.SPECS.fort_h_m) TK.SPECS.hq = TK.SPECS.fort_h_m;
})();

TK.front = (function () {
  const V3 = THREE.Vector3;
  const KINDS = {
    hold: { name: '防衛線', short: '司令部を守り切れ', goal: '南の奥の司令部を5波守り切れば勝ち。防衛線は3重で、外側から破られていく。復活は隊全体で15回まで' },
    assault: { name: '侵攻戦', short: '敵の司令部を4つ壊せ', goal: '敵の司令部を4つ（途中の3つと最奥）壊せ。3回やられたら終わり' },
    zone: { name: '陣取り戦', short: '地点の過半数を持ち続けろ', goal: '地点の過半数を1分半持ち続けた側の勝ち。決まらなければ5分後のポイントで決まる。何度でも復活する' },
    beacon: { name: 'ビーコン戦', short: 'ビーコンを敵陣の奥へ運べ', goal: '中央のビーコンを拾って敵陣の奥の目印まで運んだ側の勝ち。5分たったら、深くまで運んだ側の勝ち。何度でも復活する' },
    core: { name: '司令部戦', short: 'シールドを割って敵の司令部を撃て', goal: '敵の司令部のシールドを割ると、20秒だけ司令部を撃てる。司令部の耐久を削り切ればその場で勝ち。5分たったら与えたダメージが多い側の勝ち。何度でも復活する' },
    dm: { name: 'デスマッチ', short: '時間内に多く倒した側の勝ち', goal: '5分で敵を多く倒した側の勝ち（先に40両でノックアウト）。同数なら次の1両で決着。何度でも復活する' },
    train: { name: '装甲列車戦', short: '列車を敵陣の奥まで走らせろ', goal: '装甲列車に乗ると敵陣へ向かって走る。敵陣の端まで走らせた側の勝ち。5分たったら、突破した関門の多い側（同じなら深く進んだ側）の勝ち。何度でも復活する' }
  };
  const DM = { limit: 300, ko: 40 };         // 5分。先に ko 両撃破した側は、その場で勝ち
  // 8人戦の共通の規則: 復活直後の保護の秒数、敵の本拠地（半分の幅の base より奥）には入れない、切れた履帯は repair 秒で直る
  const SAFE = 5, BASE = 0.78, REPAIR = 20, WRECK = 30;      // WRECK: 防衛線・侵攻戦の残骸が残る秒数
  // at は司令部の位置（半分の幅を1）。shieldSec は両軍の平均の火力の何秒分をシールドにするか。open は撃てる秒数、grace は割れた直後の無効時間
  // arty は曲射の倍率、cap は1発で司令部に入る量の上限（シールドに対する割合）
  const CORE = { at: 0.5, shieldSec: 6, open: 20, grace: 1, arty: 1.2, cap: 0.15, rest: 12, heal: 0.015, ko: 4 };      // rest 秒撃たれなければ、シールドは毎秒 heal（量との比）ずつ戻る
  // ko: 司令部の耐久はシールドの量の ko 倍。露出中に撃ち込んだ分が耐久に届いたら、その場でノックアウト
  // シールドの丸屋根の半径。mission_view が描く半球と同じ大きさで、張っている間は敵の弾が丸屋根に当たった所で司令部に当たる（combat.js の domeHit）
  const DOME = 14;
  // ゴールは自分の出撃位置（0.84）より手前。carry は運んでいる車両の速さ、back は放置されたビーコンが中央へ戻る秒数
  const BEACON = { goal: 0.7, goalR: 16, pickR: 9, carry: 0.55, back: 20, open: 25 };
  const ZONE = { r: 26, take: 12, keep: 90, limit: 300, base: 0.84, revive: 8, kill: 10, half: 220 };
  // 侵攻戦の配置: 門の x・門の幅・遮蔽物 [x, 司令部からの z, 半幅, 半奥行]（左右対称）
  const LAYOUTS = [
    { gates: [-55, 55], gate: 46, cover: [[38, -75, 9, 2], [75, -40, 2, 9]] },
    { gates: [0], gate: 64, cover: [[22, -80, 6, 2], [58, -62, 12, 2], [84, -32, 2, 12], [30, -34, 2, 6]] },
    { gates: [-72, 0, 72], gate: 30, cover: [[36, -70, 2, 14], [72, -96, 8, 2], [96, -40, 6, 6]] }
  ];
  // 防衛線の地図（縦に奥行きのある戦場）。敵は北の端（spawnZ）から3本の侵入路（lanes、仕切りの壁は x=±divider）を通って来る
  //  lines: 外側から順の防衛線。z・門の x・門の幅。それぞれの門の横に味方の砲台（要塞砲大）。最後の線は司令部を囲む壁（ring は半分の幅）
  //  防衛線は、その線の砲台が全部壊されるか、敵に内側へ入り込まれ続けると（突破のゲージが breach 秒分たまる）破られ、次の線へ下がる（復活 +bonus）
  const HOLD = { half: 340, wide: 230, lives: 15, bonus: 3, waves: 5, tiers: [1, 3, 5, 8, 10], waveSec: 75, lastSec: 150, batch: 4, every: 5, heal: 0.3, fixed: 4, breach: 30,
    hq: { x: 0, z: -250 }, hqHp: 3000, burst: 0.1, near: 90, lanes: [-150, 0, 150], divider: 74, spawnZ: 310,
    lines: [{ z: 95, gates: [-150, 0, 150], gate: 34 }, { z: -45, gates: [-90, 90], gate: 34 }, { z: -195, gates: [0], gate: 32, ring: 56 }] };
  const ASSAULT = { half: 400, wide: 110, start: -372, hq: [-185, -15, 170, 345], walls: [-290, -105, 60, 250], gate: 46, gates: [-55, 55], wake: 110, drop: 0.22, items: 6, hqHp: 720 };      // hqHp: 戦車3両分。難易度では増やさない
  const tier = () => HOLD.tiers[M.wave - 1] || M.wave;
  const SPECIAL = ['heli', 'goliath', 'panjan', 'long', 'fort', 'naval'], GIANTS = ['oi', 'musashi_e', 'ratte'];
  // 始めに形を読んでおく車両（戦車はいつも読み込み済みのものを使う）
  const POOL = ['mi24', 'ah1', 'ah64', 'ka52', 'ec665', 'mi28', 'a129', 'goliath', 'panjan', 'zu23', 'fort_n', 'oi', 'musashi_e', 'ratte', 'hq'];

  let B = null, api = null, M = null;
  const duel = kind => kind === 'zone' || kind === 'beacon' || kind === 'core' || kind === 'dm' || kind === 'train';          // 8対8の戦い
  const mapsOf = kind => kind === 'train' ? TK.TRAIN_MAPS : kind === 'beacon' ? TK.BEACON_MAPS : kind === 'core' ? TK.CORE_MAPS : TK.ZONE_MAPS;
  const halfFor = (kind, opt) => kind === 'hold' ? HOLD.half : kind === 'assault' ? ASSAULT.half
    : (mapsOf(kind).find(m => opt && opt.front && m.id === opt.front.map) || {}).half || ZONE.half;
  const friends = () => B.tanks.filter(t => t.team === 0 && !t.hq && !t.post);      // 味方の司令部と防衛線の砲台は数えない
  const foes = () => B.tanks.filter(t => t.team === 1 && !t.hq);
  const pick = list => list[Math.floor(api.rand() * list.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 敵の両数は、味方4両を超える分の半分だけ増やす
  const scale = () => clamp((friends().length + 4) / 8, 1, 1.5);
  // 敵の強化（勲章で改造した戦車と同じ計算）。ゲージ50から20ごとに1段
  const foeMod = () => { if (TK.evenMatch) return null; const n = Math.round(Math.max(0, Math.min(400, M.gz) - 50) / 15 + Math.max(0, M.gz - 400) / 8); return n ? { reload: n, power: n, armor: n, speed: Math.round(n / 2) } : null; };
  const suffix = g => g >= 260 ? '_m' : g >= 120 ? '_c' : '';
  const eraOf = g => g >= 260 ? 'modern' : g >= 120 ? 'cold' : 'ww2';

  function spawn(id, x, z, heading) {
    const W = TK.world, H = W.HALF - 12, r = Math.max(4, TK.byId[id].L ? TK.byId[id].L / 2 : 4);
    let px = clamp(x, -(W.WIDE - 12), W.WIDE - 12), pz = clamp(z, -H, H);
    if (W.blocked(px, pz, r)) [px, pz] = W.freeSpot(px, pz, r, (a, b) => !B.tanks.some(o => Math.hypot(o.pos.x - a, o.pos.z - b) < r + o.radius));
    const t = api.spawnAt(id, 1, px, pz, heading);
    if (id === 'musashi_e') { const b = TK.siege.bossStats(M.g); t.spec = Object.assign({}, t.spec, b); t.hp = b.hp; t.reloadMax = b.reload; }
    const mod = M.pure ? null : foeMod();
    if (mod) { api.modify(t, mod); t.reloadMax = t.spec.reload; }
    if (M.gz >= 100 && !TK.evenMatch) t.skill = TK.CAMPAIGN.skill(Math.min(20, 1 + Math.round(M.gz / 55)));      // 照準と反応の腕も上がる
    TK.ace.assign(t, TK.ace.enemyRank(M.gz));
    return t;
  }
  function wallLine(z, x0, x1, gates, gate, h) {
    const edges = [x0].concat(...gates.map(x => [x - gate / 2, x + gate / 2]), [x1]);
    for (let e = 0; e < edges.length; e += 2) {
      const len = edges[e + 1] - edges[e];
      if (len < 2) continue;
      const k = Math.ceil(len / 16);
      for (let i = 0; i < k; i++) M.walls.push(TK.world.addCover({ x: edges[e] + (i + 0.5) * len / k, z, hx: len / k / 2, hz: 2.5, h }));
    }
  }
  function block(x, z, hx, hz, h) { M.walls.push(TK.world.addCover({ x, z, hx, hz, h })); }
  // 防衛線・侵攻戦の川（戦場の設定の rivers）: 橋のほかは通れない（弾と視線は通る）。水面と橋は mission_view が描く
  function rivers(stage, X) {
    M.rivers = ((TK.STAGES[stage] || {}).rivers || []).map(R => {
      const edges = [-X].concat(...R.bridges.map(x => [x - R.bw, x + R.bw]), X);
      for (let e = 0; e < edges.length; e += 2) if (edges[e + 1] - edges[e] > 1) TK.world.addCover({ x: (edges[e] + edges[e + 1]) / 2, z: R.z, hx: (edges[e + 1] - edges[e]) / 2, hz: R.half - 2, h: 0.1, moveOnly: true });
      return { z: R.z, half: R.half, edges };
    });
  }
  function put(t, x, z, heading) {
    const W = TK.world, r = Math.max(3, t.radius);
    if (W.blocked(x, z, r)) [x, z] = W.freeSpot(x, z, r, (a, b) => !B.tanks.some(o => o !== t && Math.hypot(o.pos.x - a, o.pos.z - b) < r + o.radius));
    t.pos.set(x, W.height(x, z), z); t.heading = heading; t.v = 0; t.home0 = { x, z, h: heading };
    if (t.ai) t.ai.last.set(x, 0, z);
    api.orient(t);
  }

  // 旗やゴールが岩に重なるときは、近くの空いた所へ寄せる
  function clearSpot(x, z, r) {
    for (let i = 1; i <= 24 && TK.world.blocked(x, z, r); i++) { const a = i * 2.4, d = 3 + i; if (!TK.world.blocked(x + Math.sin(a) * d, z + Math.cos(a) * d, r)) return { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d }; }
    return { x, z };
  }
  function start(b, a, mission, opt) {
    B = b; api = a; M = mission;
    const g = Math.min(400, opt.front.gauge), crew = friends();
    M.pure = !!opt.front.pure; M.g = g; M.gz = opt.front.gauge; M.walls = []; M.items = []; M.fought = false;
    if (B.player) B.player.human = true;                           // 一人で遊ぶときも、復活の対象にする
    if (TK.evenMatch) for (const t of crew) { t.skill = null; t.level = 0; }      // 調整の試合（ai-loop/tune.py）: 敵味方どちらにも補正を掛けない
    for (const t of crew) t.smart = true;
    for (const t of crew) if (t.ai) TK.ace.assign(t, TK.ace.allyRank(t.level || 1));
    B.order = 'auto';                                            // 始めは指揮役の AI に任せる                          // 味方の AI は、ここでは賢い方の動きをする
    if (M.kind === 'hold') {
      const Q = HOLD.hq, X = HOLD.wide, R = HOLD.lines[2].ring;
      M.zone = { x: Q.x, z: Q.z, r: 18 }; M.hqPos = { x: Q.x, z: Q.z }; M.capture = 0; M.threat = 0; M.wave = 0; M.waveT = 0; M.queue = []; M.nextAt = 0; M.done = 0; M.cleared = false;
      M.lives = HOLD.lives; M.foeSide = 1;      // 復活は隊全体で共有。敵は北（z の大きい側）から来る
      B.endless = true; B.lives = 0;
      TK.world.setWide(X);
      for (const x of [-X - 3, X + 3]) for (let z = -HOLD.half; z < HOLD.half; z += 20) block(x, z + 10, 3, 10, 7);      // 横の壁
      // 侵入路の仕切り（外側の防衛線より北）
      for (const x of [-HOLD.divider, HOLD.divider]) for (let z = HOLD.lines[0].z + 20; z < HOLD.spawnZ - 20; z += 20) block(x, z + 10, 2.5, 10, 6);
      // 第1・第2防衛線: 横いっぱいの壁と門
      for (const L of HOLD.lines.slice(0, 2)) wallLine(L.z, -X, X, L.gates, L.gate, 5);
      // 第3防衛線: 司令部を囲む壁（北に門が1つ）。南と横の壁の前には鉄条網を置かない
      const L3 = HOLD.lines[2];
      wallLine(L3.z, -R, R, L3.gates, L3.gate, 5);
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) M.walls.push(TK.world.addCover({ x: s * R, z: Q.z + R - (i + 0.5) * R * 2 / 6, hx: 2.5, hz: R / 6, h: 5, bare: true }));
      for (let i = 0; i < 7; i++) M.walls.push(TK.world.addCover({ x: -R + (i + 0.5) * R * 2 / 7, z: Q.z - R, hx: R / 7, hz: 2.5, h: 5, bare: true }));
      // 線と線の間の遮蔽（味方が身を隠す低い壁）
      const dry = z => !((TK.STAGES[opt.stage] || {}).rivers || []).some(R => Math.abs(z - R.z) < R.half + 3);      // 川の地図では、川に掛かる遮蔽は置かない
      for (const s of [-1, 1]) { if (dry(30)) block(s * 150, 30, 9, 2, 3.2); block(s * 60, -120, 8, 2, 3.2); block(s * 160, -115, 2, 9, 3.2); block(s * 30, Q.z + 26, 6, 2, 3.2); }
      if (dry(25)) block(0, 25, 10, 2, 3.2);
      rivers(opt.stage, X);
      TK.nav.build(...(TK.world.stage.nav || []));
      // 味方の司令部と、防衛線の砲台（撃たれる目標。砲台は撃ち返す）
      const hq = api.spawnAt('hq', 0, Q.x, Q.z, 0);
      hq.pos.set(Q.x, TK.world.height(Q.x, Q.z), Q.z); api.orient(hq);
      const hp = Math.round(HOLD.hqHp * (1 + M.g / 400));
      Object.assign(hq, { dorm: true, hq: true, ai: null, burstCap: HOLD.burst }); hq.spec = Object.assign({}, hq.spec, { hp }); hq.hp = hp;
      M.hq = hq; M.posts = [];
      const gun = 'fort_h' + suffix(M.g);
      HOLD.lines.forEach((L, k) => L.gates.forEach(gx => {
        const spots = L.ring ? [[gx - 30, L.z - 18], [gx + 30, L.z - 18]] : [[gx + (gx > 0 ? -1 : 1) * (L.gate / 2 + 10), L.z - 12]];
        for (const [x, z] of spots) {
          const t = api.spawnAt(gun, 0, x, z, 0);
          t.pos.set(x, TK.world.height(x, z), z); api.orient(t);
          t.post = true; t.line = k; t.home = t.pos.clone();
          M.posts.push(t);
        }
      }));
      setLine(0);
      crew.forEach((t, i) => put(t, ((i % 4) - 1.5) * 16, HOLD.lines[0].z - 40 - Math.floor(i / 4) * 14, 0));    // 第1防衛線の内側から始め、復活もそこ
      TK.tactics.start(B, M, M.gz, null, api.rand);
      wave();
    } else if (duel(M.kind)) {
      const maps = mapsOf(M.kind), map = maps.find(m => m.id === opt.front.map) || maps[0], H = TK.world.HALF;
      TK.world.setWide(map.wide);
      M.persona = opt.front.lineup.persona;
      M.mines = map.mines && [].concat(...[1, -1].map(s => map.mines.map(([x, z, r, count]) => [s * x * TK.world.WIDE, s * z * H, r, count])));
      const X = TK.world.WIDE;
      if (map.wide) for (const x of map.openSea ? [-X - 3] : [-X - 3, X + 3]) for (let z = -H; z < H; z += 20) {      // wallGap: 川の中（|z| がこの内側）は置かない
        const g = map.wallGap || 0;
        for (const [a, b] of [[z, Math.min(z + 20, -g)], [Math.max(z, g), z + 20]]) if (g ? b - a > 0.5 : a === z && b === z + 20) block(x, (a + b) / 2, 3, (b - a) / 2, 7);
      }      // 縦長の戦場の横の壁
      B.endless = true; B.lives = 0; M.map = map.name; M.choke = !!map.choke;
      for (const [x0, z0, x1, z1, thick] of map.walls) for (const s of [1, -1]) {
        const flat = z0 === z1, len = Math.abs(flat ? x1 - x0 : z1 - z0) * (flat ? X : H), k = Math.max(1, Math.ceil(len / 16)), wide = thick ? thick * H / 2 : 2.5;
        for (let i = 0; i < k; i++) {
          const u = (i + 0.5) / k;
          block(s * (x0 + (x1 - x0) * u) * X, s * (z0 + (z1 - z0) * u) * H, flat ? len / k / 2 : wide, flat ? wide : len / k / 2, 5);
        }
      }
      if (map.river) {                               // 川: 橋のほかは通れない（弾と視線は通る）。水面は mission_view が描く
        const R = map.river, edges = [-X].concat(...R.bridges.map(x => [x - R.bw, x + R.bw]), X);
        for (let e = 0; e < edges.length; e += 2) if (edges[e + 1] - edges[e] > 1) TK.world.addCover({ x: (edges[e] + edges[e + 1]) / 2, z: 0, hx: (edges[e + 1] - edges[e]) / 2, hz: R.half - 2, h: 0.1, moveOnly: true });
        M.river = R; M.riverX = edges;
      }
      if (map.rivers) for (const z of map.rivers.at) {      // 装甲列車の地図の川（複数）: 橋のほかは通れない。水面と橋は train/view.js が描く
        const R = map.rivers, edges = [-X].concat(...R.bridges.map(x => [x - R.bw, x + R.bw]), X);
        for (let e = 0; e < edges.length; e += 2) if (edges[e + 1] - edges[e] > 1) TK.world.addCover({ x: (edges[e] + edges[e + 1]) / 2, z, hx: (edges[e + 1] - edges[e]) / 2, hz: R.half - 2, h: 0.1, moveOnly: true });
      }
      TK.nav.build(...(map.nav || []));      // 路地のある街は、道を探す格子を細かく
      const bogs = TK.STAGES[map.id] && TK.STAGES[map.id].bogs;
      if (bogs) TK.nav.hazard([].concat(...[1, -1].map(s => bogs.map(([x, z, r]) => ({ x: s * x, z: s * z, r: r - 4, mud: true })))));      // 泥沼は回り道する
      if (M.kind === 'beacon') {
        const [cx, cz] = map.five[0];
        M.home = clearSpot(cx * X, cz * H, 6);
        M.beacon = { x: M.home.x, z: M.home.z, by: -1, t: 0 }; M.best = [0, 0]; M.scored = undefined; M.depth = H * BEACON.goal;
        M.goals = [1, -1].map(s => Object.assign(clearSpot(0, s * H * BEACON.goal, 6), { r: BEACON.goalR }));   // [味方が運ぶ先, 敵が運ぶ先]
      } else if (M.kind === 'zone') {
        const set = crew.length > 6 ? map.five : map.three;
        M.points = [];
        set.forEach(([x, z], i) => { M.points.push({ x: x * X, z: z * H }); if (i) M.points.push({ x: -x * X, z: -z * H }); });
        M.points.sort((a, b) => a.x - b.x || a.z - b.z);
        for (const p of M.points) {
          p.r = ZONE.r; p.owner = -1; p.prog = 0;
          Object.assign(p, clearSpot(p.x, p.z, 6));
        }
      }
      M.score = [0, 0]; M.maj = [0, 0];
      const crewAll = crew.slice();
      B.versus = true; M.wallColor = map.wall; B.reviveSec = ZONE.revive;
      crew.forEach((t, i) => put(t, ((i % 4) - 1.5) * 16, -H * ZONE.base - Math.floor(i / 4) * 14, 0));
      M.anchor = { x: 0, z: -H * ZONE.base, h: 0 };
      M.lineup = opt.front.lineup.name;
      opt.front.lineup.ids.forEach((id, i) => {
        const x = ((i % 4) - 1.5) * 16, z = H * ZONE.base + Math.floor(i / 4) * 14, t = spawn(id, x, z, Math.PI);
        t.home = null; t.home0 = { x: t.pos.x, z: t.pos.z, h: Math.PI };
      });
      if (M.kind === 'dm') M.kills = [0, 0];
      if (M.kind === 'train') TK.trainMode.start(B, api, M);
      if (M.kind === 'core') {
        // シールドの量は、両軍の火力の平均で決める（どちらも同じ）
        const size = Math.max(200, Math.round((crewAll.concat(foes()).reduce((n, t) => n + dps(t), 0) / 2) * CORE.shieldSec / 10) * 10);
        M.core = [-1, 1].map((s, team) => {
          const cz = s * Math.min(H, ZONE.half) * CORE.at;      // 縦長の戦場でも、司令部は周りの壁との位置が元と同じになる所に置く
          const t = api.spawnAt('hq', team, 0, cz, team ? Math.PI : 0);
          t.pos.set(0, TK.world.height(0, cz), cz); api.orient(t);
          t.dorm = true; t.hq = true; t.core = team; t.ai = null;
          // 装甲は薄くして、どの砲でも通る（固さはシールドの量で決める）
          t.spec = Object.assign({}, t.spec, { plates: Object.fromEntries(Object.entries(t.spec.plates).map(([k, f]) => [k, Object.fromEntries(Object.keys(f).map(n => [n, { mm: 5, slope: 0 }]))])) });
          return { unit: t, max: size, shield: size, open: 0, since: 0, hurt: 0, opens: 0 };
        });
      }
    } else {
      const W = ASSAULT.wide;
      B.endless = false; B.lives = 2;
      for (const x of [-W - 3, W + 3]) for (let z = -390; z < 390; z += 20) block(x, z + 10, 3, 10, 7);
      // 配置は3通り（field/themes.js が戦場ごとに選ぶ）: 左右の門・中央の1つの大門・3つの狭い門
      const L = LAYOUTS[(TK.STAGES[opt.stage] || {}).layout || 0];
      M.gateZ = ASSAULT.walls; M.gateX = L.gates;               // 門の位置（指揮役の待ち伏せで使う）
      for (const z of ASSAULT.walls) wallLine(z, -W, W, L.gates, L.gate, 5.4);
      for (const z of ASSAULT.hq) for (const [x, dz, hx, hz] of L.cover) for (const s of [-1, 1]) block(s * x, z + dz, hx, hz, 3.4);
      rivers(opt.stage, W);
      TK.nav.build(...(TK.world.stage.nav || []));
      crew.forEach((t, i) => put(t, ((i % 4) - 1.5) * 16, ASSAULT.start - Math.floor(i / 4) * 16, 0));
      M.anchor = { x: 0, z: ASSAULT.start, h: 0 };
      M.hqs = ASSAULT.hq.map(z => { const t = api.spawnAt('hq', 1, 0, z, Math.PI); t.pos.set(0, TK.world.height(0, z), z); api.orient(t); t.dorm = true; t.hq = true; t.flag = true; return t; });

      M.hqs.forEach(t => { const hp = ASSAULT.hqHp; t.spec = Object.assign({}, t.spec, { hp }); t.hp = hp; });
      M.spawned = [false, false, false, false]; M.done = 0;
      section(0);
    }
    if (M.kind === 'train') { TK.tactics.stop(); TK.trainAI.reset(); }      // 列車戦の行き先は train/ai.js が決める
    else if (M.kind !== 'hold') TK.tactics.start(B, M, M.gz, duel(M.kind) ? opt.front.lineup.plays : null, api.rand, duel(M.kind) ? opt.front.lineup.persona : null);
  }

  // ---------------------------------------------- 防衛線
  function compose(w) {
    const g = M.g, S = TK.siege, L = Math.min(400, g + (w - 1) * 22), ids = [];
    const n = Math.min(36, Math.round((4 + g / 22 + (w - 1) * 1.6) * scale()));
    for (let i = 0; i < n; i++) ids.push(S.tankFor(L, api.rand));
    // 特別な敵。達人ゲージが高いと、最初の波から重ねて出る
    const kinds = w === 1 && g < 100 ? 0 : 1 + Math.floor(g / 150) + Math.floor(w / 7), names = [];
    const list = SPECIAL.slice();
    for (let k = 0; k < Math.min(kinds, list.length); k++) {
      const s = list.splice(Math.floor(api.rand() * list.length), 1)[0], era = eraOf(L), of = f => TK.FOE_TANKS.filter(t => t.foe === f && t.era === era);
      if (s === 'heli') { for (let i = Math.min(7, 1 + Math.floor(L / 70)); i > 0; i--) ids.push(pick(['mi24', 'ah1', 'ah64', 'ka52', 'ec665', 'mi28', 'a129'])); names.push('ヘリ'); }
      else if (s === 'goliath') { for (let i = Math.min(10, 3 + Math.floor(L / 60)); i > 0; i--) ids.push('goliath'); names.push('ゴリアテ'); }
      else if (s === 'panjan') { for (let i = Math.min(8, 2 + Math.floor(L / 70)); i > 0; i--) ids.push('panjan'); names.push('パンジャンドラム'); }
      else if (s === 'long') { ids.push(pick(of('spg')).id, of('rocket')[0].id); if (L >= 250) ids.push(pick(of('spg')).id); names.push('遠距離砲撃'); }
      else if (s === 'fort') { ids.push((L >= 200 ? 'fort_h' : 'fort_l') + suffix(L), 'fort_l' + suffix(L)); names.push('要塞砲'); }
      else { ids.push('fort_n'); names.push('艦砲塔'); }
    }
    if (w % 5 === 0) {                                            // 5波ごとに大物
      const k = w / 5 - 1, giant = GIANTS[(k + (g >= 200 ? 1 : 0)) % GIANTS.length];
      ids.push(giant); if (w >= 15) ids.push(GIANTS[k % GIANTS.length]);
      names.unshift(TK.byId[giant].name);
    }
    return { ids, names };
  }
  function wave() {
    M.wave++; M.waveT = 0; M.nextAt = 0;
    const w = compose(M.kind === 'hold' ? tier() : M.wave);
    M.queue = M.queue.concat(w.ids); M.label = w.names.join('・');
    api.emit('objective', '第' + M.wave + '波' + (M.label ? ': ' + M.label : ''));
  }
  const cap = () => Math.min(22, Math.round((4 + M.g / 100 + tier() * 0.6) * scale()));
  // 守っている防衛線を k にする: 味方の構える場所（門の内側）・復活の場所・敵が目指す門
  function setLine(k) {
    const L = HOLD.lines[k], Q = HOLD.hq;
    M.done = k; M.lineK = k; M.breach = 0;
    M.guard = L.ring ? [{ x: 0, z: L.z - 14 }, { x: -24, z: Q.z + 20 }, { x: 24, z: Q.z + 20 }] : L.gates.map(x => ({ x, z: L.z - 16 }));
    M.foeGates = L.gates.map(x => [x, L.z + 24]);
    M.lineZ = L.z;
    const z = L.ring ? Q.z - 30 : L.z - 40;
    M.anchor = { x: 0, z, h: 0 };
    friends().forEach((t, i) => { t.home0 = { x: ((i % 4) - 1.5) * 16, z: z - Math.floor(i / 4) * 12, h: 0 }; });
  }
  function release() {
    const alive = foes().filter(t => !t.dead);
    let room = Math.min(HOLD.batch, cap() - alive.length), guns = alive.filter(t => t.spec.fixed).length;
    const lane = pick(HOLD.lanes);                                // 1回に出る組は、同じ侵入路から来る
    for (let i = 0; i < M.queue.length && room > 0; i++) {
      const id = M.queue[i], spec = TK.byId[id];
      const fixed = /^(fort|zu23)/.test(id);
      if (fixed && guns >= HOLD.fixed) continue;
      M.queue.splice(i--, 1); room--; if (fixed) guns++;
      const x = lane + (api.rand() - 0.5) * (fixed ? 40 : 56), z = fixed ? 190 + api.rand() * 80 : HOLD.spawnZ - api.rand() * 24, t = spawn(id, x, z, Math.PI);
      // 戦車は撃ち合いながら司令部まで来る。要塞砲と自走砲はその場から撃つ
      if (fixed || spec.arty) t.home = t.pos.clone(); else {
        t.home = null; t.goalPoint = new V3(HOLD.hq.x, 0, HOLD.hq.z);
        if (api.rand() < 0.15 + M.g / 2000 + tier() * 0.05) t.goalNear = 0;      // 突っ込んでくる車両は、波が進むほど増える
      }
      // 出る数が頭打ちになった後も、波ごとに固く・強くなり続ける
      if (tier() > 6) {
        const k = tier() - 6, hp = Math.round(t.spec.hp * (1 + 0.08 * k));
        t.spec = Object.assign({}, t.spec, { hp, dmg: Math.round(t.spec.dmg * (1 + 0.05 * k)), baseHp: t.spec.baseHp || t.spec.hp }); t.hp = hp;
      }
    }
  }
  // 防衛線で撃破された味方が復活できないか（できる場合は、残りを1つ使う）。司令部と砲台は復活しないし、残りも使わない
  function noRevive(t) {
    if (!M || M.kind !== 'hold') return false;
    if (t && (t.hq || t.post)) return true;
    if (M.lives <= 0) return true;
    M.lives--; return false;
  }
  function hold(dt) {
    M.waveT += dt;
    if (M.queue.length && M.waveT >= M.nextAt) { release(); M.nextAt = M.waveT + HOLD.every; }
    const hq = M.hq, ground = t => !t.dead && !t.spec.fly && !t.spec.fixed && !t.spec.boomer;
    const enemies = foes().filter(ground), close = t => Math.hypot(t.pos.x - hq.pos.x, t.pos.z - hq.pos.z) < HOLD.near;
    M.capture = hq.dead ? 1 : Math.max(0, 1 - hq.hp / hq.spec.hp);      // 司令部の傷み具合（指揮役の AI と画面で使う）
    M.threat = enemies.filter(close).length;
    if (M.threat) for (const t of friends().filter(ground)) if (close(t)) merit(t, MERIT.hold * dt);      // 司令部に迫った敵を食い止めている
    // 防衛線が破られた: 砲台が全部壊されたか、敵が何両も内側へ入った
    if (M.done < HOLD.lines.length - 1) {
      const L = HOLD.lines[M.done], guns = M.posts.filter(p => p.line === M.done && !p.dead).length, past = enemies.filter(t => t.pos.z < L.z - 8).length;
      // 突破のゲージ: 2両以上に入り込まれている間たまり（3両で最も速い）、追い返すと減る
      M.breach = past >= 2 ? M.breach + dt * Math.min(3, past) / 3 : Math.max(0, M.breach - dt / 2);
      if (!guns || M.breach >= HOLD.breach) {
        setLine(M.done + 1); M.lives += HOLD.bonus;
        api.emit('objective', '第' + M.done + '防衛線を突破された。' + (M.done < HOLD.lines.length - 1 ? '第' + (M.done + 1) + '防衛線' : '司令部の囲い') + 'まで下がれ（復活 +' + HOLD.bonus + '）');
      }
    }
    const left = foes().filter(t => !t.dead && !t.spec.fixed).length;
    if (M.wave >= HOLD.waves) {                     // 最後の波: 動く敵を全部倒すか、lastSec 秒のあいだ司令部を持ちこたえたら守り切り
      if (!M.queue.length && M.waveT > 14 && !left || M.waveT >= HOLD.lastSec) M.cleared = true;
    } else if ((M.waveT > 14 && !M.queue.length && left <= 2) || M.waveT >= HOLD.waveSec) {
      for (const c of friends()) if (!c.dead) c.hp = Math.min(c.spec.hp, c.hp + Math.round(c.spec.hp * HOLD.heal));
      wave();
    }
  }

  // ---------------------------------------------- 侵攻戦
  function section(k) {
    if (M.spawned[k] || k > 3) return;
    M.spawned[k] = true;
    const g = M.g, S = TK.siege, L = Math.min(400, g + k * 30), z = ASSAULT.hq[k], ids = [];
    const n = Math.min(24, Math.round((3 + g / 80 + k) * scale()));
    for (let i = 0; i < n; i++) ids.push(S.tankFor(L, api.rand));
    const era = eraOf(L), of = f => TK.FOE_TANKS.filter(t => t.foe === f && t.era === era);
    ids.push('fort_l' + suffix(L));
    if (k >= 1) ids.push('fort_l' + suffix(L), pick(of('spg')).id);
    if (k === 1) for (let i = Math.min(6, 2 + Math.floor(g / 80)); i > 0; i--) ids.push('goliath');
    if (k >= 2 && g >= 50) for (let i = Math.min(4, 1 + Math.floor(g / 130)); i > 0; i--) ids.push(pick(['mi24', 'ah1', 'ah64', 'ka52', 'ec665', 'mi28', 'a129']));
    if (k === 2) ids.push((g >= 200 ? 'fort_h' : 'fort_l') + suffix(L), of('rocket')[0].id);
    if (k === 3) ids.push('fort_n', g >= 300 ? 'ratte' : g >= 180 ? 'musashi_e' : 'oi');
    ids.forEach((id, i) => {
      const fixed = /^fort/.test(id), col = i % 6, row = Math.floor(i / 6);
      const x = fixed ? (i % 2 ? 1 : -1) * (32 + (i % 3) * 30) : (col - 2.5) * 32 + (api.rand() - 0.5) * 10;
      const zz = fixed ? z + 6 : z - 32 + row * 18 + (api.rand() - 0.5) * 8;
      const t = spawn(id, x, clamp(zz, z - 36, z + 40), Math.PI);
      t.home = t.pos.clone(); t.dorm = false; t.sec = k;      // どの区画も、出た時点で全員が動き出して攻めてくる（1つ目は開始時。2つ目から先は、壊した・近づいた・撃ったときに出る）
      if (!t.spec.fixed && !t.spec.arty) t.home = null;
      if (k === 0 && !t.spec.fixed && !t.spec.arty && !t.spec.fly) { t.goalPoint = B.lead.pos; t.goalNear = 60; t.storm = true; }      // 1つ目の区画は、隊長の所まで攻め込んでくる
      t.input.aim.set(t.pos.x, t.pos.y + 2, t.pos.z - 100);
    });
  }
  // 侵攻戦の司令部に当たった。true ならダメージを受けない（味方の流れ弾と、2つ以上先の司令部のシールド）
  function hqHit(t, from) {
    if (M && M.hq === t) return from.team === t.team;            // 防衛線の味方の司令部: 味方の流れ弾は当たらない
    const i = M && M.hqs ? M.hqs.indexOf(t) : -1;
    if (i < 0) return false;
    if (from.team === t.team) return true;
    if (i > M.done && !t.struck) { t.struck = true; api.emit('objective', i >= M.done + 2 ? 'この司令部はまだシールドで守られている。敵が動き出した' : '先の司令部を攻撃した。敵が動き出した'); }
    return i >= M.done + 2;
  }
  function assault(dt) {
    const mine = friends().filter(t => !t.dead);
    // 次の区画は、前の司令部を壊すか、近づくと出てくる
    // 先の司令部を撃ったときは、そこまでの区画がまとめて出る
    for (let k = 1; k < 4; k++) if (!M.spawned[k] && (M.hqs[k - 1].dead || mine.some(t => t.pos.z > ASSAULT.walls[k] - 60) || M.hqs.some((h, j) => j >= k && h.struck))) section(k);
    for (const t of M.hqs) if (!t.dead) t.dorm = true;
    // 気づく距離とまとめて動く数は、達人ゲージで増える
    const wake = ASSAULT.wake + M.g * 0.1, limit = Math.round((5 + M.g / 80) * scale());
    let awake = foes().filter(t => !t.dead && !t.dorm).length;
    for (const t of foes()) {
      if (!t.dorm || t.dead) continue;
      const hit = t.lastHitAt !== undefined, d = Math.min(1e9, ...mine.map(c => c.pos.distanceTo(t.pos)));
      if (hit || (d < wake && awake < limit)) { t.dorm = false; awake++; if (!t.spec.fixed && !t.spec.arty) t.home = null; }
    }
    // 司令部を壊すと、そこが復活の場所になり、やられた仲間も戻る
    let done = 0; while (done < 4 && M.hqs[done].dead) done++;
    if (done > M.done) {
      for (let i = M.done; i < done; i++) for (const t of friends()) if (!t.dead && t.pos.distanceTo(M.hqs[i].pos) < MERIT.hqR) merit(t, MERIT.hq);
      M.done = done;
      const z = ASSAULT.hq[done - 1] - 20;
      M.anchor = { x: 0, z, h: 0 };
      friends().forEach((t, i) => {
        t.home0 = { x: ((i % 4) - 1.5) * 16, z: z - 14 - Math.floor(i / 4) * 14, h: 0 };
        if (t.dead && !t.human) t.down = 3;
        if (!t.dead) t.hp = Math.min(t.spec.hp, t.hp + Math.round(t.spec.hp * 0.5));
      });
      if (done < 4) api.emit('objective', '司令部を破壊（' + done + '/4）　味方を修理し、ここから復活する');
    }
    // 戦場は縦長: 横の壁の外へは出られない
    const W = ASSAULT.wide - 2;
    for (const t of B.tanks) if (!t.spec.fly && !t.hq && Math.abs(t.pos.x) > W) t.pos.x = Math.sign(t.pos.x) * W;
  }

  // ---------------------------------------------- 陣取り戦
  const ground = t => !t.dead && !t.spec.fly && !t.spec.fixed && !t.spec.boomer && !t.spec.arty;
  // 「突撃」を命じた仲間の行き先は、指揮役の AI（enemy/tactics.js）が決める
  // 功績値: 撃破以外の働き（占領・防衛・運搬・護衛・シールド割り）。敵1両を削り切る働きを1とする。勲章に反映する（siege.js）
  const MERIT = { take: 1, neutral: 0.5, defend: 0.05, defendMax: 4, carry: 6, escort: 2, escortR: 40, goal: 2, stop: 1.5, breach: 1.5, hq: 2, hqR: 80, hold: 0.02 };
  const merit = (t, v) => { if (t) t.merit = (t.merit || 0) + v; };
  function zone(dt) {
    const counts = [0, 0];
    for (const p of M.points) {
      const n = [0, 0];
      for (const t of B.tanks) if (ground(t) && !t.hq && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < p.r) n[t.team]++;
      // prog は -1（敵のもの）〜 1（味方のもの）。多い側へ動き、0 を越えると中立、端まで行くと持ち主が変わる
      const d = n[0] - n[1], here = side => B.tanks.filter(t => t.team === side && ground(t) && !t.hq && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < p.r);
      if (p.owner >= 0 && n[1 - p.owner]) for (const t of here(p.owner)) if ((t.guarded || 0) < MERIT.defendMax) { t.guarded = (t.guarded || 0) + MERIT.defend * dt; merit(t, MERIT.defend * dt); }      // 取られかけた地点を守っている
      if (d) {
        p.prog = clamp(p.prog + Math.sign(d) * Math.min(3, Math.abs(d)) * dt / ZONE.take, -1, 1);
        const own = p.prog >= 1 ? 0 : p.prog <= -1 ? 1 : p.owner === 0 && p.prog <= 0 || p.owner === 1 && p.prog >= 0 ? -1 : p.owner;
        if (own !== p.owner) {
          p.owner = own;
          for (const t of here(own >= 0 ? own : d > 0 ? 0 : 1)) merit(t, own >= 0 ? MERIT.take : MERIT.neutral);
          if (own >= 0) api.emit('objective', '地点' + 'ABCDE'[M.points.indexOf(p)] + (M.vsf ? 'を' + (own === 0 ? '味方' : '敵') + 'が占領した' : own === 0 ? 'を占領した' : 'を奪われた'));
        }
      }
      if (p.owner >= 0) { counts[p.owner]++; M.score[p.owner] += dt; }
    }
    for (const t of B.tanks) {                                  // 撃破は相手の得点
      if (t.dead && !t.scored) { t.scored = true; M.score[1 - t.team] += ZONE.kill; }
      else if (!t.dead) t.scored = false;
    }
    // 過半数の時間は、失うと同じ速さで減っていく
    for (const side of [0, 1]) M.maj[side] = counts[side] > M.points.length / 2 ? M.maj[side] + dt : Math.max(0, M.maj[side] - dt);
  }

  // ---------------------------------------------- 復活と本拠地
  // 本拠地の中で、空いていて、敵から見えにくく遠い場所を選ぶ
  function respawn(t) {
    const W = TK.world, H = W.HALF, s = t.team ? 1 : -1, r = Math.max(4, t.radius);
    const enemies = B.tanks.filter(o => o.team !== t.team && !o.dead && o.core === undefined);
    let best = null, top = -1e9;
    for (const fx of [-60, -36, -12, 12, 36, 60]) for (const fz of [0.84, 0.9, 0.95]) {
      const x = fx, z = s * H * fz;
      if (W.blocked(x, z, r) || B.tanks.some(o => o !== t && !o.dead && Math.hypot(o.pos.x - x, o.pos.z - z) < t.radius + o.radius + 1)) continue;
      const eye = new THREE.Vector3(x, W.height(x, z) + 2.5, z);
      let near = 400, seen = 0;
      for (const o of enemies) {
        near = Math.min(near, Math.hypot(o.pos.x - x, o.pos.z - z));
        if (!seen && W.rayWorld(eye, new THREE.Vector3(o.pos.x, o.pos.y + 2.5, o.pos.z)) > 0.99) seen = 1;
      }
      const sc = near - seen * 120 + api.rand() * 12;
      if (sc > top) { top = sc; best = [x, z]; }
    }
    return best;
  }
  // 毎ステップ: 保護の切れ目、敵の本拠地の境目、履帯の修理
  // 8対8: 敵の本拠地へ入った車両を境目まで戻す（通信の相手の側の先読みでも使う）
  function fence(t) {
    const s = (t.rt != null ? t.rt : t.team) ? 1 : -1, edge = TK.world.HALF * BASE, side = TK.world.WIDE - 2;
    if (side + 2 < TK.world.HALF && !t.spec.fly && t.core === undefined && Math.abs(t.pos.x) > side) t.pos.x = Math.sign(t.pos.x) * side;      // 縦長の戦場の横の端
    if (-t.pos.z * s <= edge || t.core !== undefined) return false;      // ヘリも上空へは入れない
    t.pos.z = -s * edge; t.v *= 0.5;
    if (t.ai && t.ai.heli) { t.ai.heli.mode = 'out'; t.ai.heli.t = 0; }      // AI のヘリは引き返す（境目で止まったままにしない）
    if (t.isPlayer && !(t.toldAt > B.time - 4)) { t.toldAt = B.time; api.emit('objective', '敵の本拠地には入れない'); }
    return true;
  }
  function rules() {
    const H = TK.world.HALF, edge = H * BASE;
    for (const t of B.tanks) {
      if (t.dead || t.core !== undefined) continue;
      if (t.riding) { t.safeUntil = t.fresh = 0; continue; }      // 列車の乗り手に保護は無い
      if (t.cut) { if (!t.cutAt) t.cutAt = B.time; else if (B.time - t.cutAt > repairSec()) { t.cut = null; t.cutAt = 0; t.trackDmg = 0; } } else t.cutAt = 0;
      if (t.safeUntil <= B.time) t.safeUntil = 0;
      if (!B.versus) continue;
      if (t.spec.fly) { fence(t); continue; }      // ヘリは本拠地の境目だけ
      const s = t.team ? 1 : -1;
      // 復活してから撃っていなければ、本拠地にいる間は保護が続く（待ち構えて撃たれない）
      if (t.fresh) { if (t.pos.z * s > edge) t.safeUntil = B.time + SAFE; else if (t.pos.z * s < H * 0.74) t.fresh = 0; }
      if (t.safeUntil && (t.pos.z * s < H * 0.74 || M.beacon && M.beacon.by === t.nid)) t.safeUntil = t.fresh = 0;
      fence(t);
      if (t.ai && t.ai.goal && -t.ai.goal.z * s > edge - 6) t.ai.goal.z = -s * (edge - 6);
    }
  }

  // ---------------------------------------------- 司令部戦
  // 1両の1秒あたりの火力（シールドの量を決める目安）
  function dps(t) {
    const s = t.spec, r = s.rapid;
    if (s.arty) return (s.arty.dmg || s.dmg) * (s.arty.n || 1) * CORE.arty / Math.max(1, t.reloadMax || s.reload);
    if (s.sp === 'betelgeuse') return s.dmg * s.oldK / (TK.special.NOVA.charge + s.reload);      // 溜めの時間も数える
    return r ? r.dmg / r.reload : s.dmg * (s.oldK || 1) / Math.max(0.2, t.reloadMax || s.reload);
  }
  // 司令部に当たった分。シールドがある間はシールドだけ削る（割った1発の余りは捨てる）
  function coreHit(t, from, dmg) {
    const c = M.core && M.core[t.core];
    if (!c || !from || from.team === t.core || B.state !== 'fight') return null;
    let d = Math.max(1, dmg * (from.spec.arty ? CORE.arty : 1));
    if (c.open > 0) {
      d = M.t < c.since + CORE.grace ? 0 : Math.round(Math.min(d, c.max * CORE.cap));
      c.hurt += d; from.dealt = (from.dealt || 0) + d / 500; merit(from, d / 500);
      return { dmg: d, shield: false, ko: c.hurt >= c.max * CORE.ko };
    }
    c.hitAt = M.t;
    d = Math.round(Math.min(d, c.shield));
    c.shield -= d; from.dealt = (from.dealt || 0) + d / 1000;
    if (c.shield <= 0) {
      c.open = CORE.open; c.since = M.t; c.opens++; merit(from, MERIT.breach);
      api.emit('objective', (t.core ? '敵' : '味方') + 'の司令部のシールドが割れた');
      TK.tactics.redo();
    }
    return { dmg: d, shield: true };
  }
  function core(dt) {
    for (const [i, c] of M.core.entries()) if (c.open <= 0) {
      if (c.shield < c.max && M.t - (c.hitAt || 0) > CORE.rest) c.shield = Math.min(c.max, c.shield + c.max * CORE.heal * dt);
    } else {
      c.open -= dt;
      if (c.open <= 0) { c.open = 0; c.shield = c.max; api.emit('objective', (i ? '敵' : '味方') + 'のシールドが戻った'); TK.tactics.redo(); }
    }
  }
  // 司令部の丸屋根が今あれば、その半径（無ければ 0）。割れて露出している間は丸屋根が消え、司令部の箱で当たる
  const domeOf = t => { const c = t.core !== undefined && M && M.core && M.core[t.core]; return c && c.open <= 0 ? DOME : 0; };
  // 司令部の頭の上のバー: 耐久の残り（0〜1）。司令部戦の司令部でなければ null
  const coreLeft = t => { const c = t.core !== undefined && M && M.core && M.core[t.core]; return c ? Math.max(0, 1 - c.hurt / (c.max * CORE.ko)) : null; };
  const shieldText = c => (c.open > 0 ? '露出中 あと' + Math.ceil(c.open) + '秒' : 'シールド ' + Math.ceil(c.shield / c.max * 100) + '%') + '・耐久 ' + Math.max(0, Math.ceil(100 - c.hurt / (c.max * CORE.ko) * 100)) + '%';

  // ---------------------------------------------- ビーコン戦
  const carrier = () => M.beacon && M.beacon.by >= 0 ? B.tanks.find(t => t.nid === M.beacon.by) : null;
  // 運んでいる車両は遅くなる（combat.js の移動で t.load を掛ける）
  function load(t, on) { t.load = on ? BEACON.carry : 0; }
  function beacon(dt) {
    const bc = M.beacon, side = ['味方', '敵'];
    let c = carrier();
    if (bc.by >= 0 && (!c || c.dead || c.gone)) {                 // 撃破されたら、その場に落ちる
      if (c) { load(c, false); if (c.lastHitBy && c.lastHitBy.team !== c.team) merit(c.lastHitBy, MERIT.stop); }      // 運んでいる敵を止めた
      bc.by = -1; bc.t = 0; c = null; TK.tactics.redo(); api.emit('objective', 'ビーコンが落ちた');
    }
    if (c) {
      load(c, true);
      bc.x = c.pos.x; bc.z = c.pos.z;
      const s = c.team ? -1 : 1;                                  // 運ぶ向き
      const was = M.best[c.team];
      M.best[c.team] = Math.max(M.best[c.team], clamp(s * c.pos.z, 0, M.depth * 0.99));
      const step = (M.best[c.team] - was) / M.depth;                 // 前より先へ進んだ分だけ、運び手と護衛の功績
      if (step > 0) { merit(c, MERIT.carry * step); for (const t of B.tanks) if (t !== c && t.team === c.team && !t.dead && t.core === undefined && t.pos.distanceTo(c.pos) < MERIT.escortR) merit(t, MERIT.escort * step); }
      const g = M.goals[c.team];
      if (Math.hypot(c.pos.x - g.x, c.pos.z - g.z) < g.r) { if (M.scored !== c.team) merit(c, MERIT.goal); M.scored = c.team; M.best[c.team] = M.depth; }
      return;
    }
    let near = null, nd = BEACON.pickR;
    for (const t of B.tanks) if (ground(t) && !t.hq) { const d = Math.hypot(t.pos.x - bc.x, t.pos.z - bc.z); if (d < nd) { nd = d; near = t; } }
    if (M.t < BEACON.open) return;                               // 開始直後は拾えない
    if (near) { bc.by = near.nid; bc.t = 0; TK.tactics.redo(); api.emit('objective', side[near.team] + 'がビーコンを拾った'); return; }
    if (bc.x !== M.home.x || bc.z !== M.home.z) {
      bc.t += dt;
      if (bc.t >= BEACON.back) { bc.x = M.home.x; bc.z = M.home.z; bc.t = 0; api.emit('objective', 'ビーコンが中央へ戻った'); }
    }
  }
  // 敵陣へどこまで運んだか（%）
  const pct = side => Math.floor(M.best[side] / M.depth * 100);

  // 撃破された敵は、少したつと片付ける（増え続けると重くなり、門も詰まる）。回復を落とすことがある
  function sweep(dt) {
    for (let i = B.tanks.length - 1; i >= 0; i--) {
      const t = B.tanks[i];
      if (!t.dead || t.hq || B.versus) continue;
      if (t.team !== 1) {                          // 味方の残骸も同じ時間で片付ける（一覧には残す。復活すれば表示は作り直される）
        if (!t.gone && !t.isPlayer && !t.human && (t.wreckT = (t.wreckT || 0) + dt) > WRECK) { t.gone = true; api.emit('remove', t); }
        continue;
      }
      if (t.wreckT === undefined || t.wreckT === 0) {
        if (M.kind === 'assault' && !t.spec.fly && !t.spec.boomer && M.items.length < ASSAULT.items && api.rand() < ASSAULT.drop) M.items.push({ x: t.pos.x, z: t.pos.z });
      }
      t.wreckT = (t.wreckT || 0) + dt;
      if (t.wreckT > WRECK) { t.gone = true; api.emit('remove', t); B.tanks.splice(i, 1); }
    }
  }
  function update(dt) {
    if (B.state !== 'fight') return;
    M.t += dt;
    if (!M.fought && foes().concat(M.hqs || []).some(t => t.lastHitBy && t.lastHitBy.team === 0)) M.fought = true;
    if (M.kind === 'hold') {
      hold(dt);
      if (M.t % 1 < dt && M.items.length < 2 && api.rand() < 0.03) M.items.push({ x: (api.rand() - 0.5) * 80, z: M.anchor.z + 10 + (api.rand() - 0.5) * 30 });      // 回復は、守っている線の内側に出る
    } else if (M.kind === 'zone') zone(dt);
    else if (M.kind === 'beacon') beacon(dt);
    else if (M.kind === 'core') core(dt);
    else if (M.kind === 'train') TK.trainMode.update(dt);
    else if (M.kind === 'dm') {
      for (const t of B.tanks) { if (t.dead && !t.scored) { t.scored = true; M.kills[1 - t.team]++; } else if (!t.dead) t.scored = false; }
    }
    else assault(dt);
    rules();
    if (M.kind === 'train') TK.trainAI.update(); else TK.tactics.update();
    sweep(dt);
    TK.missions.pickups();
  }

  // 対戦: 勝ったチームの番号を控える。部屋主の勝ちの条件がそのままチーム0の勝ち。時間切れの同点は引き分け
  function judge() {
    const r = verdict();
    if (r && M.vsf) {
      const even = M.kind === 'beacon' ? M.scored === undefined && M.best[0] === M.best[1] : M.kind === 'zone' ? M.maj[0] < ZONE.keep && M.maj[1] < ZONE.keep && Math.floor(M.score[0]) === Math.floor(M.score[1])
        : M.kind === 'core' ? M.core[0].hurt === M.core[1].hurt && (M.core[0].open > 0 ? 0 : M.core[0].shield) === (M.core[1].open > 0 ? 0 : M.core[1].shield) : M.kind === 'train' ? M.train.arrived < 0 && TK.trainMode.ahead() === 0 : false;
      B.winner = even ? null : r.state === 'win' ? 0 : 1;
      if (even) return { state: 'lose', reason: 'draw' };
    }
    return r;
  }
  function verdict() {
    if (M.kind === 'train') return TK.trainMode.verdict();
    if (M.kind === 'dm') {
      const ko = Math.max(M.kills[0], M.kills[1]) >= DM.ko;
      if (M.t < DM.limit && !ko || M.kills[0] === M.kills[1]) return null;
      return M.kills[0] > M.kills[1] ? { state: 'win' } : { state: 'lose', reason: ko ? 'knockout' : 'kills' };
    }
    if (M.kind === 'core') {
      const [mine, theirs] = M.core, dead = c => c.hurt >= c.max * CORE.ko;
      if (dead(theirs) || dead(mine)) return theirs.hurt / theirs.max >= mine.hurt / mine.max ? { state: 'win' } : { state: 'lose', reason: 'coreko' };
      if (M.t < ZONE.limit) return null;
      const left = c => c.open > 0 ? 0 : c.shield / c.max;
      // 与えたダメージが同じなら、敵のシールドを多く削っている方
      return theirs.hurt > mine.hurt || theirs.hurt === mine.hurt && left(theirs) < left(mine) ? { state: 'win' } : { state: 'lose', reason: 'core' };
    }
    if (M.kind === 'beacon') {
      if (M.scored !== undefined) return M.scored === 0 ? { state: 'win' } : { state: 'lose', reason: 'carried' };
      if (M.t < ZONE.limit) return null;
      return M.best[0] > M.best[1] ? { state: 'win' } : { state: 'lose', reason: 'depth' };
    }
    if (M.kind === 'hold') return M.hq.dead ? { state: 'lose', reason: 'hq' } : M.cleared ? { state: 'win' }
      : M.lives <= 0 && friends().every(t => t.dead && !(t.down > 0)) ? { state: 'lose', reason: 'wiped' } : null;
    if (M.kind === 'zone') {
      if (M.maj[0] >= ZONE.keep) return { state: 'win' };
      if (M.maj[1] >= ZONE.keep) return { state: 'lose', reason: 'zones' };
      if (M.t < ZONE.limit) return null;
      return M.score[0] > M.score[1] ? { state: 'win' } : { state: 'lose', reason: 'points' };
    }
    return M.hqs.every(t => t.dead) ? { state: 'win' } : null;
  }
  function status() {
    if (M.kind === 'train') return TK.trainMode.status();
    if (M.kind === 'dm') {
      const left = Math.ceil(DM.limit - M.t);
      return 'デスマッチ　' + (left > 0 ? '残り ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + '　' + DM.ko + '両でノックアウト' : '延長（次の1両で決着）');
    }
    if (M.kind === 'core') {
      const left = Math.max(0, Math.ceil(ZONE.limit - M.t));
      return '司令部戦　残り ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + '　敵: ' + shieldText(M.core[1]) + '　味方: ' + shieldText(M.core[0]);
    }
    if (M.kind === 'beacon') {
      const left = Math.max(0, Math.ceil(ZONE.limit - M.t)), c = carrier();
      return 'ビーコン戦　残り ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + (c ? (c.team ? '　【敵】が運んでいる' : '　【味方】が運んでいる') : M.beacon.t > 0 ? '　落ちている（' + Math.ceil(BEACON.back - M.beacon.t) + '秒で中央へ）' : M.t < BEACON.open ? '　あと ' + Math.ceil(BEACON.open - M.t) + ' 秒で拾える' : '　中央にある');
    }
    if (M.kind === 'hold') return '防衛線　第' + M.wave + '/' + HOLD.waves + '波' + (M.wave >= HOLD.waves ? '（最後の波 あと' + Math.max(0, Math.ceil(HOLD.lastSec - M.waveT)) + '秒）' : '') + (M.label ? '（' + M.label + '）' : '') + '　' + (M.done < HOLD.lines.length - 1 ? '第' + (M.done + 1) + '防衛線' : '司令部の囲い') + (M.breach > 1 ? '（突破されかけ ' + Math.round(M.breach / HOLD.breach * 100) + '%）' : '') + '　司令部 ' + Math.max(0, Math.ceil((1 - M.capture) * 100)) + '%' + (M.threat ? '　【司令部に敵】' : '') + '　残りの復活 ' + M.lives + (M.items.length ? '　回復（緑の＋）あり' : '');
    if (M.kind === 'zone') {
      const left = Math.max(0, Math.ceil(ZONE.limit - M.t)), side = !M.maj[0] && !M.maj[1] ? -1 : M.maj[0] >= M.maj[1] ? 0 : 1;
      return '陣取り戦　残り ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + (side < 0 ? '' : '　過半数' + (side ? '【敵】' : '【味方】') + 'あと ' + Math.ceil(ZONE.keep - M.maj[side]) + ' 秒');
    }
    return '侵攻戦　司令部 ' + M.done + '/4　次まで ' + Math.round(Math.max(0, ASSAULT.hq[Math.min(3, M.done)] - (B.player ? B.player.pos.z : 0))) + 'm';
  }
  // 通信のゲストへ: 波・占拠され度・落とした司令部（ゲストは update を回さない）
  const r2 = v => Math.round(v * 100) / 100;
  const snap = () => [M.wave || 0, r2(M.capture || 0), M.done || 0, M.label || '', M.kind === 'zone' ? [M.points.map(p => [p.owner, r2(p.prog)]), M.score.map(Math.floor), M.maj.map(r2), r2(M.t)] : M.kind === 'beacon' ? [r2(M.beacon.x), r2(M.beacon.z), M.beacon.by, r2(M.beacon.t), M.best.map(r2), r2(M.t)] : M.kind === 'core' ? [M.core.map(c => [r2(c.shield), r2(c.open), c.hurt, c.max]), r2(M.t)] : M.kind === 'dm' ? [M.kills.slice(), r2(M.t)] : M.kind === 'hold' ? [M.lives, M.threat || 0, r2(M.breach || 0), r2(M.waveT || 0)] : M.kind === 'train' ? TK.trainMode.snap() : 0];
  // 北のチームの端末: 部屋主から届く数の 0 と 1 を入れ替える
  function flip(v) {
    const z = v[4] && v[4].slice(), rev = a => a.slice().reverse(), out = v.slice();
    if (!z) return v;
    if (M.kind === 'zone') { z[0] = z[0].map(([o, p]) => [o < 0 ? o : 1 - o, -p]); z[1] = rev(z[1]); z[2] = rev(z[2]); }
    else if (M.kind === 'beacon') z[4] = rev(z[4]);
    else if (M.kind === 'core' || M.kind === 'dm') z[0] = rev(z[0]);
    else if (M.kind === 'train') { out[4] = TK.trainMode.flip(z); return out; }
    out[4] = z; return out;
  }
  function apply(v) {
    if (!M || !v) return;
    if (B.flip) v = flip(v);
    M.wave = Number(v[0]) || 0; M.capture = Number(v[1]) || 0; M.done = Number(v[2]) || 0; M.label = String(v[3] || '');
    const z = v[4];
    if (M.kind === 'hold') { M.lives = Number(z && z[0]) || 0; M.threat = Number(z && z[1]) || 0; M.breach = Number(z && z[2]) || 0; M.waveT = Number(z && z[3]) || 0; const k = Math.max(0, Math.min(HOLD.lines.length - 1, M.done)); if (k !== M.lineK) { M.lineK = k; setLine(k); } }
    if (z && M.beacon) {
      const old = carrier();
      M.beacon.x = Number(z[0]) || 0; M.beacon.z = Number(z[1]) || 0; M.beacon.by = Number.isInteger(z[2]) ? z[2] : -1; M.beacon.t = Number(z[3]) || 0; M.best = z[4].map(Number); M.t = Number(z[5]) || 0;
      // ゲストの車両も、運んでいる間は同じだけ遅くする
      const now = carrier(); if (old && old !== now) load(old, false); if (now) load(now, true);
    }
    if (z && M.train) TK.trainMode.apply(z);
    if (z && M.kills) { M.kills = z[0].map(Number); M.t = Number(z[1]) || 0; }
    if (z && M.core) { z[0].forEach(([sh, op, hu, mx], i) => Object.assign(M.core[i], { shield: Number(sh) || 0, open: Number(op) || 0, hurt: Number(hu) || 0, max: Number(mx) || 1 })); M.t = Number(z[1]) || 0; }
    if (z && M.points) { z[0].forEach(([o, pr], i) => { const p = M.points[i]; if (p) { p.owner = Number(o); p.prog = Number(pr) || 0; } }); M.score = z[1].map(Number); M.maj = z[2].map(Number); M.t = Number(z[3]) || 0; }
    // 固くなった敵は、届いた耐久に合わせて最大値を直す
    for (const t of B.tanks) if (t.team === 1 && t.hp > t.spec.hp) t.spec = Object.assign({}, t.spec, { hp: t.hp, baseHp: t.spec.baseHp || t.spec.hp });
  }
  // 確認スクリプトで自分の車両も AI が動かすときの行き先
  function botGoal(t) {
    const ai = t.ai;
    if (M.kind === 'train') return;                      // train/ai.js が決める
    if (M.kind === 'hold') { const p = M.guard[(t.nid || 0) % M.guard.length]; ai.goal.set(p.x + ai.side * 8, 0, p.z); }
    else if (M.kind === 'beacon') { const g = M.beacon.by === t.nid ? M.goals[0] : M.beacon; ai.goal.set(g.x, 0, g.z); }
    else if (M.kind === 'dm') { const list = foes().filter(o => !o.dead); if (list.length) ai.goal.set(list.reduce((n, o) => n + o.pos.x, 0) / list.length, 0, list.reduce((n, o) => n + o.pos.z, 0) / list.length); }
    else if (M.kind === 'core') { const h = M.core[1].unit.pos; ai.goal.set(h.x + ai.side * 30, 0, h.z - 55); }
    else if (M.kind === 'zone') { const p = M.points.find(q => q.owner !== 0) || M.points[0]; ai.goal.set(p.x + ai.side * 6, 0, p.z); }
    else { const hq = M.hqs.find(h => !h.dead); if (hq) ai.goal.set(ai.side * 20, 0, hq.pos.z - 70); }
    ai.free = true;
  }

  const repairSec = () => B.versus ? 12 : REPAIR;      // 切れた履帯が直るまでの秒数（rules と画面の残り秒数で使う）
  return { repairSec, HOLD, noRevive, hqHit, coreLeft, KINDS, POOL, SAFE, BASE, DOME, domeOf, respawn, fence, duel, coreHit, pct, carrier, halfFor, start, update, judge, status, botGoal, snap, apply };
})();
