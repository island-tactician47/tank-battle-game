// M18 ヘルキャット の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M18_Hellcat
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m18'] = {
  ton: 17,
  gun: { name: '76mm M1A2', round: 'M62 被帽徹甲榴弾', cal: 76, pen: 116, v0: 792, rof: 10 },
  move: { off: 38, hp: 400, trav: 15 },
  armor: {
    hull:   { front: [13, 68], side: [13, 20], rear: [13, 0], top: [8, 90] },
    turret: { front: [25, 23], side: [13, 20], rear: [13, 0], top: [8, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'hull.front.slope', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'hull.front', 'hull.rear', 'turret.top', 'turret.side', 'turret.rear']
};
