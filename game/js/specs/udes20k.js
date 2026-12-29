// UDES XX20改（スウェーデン。1982年の連節式の試験車両。前の車体の砲架に 120mm 砲）。形と武装は実物、装甲と弾は現代で戦えるように盛った値
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['udes20k'] = {
  ton: 24.0,
  gun: { name: '120mm Rh L44', round: 'APFSDS', cal: 120, pen: 950, v0: 1650, rof: 8 },   // 推定: 貫徹, 発射数（改: ゲーム用に盛った値）
  move: { off: 45, hp: 600, trav: 6 },
  armor: {
    hull:   { front: [850, 0], side: [40, 0], rear: [40, 0], top: [30, 90] },   // 推定（改）
    turret: { front: [850, 0], side: [50, 0], rear: [40, 0], top: [30, 90] },   // 推定（改）。固定戦闘室
  },
  est: ['gun.pen', 'gun.rof', 'hull', 'turret']
};
