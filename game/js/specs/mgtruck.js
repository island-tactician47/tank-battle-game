// 機関銃を積んだトラック の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['mgtruck'] = {
  ton: 3.44,
  gun: { name: '12.7mm 重機関銃', round: '12.7mm', cal: 12.7, pen: 20, v0: 850, rof: 80 },
  move: { off: 30, hp: 120, trav: 12 },
  armor: {
    hull:   { front: [3, 0], side: [3, 0], rear: [3, 0], top: [3, 90] },
    turret: { front: [3, 0], side: [3, 0], rear: [3, 0], top: [3, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0', '車種']
};
