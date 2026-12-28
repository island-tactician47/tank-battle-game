// PL-01（ポーランド、2013年の構想。実物は模型だけ）の諸元。見た目だけ再現し、ステルスの性能は付けない。砲は 105mm か 120mm の案で、ここは 120mm
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/PL-01 （砲の性能・装甲は推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['pl01'] = {
  ton: 35,
  gun: { name: '120mm（無人砲塔・自動装填）', round: 'APFSDS', cal: 120, pen: 550, v0: 1650, rof: 6 },   // 発射数は資料の値。推定: 貫徹, 初速
  move: { off: 50, hp: 940, trav: 10 },   // 推定: 砲塔
  armor: {
    hull:   { front: [180, 0], side: [50, 0], rear: [30, 0], top: [20, 90] },   // 推定: 全部（資料は「前は STANAG 4569 レベル5以上」）
    turret: { front: [150, 0], side: [40, 0], rear: [25, 0], top: [20, 90] },
  },
  est: ['gun.name', 'gun.pen', 'gun.v0', 'move.trav', 'armor']
};
