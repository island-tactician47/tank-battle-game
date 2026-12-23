// IS-2（段付きの前面）の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
// 車体前面は段付き前面の中段（120mm・30度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['is2'] = {
  ton: 46.0,
  gun: { name: '122mm D-25T', round: 'BR-471 徹甲弾', cal: 122, pen: 145, v0: 795, rof: 2.5 },   // 推定: 貫徹
  move: { off: 15, hp: 600, trav: 32 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [120, 30], side: [90, 15], rear: [60, 49], top: [30, 90] },
    turret: { front: [100, 20], side: [90, 20], rear: [90, 30], top: [30, 90] },   // 推定: 前の傾き, 横の傾き, 後ろの傾き
  },
  est: ['gun.pen', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']   // 推定の項目（上の印と同じ）
};
