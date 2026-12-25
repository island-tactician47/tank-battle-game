// III号戦車L型 の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['pz3'] = {
  ton: 23,
  gun: { name: '5cm KwK39 L/60', round: 'PzGr.39 被帽徹甲弾', cal: 50, pen: 85, v0: 835, rof: 12 },
  move: { off: 20, hp: 300, trav: 15 },
  armor: {
    hull:   { front: [70, 9], side: [30, 0], rear: [50, 10], top: [17, 90] },
    turret: { front: [70, 15], side: [30, 25], rear: [30, 12], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
