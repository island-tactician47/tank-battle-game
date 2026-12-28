// KF51 パンター（開発中の車両）の諸元。値は公開資料の概数で、一次資料とは照合していない。est は資料に無く推定した項目
// 出典: https://en.wikipedia.org/wiki/Panther_KF51
// 出典: https://en.wikipedia.org/wiki/Rheinmetall_Rh-130
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['kf51'] = {
  ton: 59,
  gun: { name: '130mm Rh-130 L/52', round: 'APFSDS', cal: 130, pen: 850, v0: 1700, rof: 10 },
  move: { off: 50, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [650, 0], side: [100, 0], rear: [40, 0], top: [40, 90] },
    turret: { front: [950, 0], side: [300, 0], rear: [80, 0], top: [50, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'move.trav', 'L', '装甲', 'gunL']
};
