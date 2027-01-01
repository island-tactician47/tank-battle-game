// 戦車戦 - 装甲列車戦（8対8）のルール。状態は M.train。列車の動きは move.js、乗り降りと被弾は board.js、戦場は map.js、AI は ai.js、表示は view.js と ui.js
//  線路を走る装甲列車を両チームが奪い合い、相手陣地まで走らせた方が勝つ。時間切れは、開けた関門の数→進んだ距離で決める
window.TK = window.TK || {};

TK.trainMode = (function () {
  const CFG = {
    limit: 300,          // 試合の時間（ほかの8対8と同じ）
    travel: 120,         // 中央から終点まで、関門の停車を含めた秒数
    stop: 8,             // 関門で止まる秒数
    turn: 4,             // 折り返し（スイッチバック）で止まる秒数
    gates: [60, 120, 170],   // 関門の位置（中央からの道のり m。両陣営に同じ。戦場ごとに変えられる）
    radius: 12,          // 乗れる距離
    coolLost: 8,         // 乗り手がやられた側が、次に乗れるまで
    coolOther: 3,        // 相手側
    coolLeave: 8,        // 自分で降りた車両
    trav: 30,            // 列車の砲塔が回る速さ（度/秒）
    idle: 10,            // 無人がこの秒数続いたら、中央へ戻り始める
    back: 1 / 3,         // 戻る速さ（走る速さとの比）
    power: 1.2,          // 列車の砲の火力（乗り手の戦車を1とする）
    armor: 0.18,          // 乗り手が受けるダメージの割合（列車の装甲。1 なら戦車のときと同じ）
    gap: 11.6, half: 5.5, width: 3.1, height: 4.0     // 車両の並びと大きさ
  };
  let M = null, B = null, api = null;
  const S = { get M() { return M; }, get B() { return B; }, get api() { return api; } };
  const sideOf = team => (team ? -1 : 1) * (B && B.flip ? -1 : 1);      // そのチームが列車を走らせる向き（道のり s の符号）。通信の北側の端末は敵味方が入れ替わる
  // 線路（path.js）。戦いごとに戦場の形を使う
  let path = null;
  const pos = s => path.pos(s), yaw = s => path.yaw(s);
  // 線路の s の所から、横へ off だけ離れた点（+ は s の向きに対して左右の片側）
  const car = (s, d) => path.car(s, d), point = (s, d) => path.point(s, d);      // 車両の位置と機首の向き（path.js）
  const side = (s, off) => { const p = pos(s), a = car(s, 0).yaw; return { x: p.x + Math.cos(a) * off, z: p.z - Math.sin(a) * off }; };
  function start(b, a, mission) {
    B = b; api = a; M = mission;
    const map = TK.world.stage.trainMap, marks = map.gates || CFG.gates;
    path = map.path();
    const end = path.end;
    M.train = {
      s: 0, v: 0, dir: 0, end, speed: end / (CFG.travel - marks.length * CFG.stop - path.turns.filter(s => s > 0).length * CFG.turn),
      turns: path.turns, turnDone: null, turnWait: 0,
      ty: [Math.PI, 0],    // 砲塔の向き（車両から見て）。0 は後ろの砲の車両、1 は前
      rider: -1, empty: 0, gun: 0, arrived: -1, at: null,
      gates: [0, 1].map(team => marks.map(g => ({ s: g * sideOf(team), prog: 0, open: false }))),
      best: [0, 0], passed: [0, 0], cool: [0, 0]
    };
  }
  const rider = () => M && M.train && M.train.rider >= 0 ? B.tanks.find(t => t.nid === M.train.rider) || null : null;
  function update(dt) {
    const T = M.train;
    TK.trainRide.watch();
    TK.trainMove.step(dt, M, rider(), api);
    const r = rider();
    if (r) {
      TK.trainRide.stick(r); TK.trainRide.turn(r, dt);
      const s = sideOf(r.team);
      T.best[r.team] = Math.max(T.best[r.team], Math.min(T.end, T.s * s));
      if (T.s * s >= T.end - 0.01) T.arrived = r.team;
    }
  }
  // 勝ち負け。味方（チーム0）から見た結果
  function verdict() {
    const T = M.train;
    if (T.arrived >= 0) return T.arrived === 0 ? { state: 'win' } : { state: 'lose', reason: 'train' };
    if (M.t < CFG.limit) return null;
    return ahead() > 0 ? { state: 'win' } : { state: 'lose', reason: 'trainfar' };
  }
  // 味方がどれだけ勝っているか（関門の数が先、同じなら距離。1m 未満の差は同じ）
  function ahead() {
    const T = M.train, g = T.passed[0] - T.passed[1];
    return g || (Math.abs(T.best[0] - T.best[1]) < 1 ? 0 : T.best[0] - T.best[1]);
  }
  const pct = team => Math.floor(M.train.best[team] / M.train.end * 100);
  function status() {
    const T = M.train, left = Math.max(0, Math.ceil(CFG.limit - M.t)), r = rider();
    let now;
    if (r) {
      const g = TK.trainMove.gateAt(T, r.team);
      now = (r.team ? '　【敵】が乗っている' : '　【味方】が乗っている') + (g ? '　関門で停車中 あと' + Math.ceil(CFG.stop - g.prog) + '秒' : '');
      if (TK.trainMove.turnAt(T) !== undefined && Math.abs(T.v) < 0.1) now += '　折り返し中';
    } else now = T.empty > CFG.idle && T.s ? '　無人（中央へ戻る）' : '　無人';
    return '装甲列車戦　残り ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + now;
  }
  // ---- 通信: 部屋主が送る状態と、参加者の端末での反映
  const r2 = v => Math.round(v * 100) / 100;
  function snap() {
    const T = M.train;
    return [r2(T.s), r2(T.v), T.rider, r2(T.empty), T.gun, T.at ? [r2(T.at.yaw), T.at.gun, r2(T.at.time)] : 0, T.arrived,
      T.gates.map(list => list.map(g => [r2(g.prog), g.open ? 1 : 0])), T.best.map(r2), T.passed.slice(), T.cool.map(r2), r2(M.t),
      B.tanks.filter(t => t.boardAt > B.time).map(t => [t.nid, r2(t.boardAt)]), T.ty.map(r2)];
  }
  // 北のチームの端末: チームの順に並ぶものを入れ替える
  function flip(z) {
    const out = z.slice();
    out[6] = z[6] < 0 ? z[6] : 1 - z[6];
    for (const i of [7, 8, 9, 10]) out[i] = z[i].slice().reverse();
    return out;
  }
  function apply(z) {
    const T = M.train;
    T.net = Number(z[0]) || 0; T.v = Number(z[1]) || 0; if (Math.abs(T.net - T.s) > 5) T.s = T.net;
    T.rider = Number.isInteger(z[2]) ? z[2] : -1; T.empty = Number(z[3]) || 0; T.gun = z[4] ? 1 : 0;
    T.at = z[5] ? { yaw: Number(z[5][0]), gun: Number(z[5][1]), time: Number(z[5][2]) } : null;
    T.arrived = Number(z[6]); T.dir = Math.sign(T.v);
    z[7].forEach((list, k) => list.forEach(([prog, open], i) => { const g = T.gates[k][i]; if (g) { g.prog = Number(prog) || 0; g.open = !!open; } }));      // 表示が関門を覚えているので、中身だけ直す
    T.best = z[8].map(Number); T.passed = z[9].map(Number); T.cool = z[10].map(Number); M.t = Number(z[11]) || 0;
    T.tyNet = z[13].map(Number);
    const wait = new Map(z[12]);
    for (const t of B.tanks) {
      t.boardAt = Number(wait.get(t.nid)) || 0;
      const on = t.nid === T.rider && !t.dead;
      if (on) t.reloadMax = TK.trainRide.gun(t).every; else if (t.riding) t.reloadMax = t.spec.reload;
      t.riding = on;
    }
  }
  // 参加者の端末: 届く間は速さで進め、届いた位置へ少しずつ寄せる。乗り手は列車の上に置く
  function follow(dt) {
    const T = M.train;
    if (T.net !== undefined) {
      T.net += T.v * dt; T.s += T.v * dt; T.s += (T.net - T.s) * Math.min(1, dt * 6);
      T.s = Math.max(-T.end, Math.min(T.end, T.s));
    }
    const r = rider(); if (r && r.riding) TK.trainRide.stick(r);
    // 砲塔: 自分が乗り手なら手元の狙いで回し、ほかの人なら届いた向きへ寄せる
    if (r && r.riding && r === B.player) {
      TK.trainRide.turn(r, dt);
      if (T.tyNet) for (let k = 0; k < 2; k++) { const d = T.tyNet[k] - T.ty[k]; T.ty[k] += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 1.5); }      // 部屋主とずれたままにしない
    } else if (T.tyNet) for (let k = 0; k < 2; k++) { const d = T.tyNet[k] - T.ty[k]; T.ty[k] += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 10); }
  }
  return { CFG, S, sideOf, pos, yaw, side, car, point, get path() { return path; }, start, update, verdict, ahead, status, rider, pct, snap, flip, apply, follow };
})();
