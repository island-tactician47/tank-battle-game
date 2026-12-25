// 57mm対戦車砲 M1 の諸元。史実モードだけに出る。 数値は render/stock_specs（公開資料の概数と推定）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m57'] = {
  ton: 1.215,
  gun: { name: '57mm M1 L/50', round: 'M86 被帽徹甲弾', cal: 57, pen: 98, v0: 823, rof: 15 },
  move: { off: 0, hp: 0, trav: 45 },
  armor: {
    hull:   { front: [4, 0], side: [2, 0], rear: [2, 0], top: [2, 90] },
    turret: { front: [7, 8], side: [5, 0], rear: [1, 0], top: [1, 90] },
  },
  est: ['L', 'move.trav', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'hull.front.slope', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']
};
