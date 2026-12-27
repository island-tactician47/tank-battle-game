// T-35 の諸元。主砲は T-28 と同じ 76.2mm KT-28。公開資料の概数で、一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t35'] = {
  ton: 45,
  gun: { name: '76.2mm KT-28短砲身', round: '徹甲弾', cal: 76, pen: 35, v0: 380, rof: 6 },
  move: { off: 14, hp: 500, trav: 25 },
  armor: {
    hull:   { front: [30, 0], side: [20, 0], rear: [20, 0], top: [10, 90] },
    turret: { front: [30, 0], side: [20, 0], rear: [20, 0], top: [15, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor']
};
