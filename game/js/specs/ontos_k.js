// M50 オントス改の諸元。実在しない現代化改修版（架空）で、数値は全部ゲームの値。現代の主力戦車より少し下の装甲・貫徹・機動にしてある（大きさは元の車両のまま）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['ontos_k'] = {
  ton: 16,
  gun: { name: '架空の改良型106mm無反動砲 x6', round: '多目的対戦車榴弾', cal: 105, pen: 620, v0: 900, rof: 5 },
  move: { off: 45, hp: 400, trav: 10 },
  armor: {
    hull:   { front: [320, 45], side: [60, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [430, 30], side: [70, 0], rear: [40, 0], top: [30, 90] },
  },
  est: ['gun', 'move', 'armor']
};
