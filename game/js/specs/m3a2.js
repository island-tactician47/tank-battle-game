// M3A2 ブラッドレー の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m3a2'] = {
  ton: 27,
  gun: { name: '25mm M242', round: 'M791 APDS', cal: 25, pen: 70, v0: 1345, rof: 200 },
  move: { off: 40, hp: 500, trav: 6 },
  armor: {
    hull:   { front: [50, 45], side: [30, 0], rear: [25, 0], top: [25, 90] },
    turret: { front: [40, 30], side: [30, 20], rear: [25, 0], top: [25, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
