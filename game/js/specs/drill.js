// 試製超電磁ドリル戦車（架空の車両）。モードクリアの報酬。数値はすべてゲーム用に決めた値
// 車体の前の大きなドリルで体当たりして敵を壊す。建物も突き破る。ドリルで倒した敵は残骸を残さない（js/special.js）
//  砲は砲塔の小さな機関砲だけ（ヘリや軽い車両の相手、遠くの牽制用）。ドリルが前を守るので車体の正面は厚い
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['drill'] = {
  ton: 50.0,
  gun: { name: '30mm 機関砲（同軸）', round: '徹甲弾', cal: 30, pen: 110, v0: 1100, rof: 40 },
  move: { off: 62, hp: 1700, trav: 30 },
  armor: {
    hull:   { front: [700, 0], side: [100, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [120, 0], side: [60, 0], rear: [40, 0], top: [25, 90] },
  },
  est: ['ton', 'gun', 'move', 'hull', 'turret']
};
