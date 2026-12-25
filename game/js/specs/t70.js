// T-70 の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t70'] = {
  ton: 9.8,
  gun: { name: '45mm 20K', round: 'BR-240 徹甲弾', cal: 45, pen: 43, v0: 760, rof: 8 },
  move: { off: 25, hp: 140, trav: 22 },
  armor: {
    hull:   { front: [35, 61], side: [15, 0], rear: [25, 44], top: [10, 90] },
    turret: { front: [50, 0], side: [35, 23], rear: [35, 23], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
