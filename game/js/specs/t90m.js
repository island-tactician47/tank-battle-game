// T-90M プロルィフ の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/T-90
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t90m'] = {
  ton: 48,
  gun: { name: '125mm 2A46M-5', round: '3BM60 APFSDS', cal: 125, pen: 600, v0: 1700, rof: 8 },
  move: { off: 45, hp: 1130, trav: 9 },
  armor: {
    hull:   { front: [750, 0], side: [80, 0], rear: [45, 0], top: [30, 90] },
    turret: { front: [900, 0], side: [300, 0], rear: [100, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor', 'ton', 'gunL', 'gun.name', 'gun.round']
};
