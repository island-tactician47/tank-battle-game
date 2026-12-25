// ZSU-23-4 シルカ の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['zsu234'] = {
  ton: 19,
  gun: { name: '23mm 4連装機関砲', round: '徹甲焼夷弾', cal: 23, pen: 25, v0: 970, rof: 800 },
  move: { off: 30, hp: 280, trav: 8 },
  armor: {
    hull:   { front: [15, 55], side: [15, 0], rear: [10, 0], top: [9, 90] },
    turret: { front: [9, 0], side: [9, 0], rear: [9, 0], top: [6, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
