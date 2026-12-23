// M60A1 パットンの諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m60'] = {
  ton: 52.6,
  gun: { name: '105mm M68', round: 'M392 APDS', cal: 105, pen: 350, v0: 1478, rof: 7 },   // 推定: 貫徹, 発射数
  move: { off: 20, hp: 750, trav: 15 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ
  armor: {
    hull:   { front: [109, 65], side: [74, 0], rear: [30, 0], top: [25, 90] },   // 推定: 前, 後ろ
    turret: { front: [178, 45], side: [76, 40], rear: [50, 0], top: [25, 90] },   // 推定: 前, 横の傾き, 後ろ
  },
  est: ['gun.pen', 'gun.rof', 'hull.front', 'hull.rear', 'turret.front', 'turret.side.slope', 'turret.rear']   // 推定の項目（上の印と同じ）
};
