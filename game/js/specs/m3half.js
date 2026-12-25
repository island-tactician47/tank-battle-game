// M3 半装軌車 の諸元。形と諸元だけで、店には出さない（半装軌車）。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M3_half-track
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m3half'] = {
  ton: 8,
  gun: { name: '12.7mm M2 重機関銃', round: 'M2 徹甲弾', cal: 12.7, pen: 19, v0: 890, rof: 450 },
  move: { off: 30, hp: 148, trav: 6 },
  armor: {
    hull:   { front: [12, 0], side: [6, 0], rear: [6, 0], top: [6, 90] },
    turret: { front: [6, 0], side: [6, 0], rear: [6, 0], top: [6, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'hull.front.slope', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']
};
