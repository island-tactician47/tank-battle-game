// 九七式中戦車 チハ（旧砲塔・57mm）の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['chiha'] = {
  ton: 15.0,
  gun: { name: '九七式五糎七戦車砲', round: '徹甲弾', cal: 57, pen: 25, v0: 350, rof: 10 },   // 推定: 貫徹, 発射数
  move: { off: 20, hp: 170, trav: 24 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 砲塔
  armor: {
    hull:   { front: [25, 10], side: [25, 0], rear: [20, 10], top: [10, 90] },   // 推定: 前の傾き, 後ろ
    turret: { front: [25, 10], side: [25, 10], rear: [25, 10], top: [10, 90] },   // 推定: 前の傾き, 横の傾き, 後ろの傾き
  },
  est: ['gun.pen', 'gun.rof', 'hull.front.slope', 'hull.rear', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']   // 推定の項目（上の印と同じ）
};
