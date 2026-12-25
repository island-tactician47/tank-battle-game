// 96A式戦車 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Type_96_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['type96'] = {
  ton: 42.8,
  gun: { name: '125mm ZPT-98', round: 'APFSDS', cal: 125, pen: 500, v0: 1700, rof: 8 },
  move: { off: 45, hp: 800, trav: 9 },
  armor: {
    hull:   { front: [500, 0], side: [80, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [600, 0], side: [200, 0], rear: [80, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor', 'move.hp', 'gunL', 'L']
};
