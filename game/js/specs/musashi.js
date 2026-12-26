// 超重戦車（架空の車両）。迎撃戦の達人ゲージ400で勝った報酬。実在しないので、数値はすべてゲーム用に決めた値
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['musashi'] = {
  ton: 700.0,
  gun: { name: '46cm砲（架空）', round: '榴弾', cal: 460, pen: 600, v0: 780, rof: 2 },
  move: { off: 22, hp: 7000, trav: 18 },
  armor: {
    hull:   { front: [600, 0], side: [300, 0], rear: [200, 0], top: [100, 90] },
    turret: { front: [650, 0], side: [350, 0], rear: [250, 0], top: [120, 90] },
  },
  est: ['ton', 'gun', 'move', 'hull', 'turret']
};
