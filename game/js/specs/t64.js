// T-64A の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/T-64
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t64'] = {
  ton: 38,
  gun: { name: '125mm 2A46', round: 'APFSDS', cal: 125, pen: 420, v0: 1700, rof: 8 },
  move: { off: 40, hp: 700, trav: 18 },
  armor: {
    hull:   { front: [200, 68], side: [80, 0], rear: [45, 0], top: [30, 90] },
    turret: { front: [400, 25], side: [150, 30], rear: [60, 10], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'trav', 'L']
};
