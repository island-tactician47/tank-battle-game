// ヤークトパンター の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Jagdpanther
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['jagdpanther'] = {
  ton: 45.5,
  gun: { name: '8.8cm PaK43/3 L/71', round: 'PzGr.39/43 被帽徹甲弾', cal: 88, pen: 205, v0: 1000, rof: 8 },
  move: { off: 20, hp: 700, trav: 36 },
  armor: {
    hull:   { front: [60, 55], side: [40, 0], rear: [40, 30], top: [16, 90] },
    turret: { front: [80, 55], side: [50, 30], rear: [40, 35], top: [25, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0', 'L']
};
