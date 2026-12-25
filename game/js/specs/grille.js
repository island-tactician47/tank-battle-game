// グリレ（15cm自走歩兵砲） の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数と推定）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['grille'] = {
  ton: 11.5,
  gun: { name: '15cm sIG33/1', round: '榴弾', cal: 150, pen: 70, v0: 240, rof: 3 },
  move: { off: 20, hp: 147, trav: 36 },
  armor: {
    hull:   { front: [15, 20], side: [15, 0], rear: [10, 0], top: [8, 90] },
    turret: { front: [10, 20], side: [10, 10], rear: [10, 10], top: [0, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
