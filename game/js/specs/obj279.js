// オブイェークト279（試作重戦車）の諸元。公開資料の概数で、一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['obj279'] = {
  ton: 60,
  gun: { name: '130mm M-65', round: '徹甲弾', cal: 130, pen: 290, v0: 1000, rof: 6 },
  move: { off: 30, hp: 1000, trav: 14 },
  armor: {
    hull:   { front: [192, 45], side: [182, 0], rear: [100, 30], top: [40, 90] },
    turret: { front: [305, 0], side: [217, 15], rear: [110, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor']
};
