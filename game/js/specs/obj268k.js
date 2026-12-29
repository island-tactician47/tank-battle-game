// Object 268改（ソ連。1956年の試作。T-10 の車体に 152mm M-64）。形と武装は実物、装甲と弾は現代で戦えるように盛った値
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['obj268k'] = {
  ton: 50.0,
  gun: { name: '152mm M-64', round: '徹甲弾', cal: 152, pen: 1000, v0: 950, rof: 4 },   // 推定: 貫徹, 発射数（改: ゲーム用に盛った値）
  move: { off: 30, hp: 750, trav: 14 },
  armor: {
    hull:   { front: [1100, 0], side: [90, 0], rear: [40, 0], top: [30, 90] },   // 推定（改）
    turret: { front: [1100, 0], side: [110, 0], rear: [40, 0], top: [30, 90] },   // 推定（改）。固定戦闘室
  },
  est: ['gun.pen', 'gun.rof', 'hull', 'turret']
};
