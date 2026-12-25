// 九七式軽装甲車 の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['teke'] = {
  ton: 4.75,
  gun: { name: '九四式三十七粍戦車砲', round: '徹甲弾', cal: 37, pen: 25, v0: 574, rof: 10 },
  move: { off: 32, hp: 65, trav: 14 },
  armor: {
    hull:   { front: [12, 20], side: [10, 0], rear: [10, 0], top: [8, 90] },
    turret: { front: [12, 10], side: [12, 10], rear: [12, 10], top: [8, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
