// 九四式軽装甲車 の諸元。史実モードだけに出る。 数値は render/stock_specs（公開資料の概数と推定）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['type94'] = {
  ton: 3.4,
  gun: { name: '九一式車載軽機関銃', round: '6.5mm 普通弾', cal: 6.5, pen: 6, v0: 700, rof: 300 },
  move: { off: 25, hp: 32, trav: 20 },
  armor: {
    hull:   { front: [12, 30], side: [12, 10], rear: [10, 20], top: [8, 90] },
    turret: { front: [12, 10], side: [12, 10], rear: [12, 10], top: [8, 90] },
  },
  est: ['gunL', 'gun.pen', 'gun.v0', 'gun.rof', 'gun.round', 'move.off', 'move.trav', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'hull.front.slope', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']
};
