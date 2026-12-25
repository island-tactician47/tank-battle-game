// M142 HIMARS の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M142_HIMARS
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['himars'] = {
  ton: 16.2,
  gun: { name: '227mm 6連装ロケット発射機', round: 'M26/M31 ロケット（榴弾）', cal: 227, pen: 50, v0: 800, rof: 8 },
  move: { off: 40, hp: 290, trav: 36 },
  armor: {
    hull:   { front: [7, 20], side: [7, 0], rear: [7, 0], top: [7, 90] },
    turret: { front: [5, 0], side: [5, 0], rear: [5, 0], top: [3, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
