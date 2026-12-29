// VT1改（西ドイツ VT1-2。1975年の2連装120mm砲の無砲塔試験車両）。形と武装は実物、装甲と弾は現代で戦えるように盛った値
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['vt1k'] = {
  ton: 43.0,
  gun: { name: '120mm 滑腔砲 x2', round: 'APFSDS', cal: 120, pen: 950, v0: 1650, rof: 8 },   // 推定: 貫徹, 発射数（改: ゲーム用に盛った値）
  move: { off: 40, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [900, 0], side: [70, 0], rear: [40, 0], top: [30, 90] },   // 推定（改）
    turret: { front: [900, 0], side: [80, 0], rear: [40, 0], top: [30, 90] },   // 推定（改）。固定戦闘室
  },
  est: ['gun.pen', 'gun.rof', 'hull', 'turret']
};
