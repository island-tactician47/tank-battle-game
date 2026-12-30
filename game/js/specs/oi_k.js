// オイ車改の諸元。実在しない現代化改修版（架空）で、数値は全部ゲームの値。現代の主力戦車より少し下の装甲・貫徹・機動にしてある（大きさは元の車両のまま）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['oi_k'] = {
  ton: 160,
  gun: { name: '架空の改良型105mm砲（40mm機関砲塔2基）', round: 'APFSDS', cal: 105, pen: 560, v0: 1300, rof: 5 },
  move: { off: 35, hp: 3200, trav: 12 },
  armor: {
    hull:   { front: [430, 0], side: [70, 0], rear: [35, 0], top: [40, 90] },
    turret: { front: [500, 10], side: [120, 0], rear: [70, 0], top: [40, 90] },
  },
  est: ['gun', 'move', 'armor']
};
