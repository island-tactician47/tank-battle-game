// AMX-13改の諸元。実在しない現代化改修版（架空）で、数値は全部ゲームの値。現代の主力戦車より少し下の装甲・貫徹・機動にしてある（大きさは元の車両のまま）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['amx13_k'] = {
  ton: 22,
  gun: { name: '架空の90mm蓄圧式自動装填砲', round: 'APFSDS', cal: 90, pen: 640, v0: 1350, rof: 12 },
  move: { off: 45, hp: 540, trav: 10 },
  armor: {
    hull:   { front: [300, 55], side: [70, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [420, 45], side: [80, 0], rear: [45, 0], top: [30, 90] },
  },
  est: ['gun', 'move', 'armor']
};
