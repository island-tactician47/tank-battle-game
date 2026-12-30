// M5A1 スチュアート改の諸元。実在しない現代化改修版（架空）で、数値は全部ゲームの値。現代の主力戦車より少し下の装甲・貫徹・機動にしてある（大きさは元の車両のまま）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m3stuart_k'] = {
  ton: 22,
  gun: { name: '架空の37mm高初速砲', round: 'APFSDS', cal: 37, pen: 560, v0: 1450, rof: 20 },
  move: { off: 45, hp: 540, trav: 9 },
  armor: {
    hull:   { front: [330, 48], side: [70, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [500, 10], side: [90, 0], rear: [60, 0], top: [30, 90] },
  },
  est: ['gun', 'move', 'armor']
};
