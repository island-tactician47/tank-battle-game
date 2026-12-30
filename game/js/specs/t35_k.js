// T-35改の諸元。実在しない現代化改修版（架空）で、数値は全部ゲームの値。現代の主力戦車より少し下の装甲・貫徹・機動にしてある（大きさは元の車両のまま）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t35_k'] = {
  ton: 58,
  gun: { name: '架空の76mm高初速砲（40mm機関砲塔2基）', round: 'APFSDS', cal: 76, pen: 540, v0: 1350, rof: 6 },
  move: { off: 35, hp: 1400, trav: 18 },
  armor: {
    hull:   { front: [390, 30], side: [70, 0], rear: [35, 0], top: [30, 90] },
    turret: { front: [500, 0], side: [110, 0], rear: [60, 0], top: [30, 90] },
  },
  est: ['gun', 'move', 'armor']
};
