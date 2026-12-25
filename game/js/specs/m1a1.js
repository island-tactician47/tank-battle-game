// M1A1 エイブラムス の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m1a1'] = {
  ton: 57,
  gun: { name: '120mm M256', round: 'M829A1 APFSDS', cal: 120, pen: 650, v0: 1575, rof: 7 },
  move: { off: 48, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [600, 0], side: [70, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [800, 0], side: [250, 0], rear: [60, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
