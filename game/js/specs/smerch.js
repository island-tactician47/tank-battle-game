// BM-30 スメルチ（9A52-2） の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/BM-30_Smerch
// 出典: https://en.wikipedia.org/wiki/MAZ-543
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['smerch'] = {
  ton: 43.7,
  gun: { name: '300mm 12連装発射機', round: '300mm ロケット弾', cal: 300, pen: 60, v0: 750, rof: 19 },
  move: { off: 35, hp: 525, trav: 36 },
  armor: {
    hull:   { front: [7, 0], side: [7, 0], rear: [7, 0], top: [7, 90] },
    turret: { front: [5, 0], side: [5, 0], rear: [5, 0], top: [5, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
