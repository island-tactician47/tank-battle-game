// T-80B の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/T-80
// 出典: https://inetres.com/gp/military/cv/tank/T-80.html
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t80'] = {
  ton: 42.5,
  gun: { name: '125mm 2A46', round: 'APFSDS', cal: 125, pen: 450, v0: 1700, rof: 8 },
  move: { off: 48, hp: 1000, trav: 15 },
  armor: {
    hull:   { front: [220, 68], side: [80, 0], rear: [45, 0], top: [30, 90] },
    turret: { front: [500, 25], side: [150, 30], rear: [60, 10], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'trav']
};
