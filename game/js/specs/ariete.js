// C1 アリエテ の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Ariete
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['ariete'] = {
  ton: 54,
  gun: { name: '120mm OTO Breda L44', round: 'APFSDS', cal: 120, pen: 550, v0: 1650, rof: 7 },
  move: { off: 42, hp: 1270, trav: 9 },
  armor: {
    hull:   { front: [500, 0], side: [80, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [600, 0], side: [200, 0], rear: [80, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor', 'L', 'gunL']
};
