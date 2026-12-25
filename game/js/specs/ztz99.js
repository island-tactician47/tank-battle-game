// 99A式戦車 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Type_99_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['ztz99'] = {
  ton: 55,
  gun: { name: '125mm ZPT-98', round: 'APFSDS', cal: 125, pen: 650, v0: 1750, rof: 8 },
  move: { off: 54, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [800, 0], side: [100, 0], rear: [50, 0], top: [30, 90] },
    turret: { front: [900, 0], side: [300, 0], rear: [100, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor', 'gunL']
};
