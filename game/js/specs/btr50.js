// BTR-50 装甲兵員車の諸元。概数で、図面や公式資料との照合はしていない（全項目が推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['btr50'] = {
  ton: 14.2,
  gun: { name: '7.62mm機関銃', round: '徹甲弾', cal: 8, pen: 10, v0: 825, rof: 30 },
  move: { off: 25, hp: 240, trav: 10 },
  armor: {
    hull:   { front: [10, 45], side: [10, 0], rear: [7, 0], top: [6, 90] },
    turret: { front: [7, 0], side: [7, 0], rear: [7, 0], top: [0, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor']
};
