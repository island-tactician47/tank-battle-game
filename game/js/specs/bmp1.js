// BMP-1 の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['bmp1'] = {
  ton: 13.2,
  gun: { name: '73mm 2A28', round: '成形炸薬弾', cal: 73, pen: 280, v0: 400, rof: 7 },
  move: { off: 40, hp: 300, trav: 10 },
  armor: {
    hull:   { front: [19, 60], side: [16, 14], rear: [16, 19], top: [6, 90] },
    turret: { front: [23, 40], side: [19, 36], rear: [13, 30], top: [6, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
