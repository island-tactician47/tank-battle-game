// SU-100 駆逐戦車 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://ru.wikipedia.org/wiki/%D0%A1%D0%A3-100
// 出典: https://en.wikipedia.org/wiki/SU-100
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['su100'] = {
  ton: 31.6,
  gun: { name: '100mm D-10S', round: 'BR-412 徹甲榴弾', cal: 100, pen: 160, v0: 895, rof: 5 },
  move: { off: 25, hp: 500, trav: 36 },
  armor: {
    hull:   { front: [45, 55], side: [45, 40], rear: [45, 48], top: [20, 90] },
    turret: { front: [75, 50], side: [45, 20], rear: [45, 0], top: [20, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'move.trav', 'armor', 'gunL']
};
