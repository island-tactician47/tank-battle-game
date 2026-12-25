// TOS-1A ソルンツェペク の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/TOS-1
// 出典: https://en.wikipedia.org/wiki/T-72
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['tos1a'] = {
  ton: 45.3,
  gun: { name: '220mm 24連装発射機', round: 'サーモバリック弾', cal: 220, pen: 40, v0: 300, rof: 120 },
  move: { off: 35, hp: 840, trav: 15 },
  armor: {
    hull:   { front: [80, 68], side: [45, 0], rear: [45, 0], top: [20, 90] },
    turret: { front: [15, 0], side: [15, 0], rear: [15, 0], top: [15, 90] },
  },
  est: ['L', 'H', 'gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
