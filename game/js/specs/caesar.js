// CAESAR 6x6 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/CAESAR_self-propelled_howitzer
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['caesar'] = {
  ton: 17.7,
  gun: { name: '155mm 52口径榴弾砲', round: '榴弾', cal: 155, pen: 100, v0: 930, rof: 6 },
  move: { off: 45, hp: 240, trav: 12 },
  armor: {
    hull:   { front: [7, 10], side: [7, 0], rear: [7, 0], top: [7, 90] },
    turret: { front: [5, 0], side: [5, 0], rear: [5, 0], top: [3, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
