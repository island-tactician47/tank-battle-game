// ナースホルン の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Nashorn
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['nashorn'] = {
  ton: 24,
  gun: { name: '8.8cm PaK43/1 L/71', round: 'PzGr.39/43 被帽徹甲弾', cal: 88, pen: 205, v0: 1000, rof: 8 },
  move: { off: 20, hp: 296, trav: 36 },
  armor: {
    hull:   { front: [30, 12], side: [20, 0], rear: [20, 21], top: [15, 90] },
    turret: { front: [15, 30], side: [10, 15], rear: [10, 10], top: [0, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
