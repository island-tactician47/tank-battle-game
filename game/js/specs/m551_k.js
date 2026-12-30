// M551 シェリダン改の諸元。実在しない現代化改修版（架空）で、数値は全部ゲームの値。現代の主力戦車より少し下の装甲・貫徹・機動にしてある（大きさは元の車両のまま）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m551_k'] = {
  ton: 24,
  gun: { name: '架空の改良型152mmガンランチャー', round: '多目的対戦車榴弾（榴弾）', cal: 152, pen: 620, v0: 800, rof: 3 },
  move: { off: 45, hp: 600, trav: 9 },
  armor: {
    hull:   { front: [250, 60], side: [70, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [480, 10], side: [90, 0], rear: [60, 0], top: [30, 90] },
  },
  est: ['gun', 'move', 'armor']
};
