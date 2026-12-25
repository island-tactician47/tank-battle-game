// 7.5cm PaK40 対戦車砲 の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['pak40'] = {
  ton: 1.43,
  gun: { name: '7.5cm PaK40 L/46', round: 'PzGr.39 被帽徹甲弾', cal: 75, pen: 125, v0: 792, rof: 14 },
  move: { off: 0, hp: 0, trav: 45 },
  armor: {
    hull:   { front: [4, 0], side: [2, 0], rear: [2, 0], top: [2, 90] },
    turret: { front: [8, 5], side: [4, 0], rear: [1, 0], top: [1, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
