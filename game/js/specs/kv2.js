// KV-2 重戦車 の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://ru.wikipedia.org/wiki/%D0%9A%D0%92-2
// 出典: https://en.wikipedia.org/wiki/KV_tank_family
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['kv2'] = {
  ton: 52,
  gun: { name: '152mm M-10T 榴弾砲', round: '対コンクリート弾', cal: 152.4, pen: 110, v0: 436, rof: 2 },
  move: { off: 14, hp: 600, trav: 60 },
  armor: {
    hull:   { front: [75, 30], side: [75, 0], rear: [70, 40], top: [30, 90] },
    turret: { front: [110, 5], side: [75, 3], rear: [75, 3], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'move.trav', 'armor', 'gunL', 'L', 'kmh']
};
