// ヘッツァー(38式駆逐戦車) の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://de.wikipedia.org/wiki/Jagdpanzer_38(t)
// 出典: https://en.wikipedia.org/wiki/7.5_cm_KwK_40
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['hetzer'] = {
  ton: 16,
  gun: { name: '7.5cm PaK39 L/48', round: 'PzGr.39 被帽徹甲弾', cal: 75, pen: 125, v0: 750, rof: 10 },
  move: { off: 20, hp: 160, trav: 36 },
  armor: {
    hull:   { front: [60, 40], side: [20, 0], rear: [20, 0], top: [10, 90] },
    turret: { front: [60, 60], side: [20, 40], rear: [8, 30], top: [8, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0', 'L']
};
