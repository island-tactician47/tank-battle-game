// クーゲルパンツァーの諸元。資料がほとんど残っていないので、多くはゲーム用の推定
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['kugel'] = {
  ton: 1.8,
  gun: { name: '7.92mm機関銃', round: '徹甲弾', cal: 8, pen: 12, v0: 760, rof: 900 },
  move: { off: 25, hp: 25, trav: 30 },
  armor: {
    hull:   { front: [5, 0], side: [5, 0], rear: [5, 0], top: [5, 90] },
    turret: { front: [5, 0], side: [5, 0], rear: [5, 0], top: [5, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor']
};
