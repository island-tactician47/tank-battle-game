// BT-5 の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['bt5'] = {
  ton: 11.5,
  gun: { name: '45mm 20K', round: 'BR-240 徹甲弾', cal: 45, pen: 38, v0: 760, rof: 12 },
  move: { off: 32, hp: 400, trav: 15 },
  armor: {
    hull:   { front: [13, 20], side: [13, 0], rear: [10, 0], top: [10, 90] },
    turret: { front: [13, 0], side: [13, 0], rear: [13, 0], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
