// T-34-85（1944年型）の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t34'] = {
  ton: 32.0,
  gun: { name: '85mm ZiS-S-53', round: 'BR-365 徹甲弾', cal: 85, pen: 102, v0: 792, rof: 7 },   // 推定: 発射数
  move: { off: 25, hp: 500, trav: 22 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [45, 60], side: [45, 40], rear: [45, 48], top: [20, 90] },
    turret: { front: [90, 20], side: [75, 20], rear: [52, 10], top: [20, 90] },   // 推定: 前の傾き, 横の傾き, 後ろの傾き
  },
  est: ['gun.rof', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']   // 推定の項目（上の印と同じ）
};
