// 九四式軽装甲車 の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['type94'] = {
  ton: 3.45,
  gun: { name: '機関銃', round: '7.7mm', cal: 7.7, pen: 8, v0: 750, rof: 60 },
  move: { off: 30, hp: 35, trav: 12 },
  armor: {
    hull:   { front: [12, 20], side: [10, 0], rear: [10, 0], top: [6, 90] },
    turret: { front: [12, 10], side: [10, 10], rear: [10, 10], top: [6, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
