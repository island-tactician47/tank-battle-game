// III号突撃砲G型 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Sturmgesch%C3%BCtz_III
// 出典: https://en.wikipedia.org/wiki/7.5_cm_KwK_40
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['stug3'] = {
  ton: 23.9,
  gun: { name: '7.5cm StuK40 L/48', round: 'PzGr.39 被帽徹甲弾', cal: 75, pen: 125, v0: 750, rof: 9 },
  move: { off: 20, hp: 300, trav: 36 },
  armor: {
    hull:   { front: [80, 10], side: [30, 0], rear: [50, 10], top: [17, 90] },
    turret: { front: [80, 10], side: [30, 10], rear: [30, 0], top: [17, 80] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'L', 'W']
};
