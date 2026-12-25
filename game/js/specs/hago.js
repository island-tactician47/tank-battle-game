// 九五式軽戦車 ハ号 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Type_95_Ha-Go_light_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['hago'] = {
  ton: 7.4,
  gun: { name: '九四式三十七粍戦車砲', round: '九四式徹甲弾', cal: 37, pen: 25, v0: 575, rof: 15 },
  move: { off: 25, hp: 120, trav: 20 },
  armor: {
    hull:   { front: [12, 20], side: [12, 0], rear: [9, 0], top: [9, 90] },
    turret: { front: [12, 10], side: [12, 10], rear: [12, 10], top: [9, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'hull.rear', 'hull.top', 'turret.top', 'hull.front.slope', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']
};
