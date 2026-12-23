// 三式中戦車 チヌの諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['chinu'] = {
  ton: 18.8,
  gun: { name: '三式七糎半戦車砲II型', round: '一式徹甲弾', cal: 75, pen: 70, v0: 680, rof: 10 },   // 推定: 貫徹, 発射数
  move: { off: 20, hp: 240, trav: 26 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ・砲塔
  armor: {
    hull:   { front: [50, 10], side: [25, 0], rear: [20, 10], top: [12, 90] },   // 推定: 前の傾き, 後ろ, 上
    turret: { front: [50, 10], side: [25, 10], rear: [25, 10], top: [10, 90] },   // 推定: 前の傾き, 横の傾き, 後ろ, 上
  },
  est: ['gun.pen', 'gun.rof', 'hull.front.slope', 'hull.rear', 'hull.top', 'turret.front.slope', 'turret.side.slope', 'turret.rear', 'turret.top']   // 推定の項目（上の印と同じ）
};
