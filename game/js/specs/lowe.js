// VK72.01 レーヴェ の諸元。計画のみ（1942年に中止）。重い方の案（約90t）に 10.5cm L/70 砲
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Panzer_VII_L%C3%B6we （寸法・傾き・砲の性能は推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['lowe'] = {
  ton: 90,
  gun: { name: '10.5cm KwK L/70', round: '徹甲弾', cal: 105, pen: 200, v0: 1000, rof: 5 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 18, hp: 1000, trav: 40 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [120, 50], side: [100, 0], rear: [80, 30], top: [40, 90] },    // 推定: 傾き, 後ろ, 上
    turret: { front: [140, 15], side: [100, 20], rear: [100, 20], top: [40, 90] },  // 推定: 全部（資料は前 100〜120mm・横 80〜100mm）
  },
  est: ['ton', 'gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'L', 'W', 'H', 'gunL']
};
