// 2S38 デリヴァーツィヤ-PVO の諸元（露・2018。BMP-3 系の車体に 57mm 機関砲の無人砲塔）
// 値は公開資料の概数で、一次資料とは照合していない。est は資料に無いか、ゲームの値にした項目
// 出典: https://en.wikipedia.org/wiki/2S38_Derivatsiya-PVO
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['s2s38'] = {
  ton: 25,
  gun: { name: '57mm 機関砲', round: 'APFSDS 徹甲弾', cal: 57, pen: 170, v0: 1200, rof: 120 },
  move: { off: 45, hp: 500, trav: 8 },
  armor: {
    hull:   { front: [50, 60], side: [30, 0], rear: [20, 0], top: [12, 90] },
    turret: { front: [30, 35], side: [20, 10], rear: [15, 0], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'move.off', 'move.trav', 'armor']
};
