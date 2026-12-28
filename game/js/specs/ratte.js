// P.1000 ラーテ（計画のみ）。重量1000t・28cm連装砲。装甲は公開の計画値（正面360mm）を目安にしたゲーム用の値
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['ratte'] = {
  ton: 1000.0,
  gun: { name: '28cm連装砲', round: '榴弾', cal: 283, pen: 450, v0: 820, rof: 3 },
  move: { off: 16, hp: 16000, trav: 6 },
  armor: {
    hull:   { front: [360, 0], side: [220, 0], rear: [180, 0], top: [80, 90] },
    turret: { front: [360, 0], side: [220, 0], rear: [200, 0], top: [90, 90] },
  },
  est: ['ton', 'gun', 'move', 'hull', 'turret']
};
