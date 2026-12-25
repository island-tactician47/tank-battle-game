// M36 ジャクソン の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M36_tank_destroyer
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m36'] = {
  ton: 29,
  gun: { name: '90mm M3', round: 'M82 被帽徹甲榴弾', cal: 90, pen: 168, v0: 813, rof: 8 },
  move: { off: 22, hp: 450, trav: 15 },
  armor: {
    hull:   { front: [38, 55], side: [19, 38], rear: [19, 38], top: [19, 90] },
    turret: { front: [76, 0], side: [32, 15], rear: [44, 0], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear', 'turret.top']
};
