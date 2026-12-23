// M26 パーシングの諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m26'] = {
  ton: 41.9,
  gun: { name: '90mm M3', round: 'M82 被帽徹甲弾', cal: 90, pen: 150, v0: 853, rof: 8 },   // 推定: 貫徹, 発射数
  move: { off: 20, hp: 450, trav: 20 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [102, 46], side: [76, 0], rear: [51, 10], top: [22, 90] },   // 推定: 後ろの傾き
    turret: { front: [102, 20], side: [76, 0], rear: [76, 0], top: [25, 90] },   // 推定: 前の傾き
  },
  est: ['gun.pen', 'gun.rof', 'hull.rear.slope', 'turret.front.slope']   // 推定の項目（上の印と同じ）
};
