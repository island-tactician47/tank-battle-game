// KV-1 重戦車 1941年型 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://ru.wikipedia.org/wiki/%D0%9A%D0%92-1
// 出典: https://en.wikipedia.org/wiki/KV_tank_family
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['kv1'] = {
  ton: 45,
  gun: { name: '76.2mm ZiS-5', round: 'BR-350A 徹甲榴弾', cal: 76.2, pen: 70, v0: 662, rof: 6 },
  move: { off: 16, hp: 600, trav: 26 },
  armor: {
    hull:   { front: [75, 30], side: [75, 0], rear: [70, 40], top: [30, 90] },
    turret: { front: [90, 20], side: [75, 15], rear: [75, 15], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'move.trav', 'armor', 'gunL', 'ton', 'L']
};
