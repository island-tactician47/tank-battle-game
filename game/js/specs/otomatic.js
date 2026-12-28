// オトマティックの諸元（伊・1987 試作。レオパルト1系の車体に 76mm 速射砲）
// 値は公開資料の概数で、一次資料とは照合していない。est は資料に無いか、ゲームの値にした項目
// 出典: https://en.wikipedia.org/wiki/OTOMATIC
// 出典: https://en.wikipedia.org/wiki/OTO_Melara_76_mm
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['otomatic'] = {
  ton: 47,
  gun: { name: '76mm 62口径 速射砲', round: 'APFSDS 徹甲弾', cal: 76, pen: 190, v0: 1600, rof: 120 },
  move: { off: 45, hp: 830, trav: 8 },
  armor: {
    hull:   { front: [70, 55], side: [35, 0], rear: [25, 0], top: [10, 90] },
    turret: { front: [50, 35], side: [30, 10], rear: [20, 0], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'move.off', 'move.trav', 'armor']
};
