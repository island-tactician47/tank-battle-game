// T-55 地雷処理車・ブルドーザーの諸元。概数で、図面や公式資料との照合はしていない（全項目が推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['dozer'] = {
  ton: 39.0,
  gun: { name: '武装なし', round: '-', cal: 7, pen: 5, v0: 800, rof: 1 },
  move: { off: 25, hp: 580, trav: 30 },
  armor: {
    hull:   { front: [100, 60], side: [80, 0], rear: [45, 0], top: [33, 90] },
    turret: { front: [203, 25], side: [130, 40], rear: [65, 20], top: [30, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor']
};
