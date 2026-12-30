// AMX-13/90の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
// 自動装填の弾倉（6発×2）は、ゲームでは6発を撃ち切ると長い装填（js/tanks.js の clip）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['amx13'] = {
  ton: 15.0,
  gun: { name: '90mm D.915', round: 'OCC-90 対戦車榴弾（HEAT）', cal: 90, pen: 280, v0: 950, rof: 12 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 40, hp: 250, trav: 12 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ
  armor: {
    hull:   { front: [40, 55], side: [20, 0], rear: [15, 0], top: [10, 90] },   // 推定: 前の傾き
    turret: { front: [40, 45], side: [20, 0], rear: [20, 0], top: [10, 90] },   // 推定: 前の傾き
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'hull.front.slope', 'turret.front.slope']   // 推定の項目（上の印と同じ）
};
