// チャレンジャー1 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Challenger_1
// 出典: https://www.historyofwar.org/articles/weapons_challenger.html
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['chally1'] = {
  ton: 62,
  gun: { name: '120mm L11A5', round: 'APDS', cal: 120, pen: 450, v0: 1370, rof: 7 },
  move: { off: 35, hp: 1200, trav: 14 },
  armor: {
    hull:   { front: [500, 0], side: [100, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [750, 0], side: [250, 0], rear: [80, 0], top: [50, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'trav']
};
