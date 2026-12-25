// コメット の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Comet_(tank)
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['comet'] = {
  ton: 36,
  gun: { name: '77mm HV', round: 'APCBC 被帽徹甲弾', cal: 76, pen: 130, v0: 785, rof: 10 },
  move: { off: 27, hp: 600, trav: 15 },
  armor: {
    hull:   { front: [76, 0], side: [43, 0], rear: [32, 0], top: [25, 90] },
    turret: { front: [102, 0], side: [64, 5], rear: [57, 0], top: [25, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top']
};
