// チーフテンの諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['chieftain'] = {
  ton: 55.0,
  gun: { name: '120mm L11', round: 'L15 APDS', cal: 120, pen: 400, v0: 1370, rof: 7 },   // 推定: 貫徹, 発射数
  move: { off: 30, hp: 750, trav: 18 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [120, 72], side: [38, 0], rear: [30, 0], top: [20, 90] },   // 推定: 後ろ, 上
    turret: { front: [195, 60], side: [90, 30], rear: [50, 0], top: [30, 90] },   // 推定: 横, 後ろ, 上
  },
  est: ['gun.pen', 'gun.rof', 'hull.rear', 'hull.top', 'turret.side', 'turret.rear', 'turret.top']   // 推定の項目（上の印と同じ）
};
