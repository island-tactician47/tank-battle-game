// T-55の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t55'] = {
  ton: 36.0,
  gun: { name: '100mm D-10T2S', round: '3BM8 APDS', cal: 100, pen: 275, v0: 1415, rof: 6 },   // 推定: 貫徹, 発射数
  move: { off: 32, hp: 580, trav: 21 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [100, 60], side: [80, 0], rear: [45, 0], top: [33, 90] },
    turret: { front: [203, 25], side: [130, 40], rear: [65, 20], top: [30, 90] },   // 推定: 前の傾き, 横, 後ろ, 上
  },
  est: ['gun.pen', 'gun.rof', 'turret.front.slope', 'turret.side', 'turret.rear', 'turret.top']   // 推定の項目（上の印と同じ）
};
