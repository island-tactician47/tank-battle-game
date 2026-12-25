// 3インチ対戦車砲 M5（米軍の牽引砲）の諸元。史実モードのスタヴローだけに出る。貫徹・初速・発射数は推定
// 砲は動かない。装甲は防盾だけ
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['at3in'] = {
  ton: 2.21,
  gun: { name: '3インチ対戦車砲 M5', round: 'M62 被帽徹甲弾', cal: 76, pen: 115, v0: 792, rof: 12 },
  move: { off: 0, hp: 0, trav: 45 },
  armor: {
    hull:   { front: [4, 0], side: [2, 0], rear: [2, 0], top: [2, 90] },
    turret: { front: [8, 17], side: [6, 0], rear: [1, 0], top: [1, 90] },
  },
  est: ['L', 'gunL', 'move.trav', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'hull.front.slope', 'hull.side.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']
};
