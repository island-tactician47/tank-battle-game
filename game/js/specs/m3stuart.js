// M5A1 スチュアート の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M5_Stuart
// 出典: https://en.wikipedia.org/wiki/M3_Stuart
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m3stuart'] = {
  ton: 15.2,
  gun: { name: '37mm M6', round: 'M51 被帽徹甲弾', cal: 37, pen: 61, v0: 884, rof: 20 },
  move: { off: 32, hp: 220, trav: 15 },
  armor: {
    hull:   { front: [29, 48], side: [25, 0], rear: [25, 0], top: [13, 90] },
    turret: { front: [38, 10], side: [32, 0], rear: [32, 0], top: [13, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top']
};
