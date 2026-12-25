// ヴェスペ の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Wespe
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['wespe'] = {
  ton: 11,
  gun: { name: '10.5cm leFH18/2 L/28', round: '榴弾・成形炸薬弾(ゲーム用の値)', cal: 105, pen: 60, v0: 470, rof: 6 },
  move: { off: 20, hp: 140, trav: 36 },
  armor: {
    hull:   { front: [30, 20], side: [15, 0], rear: [15, 0], top: [10, 90] },
    turret: { front: [10, 30], side: [10, 10], rear: [8, 8], top: [0, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
