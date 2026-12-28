// 五式中戦車 チリ の諸元（試作。1945年に武装のない試作車1両だけ完成）。主砲はチトと同じ五式七糎半戦車砲で、試作では半自動の装填装置を付けた（のちに外された）。装填の速さはその前提の推定
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Type_5_Chi-Ri_medium_tank ・ https://en.wikipedia.org/wiki/Type_5_75_mm_tank_gun
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['chiri'] = {
  ton: 37,
  gun: { name: '五式七糎半戦車砲', round: '一式徹甲弾', cal: 75, pen: 100, v0: 821, rof: 15 },   // 推定: 貫徹, 発射数（半自動装填）
  move: { off: 25, hp: 550, trav: 24 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [75, 20], side: [50, 0], rear: [50, 0], top: [12, 90] },   // 推定: 前の傾き, 上
    turret: { front: [75, 10], side: [50, 10], rear: [50, 10], top: [12, 90] },   // 推定: 前（資料は「砲塔 50mm」とだけ）, 傾き, 上
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'hull.front.slope', 'hull.top', 'turret.front', 'turret.side.slope', 'turret.rear.slope', 'turret.top']
};
