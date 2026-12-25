// T-62 の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t62'] = {
  ton: 37,
  gun: { name: '115mm U-5TS', round: 'APFSDS', cal: 115, pen: 270, v0: 1615, rof: 4 },
  move: { off: 32, hp: 580, trav: 21 },
  armor: {
    hull:   { front: [100, 60], side: [80, 0], rear: [45, 0], top: [31, 90] },
    turret: { front: [214, 25], side: [153, 40], rear: [97, 20], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
