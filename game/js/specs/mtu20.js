// MTU-20 架橋戦車（T-55の車体）の諸元。概数で、図面や公式資料との照合はしていない（全項目が推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['mtu20'] = {
  ton: 37.0,
  gun: { name: '武装なし', round: '-', cal: 7, pen: 5, v0: 800, rof: 1 },
  move: { off: 30, hp: 580, trav: 30 },
  armor: {
    hull:   { front: [100, 60], side: [80, 0], rear: [45, 0], top: [33, 90] },
    turret: { front: [100, 30], side: [80, 30], rear: [45, 20], top: [30, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor']
};
