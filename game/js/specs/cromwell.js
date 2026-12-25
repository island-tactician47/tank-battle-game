// クロムウェル Mk.IV の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Cromwell_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['cromwell'] = {
  ton: 28,
  gun: { name: 'QF 75mm', round: 'M61 被帽徹甲榴弾', cal: 75, pen: 74, v0: 619, rof: 12 },
  move: { off: 34, hp: 600, trav: 14 },
  armor: {
    hull:   { front: [64, 0], side: [32, 0], rear: [32, 0], top: [20, 90] },
    turret: { front: [76, 0], side: [64, 0], rear: [57, 0], top: [20, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'hull.side', 'hull.rear', 'hull.top', 'turret.side', 'turret.rear', 'turret.top']
};
