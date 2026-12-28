// オイ車の諸元。試作段階で資料が少なく、重量・寸法・装甲は公開資料の概数、主砲の性能と速度は推定
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['oi'] = {
  ton: 150,
  gun: { name: '105mm加農', round: '徹甲弾', cal: 105, pen: 120, v0: 700, rof: 5 },
  move: { off: 20, hp: 1100, trav: 12 },
  armor: {
    hull:   { front: [150, 0], side: [70, 0], rear: [150, 0], top: [30, 90] },
    turret: { front: [150, 10], side: [70, 10], rear: [70, 0], top: [30, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'gun.v0', 'move.off', 'move.trav', 'armor']
};
