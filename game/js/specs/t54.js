// T-54 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/T-54/T-55
// 出典: https://www.historyofwar.org/articles/weapons_t54.html
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t54'] = {
  ton: 36,
  gun: { name: '100mm D-10T', round: 'AP', cal: 100, pen: 185, v0: 895, rof: 5 },
  move: { off: 30, hp: 500, trav: 21 },
  armor: {
    hull:   { front: [100, 60], side: [80, 0], rear: [60, 0], top: [30, 90] },
    turret: { front: [203, 30], side: [130, 35], rear: [60, 30], top: [30, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'trav']
};
