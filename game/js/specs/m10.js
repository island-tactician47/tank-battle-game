// M10 駆逐戦車 の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m10'] = {
  ton: 29.6,
  gun: { name: '3インチ M7', round: 'M62 被帽徹甲榴弾', cal: 76, pen: 121, v0: 792, rof: 10 },
  move: { off: 20, hp: 375, trav: 60 },
  armor: {
    hull:   { front: [38, 55], side: [19, 38], rear: [19, 38], top: [19, 90] },
    turret: { front: [57, 45], side: [25, 15], rear: [25, 0], top: [19, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
