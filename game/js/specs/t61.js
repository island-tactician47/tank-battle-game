// 61式戦車の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t61'] = {
  ton: 35.0,
  gun: { name: '61式52口径90mm戦車砲', round: '徹甲弾', cal: 90, pen: 200, v0: 910, rof: 8 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 25, hp: 570, trav: 20 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ・砲塔
  armor: {
    hull:   { front: [46, 60], side: [25, 0], rear: [15, 0], top: [15, 90] },   // 推定: 横, 後ろ, 上
    turret: { front: [114, 30], side: [64, 20], rear: [40, 10], top: [25, 90] },   // 推定: 前の傾き, 横, 後ろ, 上
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'hull.side', 'hull.rear', 'hull.top', 'turret.front.slope', 'turret.side', 'turret.rear', 'turret.top']   // 推定の項目（上の印と同じ）
};
