// シャール 2C（FCM 2C、1930年代の改修後）の諸元。値は公開資料の概数で、一次資料とは照合していない。est は資料に無く推定した項目
// 出典: https://en.wikipedia.org/wiki/Char_2C
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['char2c'] = {
  ton: 69,
  gun: { name: '75mm mle1897', round: '徹甲弾', cal: 75, pen: 50, v0: 550, rof: 8 },
  move: { off: 8, hp: 500, trav: 30 },
  armor: {
    hull:   { front: [45, 0], side: [22, 0], rear: [22, 0], top: [13, 90] },
    turret: { front: [35, 0], side: [22, 0], rear: [22, 0], top: [13, 90] },
  },
  est: ['gun.round', 'gun.pen', 'gun.rof', 'move.off', 'move.trav', '装甲の傾き', 'gunL']
};
