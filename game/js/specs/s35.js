// ソミュア S35の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['s35'] = {
  ton: 19.5,
  gun: { name: '47mm SA35', round: '徹甲弾', cal: 47, pen: 40, v0: 660, rof: 15 },   // 推定: 貫徹, 発射数
  move: { off: 32, hp: 190, trav: 40 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ・砲塔
  armor: {
    hull:   { front: [36, 22], side: [35, 0], rear: [25, 0], top: [20, 90] },   // 推定: 前の傾き
    turret: { front: [56, 10], side: [46, 10], rear: [46, 10], top: [30, 90] },   // 推定: 前の傾き, 横の傾き, 後ろの傾き, 上
  },
  est: ['gun.pen', 'gun.rof', 'hull.front.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope', 'turret.top']   // 推定の項目（上の印と同じ）
};
