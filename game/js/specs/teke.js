// 九七式軽装甲車 の諸元。史実モードだけに出る。 数値は render/stock_specs（公開資料の概数と推定）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['teke'] = {
  ton: 4.75,
  gun: { name: '九四式三十七粍戦車砲', round: '九四式徹甲弾', cal: 37, pen: 25, v0: 600, rof: 12 },
  move: { off: 27, hp: 65, trav: 24 },
  armor: {
    hull:   { front: [16, 30], side: [12, 10], rear: [10, 20], top: [6, 90] },
    turret: { front: [16, 12], side: [12, 12], rear: [12, 12], top: [6, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.round', 'move.off', 'move.trav', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'hull.front.slope', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']
};
