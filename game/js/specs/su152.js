// SU-152 重自走砲 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://ru.wikipedia.org/wiki/%D0%A1%D0%A3-152
// 出典: https://en.wikipedia.org/wiki/SU-152
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['su152'] = {
  ton: 45.5,
  gun: { name: '152mm ML-20S', round: 'BR-540 徹甲榴弾', cal: 152.4, pen: 125, v0: 600, rof: 2 },
  move: { off: 22, hp: 600, trav: 36 },
  armor: {
    hull:   { front: [60, 70], side: [60, 0], rear: [60, 40], top: [30, 90] },
    turret: { front: [75, 30], side: [60, 25], rear: [60, 10], top: [20, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'move.trav', 'armor', 'gunL']
};
