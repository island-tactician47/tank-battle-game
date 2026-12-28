// ボブ・センプル戦車（ニュージーランドの即席戦車）の諸元。値は公開資料の概数で、一次資料とは照合していない。est は資料に無く推定した項目
// 出典: https://en.wikipedia.org/wiki/Bob_Semple_tank
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['bobsemple'] = {
  ton: 25.4,
  gun: { name: '7.7mm ブレン軽機関銃 6挺', round: '普通弾', cal: 8, pen: 10, v0: 744, rof: 500 },
  move: { off: 12, hp: 127, trav: 30 },
  armor: {
    hull:   { front: [12, 0], side: [10, 0], rear: [8, 0], top: [8, 90] },
    turret: { front: [12, 0], side: [10, 0], rear: [8, 0], top: [8, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', '装甲の部位ごとの値', 'gunL']
};
