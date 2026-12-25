// SU-76M の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['su76'] = {
  ton: 10.5,
  gun: { name: '76.2mm ZiS-3', round: 'BR-350A 徹甲榴弾', cal: 76.2, pen: 69, v0: 662, rof: 10 },
  move: { off: 25, hp: 140, trav: 36 },
  armor: {
    hull:   { front: [35, 30], side: [15, 0], rear: [15, 0], top: [10, 90] },
    turret: { front: [35, 25], side: [10, 25], rear: [10, 20], top: [0, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'ton', 'gun.v0']
};
