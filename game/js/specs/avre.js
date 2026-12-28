// チャーチル AVRE（Mk III・IV 車体、290mm ペタード臼砲）の諸元。値は公開資料の概数で、一次資料とは照合していない。est は資料に無く推定した項目
// 出典: https://en.wikipedia.org/wiki/Armoured_Vehicle_Royal_Engineers
// 出典: https://en.wikipedia.org/wiki/Churchill_tank
// 臼砲の口径は資料により 230mm（弾の径）と 290mm。ここは依頼どおり 290mm
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['avre'] = {
  ton: 38,
  gun: { name: '290mm ペタード臼砲', round: '榴弾（爆薬弾）', cal: 290, pen: 150, v0: 45, rof: 3 },
  move: { off: 13, hp: 350, trav: 24 },
  armor: {
    hull:   { front: [102, 0], side: [76, 0], rear: [51, 0], top: [19, 90] },
    turret: { front: [127, 0], side: [76, 0], rear: [76, 0], top: [20, 90] },
  },
  est: ['ton', 'gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', '装甲の上面', 'gunL']
};
