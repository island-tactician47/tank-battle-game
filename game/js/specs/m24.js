// M24 チャーフィー の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M24_Chaffee
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m24'] = {
  ton: 18.4,
  gun: { name: '75mm M6', round: 'M61 被帽徹甲榴弾', cal: 75, pen: 70, v0: 619, rof: 12 },
  move: { off: 25, hp: 220, trav: 15 },
  armor: {
    hull:   { front: [25, 60], side: [25, 12], rear: [19, 0], top: [13, 90] },
    turret: { front: [38, 0], side: [25, 20], rear: [25, 0], top: [13, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top']
};
