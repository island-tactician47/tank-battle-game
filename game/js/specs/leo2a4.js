// レオパルト2A4 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Leopard_2
// 出典: https://weaponsystems.net/system/827-Leopard%202A4
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['leo2a4'] = {
  ton: 55.2,
  gun: { name: '120mm Rh120 L/44', round: 'APFSDS', cal: 120, pen: 480, v0: 1650, rof: 8 },
  move: { off: 45, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [600, 0], side: [80, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [700, 0], side: [250, 0], rear: [80, 0], top: [50, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'trav']
};
