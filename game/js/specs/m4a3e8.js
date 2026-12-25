// M4A3E8 シャーマン の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M4_Sherman
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m4a3e8'] = {
  ton: 33.7,
  gun: { name: '76mm M1A2', round: 'M62 被帽徹甲榴弾', cal: 76, pen: 116, v0: 792, rof: 10 },
  move: { off: 24, hp: 450, trav: 15 },
  armor: {
    hull:   { front: [64, 47], side: [38, 0], rear: [38, 10], top: [19, 90] },
    turret: { front: [89, 0], side: [64, 10], rear: [64, 0], top: [25, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'move.hp', 'move.kmh', 'ton', 'L', 'W', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'H', 'gunL']
};
