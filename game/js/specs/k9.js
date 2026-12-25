// K9 サンダー の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/K9_Thunder
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['k9'] = {
  ton: 47,
  gun: { name: '155mm 52口径榴弾砲 CN98', round: '榴弾', cal: 155, pen: 100, v0: 928, rof: 6 },
  move: { off: 39, hp: 1000, trav: 12 },
  armor: {
    hull:   { front: [19, 70], side: [19, 0], rear: [19, 0], top: [19, 90] },
    turret: { front: [19, 30], side: [19, 10], rear: [19, 0], top: [19, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'move.off', 'move.trav', 'armor']
};
