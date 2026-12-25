// K2 黒豹 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/K2_Black_Panther
// 出典: https://en.wikipedia.org/wiki/Rheinmetall_Rh-120
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['k2'] = {
  ton: 55,
  gun: { name: '120mm CN08 L55', round: 'K279 APFSDS', cal: 120, pen: 750, v0: 1750, rof: 10 },
  move: { off: 50, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [700, 0], side: [100, 0], rear: [40, 0], top: [40, 90] },
    turret: { front: [800, 0], side: [300, 0], rear: [100, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor', 'gun.name', 'gun.round', 'gunL']
};
