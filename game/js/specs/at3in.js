// 3インチ対戦車砲 M5（米軍の牽引砲）の諸元。史実モードのスタヴローだけに出る。貫徹・初速・発射数は推定
// 砲は動かない。装甲は防盾だけ
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['at3in'] = {
  ton: 2.2,
  gun: { name: '3インチ M5', round: 'M62 徹甲榴弾', cal: 76, pen: 115, v0: 790, rof: 10 },
  move: { off: 1, hp: 1, trav: 45 },
  armor: {
    hull:   { front: [13, 20], side: [6, 0], rear: [4, 0], top: [4, 90] },
    turret: { front: [13, 20], side: [6, 0], rear: [4, 0], top: [4, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'ton', 'armor']
};
