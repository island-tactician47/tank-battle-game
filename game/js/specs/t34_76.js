// T-34-76 の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t34_76'] = {
  ton: 30.9,
  gun: { name: '76.2mm F-34', round: 'BR-350A 徹甲榴弾', cal: 76.2, pen: 69, v0: 662, rof: 6 },
  move: { off: 30, hp: 500, trav: 14 },
  armor: {
    hull:   { front: [45, 60], side: [45, 40], rear: [45, 48], top: [20, 90] },
    turret: { front: [60, 30], side: [52, 25], rear: [52, 25], top: [20, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'L', 'H', 'ton', 'gun.v0']
};
