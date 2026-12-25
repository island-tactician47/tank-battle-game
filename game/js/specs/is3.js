// IS-3 重戦車 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://ru.wikipedia.org/wiki/%D0%98%D0%A1-3
// 出典: https://en.wikipedia.org/wiki/IS-3
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['is3'] = {
  ton: 45.8,
  gun: { name: '122mm D-25T', round: 'BR-471 徹甲榴弾', cal: 122, pen: 150, v0: 795, rof: 3 },
  move: { off: 19, hp: 520, trav: 30 },
  armor: {
    hull:   { front: [110, 55], side: [90, 60], rear: [60, 48], top: [20, 90] },
    turret: { front: [250, 30], side: [110, 40], rear: [60, 30], top: [30, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'move.trav', 'armor', 'gunL', 'W', 'kmh', 'ton']
};
