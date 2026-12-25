// メルカバMk.4M の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Merkava
// 出典: https://en.wikipedia.org/wiki/Rheinmetall_Rh-120
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['merkava4'] = {
  ton: 65,
  gun: { name: '120mm MG253', round: 'M338 APFSDS', cal: 120, pen: 580, v0: 1650, rof: 8 },
  move: { off: 55, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [600, 0], side: [150, 0], rear: [40, 0], top: [40, 90] },
    turret: { front: [900, 0], side: [350, 0], rear: [120, 0], top: [50, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor', 'gun.name', 'gun.round', 'gunL', 'year']
};
