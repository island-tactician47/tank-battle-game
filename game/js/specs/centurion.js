// センチュリオン Mk.10（105mm）の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['centurion'] = {
  ton: 51.8,
  gun: { name: '105mm L7', round: 'L28 APDS', cal: 105, pen: 320, v0: 1478, rof: 8 },   // 推定: 貫徹, 発射数
  move: { off: 25, hp: 650, trav: 15 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [76, 57], side: [51, 12], rear: [38, 0], top: [29, 90] },   // 推定: 上
    turret: { front: [152, 20], side: [89, 10], rear: [89, 0], top: [29, 90] },   // 推定: 前の傾き, 横の傾き, 後ろ, 上
  },
  est: ['gun.pen', 'gun.rof', 'hull.top', 'turret.front.slope', 'turret.side.slope', 'turret.rear', 'turret.top']   // 推定の項目（上の印と同じ）
};
