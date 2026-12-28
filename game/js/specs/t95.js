// T95（T28）超重戦車の諸元。値は公開資料の概数で、一次資料とは照合していない。est は資料に無く推定した項目
// 出典: https://en.wikipedia.org/wiki/T28_super-heavy_tank
// 出典: https://en.wikipedia.org/wiki/105_mm_gun_T5
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t95'] = {
  ton: 86,
  gun: { name: '105mm T5E1', round: 'AP-T T32 被帽徹甲弾', cal: 105, pen: 220, v0: 914, rof: 4 },
  move: { off: 7, hp: 500, trav: 45 },
  armor: {
    hull:   { front: [305, 0], side: [64, 0], rear: [51, 0], top: [38, 90] },
    turret: { front: [292, 0], side: [152, 0], rear: [102, 0], top: [38, 90] },
  },
  est: ['gun.pen', 'move.off', 'gun の向き以外の旋回', 'hull.side.slope', 'hull.rear', 'hull.top', 'turret.side', 'turret.rear', 'turret.top', 'gunL']
};
