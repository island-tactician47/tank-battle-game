// T-26 軽戦車 (1933年型) の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/T-26
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t26'] = {
  ton: 9.6,
  gun: { name: '45mm 20K', round: 'BR-240 徹甲弾', cal: 45, pen: 38, v0: 760, rof: 12 },
  move: { off: 18, hp: 90, trav: 15 },
  armor: {
    hull:   { front: [15, 18], side: [15, 0], rear: [15, 0], top: [10, 90] },
    turret: { front: [15, 0], side: [15, 0], rear: [15, 0], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
