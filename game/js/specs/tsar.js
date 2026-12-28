// ツァーリ・タンク（1915 年の試作）の諸元。砲の構成は計画の概数で、性能はゲーム用に決めた
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['tsar'] = {
  ton: 60,
  gun: { name: '76.2mm砲', round: '榴弾', cal: 76, pen: 40, v0: 380, rof: 6 },
  move: { off: 12, hp: 500, trav: 30 },
  armor: {
    hull:   { front: [10, 0], side: [8, 0], rear: [8, 0], top: [6, 90] },
    turret: { front: [10, 0], side: [8, 0], rear: [8, 0], top: [6, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor']
};
