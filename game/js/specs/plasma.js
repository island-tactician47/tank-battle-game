// 試製プラズマ砲戦車（架空の車両）。モードクリアの報酬。数値はすべてゲーム用に決めた値
// 溜め撃ち: 引き金を押している間に溜まり、離すと撃つ。長く溜めるほど貫徹・威力・爆発の広さが上がる（js/special.js）
//  ここの pen は最大まで溜めたときの値（溜めなしは 300）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['plasma'] = {
  ton: 58.0,
  gun: { name: '試製プラズマ投射砲（架空）', round: 'プラズマ弾', cal: 120, pen: 1100, v0: 2000, rof: 6 },
  move: { off: 50, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [500, 0], side: [90, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [640, 0], side: [200, 0], rear: [60, 0], top: [40, 90] },
  },
  est: ['ton', 'gun', 'move', 'hull', 'turret']
};
