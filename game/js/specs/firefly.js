// シャーマン・ファイアフライ Vc の諸元。店（js/campaign/shop.js）で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/Sherman_Firefly
// 出典: https://en.wikipedia.org/wiki/Ordnance_QF_17-pounder
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['firefly'] = {
  ton: 35.3,
  gun: { name: 'QF 17ポンド砲', round: 'APCBC 被帽徹甲弾', cal: 76, pen: 140, v0: 884, rof: 10 },
  move: { off: 20, hp: 425, trav: 15 },
  armor: {
    hull:   { front: [51, 56], side: [38, 0], rear: [38, 10], top: [19, 90] },
    turret: { front: [76, 0], side: [51, 5], rear: [64, 0], top: [25, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'gun.v0', 'move.kmh', 'ton', 'L', 'move.hp', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'W', 'H', 'gunL']
};
