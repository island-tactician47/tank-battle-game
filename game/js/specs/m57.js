// 57mm対戦車砲 M1 の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m57'] = {
  ton: 1.2,
  gun: { name: '57mm M1', round: 'M86 徹甲弾', cal: 57, pen: 100, v0: 853, rof: 15 },
  move: { off: 0, hp: 0, trav: 40 },
  armor: {
    hull:   { front: [4, 0], side: [2, 0], rear: [2, 0], top: [2, 90] },
    turret: { front: [7, 5], side: [4, 0], rear: [1, 0], top: [1, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
