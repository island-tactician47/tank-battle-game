// E-100（未完成車。砲・速度・装甲は計画値）の諸元。値は公開資料の概数で、一次資料とは照合していない。est は資料に無く推定した項目
// 出典: https://en.wikipedia.org/wiki/Panzerkampfwagen_E-100
// 出典: https://en.wikipedia.org/wiki/12.8_cm_Pak_44
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['e100'] = {
  ton: 140,
  gun: { name: '128mm KwK44 L/55（計画値）', round: 'PzGr.43 被帽徹甲弾', cal: 128, pen: 230, v0: 950, rof: 3 },
  move: { off: 20, hp: 1200, trav: 40 },
  armor: {
    hull:   { front: [200, 45], side: [120, 0], rear: [150, 30], top: [40, 90] },
    turret: { front: [200, 15], side: [80, 30], rear: [150, 15], top: [40, 90] },
  },
  est: ['gun.rof', 'move.off', 'move.trav', '装甲の傾き', 'gunL']
};
