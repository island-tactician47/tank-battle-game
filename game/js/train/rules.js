// 戦車戦 - 装甲列車戦（8対8）のルール。状態は M.train。列車の動きは move.js、乗り降りと被弾は board.js、戦場は map.js、AI は ai.js、表示は view.js と ui.js
//  線路を走る装甲列車を両チームが奪い合い、相手陣地まで走らせた方が勝つ。時間切れは、開けた関門の数→進んだ距離で決める
window.TK = window.TK || {};

TK.trainMode = (function () {
  const CFG = {
    limit: 300,          // 試合の時間（ほかの8対8と同じ）
    travel: 120,         // 中央から終点まで、関門の停車を含めた秒数
    stop: 8,             // 関門で止まる秒数
    gates: [60, 120, 170],   // 関門の位置（中央からの道のり m。両陣営に同じ。戦場ごとに変えられる）
    radius: 12,          // 乗れる距離
    coolLost: 8,         // 乗り手がやられた側が、次に乗れるまで
    coolOther: 3,        // 相手側
    coolLeave: 8,        // 自分で降りた車両
    idle: 10,            // 無人がこの秒数続いたら、中央へ戻り始める
    back: 1 / 3,         // 戻る速さ（走る速さとの比）
    power: 1.2,          // 列車の砲の火力（乗り手の戦車を1とする）
    armor: 0.18,          // 乗り手が受けるダメージの割合（列車の装甲。1 なら戦車のときと同じ）
    gap: 11.6, half: 5.5, width: 3.1, height: 4.0     // 車両の並びと大きさ
  };
  let M = null, B = null, api = null;
  const S = { get M() { return M; }, get B() { return B; }, get api() { return api; } };
  const sideOf = team => team ? -1 : 1;                   // そのチームが列車を走らせる向き（道のり s の符号）
  // 線路（path.js）。戦いごとに戦場の形を使う
  let path = null;
  const pos = s => path.pos(s), yaw = s => path.yaw(s);
  // 線路の s の所から、横へ off だけ離れた点（+ は s の向きに対して左右の片側）
  const side = (s, off) => { const p = pos(s), a = yaw(s); return { x: p.x + Math.cos(a) * off, z: p.z - Math.sin(a) * off }; };
  function start(b, a, mission) {
    B = b; api = a; M = mission;
    const map = TK.world.stage.trainMap, marks = map.gates || CFG.gates;
    path = map.path();
    const end = path.end;
    M.train = {
      s: 0, v: 0, dir: 0, end, speed: end / (CFG.travel - marks.length * CFG.stop),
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
      TK.trainRide.stick(r);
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
    } else now = T.empty > CFG.idle && T.s ? '　無人（中央へ戻る）' : '　無人';
    return '装甲列車戦　残り ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + now;
  }
  return { CFG, S, sideOf, pos, yaw, side, start, update, verdict, ahead, status, rider, pct };
})();
