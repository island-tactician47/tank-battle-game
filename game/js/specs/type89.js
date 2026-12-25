// 八九式中戦車 乙 の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['type89'] = {
  ton: 12.8,
  gun: { name: '九〇式五糎七戦車砲', round: '九〇式榴弾/徹甲弾', cal: 57, pen: 20, v0: 380, rof: 10 },
  move: { off: 12, hp: 120, trav: 30 },
  armor: {
    hull:   { front: [17, 10], side: [15, 0], rear: [15, 0], top: [10, 90] },
    turret: { front: [17, 10], side: [15, 10], rear: [15, 10], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
