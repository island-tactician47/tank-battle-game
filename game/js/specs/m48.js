// M48A3 パットン の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M48_Patton
// 出典: https://vietnam.net.pl/M48en.htm
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m48'] = {
  ton: 45,
  gun: { name: '90mm M41', round: 'AP', cal: 90, pen: 190, v0: 914, rof: 8 },
  move: { off: 24, hp: 750, trav: 15 },
  armor: {
    hull:   { front: [110, 60], side: [76, 0], rear: [44, 30], top: [57, 90] },
    turret: { front: [178, 0], side: [76, 20], rear: [51, 10], top: [25, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'trav']
};
